import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import { normalizeId } from '@/lib/clinical'

export async function PATCH(request: Request) {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as {
    fullName?: unknown
    surgeryDate?: unknown
    surgeryTechnique?: unknown
    initialWeightKg?: unknown
    heightCm?: unknown
  } | null

  if (!body) return Response.json({ error: 'Cuerpo de solicitud inválido.' }, { status: 400 })

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : user.fullName
  if (fullName.length < 3) {
    return Response.json({ error: 'El nombre debe tener al menos 3 caracteres.' }, { status: 400 })
  }

  let surgeryDate: string | null =
    typeof user.surgeryDate === 'string' ? user.surgeryDate : null
  if (body.surgeryDate !== undefined) {
    if (body.surgeryDate === null || body.surgeryDate === '') {
      surgeryDate = null
    } else if (typeof body.surgeryDate === 'string') {
      const normalized = body.surgeryDate.includes('T')
        ? body.surgeryDate
        : `${body.surgeryDate}T12:00:00.000Z`
      const parsed = new Date(normalized)
      if (Number.isNaN(parsed.getTime())) {
        return Response.json({ error: 'Fecha de intervención inválida.' }, { status: 400 })
      }
      surgeryDate = parsed.toISOString()
    }
  }

  let surgeryTechnique: 'roux-en-y' | 'gastric-sleeve' | null =
    user.surgeryTechnique ?? null
  if (body.surgeryTechnique !== undefined) {
    if (body.surgeryTechnique === null || body.surgeryTechnique === '') {
      surgeryTechnique = null
    } else if (
      body.surgeryTechnique === 'roux-en-y' ||
      body.surgeryTechnique === 'gastric-sleeve'
    ) {
      surgeryTechnique = body.surgeryTechnique
    } else {
      return Response.json({ error: 'Técnica quirúrgica inválida.' }, { status: 400 })
    }
  }

  let initialWeightKg: number | null =
    typeof user.initialWeightKg === 'number' ? user.initialWeightKg : null
  if (body.initialWeightKg !== undefined) {
    if (body.initialWeightKg === null || body.initialWeightKg === '') {
      initialWeightKg = null
    } else {
      const weight = Number(body.initialWeightKg)
      if (!Number.isFinite(weight) || weight < 30 || weight > 400) {
        return Response.json(
          { error: 'El peso inicial debe estar entre 30 y 400 kg.' },
          { status: 400 },
        )
      }
      initialWeightKg = Number(weight.toFixed(1))
    }
  }

  let heightCm: number | null = typeof user.heightCm === 'number' ? user.heightCm : null
  if (body.heightCm !== undefined) {
    if (body.heightCm === null || body.heightCm === '') {
      heightCm = null
    } else {
      const parsedHeight = Number(body.heightCm)
      if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
        return Response.json(
          { error: 'La altura debe estar entre 100 y 250 cm.' },
          { status: 400 },
        )
      }
      heightCm = Math.round(parsedHeight)
    }
  }

  const payload = await getPayload({ config })
  const updated = await payload.update({
    collection: 'users',
    id: normalizeId(user.id),
    overrideAccess: true,
    data: {
      fullName,
      surgeryDate,
      surgeryTechnique,
      initialWeightKg,
      heightCm,
    },
  })

  return Response.json({
    ok: true,
    user: {
      id: String(updated.id),
      fullName: updated.fullName,
      email: updated.email,
      role: updated.role,
      surgeryDate: updated.surgeryDate ?? null,
      surgeryTechnique: updated.surgeryTechnique ?? null,
      initialWeightKg: updated.initialWeightKg ?? null,
      heightCm: updated.heightCm ?? null,
    },
  })
}
