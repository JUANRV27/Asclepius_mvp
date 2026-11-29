import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import { DEFAULT_TARGETS, getRecoveryInfo, normalizeId } from '@/lib/clinical'

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) {
    return Response.json({
      authenticated: false,
      user: null,
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      weekNumber: null,
      exerciseUnlocked: false,
      phaseTitle: 'Sin sesión activa',
      phaseDescription: 'Inicia sesión para consultar tu evolución clínica.',
      daysRemainingForAssistant: 153,
      assistantUnlocked: false,
      prescription: null,
      assignedProfessionalName: null,
    })
  }

  const recovery = getRecoveryInfo(typeof user.surgeryDate === 'string' ? user.surgeryDate : null)
  const payload = await getPayload({ config })

  const prescriptionRes = await payload.find({
    collection: 'prescriptions',
    overrideAccess: true,
    where: {
      patient: { equals: normalizeId(user.id) },
    },
    sort: '-effectiveFrom',
    limit: 1,
    depth: 1,
  })

  const latestPrescription = prescriptionRes.docs[0] ?? null
  let assignedProfessionalName: string | null = null

  if (user.assignedProfessional) {
    if (typeof user.assignedProfessional === 'object' && 'fullName' in user.assignedProfessional) {
      assignedProfessionalName = String(user.assignedProfessional.fullName)
    } else {
      const prof = await payload
        .findByID({
          collection: 'users',
          id: normalizeId(user.assignedProfessional as string | number),
          overrideAccess: true,
          depth: 0,
        })
        .catch(() => null)
      if (prof?.fullName) assignedProfessionalName = prof.fullName
    }
  }

  return Response.json({
    authenticated: true,
    user: {
      id: String(user.id),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      surgeryDate: user.surgeryDate ?? null,
      surgeryTechnique: user.surgeryTechnique ?? null,
      initialWeightKg: user.initialWeightKg ?? null,
      heightCm: user.heightCm ?? null,
    },
    ...recovery,
    assistantUnlocked: user.role === 'professional' ? true : recovery.assistantUnlocked,
    assignedProfessionalName,
    prescription: latestPrescription
      ? {
          id: String(latestPrescription.id),
          title: latestPrescription.title,
          effectiveFrom: latestPrescription.effectiveFrom,
          dailyProteinGrams:
            latestPrescription.dailyProteinGrams ?? DEFAULT_TARGETS.dailyProteinGrams,
          dailyWaterMl: latestPrescription.dailyWaterMl ?? DEFAULT_TARGETS.dailyWaterMl,
          maxMealVolumeMl: latestPrescription.maxMealVolumeMl ?? DEFAULT_TARGETS.maxMealVolumeMl,
          instructions: latestPrescription.instructions ?? '',
        }
      : null,
  })
}
