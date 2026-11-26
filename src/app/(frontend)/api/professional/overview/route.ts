import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import {
  DEFAULT_TARGETS,
  evaluateClinicalAlerts,
  formatShortSpanishDate,
  getLimaDateKey,
  getRecoveryInfo,
  normalizeId,
  type ClinicalAlert,
} from '@/lib/clinical'

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })
  if (user.role !== 'professional') {
    return Response.json({ error: 'Acceso exclusivo para profesionales de salud.' }, { status: 403 })
  }

  const payload = await getPayload({ config })
  const professionalId = normalizeId(user.id)

  const [assignedRes, unassignedRes] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: false,
      user,
      where: {
        and: [
          { role: { equals: 'patient' } },
          { assignedProfessional: { equals: professionalId } },
        ],
      },
      limit: 100,
      depth: 0,
      sort: 'fullName',
    }),
    payload.find({
      collection: 'users',
      overrideAccess: true,
      where: {
        and: [
          { role: { equals: 'patient' } },
          { assignedProfessional: { exists: false } },
        ],
      },
      limit: 50,
      depth: 0,
      sort: '-createdAt',
    }),
  ])

  const assignedPatients = assignedRes.docs
  const patientIds = assignedPatients.map((p) => normalizeId(p.id))

  const [prescriptionsRes, logsRes] =
    patientIds.length > 0
      ? await Promise.all([
          payload.find({
            collection: 'prescriptions',
            overrideAccess: true,
            where: { patient: { in: patientIds } },
            sort: '-effectiveFrom',
            limit: 200,
            depth: 0,
          }),
          payload.find({
            collection: 'daily-logs',
            overrideAccess: true,
            where: { patient: { in: patientIds } },
            sort: '-dateKey',
            limit: 500,
            depth: 0,
          }),
        ])
      : [{ docs: [] }, { docs: [] }]

  const latestPrescriptionByPatient = new Map<string, (typeof prescriptionsRes.docs)[number]>()
  for (const prescription of prescriptionsRes.docs) {
    const pid =
      typeof prescription.patient === 'object' && prescription.patient !== null
        ? String(prescription.patient.id)
        : String(prescription.patient)
    if (!latestPrescriptionByPatient.has(pid)) {
      latestPrescriptionByPatient.set(pid, prescription)
    }
  }

  const logsByPatient = new Map<string, Array<(typeof logsRes.docs)[number]>>()
  for (const log of logsRes.docs) {
    const pid =
      typeof log.patient === 'object' && log.patient !== null
        ? String(log.patient.id)
        : String(log.patient)
    const list = logsByPatient.get(pid) ?? []
    list.push(log)
    logsByPatient.set(pid, list)
  }

  const last7Keys: string[] = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date()
    d.setUTCDate(d.getUTCDate() - offset)
    last7Keys.push(getLimaDateKey(d))
  }

  const dayBuckets = new Map<string, number[]>(last7Keys.map((key) => [key, []]))
  const priorityAlerts: Array<{
    patientId: string
    patientName: string
    initials: string
    dateKey: string
    alert: ClinicalAlert
  }> = []

  const patientsSummary = assignedPatients.map((patient) => {
    const pid = String(patient.id)
    const recovery = getRecoveryInfo(
      typeof patient.surgeryDate === 'string' ? patient.surgeryDate : null,
    )
    const prescription = latestPrescriptionByPatient.get(pid) ?? null
    const targets = {
      dailyProteinGrams:
        prescription?.dailyProteinGrams ?? DEFAULT_TARGETS.dailyProteinGrams,
      dailyWaterMl: prescription?.dailyWaterMl ?? DEFAULT_TARGETS.dailyWaterMl,
      maxMealVolumeMl: prescription?.maxMealVolumeMl ?? DEFAULT_TARGETS.maxMealVolumeMl,
    }

    const logs = logsByPatient.get(pid) ?? []
    const recentLogs = logs.slice(0, 7)

    for (const log of recentLogs) {
      const key =
        typeof log.dateKey === 'string' && log.dateKey
          ? log.dateKey
          : typeof log.date === 'string'
            ? log.date.slice(0, 10)
            : ''
      if (dayBuckets.has(key)) {
        const pct = Math.min(
          100,
          Math.round(((log.proteinGrams ?? 0) / (targets.dailyProteinGrams || 60)) * 100),
        )
        dayBuckets.get(key)!.push(pct)
      }
    }

    const adherenceValues = recentLogs.map((log) =>
      Math.min(100, Math.round(((log.proteinGrams ?? 0) / (targets.dailyProteinGrams || 60)) * 100)),
    )
    const proteinAdherence =
      adherenceValues.length > 0
        ? Math.round(adherenceValues.reduce((sum, val) => sum + val, 0) / adherenceValues.length)
        : 0

    const latestLog = recentLogs[0] ?? null
    const alerts = evaluateClinicalAlerts(latestLog, targets)
    const initials = patient.fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('')

    const latestLogDateKey = latestLog
      ? (latestLog.dateKey ?? (typeof latestLog.date === 'string' ? latestLog.date.slice(0, 10) : ''))
      : ''

    for (const alert of alerts) {
      priorityAlerts.push({
        patientId: pid,
        patientName: patient.fullName,
        initials,
        dateKey: latestLogDateKey,
        alert,
      })
    }

    const latestWeightLog = logs.find((item) => typeof item.weightKg === 'number')
    const currentWeightKg = latestWeightLog?.weightKg ?? null

    return {
      id: pid,
      initials,
      fullName: patient.fullName,
      email: patient.email,
      surgeryDate: patient.surgeryDate ?? null,
      surgeryTechnique: patient.surgeryTechnique ?? null,
      initialWeightKg: patient.initialWeightKg ?? null,
      currentWeightKg,
      daysSinceSurgery: recovery.daysSinceSurgery,
      monthsSinceSurgery: recovery.monthsSinceSurgery,
      phaseTitle: recovery.phaseTitle,
      proteinAdherence,
      alerts,
      hasAlert: alerts.length > 0,
      prescription: prescription
        ? {
            id: String(prescription.id),
            title: prescription.title,
            effectiveFrom: prescription.effectiveFrom,
            dailyProteinGrams: targets.dailyProteinGrams,
            dailyWaterMl: targets.dailyWaterMl,
            maxMealVolumeMl: targets.maxMealVolumeMl,
            instructions: prescription.instructions ?? '',
          }
        : null,
      recentLogs: recentLogs.map((log) => ({
        id: String(log.id),
        dateKey:
          log.dateKey ?? (typeof log.date === 'string' ? log.date.slice(0, 10) : getLimaDateKey()),
        weightKg: log.weightKg ?? null,
        waterMl: log.waterMl ?? 0,
        proteinGrams: log.proteinGrams ?? 0,
        supplements: Array.isArray(log.supplements) ? log.supplements : [],
        meals: Array.isArray(log.meals) ? log.meals : [],
        symptoms: log.symptoms ?? {},
      })),
    }
  })

  priorityAlerts.sort((a, b) => {
    if (a.alert.severity !== b.alert.severity) {
      return a.alert.severity === 'high' ? -1 : 1
    }
    return b.dateKey.localeCompare(a.dateKey)
  })

  const adherenceSeries = last7Keys.map((key) => {
    const bucket = dayBuckets.get(key) ?? []
    const value =
      bucket.length > 0
        ? Math.round(bucket.reduce((sum, item) => sum + item, 0) / bucket.length)
        : 0
    return {
      dateKey: key,
      label: formatShortSpanishDate(key),
      value,
      sampleCount: bucket.length,
    }
  })

  const activePatients = patientsSummary.length
  const avgProteinAdherence =
    activePatients > 0
      ? Math.round(
          patientsSummary.reduce((sum, p) => sum + p.proteinAdherence, 0) / activePatients,
        )
      : 0
  const alertsCount = patientsSummary.filter((p) => p.hasAlert).length
  const weeklyLogsCount = logsRes.docs.filter((log) => {
    const key =
      typeof log.dateKey === 'string' && log.dateKey
        ? log.dateKey
        : typeof log.date === 'string'
          ? log.date.slice(0, 10)
          : ''
    return last7Keys.includes(key)
  }).length

  const professionalInitials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return Response.json({
    professional: {
      id: String(user.id),
      fullName: user.fullName,
      email: user.email,
      initials: professionalInitials,
    },
    kpis: {
      activePatients,
      avgProteinAdherence,
      alertsCount,
      weeklyLogsCount,
    },
    adherenceSeries,
    priorityAlerts,
    patients: patientsSummary,
    unassignedPatients: unassignedRes.docs.map((p) => ({
      id: String(p.id),
      fullName: p.fullName,
      email: p.email,
      surgeryTechnique: p.surgeryTechnique ?? null,
      surgeryDate: p.surgeryDate ?? null,
    })),
  })
}
