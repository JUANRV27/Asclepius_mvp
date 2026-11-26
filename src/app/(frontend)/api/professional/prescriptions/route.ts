import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import { normalizeId } from '@/lib/clinical'

export async function POST(request: Request) {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })
  if (user.role !== 'professional') {
    return Response.json({ error: 'Acceso exclusivo para profesionales de salud.' }, { status: 403 })
  }

  const body = (await request.json().catch(() => null)) as {
    patientId?: unknown
    title?: unknown
    effectiveFrom?: unknown
    dailyProteinGrams?: unknown
    dailyWaterMl?: unknown
    maxMealVolumeMl?: unknown
    instructions?: unknown
  } | null

  if (!body) return Response.json({ error: 'Solicitud inválida.' }, { status: 400 })

  const patientIdRaw =
    typeof body.patientId === 'string' || typeof body.patientId === 'number'
      ? body.patientId
      : ''
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const instructions = typeof body.instructions === 'string' ? body.instructions.trim() : ''

  if (!patientIdRaw) return Response.json({ error: 'Selecciona un paciente.' }, { status: 400 })
  if (title.length < 3) {
    return Response.json({ error: 'Ingresa un título para la prescripción.' }, { status: 400 })
  }

  const dailyProteinGrams = Number(body.dailyProteinGrams)
  const dailyWaterMl = Number(body.dailyWaterMl)
  const maxMealVolumeMl = Number(body.maxMealVolumeMl)

  if (!Number.isFinite(dailyProteinGrams) || dailyProteinGrams < 20 || dailyProteinGrams > 250) {
    return Response.json(
      { error: 'La meta de proteína debe estar entre 20 y 250 g.' },
      { status: 400 },
    )
  }
  if (!Number.isFinite(dailyWaterMl) || dailyWaterMl < 500 || dailyWaterMl > 5000) {
    return Response.json(
      { error: 'La meta de agua debe estar entre 500 y 5000 ml.' },
      { status: 400 },
    )
  }
  if (!Number.isFinite(maxMealVolumeMl) || maxMealVolumeMl < 30 || maxMealVolumeMl > 500) {
    return Response.json(
      { error: 'El volumen máximo por ingesta debe estar entre 30 y 500 ml.' },
      { status: 400 },
    )
  }

  const effectiveFromRaw = typeof body.effectiveFrom === 'string' ? body.effectiveFrom : ''
  const effectiveDate = effectiveFromRaw
    ? new Date(effectiveFromRaw.includes('T') ? effectiveFromRaw : `${effectiveFromRaw}T12:00:00.000Z`)
    : new Date()
  if (Number.isNaN(effectiveDate.getTime())) {
    return Response.json({ error: 'Fecha de vigencia inválida.' }, { status: 400 })
  }

  const payload = await getPayload({ config })
  const normalizedPatientId = normalizeId(patientIdRaw)
  const patient = await payload
    .findByID({
      collection: 'users',
      id: normalizedPatientId,
      overrideAccess: true,
      depth: 0,
    })
    .catch(() => null)

  if (!patient || patient.role !== 'patient') {
    return Response.json({ error: 'Paciente no encontrado.' }, { status: 404 })
  }

  const assignedProfId =
    typeof patient.assignedProfessional === 'object' && patient.assignedProfessional !== null
      ? String(patient.assignedProfessional.id)
      : patient.assignedProfessional
        ? String(patient.assignedProfessional)
        : null

  if (assignedProfId && assignedProfId !== String(user.id)) {
    return Response.json(
      { error: 'Este paciente está asignado a otro profesional.' },
      { status: 403 },
    )
  }

  if (!assignedProfId) {
    await payload.update({
      collection: 'users',
      id: normalizedPatientId,
      overrideAccess: true,
      data: {
        assignedProfessional: normalizeId(user.id),
      },
    })
  }

  const created = await payload.create({
    collection: 'prescriptions',
    user,
    overrideAccess: false,
    data: {
      title,
      patient: normalizedPatientId,
      professional: normalizeId(user.id),
      effectiveFrom: effectiveDate.toISOString(),
      dailyProteinGrams: Math.round(dailyProteinGrams),
      dailyWaterMl: Math.round(dailyWaterMl),
      maxMealVolumeMl: Math.round(maxMealVolumeMl),
      instructions,
    },
  })

  return Response.json({
    ok: true,
    prescription: {
      id: String(created.id),
      title: created.title,
      effectiveFrom: created.effectiveFrom,
      dailyProteinGrams: created.dailyProteinGrams,
      dailyWaterMl: created.dailyWaterMl,
      maxMealVolumeMl: created.maxMealVolumeMl,
      instructions: created.instructions ?? '',
    },
  })
}
