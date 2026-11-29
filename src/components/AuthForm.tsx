'use client'

import {
  ArrowLeft,
  Eye,
  EyeOff,
  HeartPulse,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { loginAction, registerAction, type AuthState } from '@/app/(frontend)/login/actions'

const initialState: AuthState = {}

export default function AuthForm() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [emailValue, setEmailValue] = useState('')
  const [passwordValue, setPasswordValue] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginState, loginFormAction, loginPending] = useActionState(loginAction, initialState)
  const [registerState, registerFormAction, registerPending] = useActionState(
    registerAction,
    initialState,
  )
  const state = mode === 'login' ? loginState : registerState
  const pending = mode === 'login' ? loginPending : registerPending

  const fillTestProfile = (email: string) => {
    setMode('login')
    setEmailValue(email)
    setPasswordValue('RecuperaDemo2026!')
  }

  return (
    <main className="min-h-screen bg-[#f3f6f5] text-[#172926] lg:grid lg:place-items-center lg:p-6">
      <div className="min-h-screen w-full bg-white lg:grid lg:min-h-0 lg:max-w-[920px] lg:grid-cols-[1fr_1.15fr] lg:overflow-hidden lg:rounded-[32px] lg:shadow-[0_24px_80px_rgba(23,63,57,0.12)]">
        {/* Brand / Clinical Panel */}
        <div className="flex flex-col justify-between bg-[#173f39] px-5 py-5 text-white lg:p-9">
          <div>
            <div className="flex items-center justify-between">
              <Link
                href="/"
                className="grid size-9 place-items-center rounded-full bg-white/10 transition hover:bg-white/15"
                aria-label="Volver"
              >
                <ArrowLeft size={17} />
              </Link>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b9d0ca] lg:hidden">
                Asclepius
              </span>
            </div>

            <div className="mt-5 flex items-center gap-3 lg:mt-10 lg:block">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#d7f06c] text-[#173f39] lg:size-12">
                <HeartPulse size={22} />
              </div>
              <div className="lg:mt-6">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] lg:text-[32px] lg:leading-tight">
                  Tu recuperación,
                  <br />
                  bien acompañada.
                </h1>
              </div>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#bfd0cb] lg:mt-3 lg:max-w-[320px] lg:text-sm">
              Registra tus ingestas, hidratación y síntomas en tiempo real junto a tu equipo clínico.
            </p>
          </div>

          <div className="mt-8 hidden space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-[#d6e4e0] lg:block">
            <div className="flex items-center gap-2 font-semibold text-[#e2f88b]">
              <ShieldCheck size={16} />
              Seguimiento clínico seguro
            </div>
            <p className="leading-relaxed text-[#bfd0cb]">
              Pacientes acceden a su bitácora y asistente nutricional; profesionales acceden directo al panel de seguimiento.
            </p>
          </div>
        </div>

        {/* Form Panel */}
        <div className="px-5 py-6 sm:px-8 lg:p-9">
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

          <form
            action={mode === 'login' ? loginFormAction : registerFormAction}
            className="mt-5 space-y-3.5"
          >
            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="text-xs font-semibold text-[#55635f]">Nombre completo</span>
                  <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dde5e2] px-4">
                    <UserRound size={17} className="text-[#8a9693]" />
                    <input
                      name="fullName"
                      required
                      className="w-full py-3 text-sm outline-none"
                      placeholder="Mariana Torres"
                    />
                  </div>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#55635f]">Fecha cirugía</span>
                    <input
                      name="surgeryDate"
                      type="date"
                      className="mt-1 w-full rounded-xl border border-[#dde5e2] px-2.5 py-2.5 text-xs outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#55635f]">Peso (kg)</span>
                    <input
                      name="initialWeightKg"
                      type="number"
                      step="0.1"
                      min={30}
                      max={400}
                      placeholder="108"
                      className="mt-1 w-full rounded-xl border border-[#dde5e2] px-2.5 py-2.5 text-xs outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#55635f]">Altura (cm)</span>
                    <input
                      name="heightCm"
                      type="number"
                      min={100}
                      max={250}
                      placeholder="165"
                      className="mt-1 w-full rounded-xl border border-[#dde5e2] px-2.5 py-2.5 text-xs outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-[#55635f]">
                    Técnica quirúrgica (opcional)
                  </span>
                  <select
                    name="surgeryTechnique"
                    defaultValue=""
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-white px-3 py-2.5 text-xs outline-none"
                  >
                    <option value="">Seleccionar después</option>
                    <option value="gastric-sleeve">Manga gástrica</option>
                    <option value="roux-en-y">Bypass en Y de Roux</option>
                  </select>
                </label>
              </>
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
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  value={passwordValue}
                  onChange={(event) => setPasswordValue(event.target.value)}
                  className="w-full py-3.5 text-sm outline-none"
                  placeholder="Mínimo 8 caracteres"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="text-[#8a9693] hover:text-[#173f39]"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            {state.error && (
              <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2.5 text-xs text-[#a84638]">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {pending
                ? 'Procesando…'
                : mode === 'login'
                  ? 'Ingresar de forma segura'
                  : 'Crear mi cuenta'}
            </button>
          </form>

          <div className="mt-5 rounded-2xl border border-[#e3eae7] bg-[#f7faf8] p-3.5">
            <p className="text-[11px] font-semibold text-[#2d584f]">
              Perfiles clínicos de prueba (demo)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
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
              <button
                type="button"
                onClick={() => fillTestProfile('dra.campos@recupera.pe')}
                className="rounded-xl border border-[#dce4e1] bg-white px-2.5 py-2 text-left text-[11px] transition hover:border-[#2c7467]"
              >
                <span className="block font-semibold text-[#172926]">Dra. Campos</span>
                <span className="text-[10px] text-[#287991]">Panel profesional</span>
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
