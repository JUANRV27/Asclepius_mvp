import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import {
  DEFAULT_TARGETS,
  evaluateClinicalAlerts,
  getRecoveryInfo,
  normalizeId,
} from '@/lib/clinical'

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })
  if (user.role !== 'professional') {
    return Response.json({ error: 'Acceso exclusivo para profesionales de salud.' }, { status: 403 })
  }

  const payload = await getPayload({ config })
  const patientsRes = await payload.find({
    collection: 'users',
    overrideAccess: false,
    user,
    where: {
      and: [
        { role: { equals: 'patient' } },
        { assignedProfessional: { equals: normalizeId(user.id) } },
      ],
    },
    limit: 100,
    depth: 0,
    sort: 'fullName',
  })

  const patientIds = patientsRes.docs.map((p) => normalizeId(p.id))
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
            limit: 300,
            depth: 0,
          }),
        ])
      : [{ docs: [] }, { docs: [] }]

  const headers = [
    'Paciente',
    'Correo',
    'Técnica quirúrgica',
    'Días post-op',
    'Fase',
    'Peso inicial (kg)',
    'Último peso (kg)',
    'Última bitácora',
    'Proteína último día (g)',
    'Meta proteína (g)',
    'Agua último día (ml)',
    'Meta agua (ml)',
    'Alertas activas',
  ]

  const rows = patientsRes.docs.map((patient) => {
    const pid = String(patient.id)
    const recovery = getRecoveryInfo(
      typeof patient.surgeryDate === 'string' ? patient.surgeryDate : null,
    )
    const prescription = prescriptionsRes.docs.find((pr) => {
      const targetId =
        typeof pr.patient === 'object' && pr.patient !== null ? String(pr.patient.id) : String(pr.patient)
      return targetId === pid
    })
    const targets = {
      dailyProteinGrams:
        prescription?.dailyProteinGrams ?? DEFAULT_TARGETS.dailyProteinGrams,
      dailyWaterMl: prescription?.dailyWaterMl ?? DEFAULT_TARGETS.dailyWaterMl,
      maxMealVolumeMl: prescription?.maxMealVolumeMl ?? DEFAULT_TARGETS.maxMealVolumeMl,
    }
    const patientLogs = logsRes.docs.filter((log) => {
      const targetId =
        typeof log.patient === 'object' && log.patient !== null ? String(log.patient.id) : String(log.patient)
      return targetId === pid
    })
    const latestLog = patientLogs[0]
    const latestWeight = patientLogs.find((l) => typeof l.weightKg === 'number')?.weightKg ?? ''
    const alerts = evaluateClinicalAlerts(latestLog, targets).map((a) => a.title).join('; ')

    const techniqueLabel =
      patient.surgeryTechnique === 'roux-en-y'
        ? 'Bypass en Y de Roux'
        : patient.surgeryTechnique === 'gastric-sleeve'
          ? 'Manga gástrica'
          : 'Sin asignar'

    return [
      patient.fullName,
      patient.email,
      techniqueLabel,
      recovery.daysSinceSurgery ?? 'N/A',
      recovery.phaseTitle,
      patient.initialWeightKg ?? '',
      latestWeight,
      latestLog?.dateKey ?? (typeof latestLog?.date === 'string' ? latestLog.date.slice(0, 10) : ''),
      latestLog?.proteinGrams ?? 0,
      targets.dailyProteinGrams,
      latestLog?.waterMl ?? 0,
      targets.dailyWaterMl,
      alerts || 'Sin alertas',
    ]
      .map(escapeCsvCell)
      .join(',')
  })

  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="resumen-clinico-recupera.csv"',
    },
  })
}
