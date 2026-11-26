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

  const body = (await request.json().catch(() => null)) as { patientId?: unknown } | null
  const patientIdRaw =
    typeof body?.patientId === 'string' || typeof body?.patientId === 'number'
      ? body.patientId
      : ''

  if (!patientIdRaw) {
    return Response.json({ error: 'Selecciona un paciente para asignar.' }, { status: 400 })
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

  if (patient.assignedProfessional && String(patient.assignedProfessional) !== String(user.id)) {
    return Response.json(
      { error: 'El paciente ya está asignado a otro profesional.' },
      { status: 409 },
    )
  }

  await payload.update({
    collection: 'users',
    id: normalizedPatientId,
    overrideAccess: true,
    data: {
      assignedProfessional: normalizeId(user.id),
    },
  })

  return Response.json({ ok: true })
}
