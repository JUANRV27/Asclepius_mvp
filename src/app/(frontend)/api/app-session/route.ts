import { getCurrentAppUser } from '@/lib/app-auth'

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) {
    return Response.json({
      authenticated: false,
      user: null,
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      assistantUnlocked: false,
    })
  }

  const surgeryDate = typeof user.surgeryDate === 'string' ? new Date(user.surgeryDate) : null
  const diffMs = surgeryDate ? Math.max(0, Date.now() - surgeryDate.getTime()) : 0
  const daysSinceSurgery = surgeryDate ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : null
  const monthsSinceSurgery = surgeryDate ? diffMs / (1000 * 60 * 60 * 24 * 30.44) : 0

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
    },
    daysSinceSurgery,
    monthsSinceSurgery: Number(monthsSinceSurgery.toFixed(1)),
    assistantUnlocked: monthsSinceSurgery >= 5,
  })
}
