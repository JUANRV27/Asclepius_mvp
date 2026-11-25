'use client'

import { ArrowLeft, Eye, HeartPulse, LockKeyhole, Mail, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { loginAction, registerAction, type AuthState } from '@/app/(frontend)/login/actions'

const initialState: AuthState = {}

export default function AuthForm() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [emailValue, setEmailValue] = useState('')
  const [passwordValue, setPasswordValue] = useState('')
  const [loginState, loginFormAction, loginPending] = useActionState(loginAction, initialState)
  const [registerState, registerFormAction, registerPending] = useActionState(registerAction, initialState)
  const state = mode === 'login' ? loginState : registerState
  const pending = mode === 'login' ? loginPending : registerPending

  const fillTestProfile = (email: string) => {
    setMode('login')
    setEmailValue(email)
    setPasswordValue('RecuperaDemo2026!')
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#e9efed] px-4 py-8 text-[#172926]">
      <div className="w-full max-w-[420px] overflow-hidden rounded-[32px] bg-white shadow-[0_24px_80px_rgba(23,63,57,0.14)]">
        <div className="relative bg-[#173f39] px-6 pb-12 pt-6 text-white">
          <Link href="/" className="grid size-10 place-items-center rounded-full bg-white/10" aria-label="Volver">
            <ArrowLeft size={18} />
          </Link>
          <div className="mt-9 grid size-12 place-items-center rounded-2xl bg-[#d7f06c] text-[#173f39]">
            <HeartPulse size={23} />
          </div>
          <h1 className="mt-5 text-[30px] font-semibold tracking-[-0.04em]">Tu recuperación,<br />bien acompañada.</h1>
          <p className="mt-3 max-w-[310px] text-sm leading-relaxed text-[#bfd0cb]">
            Registra tus avances y mantén a tu equipo clínico cerca.
          </p>
        </div>

        <div className="-mt-5 rounded-t-[28px] bg-white px-6 pb-7 pt-6">
          <div className="grid grid-cols-2 rounded-xl bg-[#eef2f0] p-1">
            {[
              { value: 'login', label: 'Ingresar' },
              { value: 'register', label: 'Crear cuenta' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMode(option.value as 'login' | 'register')}
                className={`rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                  mode === option.value ? 'bg-white text-[#173f39] shadow-sm' : 'text-[#74827e]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <form action={mode === 'login' ? loginFormAction : registerFormAction} className="mt-6 space-y-4">
            {mode === 'register' && (
              <label className="block">
                <span className="text-xs font-semibold text-[#55635f]">Nombre completo</span>
                <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dde5e2] px-4">
                  <UserRound size={17} className="text-[#8a9693]" />
                  <input name="fullName" required className="w-full py-3.5 text-sm outline-none" placeholder="Mariana Torres" />
                </div>
              </label>
            )}
            <label className="block">
              <span className="text-xs font-semibold text-[#55635f]">Correo electrónico</span>
              <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dde5e2] px-4">
                <Mail size={17} className="text-[#8a9693]" />
                <input
                  name="email"
                  type="email"
                  required
                  value={emailValue}
                  onChange={(event) => setEmailValue(event.target.value)}
                  className="w-full py-3.5 text-sm outline-none"
                  placeholder="tu@correo.com"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#55635f]">Contraseña</span>
              <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dde5e2] px-4">
                <LockKeyhole size={17} className="text-[#8a9693]" />
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  required
                  value={passwordValue}
                  onChange={(event) => setPasswordValue(event.target.value)}
                  className="w-full py-3.5 text-sm outline-none"
                  placeholder="Mínimo 8 caracteres"
                />
                <Eye size={17} className="text-[#a0aaa7]" />
              </div>
            </label>
            {state.error && (
              <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2.5 text-xs text-[#a84638]">{state.error}</p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {pending ? 'Procesando…' : mode === 'login' ? 'Ingresar de forma segura' : 'Crear mi cuenta'}
            </button>
          </form>

          <div className="mt-5 rounded-2xl border border-[#e3eae7] bg-[#f7faf8] p-3.5">
            <p className="text-[11px] font-semibold text-[#2d584f]">Perfiles clínicos de prueba</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillTestProfile('mariana.torres@recupera.pe')}
                className="rounded-xl border border-[#dce4e1] bg-white px-2.5 py-2 text-left text-[11px] transition hover:border-[#2c7467]"
              >
                <span className="block font-semibold text-[#172926]">Mariana · Día 47</span>
                <span className="text-[10px] text-[#6f7e7a]">Asistente bloqueado</span>
              </button>
              <button
                type="button"
                onClick={() => fillTestProfile('lucia.paredes@recupera.pe')}
                className="rounded-xl border border-[#dce4e1] bg-white px-2.5 py-2 text-left text-[11px] transition hover:border-[#2c7467]"
              >
                <span className="block font-semibold text-[#172926]">Lucía · Mes 6+</span>
                <span className="text-[10px] text-[#1c685a]">Asistente activo</span>
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-[10px] leading-relaxed text-[#87928f]">
            Tus datos clínicos se mantienen privados y solo son visibles para tu equipo asignado.
          </p>
        </div>
      </div>
    </main>
  )
}
