'use client'

import {
  Bell,
  Bot,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Droplets,
  Home,
  LockKeyhole,
  LogIn,
  LogOut,
  NotebookPen,
  Pill,
  Plus,
  Salad,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
  Utensils,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'

type TabKey = 'Inicio' | 'Bitácora' | 'Asistente' | 'Perfil'

type SessionInfo = {
  authenticated: boolean
  user: {
    id: string
    fullName: string
    email: string
    role: 'patient' | 'professional'
    surgeryDate: string | null
    surgeryTechnique: 'roux-en-y' | 'gastric-sleeve' | null
    initialWeightKg: number | null
  } | null
  daysSinceSurgery: number | null
  monthsSinceSurgery: number
  assistantUnlocked: boolean
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  badge?: string
  tone?: 'normal' | 'warning' | 'danger'
  sources?: string[]
}

const quickActions = [
  { label: 'Alimentos', detail: '3 de 5', icon: Utensils, color: 'bg-[#e7f5ee] text-[#146c5a]' },
  { label: 'Agua', detail: '1.2 L', icon: Droplets, color: 'bg-[#e7f2f7] text-[#27677f]' },
  { label: 'Suplementos', detail: '2 pendientes', icon: Pill, color: 'bg-[#fff1df] text-[#b15f22]' },
  { label: 'Síntomas', detail: 'Sin alertas', icon: CircleAlert, color: 'bg-[#f0ebf8] text-[#7453a6]' },
]

const agenda = [
  { time: '13:30', title: 'Almuerzo', detail: 'Puré de zapallo + pollo deshilachado', icon: Salad },
  { time: '15:00', title: 'Hidratación', detail: '150 ml de agua, sorbos pequeños', icon: Droplets },
  { time: '18:00', title: 'Calcio + vitamina D', detail: 'Separar 2 h del suplemento de hierro', icon: Pill },
]

const samplePrompts = [
  '¿Cómo adapto un puré limeño con pescado al almuerzo?',
  'Quiero servirme 240 ml de caldo con pollo',
  '¿Qué pastilla tomo para la acidez?',
  'Tengo taquicardia después de comer',
]

export default function BariatricApp() {
  const [activeTab, setActiveTab] = useState<TabKey>('Inicio')
  const [sheet, setSheet] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hola. Puedo orientarte sobre preparaciones limeñas adaptadas, control de volumen gástrico y hábitos postoperatorios con respaldo ASMBS, IFSO, MINSA y CENAN.',
      badge: 'RAG clínico activo',
    },
  ])

  useEffect(() => {
    let active = true
    fetch('/api/app-session')
      .then((res) => res.json())
      .then((data: SessionInfo) => {
        if (active) setSession(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const closeSheet = () => {
    setSheet(null)
    setSaved(false)
  }

  const sendMessage = async (customText?: string) => {
    const text = (customText ?? prompt).trim()
    if (!text || sending) return
    setPrompt('')
    setSending(true)

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text,
    }
    setMessages((prev) => [...prev, userMsg])

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })
      const data = (await response.json()) as {
        answer?: string
        error?: string
        blocked?: boolean
        urgent?: boolean
        warning?: string
        sources?: string[]
        sandboxPostBlocked?: boolean
      }

      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-err`,
            role: 'assistant',
            text: data.error ?? 'No se pudo completar la consulta.',
            badge: `Estado HTTP ${response.status}`,
            tone: 'danger',
          },
        ])
        return
      }

      const badge = data.blocked
        ? 'Guardrail: bloqueo farmacológico'
        : data.urgent
          ? 'Guardrail: alerta clínica urgente'
          : data.warning === 'possible-overfill'
            ? 'Guardrail: riesgo de sobrellenado (>150 ml)'
            : data.sandboxPostBlocked
              ? 'RAG verificado · vista previa sin POST externo'
              : 'OpenAI + RAG vectorial'

      const tone: ChatMessage['tone'] = data.urgent
        ? 'danger'
        : data.blocked || data.warning
          ? 'warning'
          : 'normal'

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text: data.answer ?? '',
          badge,
          tone,
          sources: data.sources,
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-net`,
          role: 'assistant',
          text: 'Error de red al contactar con el asistente clínico.',
          tone: 'danger',
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleChatSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendMessage()
  }

  const handleLogout = async () => {
    await fetch('/api/app-logout', { method: 'POST' })
    setSession({
      authenticated: false,
      user: null,
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      assistantUnlocked: false,
    })
  }

  const firstName = session?.user?.fullName.split(' ')[0] ?? 'Mariana'
  const dayBadge =
    session?.daysSinceSurgery !== null && session?.daysSinceSurgery !== undefined
      ? `Día ${session.daysSinceSurgery}`
      : 'Día 47'
  const daysRemaining =
    session?.daysSinceSurgery !== null && session?.daysSinceSurgery !== undefined
      ? Math.max(0, 153 - session.daysSinceSurgery)
      : 103
  const isUnlocked = Boolean(session?.assistantUnlocked)

  return (
    <main className="min-h-screen bg-[#e9efed] text-[#172926]">
      <div className="mx-auto min-h-screen w-full max-w-[430px] overflow-hidden bg-[#f7f9f8] shadow-[0_0_80px_rgba(23,41,38,0.12)]">
        <header className="bg-[#173f39] px-5 pb-20 pt-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 place-items-center rounded-xl bg-[#d7f06c] text-[#173f39]">
                <Sparkles size={18} strokeWidth={2.4} />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b9d0ca]">Recupera</p>
                <p className="text-[15px] font-semibold leading-none">Bariatric Care</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                aria-label="Cuenta clínica"
                className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/10 transition hover:bg-white/15"
              >
                <UserRound size={18} />
              </Link>
              <Link
                href="/profesional"
                aria-label="Vista profesional"
                className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/10 transition hover:bg-white/15"
              >
                <Stethoscope size={18} />
              </Link>
              <button
                type="button"
                aria-label="Notificaciones"
                className="relative grid size-10 place-items-center rounded-full border border-white/15 bg-white/10"
              >
                <Bell size={18} />
                <span className="absolute right-2.5 top-2 size-2 rounded-full border-2 border-[#173f39] bg-[#f5a45d]" />
              </button>
            </div>
          </div>

          <div className="mt-7 flex items-end justify-between">
            <div>
              <p className="text-sm text-[#b9d0ca]">Buenas tardes,</p>
              <h1 className="mt-1 text-[27px] font-semibold tracking-[-0.03em]">{firstName}</h1>
            </div>
            <div className="rounded-full border border-[#d7f06c]/25 bg-[#d7f06c]/10 px-3 py-1.5 text-xs font-semibold text-[#e2f88b]">
              {dayBadge}
            </div>
          </div>
        </header>

        {activeTab === 'Inicio' && (
          <>
            <section className="-mt-14 px-4">
              <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.12)]">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#6a7b77]">
                      <CalendarDays size={14} />
                      FASE DE RECUPERACIÓN
                    </div>
                    <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em]">
                      {isUnlocked ? 'Alimentación regular adaptada' : 'Textura blanda'}
                    </h2>
                    <p className="mt-1 text-sm text-[#6f7e7a]">
                      {isUnlocked ? `Mes ${session?.monthsSinceSurgery} postoperatorio` : 'Semana 7 de 20'}
                    </p>
                  </div>
                  <div className="relative grid size-[72px] place-items-center">
                    <svg className="-rotate-90" height="72" viewBox="0 0 72 72" width="72" aria-hidden="true">
                      <circle cx="36" cy="36" r="30" fill="none" stroke="#edf1ef" strokeWidth="7" />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="#d7f06c"
                        strokeDasharray="188.5"
                        strokeDashoffset="50.9"
                        strokeLinecap="round"
                        strokeWidth="7"
                      />
                    </svg>
                    <span className="absolute text-sm font-bold text-[#173f39]">73%</span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#f1f5f3] p-3.5">
                    <div className="flex items-center justify-between text-xs text-[#6d7c78]">
                      <span>Proteína</span>
                      <span>42/60 g</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe7e3]">
                      <div className="h-full w-[70%] rounded-full bg-[#1b6759]" />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#f1f5f3] p-3.5">
                    <div className="flex items-center justify-between text-xs text-[#6d7c78]">
                      <span>Agua</span>
                      <span>1.2/1.8 L</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe7e3]">
                      <div className="h-full w-[66%] rounded-full bg-[#62a4b6]" />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="px-5 pt-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Registrar ahora</h2>
                <span className="text-xs font-medium text-[#6f7e7a]">Bitácora 0-5 meses</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map(({ label, detail, icon: Icon, color }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSheet(label)}
                    className="group flex min-h-[104px] flex-col items-start justify-between rounded-[20px] border border-[#e4eae7] bg-white p-3.5 text-left shadow-[0_4px_16px_rgba(26,55,49,0.04)] transition active:scale-[0.98]"
                  >
                    <div className={`grid size-9 place-items-center rounded-xl ${color}`}>
                      <Icon size={18} strokeWidth={2.2} />
                    </div>
                    <div className="mt-3 flex w-full items-end justify-between">
                      <div>
                        <p className="text-sm font-semibold">{label}</p>
                        <p className="mt-0.5 text-[11px] text-[#7b8885]">{detail}</p>
                      </div>
                      <Plus size={16} className="mb-1 text-[#98a4a1] transition group-hover:text-[#173f39]" />
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="px-5 pt-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[17px] font-semibold">Tu agenda</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('Bitácora')}
                  className="text-xs font-semibold text-[#287366]"
                >
                  Ver bitácora
                </button>
              </div>
              <div className="overflow-hidden rounded-[22px] border border-[#e3e9e6] bg-white">
                {agenda.map(({ time, title, detail, icon: Icon }, index) => (
                  <button
                    type="button"
                    key={time}
                    onClick={() => setSheet(title)}
                    className={`flex w-full items-center gap-3 p-4 text-left ${index !== agenda.length - 1 ? 'border-b border-[#edf1ef]' : ''}`}
                  >
                    <div className="w-10 text-xs font-semibold text-[#287366]">{time}</div>
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#eff5f2] text-[#416e65]">
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#7a8784]">{detail}</p>
                    </div>
                    <ChevronRight size={16} className="text-[#a6b0ad]" />
                  </button>
                ))}
              </div>
            </section>

            <section className="px-5 pb-28 pt-7">
              <button
                type="button"
                onClick={() => setActiveTab('Asistente')}
                className="relative w-full overflow-hidden rounded-[24px] bg-[#1d4c45] p-5 text-left text-white transition active:scale-[0.99]"
              >
                <div className="absolute -right-8 -top-10 size-28 rounded-full border-[20px] border-white/5" />
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#d7f06c] text-[#173f39]">
                    <Bot size={20} />
                  </div>
                  <div className="relative flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold">Asistente Nutri</h2>
                      {isUnlocked ? (
                        <ShieldCheck size={14} className="text-[#d7f06c]" />
                      ) : (
                        <LockKeyhole size={13} className="text-[#d7f06c]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#c4d6d1]">
                      {isUnlocked
                        ? 'Desbloqueado: consulta preparaciones limeñas, volúmenes seguros y pautas conductuales.'
                        : 'Se activará en el mes 5 para orientarte con preparaciones limeñas seguras.'}
                    </p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full bg-[#d7f06c] ${isUnlocked ? 'w-full' : 'w-[31%]'}`} />
                    </div>
                    <p className="mt-2 text-[10px] font-medium text-[#b9cdc7]">
                      {isUnlocked ? 'Toca para abrir el chat clínico' : `Faltan ${daysRemaining} días`}
                    </p>
                  </div>
                </div>
              </button>
            </section>
          </>
        )}

        {activeTab === 'Bitácora' && (
          <section className="-mt-14 space-y-4 px-4 pb-28">
            <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.12)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6a7b77]">Seguimiento diario</p>
              <h2 className="mt-1.5 text-xl font-semibold">Bitácora 0 a 5 meses</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6f7e7a]">
                Registra alimentos, hidratación, suplementos y síntomas postprandiales para prevenir complicaciones.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {quickActions.map(({ label, detail, icon: Icon, color }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSheet(label)}
                    className="flex items-center gap-2.5 rounded-2xl border border-[#e3e9e6] p-3 text-left"
                  >
                    <div className={`grid size-8 shrink-0 place-items-center rounded-xl ${color}`}>
                      <Icon size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">{label}</p>
                      <p className="text-[10px] text-[#7a8784]">{detail}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-[#e3e9e6] bg-white p-5">
              <h3 className="text-sm font-semibold">Pautas conductuales clave</h3>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#5c6b67]">
                <li className="rounded-xl bg-[#f3f7f5] p-3">Mastica lentamente cada bocado (20 a 30 segundos) y detén la ingesta ante saciedad temprana.</li>
                <li className="rounded-xl bg-[#f3f7f5] p-3">No bebas líquidos junto con las comidas; espera al menos 30 minutos según indicación nutricional.</li>
                <li className="rounded-xl bg-[#fff7e8] p-3 text-[#76532d]">Reporta de inmediato vómitos persistentes, dolor intenso o taquicardia postprandial.</li>
              </ul>
            </div>
          </section>
        )}

        {activeTab === 'Asistente' && (
          <section className="-mt-14 space-y-4 px-4 pb-28">
            <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.12)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-10 place-items-center rounded-2xl bg-[#173f39] text-[#d7f06c]">
                    <Bot size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold">Asistente Nutri LLM</h2>
                    <p className="text-[11px] text-[#6f7e7a]">Guías ASMBS · IFSO · MINSA · CENAN</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    isUnlocked ? 'bg-[#e6f4ed] text-[#146c5a]' : 'bg-[#fff1df] text-[#9b531b]'
                  }`}
                >
                  {isUnlocked ? 'Mes 5+ activo' : 'Bloqueado < Mes 5'}
                </span>
              </div>

              {!session?.authenticated ? (
                <div className="mt-5 rounded-2xl bg-[#f3f7f5] p-4">
                  <p className="text-xs font-semibold text-[#172926]">Inicia sesión para validar tu mes postoperatorio</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#657571]">
                    El asistente verifica tu fecha de cirugía en Payload y desbloquea las consultas a partir del mes 5.
                  </p>
                  <Link
                    href="/login"
                    className="mt-3.5 inline-flex items-center gap-2 rounded-xl bg-[#173f39] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <LogIn size={14} />
                    Ir a iniciar sesión
                  </Link>
                </div>
              ) : !isUnlocked ? (
                <div className="mt-5 rounded-2xl bg-[#fff7e8] p-4 text-[#76532d]">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <LockKeyhole size={15} />
                    Disponible al completar el mes 5 ({daysRemaining} días restantes)
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed">
                    Durante los meses 0 a 5, tu alimentación sigue estrictamente la progresión prescrita por tu cirujano y nutricionista asignado.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {samplePrompts.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => void sendMessage(item)}
                        disabled={sending}
                        className="rounded-full border border-[#dce5e2] bg-[#f7faf9] px-3 py-1.5 text-[11px] font-medium text-[#244e46] transition hover:border-[#2c7467] disabled:opacity-50"
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 max-h-[340px] space-y-3 overflow-y-auto pr-1">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'ml-8 bg-[#173f39] text-white'
                            : msg.tone === 'danger'
                              ? 'mr-4 border border-[#f2c6be] bg-[#fff2ef] text-[#7c2d21]'
                              : msg.tone === 'warning'
                                ? 'mr-4 border border-[#f2dec0] bg-[#fff8eb] text-[#6d491d]'
                                : 'mr-4 border border-[#e3eae7] bg-[#f7faf9] text-[#172926]'
                        }`}
                      >
                        {msg.badge && (
                          <span className="mb-1.5 inline-block rounded-md bg-black/5 px-2 py-0.5 text-[10px] font-semibold">
                            {msg.badge}
                          </span>
                        )}
                        <p>{msg.text}</p>
                        {msg.sources && msg.sources.length > 0 && (
                          <p className="mt-2 text-[10px] font-medium text-[#5c6e69]">
                            Fuentes: {msg.sources.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleChatSubmit} className="mt-4 flex items-center gap-2">
                    <input
                      value={prompt}
                      onChange={(event) => setPrompt(event.target.value)}
                      placeholder="Consulta una preparación limeña o volumen…"
                      className="flex-1 rounded-2xl border border-[#dce5e2] bg-[#f8faf9] px-3.5 py-3 text-xs outline-none focus:border-[#2c7467]"
                    />
                    <button
                      type="submit"
                      disabled={sending || !prompt.trim()}
                      aria-label="Enviar consulta"
                      className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#173f39] text-white disabled:opacity-50"
                    >
                      <Send size={16} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </section>
        )}

        {activeTab === 'Perfil' && (
          <section className="-mt-14 space-y-4 px-4 pb-28">
            <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.12)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6a7b77]">Ficha clínica</p>
              {session?.authenticated && session.user ? (
                <div className="mt-3 space-y-3">
                  <div>
                    <h2 className="text-xl font-semibold">{session.user.fullName}</h2>
                    <p className="text-xs text-[#6f7e7a]">{session.user.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-2xl bg-[#f2f6f4] p-3">
                      <span className="text-[10px] text-[#6f7e7a]">Técnica quirúrgica</span>
                      <p className="mt-1 font-semibold">
                        {session.user.surgeryTechnique === 'roux-en-y'
                          ? 'Bypass en Y de Roux'
                          : session.user.surgeryTechnique === 'gastric-sleeve'
                            ? 'Manga gástrica'
                            : 'Por asignar'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#f2f6f4] p-3">
                      <span className="text-[10px] text-[#6f7e7a]">Peso inicial</span>
                      <p className="mt-1 font-semibold">
                        {session.user.initialWeightKg ? `${session.user.initialWeightKg} kg` : 'Por registrar'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#dce5e2] px-4 py-2.5 text-xs font-semibold text-[#173f39]"
                  >
                    <LogOut size={14} />
                    Cerrar sesión
                  </button>
                </div>
              ) : (
                <div className="mt-3">
                  <h2 className="text-lg font-semibold">Accede a tu perfil clínico</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6f7e7a]">
                    Consulta tu técnica quirúrgica, progreso postoperatorio y acceso al asistente nutricional.
                  </p>
                  <Link
                    href="/login"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#173f39] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <LogIn size={14} />
                    Iniciar sesión o registrarme
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        <nav className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-[430px] -translate-x-1/2 items-center justify-around border-t border-[#e4e9e7] bg-white/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          {([
            { label: 'Inicio', icon: Home },
            { label: 'Bitácora', icon: NotebookPen },
            { label: 'Asistente', icon: Bot },
            { label: 'Perfil', icon: UserRound },
          ] as const).map(({ label, icon: Icon }) => {
            const active = activeTab === label
            return (
            <button
              type="button"
              key={label}
              onClick={() => setActiveTab(label)}
              className={`flex min-w-16 flex-col items-center gap-1 text-[10px] font-semibold ${active ? 'text-[#1c685a]' : 'text-[#8a9693]'}`}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 2} />
              {label}
            </button>
            )
          })}
        </nav>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#102c27]/45 px-3 backdrop-blur-[2px]">
          <button type="button" aria-label="Cerrar registro" onClick={closeSheet} className="absolute inset-0" />
          <div className="relative z-10 mb-2 w-full max-w-[410px] rounded-[28px] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#74827e]">Bitácora de hoy</p>
                <h2 className="mt-1 text-xl font-semibold">Registrar {sheet.toLowerCase()}</h2>
              </div>
              <button type="button" onClick={closeSheet} className="grid size-9 place-items-center rounded-full bg-[#eef2f0]">
                <X size={18} />
              </button>
            </div>

            {saved ? (
              <div className="py-10 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#e6f4ed] text-[#1b6a5b]">
                  <Sparkles size={24} />
                </div>
                <h3 className="mt-4 text-lg font-semibold">Registro guardado</h3>
                <p className="mt-1 text-sm text-[#74817e]">Tu equipo podrá verlo en tu evolución diaria.</p>
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#566460]">Detalle</span>
                    <input
                      className="mt-1.5 w-full rounded-2xl border border-[#dfe6e3] bg-[#f8faf9] px-4 py-3 text-sm outline-none transition focus:border-[#3f8175]"
                      placeholder={sheet === 'Agua' ? 'Ej. 250 ml' : 'Escribe aquí…'}
                    />
                  </label>
                  <div className="rounded-2xl bg-[#fff7e8] p-3 text-xs leading-relaxed text-[#76532d]">
                    Recuerda consumir porciones pequeñas, masticar lentamente y separar líquidos de las comidas.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSaved(true)}
                  className="mt-5 w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white"
                >
                  Guardar registro
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
