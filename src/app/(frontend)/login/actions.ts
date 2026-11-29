'use server'

import config from '@payload-config'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { loginAppUser } from '@/lib/app-auth'

export type AuthState = {
  error?: string
}

const text = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '')

export async function loginAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData.get('email')).toLowerCase()
  const password = text(formData.get('password'))

  if (!email || !password) return { error: 'Completa tu correo y contraseña.' }

  let role: string | undefined
  try {
    const user = await loginAppUser(email, password)
    role = (user as { role?: string } | null)?.role
  } catch {
    return { error: 'Correo o contraseña incorrectos.' }
  }

  redirect(role === 'professional' ? '/profesional' : '/')
}

export async function registerAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = text(formData.get('fullName'))
  const email = text(formData.get('email')).toLowerCase()
  const password = text(formData.get('password'))
  const surgeryDateRaw = text(formData.get('surgeryDate'))
  const surgeryTechniqueRaw = text(formData.get('surgeryTechnique'))
  const initialWeightRaw = text(formData.get('initialWeightKg'))
  const heightRaw = text(formData.get('heightCm'))

  if (fullName.length < 3) return { error: 'Ingresa tu nombre completo.' }
  if (!email.includes('@')) return { error: 'Ingresa un correo válido.' }
  if (password.length < 8) return { error: 'La contraseña debe tener al menos 8 caracteres.' }

  let surgeryDate: string | undefined
  if (surgeryDateRaw) {
    const parsed = new Date(`${surgeryDateRaw}T12:00:00Z`)
    if (!Number.isNaN(parsed.getTime())) {
      surgeryDate = parsed.toISOString()
    }
  }

  const surgeryTechnique =
    surgeryTechniqueRaw === 'roux-en-y' || surgeryTechniqueRaw === 'gastric-sleeve'
      ? surgeryTechniqueRaw
      : undefined

  let initialWeightKg: number | undefined
  if (initialWeightRaw) {
    const parsedWeight = Number(initialWeightRaw)
    if (Number.isFinite(parsedWeight) && parsedWeight >= 30 && parsedWeight <= 400) {
      initialWeightKg = parsedWeight
    }
  }

  let heightCm: number | undefined
  if (heightRaw) {
    const parsedHeight = Number(heightRaw)
    if (Number.isFinite(parsedHeight) && parsedHeight >= 100 && parsedHeight <= 250) {
      heightCm = Math.round(parsedHeight)
    }
  }

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'users',
      overrideAccess: false,
      draft: false,
      data: {
        fullName,
        email,
        password,
        role: 'patient',
        ...(surgeryDate ? { surgeryDate } : {}),
        ...(surgeryTechnique ? { surgeryTechnique } : {}),
        ...(initialWeightKg !== undefined ? { initialWeightKg } : {}),
        ...(heightCm !== undefined ? { heightCm } : {}),
      },
    })
    await loginAppUser(email, password)
  } catch {
    return { error: 'No pudimos crear la cuenta. Revisa tus datos o usa otro correo.' }
  }

  redirect('/')
}
