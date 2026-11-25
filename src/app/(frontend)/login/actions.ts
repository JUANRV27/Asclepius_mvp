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

  try {
    await loginAppUser(email, password)
  } catch {
    return { error: 'Correo o contraseña incorrectos.' }
  }

  redirect('/')
}

export async function registerAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = text(formData.get('fullName'))
  const email = text(formData.get('email')).toLowerCase()
  const password = text(formData.get('password'))

  if (fullName.length < 3) return { error: 'Ingresa tu nombre completo.' }
  if (!email.includes('@')) return { error: 'Ingresa un correo válido.' }
  if (password.length < 8) return { error: 'La contraseña debe tener al menos 8 caracteres.' }

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'users',
      overrideAccess: false,
      draft: false,
      data: { fullName, email, password, role: 'patient' },
    })
    await loginAppUser(email, password)
  } catch {
    return { error: 'No pudimos crear la cuenta. Revisa tus datos o usa otro correo.' }
  }

  redirect('/')
}
