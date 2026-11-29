'use client'

import {
  AlertTriangle,
  Award,
  Bell,
  Bot,
  CalendarDays,
  Check,
  CircleAlert,
  Droplets,
  Flame,
  Footprints,
  Home,
  LockKeyhole,
  LogIn,
  LogOut,
  NotebookPen,
  Pill,
  Plus,
  Ruler,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  TrendingDown,
  UserRound,
  Utensils,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import MarkdownMessage from './MarkdownMessage'
import MascotCompanion from './MascotCompanion'

type TabKey = 'Inicio' | 'Bitácora' | 'Ejercicio' | 'Asistente' | 'Perfil'
type SheetKind = 'Alimentos' | 'Agua' | 'Suplementos' | 'Síntomas' | null

type PrescriptionSummary = {
  id: string
  title: string
  effectiveFrom: string
  dailyProteinGrams: number
  dailyWaterMl: number
  maxMealVolumeMl: number
  instructions: string
}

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
    heightCm: number | null
  } | null
  daysSinceSurgery: number | null
  monthsSinceSurgery: number
  weekNumber: number | null
  exerciseUnlocked: boolean
  phaseTitle: string
  phaseDescription: string
  daysRemainingForAssistant: number
  assistantUnlocked: boolean
  assignedProfessionalName: string | null
  prescription: PrescriptionSummary | null
}

type MealEntry = {
  id?: string
  type: 'desayuno' | 'media-mañana' | 'almuerzo' | 'media-tarde' | 'cena'
  food: string
  volumeMl: number | null
  proteinGrams: number
}

type DailyLogEntry = {
  id: string
  date: string
  dateKey: string
  weightKg: number | null
  waterMl: number
  proteinGrams: number
  exerciseCompleted?: boolean
  exerciseMinutes?: number
  supplements: string[]
  meals: MealEntry[]
  symptoms: {
    nausea: boolean
    vomiting: boolean
    diarrhea: boolean
    postprandialTachycardia: boolean
    heartRate: number | null
    notes: string
  }
}

type ClinicalAlert = {
  id: string
  severity: 'high' | 'medium'
  title: string
  detail: string
}

type ExerciseBadge = {
  id: string
  title: string
  subtitle: string
  requirementDays: number
  unlocked: boolean
}

type ExerciseStats = {
  exerciseUnlocked: boolean
  completedToday: boolean
  todayMinutes: number
  currentStreak: number
  bestStreak: number
  totalCompletedDays: number
  completedDateKeys: string[]
  badges: ExerciseBadge[]
}

type MascotState = {
  mood: 'celebrating' | 'happy' | 'encouraging' | 'resting'
  title: string
  message: string
  goalsCompleted: number
  goalsTotal: number
}

type BmiSummary = {
  heightCm: number | null
  initialWeightKg: number | null
  latestWeightKg: number | null
  initialBmi: number | null
  currentBmi: number | null
  category: { label: string; tone: 'info' | 'ok' | 'warn' | 'alert' } | null
  history: Array<{ dateKey: string; weightKg: number; bmi: number }>
}

type DailyLogsResponse = {
  todayKey: string
  todayLog: DailyLogEntry | null
  recentLogs: DailyLogEntry[]
  targets: {
    dailyProteinGrams: number
    dailyWaterMl: number
    maxMealVolumeMl: number
  }
  alerts: ClinicalAlert[]
  exerciseStats: ExerciseStats
  mascot: MascotState
  bmi: BmiSummary
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  badge?: string
  tone?: 'normal' | 'warning' | 'danger'
  sources?: string[]
  notice?: string
}

const MEAL_LABELS: Record<MealEntry['type'], string> = {
  desayuno: 'Desayuno',
  'media-mañana': 'Media mañana',
  almuerzo: 'Almuerzo',
  'media-tarde': 'Media tarde',
  cena: 'Cena',
}

const SUPPLEMENT_OPTIONS = [
  { value: 'multivitamínico', label: 'Multivitamínico bariátrico' },
  { value: 'calcio', label: 'Citrato de calcio + Vit D' },
  { value: 'hierro', label: 'Hierro (separado 2 h del calcio)' },
  { value: 'vitamina-b12', label: 'Vitamina B12' },
  { value: 'proteína', label: 'Módulo / batido proteico' },
] as const

const samplePrompts = [
  '¿Cómo adapto un puré limeño con pescado al almuerzo?',
  'Quiero servirme 240 ml de caldo con pollo',
  '¿Qué pastilla tomo para la acidez?',
  'Tengo taquicardia después de comer',
]

function getGreetingByHour(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Buenos días,'
  if (hour < 19) return 'Buenas tardes,'
  return 'Buenas noches,'
}

function WeightTrendChart({
  initialWeightKg,
  logs,
}: {
  initialWeightKg: number | null
  logs: DailyLogEntry[]
}) {
  const points = [...logs]
    .filter((item) => typeof item.weightKg === 'number')
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((item) => ({
      label: item.dateKey.slice(5),
      weight: item.weightKg as number,
    }))

  if (points.length === 0) {
    return (
      <div className="rounded-[24px] border border-[#dfe6e3] bg-white p-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#6a7b77]">
          <Scale size={14} />
          EVOLUCIÓN DE PESO
        </div>
        <p className="mt-3 text-xs text-[#6f7e7a]">
          Registra tu peso hoy en &ldquo;Síntomas y peso&rdquo; para visualizar tu curva de descenso.
        </p>
      </div>
    )
  }

  const latestWeight = points[points.length - 1].weight
  const delta = initialWeightKg ? Number((latestWeight - initialWeightKg).toFixed(1)) : null
  const values = points.map((p) => p.weight)
  const minW = Math.min(...values) - 1
  const maxW = Math.max(...values) + 1
  const span = Math.max(1, maxW - minW)

  const width = 320
  const height = 100
  const padX = 16
  const padY = 14

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2)
    const y = padY + ((maxW - p.weight) / span) * (height - padY * 2)
    return { ...p, x, y }
  })

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ')

  return (
    <div className="rounded-[24px] border border-[#dfe6e3] bg-white p-5 shadow-[0_6px_24px_rgba(23,63,57,0.04)]">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6a7b77]">
            <TrendingDown size={14} className="text-[#1b6759]" />
            Evolución de peso
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[#172926]">
              {latestWeight} kg
            </span>
            {delta !== null && (
              <span className="rounded-full bg-[#e7f5ee] px-2 py-0.5 text-[11px] font-semibold text-[#146c5a]">
                {delta > 0 ? `+${delta}` : delta} kg vs. inicial
              </span>
            )}
          </div>
        </div>
        {initialWeightKg && (
          <span className="text-[11px] text-[#6f7e7a]">Inicial: {initialWeightKg} kg</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-3 h-24 w-full overflow-visible"
        aria-label="Curva de peso"
      >
        <polyline
          fill="none"
          stroke="#1b6759"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="4" fill="#d7f06c" stroke="#173f39" strokeWidth="2" />
          </g>
        ))}
      </svg>

      <div className="mt-1 flex justify-between text-[10px] text-[#7a8784]">
        {coords.slice(-5).map((c) => (
          <span key={c.label}>
            {c.label} ({c.weight})
          </span>
        ))}
      </div>
    </div>
  )
}

function BmiTrendCard({
  bmi,
  quickHeightInput,
  onQuickHeightChange,
  onQuickHeightSubmit,
  savingQuickHeight,
}: {
  bmi: BmiSummary | null | undefined
  quickHeightInput: string
  onQuickHeightChange: (val: string) => void
  onQuickHeightSubmit: (e: FormEvent<HTMLFormElement>) => void
  savingQuickHeight: boolean
}) {
  if (!bmi || bmi.heightCm === null) {
    return (
      <div className="rounded-[24px] border border-[#dfe6e3] bg-white p-5 shadow-[0_6px_24px_rgba(23,63,57,0.04)]">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6a7b77]">
          <Ruler size={14} className="text-[#1b6759]" />
          Índice de Masa Corporal (IMC)
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#6f7e7a]">
          Ingresa tu altura en centímetros para calcular tu IMC actual y ver tu gráfico histórico.
        </p>
        <form onSubmit={onQuickHeightSubmit} className="mt-3 flex items-center gap-2">
          <input
            type="number"
            min={100}
            max={250}
            required
            value={quickHeightInput}
            onChange={(e) => onQuickHeightChange(e.target.value)}
            placeholder="Altura (cm) ej. 165"
            className="flex-1 rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs outline-none focus:border-[#2c7467]"
          />
          <button
            type="submit"
            disabled={savingQuickHeight}
            className="rounded-xl bg-[#173f39] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {savingQuickHeight ? 'Guardando…' : 'Calcular IMC'}
          </button>
        </form>
      </div>
    )
  }

  const points = bmi.history
  const toneStyles =
    bmi.category?.tone === 'ok'
      ? 'bg-[#e7f5ee] text-[#146c5a]'
      : bmi.category?.tone === 'warn'
        ? 'bg-[#fff3df] text-[#9b531b]'
        : bmi.category?.tone === 'alert'
          ? 'bg-[#fff0ed] text-[#a84638]'
          : 'bg-[#e7f2f7] text-[#27677f]'

  const values = points.map((p) => p.bmi)
  const minBmi = values.length > 0 ? Math.min(...values) - 1 : 18
  const maxBmi = values.length > 0 ? Math.max(...values) + 1 : 35
  const span = Math.max(1, maxBmi - minBmi)
  const width = 320
  const height = 96
  const padX = 16
  const padY = 14

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2)
    const y = padY + ((maxBmi - p.bmi) / span) * (height - padY * 2)
    return { ...p, label: p.dateKey.slice(5), x, y }
  })
  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ')

  return (
    <div className="rounded-[24px] border border-[#dfe6e3] bg-white p-5 shadow-[0_6px_24px_rgba(23,63,57,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6a7b77]">
            <Ruler size={14} className="text-[#27677f]" />
            Índice de Masa Corporal (IMC)
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[#172926]">
              {bmi.currentBmi ?? '—'}
            </span>
            {bmi.category && (
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneStyles}`}>
                {bmi.category.label}
              </span>
            )}
          </div>
        </div>
        <div className="text-right text-[11px] text-[#6f7e7a]">
          <p>Altura: {bmi.heightCm} cm</p>
          {bmi.initialBmi !== null && <p>IMC inicial: {bmi.initialBmi}</p>}
        </div>
      </div>

      {coords.length > 0 ? (
        <>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="mt-3 h-24 w-full overflow-visible"
            aria-label="Histórico de IMC"
          >
            <polyline
              fill="none"
              stroke="#27677f"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
            {coords.map((c) => (
              <circle
                key={c.dateKey}
                cx={c.x}
                cy={c.y}
                r="4"
                fill="#d7f06c"
                stroke="#27677f"
                strokeWidth="2"
              />
            ))}
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-[#7a8784]">
            {coords.slice(-5).map((c) => (
              <span key={c.dateKey}>
                {c.label} ({c.bmi})
              </span>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 text-xs text-[#6f7e7a]">
          Registra tu peso en &ldquo;Síntomas y peso&rdquo; para ver la curva histórica de IMC.
        </p>
      )}
    </div>
  )
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hola. Puedo orientarte sobre preparaciones limeñas adaptadas, control de volumen gástrico y hábitos postoperatorios con respaldo ASMBS, IFSO, MINSA y CENAN.',
  badge: 'RAG clínico activo',
}

export default function BariatricApp() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabKey>('Inicio')
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [showNotifications, setShowNotifications] = useState(false)
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [logsData, setLogsData] = useState<DailyLogsResponse | null>(null)

  const [mealType, setMealType] = useState<MealEntry['type']>('almuerzo')
  const [mealFood, setMealFood] = useState('')
  const [mealVolumeMl, setMealVolumeMl] = useState('120')
  const [mealProteinGrams, setMealProteinGrams] = useState('18')
  const [customWaterMl, setCustomWaterMl] = useState('200')

  const [nausea, setNausea] = useState(false)
  const [vomiting, setVomiting] = useState(false)
  const [diarrhea, setDiarrhea] = useState(false)
  const [tachycardia, setTachycardia] = useState(false)
  const [heartRate, setHeartRate] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [symptomNotes, setSymptomNotes] = useState('')

  const [savingLog, setSavingLog] = useState(false)
  const [sheetError, setSheetError] = useState<string | null>(null)
  const [sheetSuccess, setSheetSuccess] = useState<string | null>(null)

  const [profileName, setProfileName] = useState('')
  const [profileSurgeryDate, setProfileSurgeryDate] = useState('')
  const [profileTechnique, setProfileTechnique] = useState('')
  const [profileInitialWeight, setProfileInitialWeight] = useState('')
  const [profileHeightCm, setProfileHeightCm] = useState('')
  const [quickHeightInput, setQuickHeightInput] = useState('')
  const [savingQuickHeight, setSavingQuickHeight] = useState(false)
  const [exerciseMinutesInput, setExerciseMinutesInput] = useState('20')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  )

  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE])

  const loadAppData = useCallback(async () => {
    try {
      const sessionRes = await fetch('/api/app-session', { cache: 'no-store' })
      const sessionJson = (await sessionRes.json()) as SessionInfo
      setSession(sessionJson)

      if (sessionJson.authenticated && sessionJson.user) {
        if (sessionJson.user.role === 'professional') {
          router.replace('/profesional')
          return
        }

        setProfileName(sessionJson.user.fullName)
        setProfileSurgeryDate(
          sessionJson.user.surgeryDate ? sessionJson.user.surgeryDate.slice(0, 10) : '',
        )
        setProfileTechnique(sessionJson.user.surgeryTechnique ?? '')
        setProfileInitialWeight(
          sessionJson.user.initialWeightKg !== null
            ? String(sessionJson.user.initialWeightKg)
            : '',
        )
        setProfileHeightCm(
          sessionJson.user.heightCm !== null ? String(sessionJson.user.heightCm) : '',
        )
        if (sessionJson.user.heightCm !== null) {
          setQuickHeightInput(String(sessionJson.user.heightCm))
        }

        const [logsRes, assistantRes] = await Promise.all([
          fetch('/api/daily-logs', { cache: 'no-store' }),
          fetch('/api/assistant', { cache: 'no-store' }),
        ])
        if (logsRes.ok) {
          const logsJson = (await logsRes.json()) as DailyLogsResponse
          setLogsData(logsJson)
        }
        if (assistantRes.ok) {
          const assistantJson = (await assistantRes.json()) as { messages?: ChatMessage[] }
          if (Array.isArray(assistantJson.messages) && assistantJson.messages.length > 0) {
            setMessages([WELCOME_MESSAGE, ...assistantJson.messages])
          } else {
            setMessages([WELCOME_MESSAGE])
          }
        }
      } else {
        setLogsData(null)
      }
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    void loadAppData()
  }, [loadAppData])

  const openSheet = (target: Exclude<SheetKind, null>) => {
    setSheetError(null)
    setSheetSuccess(null)
    const current = logsData?.todayLog
    if (target === 'Síntomas') {
      setNausea(Boolean(current?.symptoms.nausea))
      setVomiting(Boolean(current?.symptoms.vomiting))
      setDiarrhea(Boolean(current?.symptoms.diarrhea))
      setTachycardia(Boolean(current?.symptoms.postprandialTachycardia))
      setHeartRate(
        current?.symptoms.heartRate !== null && current?.symptoms.heartRate !== undefined
          ? String(current.symptoms.heartRate)
          : '',
      )
      setWeightKg(
        current?.weightKg !== null && current?.weightKg !== undefined
          ? String(current.weightKg)
          : '',
      )
      setSymptomNotes(current?.symptoms.notes ?? '')
    }
    setSheet(target)
  }

  const closeSheet = () => {
    setSheet(null)
    setSheetError(null)
    setSheetSuccess(null)
  }

  const submitDailyLogAction = async (payloadBody: Record<string, unknown>, successText?: string) => {
    setSavingLog(true)
    setSheetError(null)
    setSheetSuccess(null)
    try {
      const response = await fetch('/api/daily-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBody),
      })
      const data = (await response.json()) as { error?: string }
      if (!response.ok) {
        setSheetError(data.error ?? 'No se pudo guardar el registro.')
        return false
      }
      await loadAppData()
      if (successText) setSheetSuccess(successText)
      return true
    } catch {
      setSheetError('Error de conexión al guardar en la bitácora.')
      return false
    } finally {
      setSavingLog(false)
    }
  }

  const handleMealSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const ok = await submitDailyLogAction(
      {
        action: 'add-meal',
        type: mealType,
        food: mealFood,
        volumeMl: mealVolumeMl ? Number(mealVolumeMl) : undefined,
        proteinGrams: mealProteinGrams ? Number(mealProteinGrams) : 0,
      },
      'Ingesta registrada en tu bitácora de hoy.',
    )
    if (ok) {
      setMealFood('')
    }
  }

  const handleDeleteMeal = async (mealIndex: number) => {
    await submitDailyLogAction({ action: 'delete-meal', mealIndex })
  }

  const handleAddWater = async (deltaMl: number) => {
    const label = deltaMl >= 0 ? `Se sumaron ${deltaMl} ml` : `Se restaron ${Math.abs(deltaMl)} ml`
    await submitDailyLogAction({ action: 'add-water', deltaMl }, `${label} de hidratación.`)
  }

  const handleSetWater = async (waterMl: number) => {
    await submitDailyLogAction(
      { action: 'add-water', waterMl },
      waterMl === 0
        ? 'Registro de agua de hoy reiniciado a 0 ml.'
        : `Hidratación de hoy ajustada a ${waterMl} ml.`,
    )
  }

  const handleToggleSupplement = async (supplement: string) => {
    await submitDailyLogAction({ action: 'toggle-supplement', supplement })
  }

  const handleSymptomsSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await submitDailyLogAction(
      {
        action: 'save-symptoms',
        nausea,
        vomiting,
        diarrhea,
        postprandialTachycardia: tachycardia,
        heartRate: heartRate ? Number(heartRate) : undefined,
        weightKg: weightKg ? Number(weightKg) : undefined,
        notes: symptomNotes,
      },
      'Síntomas y peso actualizados.',
    )
  }

  const handleToggleExercise = async (completed?: boolean) => {
    const mins = Number(exerciseMinutesInput)
    await submitDailyLogAction({
      action: 'toggle-exercise',
      completed,
      minutes: Number.isFinite(mins) && mins > 0 ? mins : 20,
    })
  }

  const handleQuickHeightSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = Number(quickHeightInput)
    if (!Number.isFinite(parsed) || parsed < 100 || parsed > 250) return
    setSavingQuickHeight(true)
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ heightCm: Math.round(parsed) }),
      })
      if (response.ok) {
        await loadAppData()
      }
    } finally {
      setSavingQuickHeight(false)
    }
  }

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSavingProfile(true)
    setProfileMessage(null)
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: profileName,
          surgeryDate: profileSurgeryDate || null,
          surgeryTechnique: profileTechnique || null,
          initialWeightKg: profileInitialWeight ? Number(profileInitialWeight) : null,
          heightCm: profileHeightCm ? Number(profileHeightCm) : null,
        }),
      })
      const data = (await response.json()) as { error?: string }
      if (!response.ok) {
        setProfileMessage({ type: 'err', text: data.error ?? 'No se pudo actualizar el perfil.' })
        return
      }
      await loadAppData()
      setProfileMessage({ type: 'ok', text: 'Ficha clínica actualizada correctamente.' })
    } catch {
      setProfileMessage({ type: 'err', text: 'Error de red al guardar los cambios.' })
    } finally {
      setSavingProfile(false)
    }
  }

  const sendMessage = async (customText?: string) => {
    const text = (customText ?? prompt).trim()
    if (!text || sending) return
    setPrompt('')
    setSending(true)

    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: 'user', text },
    ])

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
        llmMode?: string
        model?: string
        providerNotice?: string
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
            ? 'Guardrail: riesgo de sobrellenado'
            : data.llmMode === 'groq'
              ? `Groq · ${data.model ?? 'Llama 3.3'}`
              : data.llmMode === 'openrouter'
                ? `OpenRouter · ${data.model ?? 'RAG clínico'}`
                : 'RAG clínico local (ASMBS/IFSO/MINSA/CENAN)'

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
          notice: data.providerNotice,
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

  const handleClearChat = async () => {
    await fetch('/api/assistant', { method: 'DELETE' })
    setMessages([WELCOME_MESSAGE])
  }

  const handleLogout = async () => {
    await fetch('/api/app-logout', { method: 'POST' })
    setSession({
      authenticated: false,
      user: null,
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      weekNumber: null,
      phaseTitle: 'Sin sesión activa',
      phaseDescription: '',
      daysRemainingForAssistant: 153,
      assistantUnlocked: false,
      exerciseUnlocked: false,
      assignedProfessionalName: null,
      prescription: null,
    })
    setLogsData(null)
    setActiveTab('Inicio')
  }

  const isAuthenticated = Boolean(session?.authenticated && session.user)
  const firstName = session?.user?.fullName.split(' ')[0] ?? 'Invitado'
  const dayBadge =
    session?.daysSinceSurgery !== null && session?.daysSinceSurgery !== undefined
      ? `Día ${session.daysSinceSurgery}`
      : isAuthenticated
        ? 'Sin fecha'
        : 'Demo clínica'
  const daysRemaining = session?.daysRemainingForAssistant ?? 153
  const isUnlocked = Boolean(session?.assistantUnlocked)

  const todayLog = logsData?.todayLog ?? null
  const targets = logsData?.targets ?? {
    dailyProteinGrams: 60,
    dailyWaterMl: 1800,
    maxMealVolumeMl: 150,
  }
  const proteinActual = todayLog?.proteinGrams ?? 0
  const waterActual = todayLog?.waterMl ?? 0
  const proteinPct = Math.min(100, Math.round((proteinActual / targets.dailyProteinGrams) * 100))
  const waterPct = Math.min(100, Math.round((waterActual / targets.dailyWaterMl) * 100))
  const overallPct = isAuthenticated ? Math.round((proteinPct + waterPct) / 2) : 0
  const ringCircumference = 188.5
  const ringOffset = ringCircumference * (1 - overallPct / 100)

  const alerts = logsData?.alerts ?? []
  const mealsCount = todayLog?.meals.length ?? 0
  const supplementsCount = todayLog?.supplements.length ?? 0

  const quickActions = [
    {
      label: 'Alimentos' as const,
      detail: mealsCount === 1 ? '1 ingesta hoy' : `${mealsCount} ingestas hoy`,
      icon: Utensils,
      color: 'bg-[#e7f5ee] text-[#146c5a]',
    },
    {
      label: 'Agua' as const,
      detail: `${(waterActual / 1000).toFixed(2)} L hoy`,
      icon: Droplets,
      color: 'bg-[#e7f2f7] text-[#27677f]',
    },
    {
      label: 'Suplementos' as const,
      detail: `${supplementsCount} de 5 tomados`,
      icon: Pill,
      color: 'bg-[#fff1df] text-[#b15f22]',
    },
    {
      label: 'Síntomas' as const,
      detail:
        alerts.length > 0
          ? `${alerts.length} alerta${alerts.length > 1 ? 's' : ''}`
          : todayLog?.weightKg
            ? `${todayLog.weightKg} kg hoy`
            : 'Sin alertas',
      icon: CircleAlert,
      color: alerts.length > 0 ? 'bg-[#fff0ed] text-[#a84638]' : 'bg-[#f0ebf8] text-[#7453a6]',
    },
  ]

  const navItems = [
    { label: 'Inicio' as const, icon: Home },
    { label: 'Bitácora' as const, icon: NotebookPen },
    { label: 'Ejercicio' as const, icon: Footprints },
    { label: 'Asistente' as const, icon: Bot },
    { label: 'Perfil' as const, icon: UserRound },
  ]

  const volumeNum = Number(mealVolumeMl)
  const overMaxVolume = Number.isFinite(volumeNum) && volumeNum > targets.maxMealVolumeMl

  return (
    <div className="min-h-screen bg-[#f3f6f5] text-[#172926] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between lg:bg-[#173f39] lg:p-6 lg:text-white">
        <div>
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-[#d7f06c] text-[#173f39]">
              <Sparkles size={19} strokeWidth={2.4} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b9d0ca]">
                Asclepius
              </p>
              <p className="text-base font-semibold leading-none">Bariatric Care</p>
            </div>
          </div>

          <div className="mt-7 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-[#b9d0ca]">{getGreetingByHour()}</p>
            <p className="mt-0.5 text-lg font-semibold">
              {isAuthenticated ? session?.user?.fullName : 'Modo visitante'}
            </p>
            <div className="mt-2 inline-flex items-center rounded-full border border-[#d7f06c]/25 bg-[#d7f06c]/10 px-2.5 py-1 text-[11px] font-semibold text-[#e2f88b]">
              {dayBadge}
            </div>
          </div>

          <nav className="mt-6 space-y-1.5">
            {navItems.map(({ label, icon: Icon }) => {
              const active = activeTab === label
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setActiveTab(label)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                    active
                      ? 'bg-[#d7f06c] font-semibold text-[#173f39]'
                      : 'text-[#cde0db] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={18} />
                  {label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-5 text-xs">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[#cde0db] transition hover:bg-white/10 hover:text-white"
            >
              <LogOut size={16} />
              Cerrar sesión
            </button>
          ) : (
            <>
              <Link
                href="/login"
                className="flex w-full items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2.5 font-semibold text-white hover:bg-white/15"
              >
                <LogIn size={16} />
                Ingresar o registrarse
              </Link>
              <Link
                href="/profesional"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[#b9d0ca] hover:text-white"
              >
                <Stethoscope size={16} />
                Panel profesional
              </Link>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 pb-24 lg:pb-10">
        {/* Mobile Header */}
        <header className="bg-[#173f39] px-4 pb-4 pt-4 text-white lg:hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 place-items-center rounded-xl bg-[#d7f06c] text-[#173f39]">
                <Sparkles size={17} strokeWidth={2.4} />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b9d0ca]">
                  Asclepius
                </p>
                <p className="text-[14px] font-semibold leading-none">Bariatric Care</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                aria-label="Cuenta clínica"
                className="grid size-9 place-items-center rounded-full border border-white/15 bg-white/10 transition hover:bg-white/15"
              >
                <UserRound size={17} />
              </Link>
              <Link
                href="/profesional"
                aria-label="Vista profesional"
                className="grid size-9 place-items-center rounded-full border border-white/15 bg-white/10 transition hover:bg-white/15"
              >
                <Stethoscope size={17} />
              </Link>
              <button
                type="button"
                aria-label="Notificaciones"
                onClick={() => setShowNotifications((prev) => !prev)}
                className="relative grid size-9 place-items-center rounded-full border border-white/15 bg-white/10 transition hover:bg-white/15"
              >
                <Bell size={17} />
                {(alerts.length > 0 || (isAuthenticated && waterActual < targets.dailyWaterMl)) && (
                  <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-[#173f39] bg-[#f5a45d]" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#b9d0ca]">{getGreetingByHour()}</p>
              <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.03em]">{firstName}</h1>
            </div>
            <div className="rounded-full border border-[#d7f06c]/25 bg-[#d7f06c]/10 px-3 py-1 text-xs font-semibold text-[#e2f88b]">
              {dayBadge}
            </div>
          </div>
        </header>

        {/* Desktop Top Bar */}
        <div className="hidden border-b border-[#e2e8e5] bg-white px-8 py-4 lg:flex lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#172926]">{activeTab}</h1>
            <p className="text-xs text-[#6f7e7a]">
              {session?.phaseTitle ?? 'Seguimiento nutricional post-cirugía bariátrica'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowNotifications((prev) => !prev)}
              className="relative flex items-center gap-2 rounded-xl border border-[#dce4e1] bg-[#f8faf9] px-3.5 py-2 text-xs font-semibold text-[#173f39] hover:border-[#173f39]"
            >
              <Bell size={15} />
              Recordatorios
              {(alerts.length > 0 || (isAuthenticated && waterActual < targets.dailyWaterMl)) && (
                <span className="size-2 rounded-full bg-[#f5a45d]" />
              )}
            </button>
          </div>
        </div>

        {/* Notifications Panel */}
        {showNotifications && (
          <div className="mx-4 mt-3 rounded-2xl border border-[#dce5e2] bg-white p-4 text-xs shadow-lg lg:mx-8">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#173f39]">Recordatorios y alertas clínicas</span>
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                className="text-[#74827e] hover:text-[#172926]"
              >
                <X size={15} />
              </button>
            </div>
            {!isAuthenticated ? (
              <p className="mt-2 text-[#6f7e7a]">
                Inicia sesión para recibir alertas de hidratación, suplementos y síntomas.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {alerts.map((alert) => (
                  <li key={alert.id} className="rounded-xl bg-[#fff0ed] px-3 py-2 text-[#a84638]">
                    <span className="block font-semibold">{alert.title}</span>
                    <span className="text-[11px]">{alert.detail}</span>
                  </li>
                ))}
                {waterActual < targets.dailyWaterMl && (
                  <li className="rounded-xl bg-[#f1f6f8] px-3 py-2 text-[#27677f]">
                    Te faltan {targets.dailyWaterMl - waterActual} ml para completar tu meta de agua hoy.
                  </li>
                )}
                {supplementsCount < 3 && (
                  <li className="rounded-xl bg-[#fff8eb] px-3 py-2 text-[#9b531b]">
                    Recuerda registrar tus suplementos diarios (calcio separado 2 h del hierro).
                  </li>
                )}
                {session?.exerciseUnlocked && !logsData?.exerciseStats?.completedToday && (
                  <li className="rounded-xl bg-[#eef7f4] px-3 py-2 text-[#173f39]">
                    Día {session.daysSinceSurgery} post-op: recuerda realizar tu caminata de 20 min hoy.
                  </li>
                )}
                {alerts.length === 0 && waterActual >= targets.dailyWaterMl && supplementsCount >= 3 && (
                  <li className="rounded-xl bg-[#e7f5ee] px-3 py-2 text-[#146c5a]">
                    ¡Excelente adherencia hoy! No tienes alertas clínicas activas.
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        <div className="w-full px-4 lg:px-8 lg:pt-7">
          {activeTab === 'Inicio' && (
            <div className="mt-5 space-y-6 lg:mt-0">
              {!loading && !isAuthenticated ? (
                <div className="rounded-[28px] bg-white p-6 shadow-[0_12px_40px_rgba(27,63,57,0.1)] lg:p-8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#6a7b77]">
                    <CalendarDays size={14} />
                    ACOMPAÑAMIENTO POSTOPERATORIO
                  </div>
                  <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em]">
                    Inicia sesión para ver tu evolución real
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#6f7e7a]">
                    Registra tus comidas, hidratación, suplementos, peso y síntomas en SQLite, y
                    consulta tu pauta nutricional personalizada o el Asistente Nutri con IA.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#173f39] px-5 py-3 text-xs font-semibold text-white"
                    >
                      <LogIn size={15} />
                      Ingresar o probar perfiles demo
                    </Link>
                    <Link
                      href="/profesional"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#dce4e1] bg-white px-5 py-3 text-xs font-semibold text-[#173f39]"
                    >
                      <Stethoscope size={15} />
                      Acceso profesionales
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                  {/* Left Column */}
                  <div className="space-y-6">
                    {logsData?.mascot && (
                      <MascotCompanion
                        mood={logsData.mascot.mood}
                        title={logsData.mascot.title}
                        message={logsData.mascot.message}
                        proteinDone={proteinActual >= targets.dailyProteinGrams}
                        waterDone={waterActual >= targets.dailyWaterMl}
                        exerciseUnlocked={Boolean(session?.exerciseUnlocked)}
                        exerciseDone={Boolean(logsData.exerciseStats?.completedToday)}
                      />
                    )}

                    {session?.exerciseUnlocked && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#cfe3db] bg-[#eef7f4] px-4 py-3.5 text-xs">
                        <div className="flex items-center gap-3">
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#173f39] text-[#d7f06c]">
                            <Footprints size={17} />
                          </div>
                          <div>
                            <p className="font-semibold text-[#173f39]">
                              {logsData?.exerciseStats?.completedToday
                                ? `¡Caminata completada hoy (${logsData.exerciseStats.todayMinutes} min)!`
                                : 'Recordatorio: 20 min de caminata hoy'}
                            </p>
                            <p className="text-[11px] text-[#45675f]">
                              Racha actual: {logsData?.exerciseStats?.currentStreak ?? 0} día(s)
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={savingLog}
                          onClick={() => void handleToggleExercise()}
                          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                            logsData?.exerciseStats?.completedToday
                              ? 'border border-[#173f39]/25 bg-white text-[#173f39]'
                              : 'bg-[#173f39] text-white'
                          }`}
                        >
                          {logsData?.exerciseStats?.completedToday ? 'Desmarcar' : 'Completar 20 min'}
                        </button>
                      </div>
                    )}

                    <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.08)] sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#6a7b77]">
                            <CalendarDays size={14} />
                            FASE DE RECUPERACIÓN
                          </div>
                          <h2 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em]">
                            {session?.phaseTitle ?? 'Cargando fase…'}
                          </h2>
                          <p className="mt-1 text-xs text-[#6f7e7a]">
                            {session?.weekNumber
                              ? `Semana ${session.weekNumber} · Mes ${session.monthsSinceSurgery}`
                              : session?.phaseDescription}
                          </p>
                        </div>
                        <div className="relative grid size-[72px] shrink-0 place-items-center">
                          <svg className="-rotate-90" height="72" viewBox="0 0 72 72" width="72" aria-hidden="true">
                            <circle cx="36" cy="36" r="30" fill="none" stroke="#edf1ef" strokeWidth="7" />
                            <circle
                              cx="36"
                              cy="36"
                              r="30"
                              fill="none"
                              stroke="#d7f06c"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringOffset}
                              strokeLinecap="round"
                              strokeWidth="7"
                            />
                          </svg>
                          <span className="absolute text-sm font-bold text-[#173f39]">{overallPct}%</span>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-[#f1f5f3] p-3.5">
                          <div className="flex items-center justify-between text-xs text-[#6d7c78]">
                            <span>Proteína</span>
                            <span className="font-semibold text-[#172926]">
                              {proteinActual}/{targets.dailyProteinGrams} g
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe7e3]">
                            <div
                              className="h-full rounded-full bg-[#1b6759] transition-all"
                              style={{ width: `${proteinPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="rounded-2xl bg-[#f1f5f3] p-3.5">
                          <div className="flex items-center justify-between text-xs text-[#6d7c78]">
                            <span>Agua</span>
                            <span className="font-semibold text-[#172926]">
                              {(waterActual / 1000).toFixed(1)}/{(targets.dailyWaterMl / 1000).toFixed(1)} L
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe7e3]">
                            <div
                              className="h-full rounded-full bg-[#62a4b6] transition-all"
                              style={{ width: `${waterPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {session?.prescription && (
                        <div className="mt-4 rounded-2xl border border-[#e3eae7] bg-[#f8fbf9] p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#173f39]">{session.prescription.title}</span>
                            <span className="shrink-0 rounded-full bg-[#e7f5ee] px-2.5 py-0.5 text-[10px] font-semibold text-[#146c5a]">
                              Máx. {session.prescription.maxMealVolumeMl} ml/toma
                            </span>
                          </div>
                          {session.prescription.instructions && (
                            <p className="mt-1.5 leading-relaxed text-[#5c6b67]">
                              {session.prescription.instructions}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Registrar hoy</h2>
                        <span className="text-xs font-medium text-[#6f7e7a]">
                          {logsData?.todayKey ?? 'Hoy'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {quickActions.map(({ label, detail, icon: Icon, color }) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => openSheet(label)}
                            className="group flex min-h-[104px] flex-col items-start justify-between rounded-[20px] border border-[#e4eae7] bg-white p-3.5 text-left shadow-[0_4px_16px_rgba(26,55,49,0.04)] transition hover:border-[#2c7467] active:scale-[0.98]"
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
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-6">
                    {alerts.length > 0 && (
                      <div className="rounded-[22px] border border-[#f2c6be] bg-[#fff4f1] p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#a84638]">
                          <AlertTriangle size={15} />
                          Alertas clínicas activas hoy
                        </div>
                        <ul className="mt-2 space-y-1.5 text-xs text-[#7c2d21]">
                          {alerts.map((alert) => (
                            <li key={alert.id}>
                              <span className="font-semibold">{alert.title}:</span> {alert.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <BmiTrendCard
                      bmi={logsData?.bmi}
                      quickHeightInput={quickHeightInput}
                      onQuickHeightChange={setQuickHeightInput}
                      onQuickHeightSubmit={handleQuickHeightSave}
                      savingQuickHeight={savingQuickHeight}
                    />

                    <WeightTrendChart
                      initialWeightKg={session?.user?.initialWeightKg ?? null}
                      logs={logsData?.recentLogs ?? []}
                    />

                    <button
                      type="button"
                      onClick={() => setActiveTab('Asistente')}
                      className="relative w-full overflow-hidden rounded-[24px] bg-[#1d4c45] p-5 text-left text-white transition hover:bg-[#173f39] active:scale-[0.99]"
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
                              : 'Se activará al cumplir el mes 5 para orientarte con preparaciones limeñas seguras.'}
                          </p>
                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#d7f06c] transition-all"
                              style={{
                                width: isUnlocked
                                  ? '100%'
                                  : `${Math.min(95, Math.max(8, Math.round(((session?.daysSinceSurgery ?? 0) / 153) * 100)))}%`,
                              }}
                            />
                          </div>
                          <p className="mt-2 text-[10px] font-medium text-[#b9cdc7]">
                            {isUnlocked
                              ? 'Toca para abrir el chat clínico'
                              : `Faltan ${daysRemaining} días para el mes 5`}
                          </p>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'Bitácora' && (
            <div className="mt-5 grid gap-6 lg:mt-0 lg:grid-cols-[1.2fr_1fr]">
              <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.08)] sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6a7b77]">
                      Seguimiento diario
                    </p>
                    <h2 className="mt-1 text-xl font-semibold">Bitácora de hoy</h2>
                  </div>
                  {todayLog?.weightKg && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eef4f1] px-3 py-1 text-xs font-semibold text-[#173f39]">
                      <Scale size={13} />
                      {todayLog.weightKg} kg
                    </span>
                  )}
                </div>

                {!isAuthenticated ? (
                  <div className="mt-4 rounded-2xl bg-[#f3f7f5] p-4">
                    <p className="text-xs font-semibold">Inicia sesión para registrar tu bitácora</p>
                    <Link
                      href="/login"
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#173f39] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <LogIn size={14} />
                      Iniciar sesión
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      {quickActions.map(({ label, detail, icon: Icon, color }) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => openSheet(label)}
                          className="flex items-center gap-2.5 rounded-2xl border border-[#e3e9e6] p-3 text-left transition hover:border-[#2c7467]"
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

                    <div className="mt-5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6a7b77]">
                        Hidratación de hoy
                      </h3>
                      <div className="mt-2 mb-4 flex items-center justify-between rounded-2xl border border-[#e6ece9] bg-[#f7fbfd] px-3.5 py-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-[#173f39]">
                            {waterActual} / {targets.dailyWaterMl} ml
                          </p>
                          <p className="text-[10px] text-[#27677f]">
                            Puedes corregir o reiniciar si te equivocaste
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingLog || waterActual === 0}
                            onClick={() => void handleAddWater(-150)}
                            className="rounded-lg border border-[#d6e3e8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#27677f] disabled:opacity-40"
                          >
                            -150 ml
                          </button>
                          <button
                            type="button"
                            disabled={savingLog || waterActual === 0}
                            onClick={() => void handleSetWater(0)}
                            aria-label="Reiniciar agua de hoy"
                            className="grid size-8 place-items-center rounded-lg text-[#8d9a96] hover:bg-[#fff0ed] hover:text-[#a84638] disabled:opacity-40"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6a7b77]">
                        Ingestas registradas hoy ({mealsCount})
                      </h3>
                      {mealsCount === 0 ? (
                        <p className="mt-2 rounded-2xl bg-[#f5f8f6] p-3 text-xs text-[#6f7e7a]">
                          Aún no registras comidas hoy. Toca &ldquo;Alimentos&rdquo; para agregar la primera.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {todayLog?.meals.map((meal, index) => (
                            <li
                              key={`${meal.type}-${index}`}
                              className="flex items-center justify-between gap-2 rounded-2xl border border-[#e6ece9] bg-[#fafcfb] px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="text-[10px] font-semibold uppercase text-[#287366]">
                                  {MEAL_LABELS[meal.type]}
                                </span>
                                <p className="truncate font-semibold text-[#172926]">{meal.food}</p>
                                <p className="text-[10px] text-[#6f7e7a]">
                                  {meal.proteinGrams} g proteína
                                  {meal.volumeMl ? ` · ${meal.volumeMl} ml` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleDeleteMeal(index)}
                                disabled={savingLog}
                                aria-label="Eliminar ingesta"
                                className="grid size-8 shrink-0 place-items-center rounded-xl text-[#8d9a96] hover:bg-[#fff0ed] hover:text-[#a84638]"
                              >
                                <Trash2 size={14} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                )}
              </div>

              {isAuthenticated && (
                <div className="rounded-[24px] border border-[#e3e9e6] bg-white p-5 sm:p-6">
                  <h3 className="text-sm font-semibold">Historial reciente</h3>
                  {!logsData?.recentLogs || logsData.recentLogs.length === 0 ? (
                    <p className="mt-2 text-xs text-[#6f7e7a]">No hay bitácoras previas registradas.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {logsData.recentLogs.map((item) => {
                        const hasSymptom =
                          item.symptoms.nausea ||
                          item.symptoms.vomiting ||
                          item.symptoms.diarrhea ||
                          item.symptoms.postprandialTachycardia
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded-2xl bg-[#f5f8f6] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#172926]">{item.dateKey}</p>
                              <p className="text-[10px] text-[#6f7e7a]">
                                {item.meals.length} comidas · {item.supplements.length} suplementos
                                {item.weightKg ? ` · ${item.weightKg} kg` : ''}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-[#1b6759]">{item.proteinGrams} g prot</p>
                              <p className="text-[10px] text-[#27677f]">{item.waterMl} ml agua</p>
                              {hasSymptom && (
                                <span className="mt-0.5 inline-block rounded bg-[#fff0ed] px-1.5 py-0.5 text-[9px] font-semibold text-[#a84638]">
                                  Con síntomas
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'Ejercicio' && (
            <div className="mt-5 grid gap-6 lg:mt-0 lg:grid-cols-[1.15fr_1fr]">
              <div className="space-y-6">
                <div className="rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.08)] sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6a7b77]">
                        Actividad física postoperatoria
                      </p>
                      <h2 className="mt-1 text-xl font-semibold">Caminata diaria (20 min)</h2>
                    </div>
                    <div className="grid size-11 place-items-center rounded-2xl bg-[#e7f5ee] text-[#146c5a]">
                      <Footprints size={20} />
                    </div>
                  </div>

                  {!isAuthenticated ? (
                    <div className="mt-4 rounded-2xl bg-[#f3f7f5] p-4">
                      <p className="text-xs font-semibold">Inicia sesión para registrar tus caminatas</p>
                      <Link
                        href="/login"
                        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#173f39] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <LogIn size={14} />
                        Iniciar sesión
                      </Link>
                    </div>
                  ) : !session?.exerciseUnlocked ? (
                    <div className="mt-4 rounded-2xl bg-[#fff7e8] p-4 text-xs text-[#76532d]">
                      <p className="font-semibold">Disponible a partir del día 8 postoperatorio</p>
                      <p className="mt-1 leading-relaxed">
                        {session?.daysSinceSurgery !== null && session?.daysSinceSurgery !== undefined
                          ? `Estás en el día ${session.daysSinceSurgery}. Te faltan ${Math.max(1, 8 - session.daysSinceSurgery)} día(s) para iniciar tu rutina de 20 min de caminata diaria.`
                          : 'Configura tu fecha de cirugía en tu Perfil para habilitar el seguimiento de ejercicio.'}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      <div className="rounded-2xl border border-[#cfe3db] bg-[#f4faf7] p-4 text-xs text-[#173f39]">
                        Meta diaria desde el día 8: realiza al menos <strong>20 minutos</strong> de caminata suave continua.
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="flex items-center gap-2 rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs">
                          <span className="font-semibold text-[#55635f]">Minutos:</span>
                          <input
                            type="number"
                            min={5}
                            max={180}
                            value={exerciseMinutesInput}
                            onChange={(e) => setExerciseMinutesInput(e.target.value)}
                            className="w-16 bg-transparent font-semibold text-[#173f39] outline-none"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={savingLog}
                          onClick={() =>
                            void handleToggleExercise(!logsData?.exerciseStats?.completedToday)
                          }
                          className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 ${
                            logsData?.exerciseStats?.completedToday
                              ? 'border border-[#1b6759] bg-[#e7f5ee] text-[#146c5a]'
                              : 'bg-[#173f39] text-white'
                          }`}
                        >
                          {logsData?.exerciseStats?.completedToday
                            ? `✓ Completado hoy (${logsData.exerciseStats.todayMinutes} min) · Toca para desmarcar`
                            : 'Registrar caminata de hoy'}
                        </button>
                      </div>

                      {/* Mini Calendario 28 días */}
                      <div>
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#172926]">
                            Mini calendario (últimos 28 días)
                          </span>
                          <span className="text-[11px] text-[#6f7e7a]">
                            {logsData?.exerciseStats?.totalCompletedDays ?? 0} días completados
                          </span>
                        </div>
                        <div className="grid grid-cols-7 gap-2">
                          {Array.from({ length: 28 }, (_, idx) => {
                            const offset = 27 - idx
                            const baseKey = logsData?.todayKey ?? new Date().toISOString().slice(0, 10)
                            const [y, m, d] = baseKey.split('-').map(Number)
                            const cellDate = new Date(Date.UTC(y, m - 1, d - offset, 12, 0, 0))
                            const cellKey = cellDate.toISOString().slice(0, 10)
                            const dayNum = cellDate.getUTCDate()
                            const done = logsData?.exerciseStats?.completedDateKeys.includes(cellKey)
                            const isToday = cellKey === baseKey
                            return (
                              <div
                                key={cellKey}
                                title={`${cellKey}${done ? ' · Caminata completada' : ''}`}
                                className={`flex aspect-square flex-col items-center justify-center rounded-xl border text-[11px] font-semibold transition ${
                                  done
                                    ? 'border-[#1b6759] bg-[#1b6759] text-[#d7f06c]'
                                    : isToday
                                      ? 'border-[#173f39] bg-[#eef4f1] text-[#173f39]'
                                      : 'border-[#e6ece9] bg-[#fafcfb] text-[#8a9693]'
                                }`}
                              >
                                <span>{dayNum}</span>
                                {done && <Check size={10} strokeWidth={3} />}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="rounded-[28px] bg-[#173f39] p-5 text-white sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7cbc5]">
                        Constancia y rachas
                      </p>
                      <h3 className="mt-1 text-2xl font-semibold">
                        {logsData?.exerciseStats?.currentStreak ?? 0} días seguidos
                      </h3>
                    </div>
                    <div className="grid size-12 place-items-center rounded-2xl bg-[#d7f06c] text-[#173f39]">
                      <Flame size={24} />
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#c4d6d1]">
                    Mejor racha alcanzada: <strong>{logsData?.exerciseStats?.bestStreak ?? 0} días</strong>
                  </p>
                </div>

                <div className="rounded-[28px] border border-[#dfe6e3] bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-2">
                    <Award size={18} className="text-[#1b6759]" />
                    <h3 className="text-base font-semibold">Insignias de logro</h3>
                  </div>
                  <p className="mt-1 text-xs text-[#6f7e7a]">
                    Mantén tu racha durante varias semanas seguidas para desbloquear medallas.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(logsData?.exerciseStats?.badges ?? []).map((badge) => (
                      <div
                        key={badge.id}
                        className={`rounded-2xl border p-3.5 text-xs transition ${
                          badge.unlocked
                            ? 'border-[#1b6759] bg-[#eef7f4] text-[#173f39]'
                            : 'border-[#e6ece9] bg-[#f9fbfa] text-[#8a9693]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{badge.title}</span>
                          {badge.unlocked ? (
                            <Award size={16} className="text-[#1b6759]" />
                          ) : (
                            <LockKeyhole size={14} />
                          )}
                        </div>
                        <p className="mt-1 text-[11px]">{badge.subtitle}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Asistente' && (
            <div className="mt-5 lg:mt-0">
              <div className="w-full rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.08)] sm:p-6">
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
                  <div className="flex items-center gap-2">
                    {isUnlocked && messages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleClearChat()}
                        className="rounded-full border border-[#dce5e2] px-2.5 py-1 text-[10px] font-semibold text-[#5f6e6a] hover:border-[#a84638] hover:text-[#a84638]"
                      >
                        Limpiar chat
                      </button>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        isUnlocked ? 'bg-[#e6f4ed] text-[#146c5a]' : 'bg-[#fff1df] text-[#9b531b]'
                      }`}
                    >
                      {isUnlocked ? 'Mes 5+ activo' : 'Bloqueado < Mes 5'}
                    </span>
                  </div>
                </div>

                {!isAuthenticated ? (
                  <div className="mt-5 rounded-2xl bg-[#f3f7f5] p-4">
                    <p className="text-xs font-semibold text-[#172926]">
                      Inicia sesión para validar tu mes postoperatorio
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#657571]">
                      El asistente verifica tu fecha de cirugía y desbloquea las consultas a partir del mes 5.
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
                      Durante los meses 0 a 5, tu alimentación sigue estrictamente la progresión
                      prescrita por tu cirujano y nutricionista asignado.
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
                          className="rounded-full border border-[#dce5e2] bg-[#f7faf9] px-3 py-1.5 text-left text-[11px] font-medium text-[#244e46] transition hover:border-[#2c7467] disabled:opacity-50"
                        >
                          {item}
                        </button>
                      ))}
                    </div>

                    <div className="mt-4 max-h-[380px] space-y-3 overflow-y-auto pr-1">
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
                          {msg.role === 'assistant' ? (
                            <MarkdownMessage content={msg.text} />
                          ) : (
                            <p className="whitespace-pre-line">{msg.text}</p>
                          )}
                          {msg.notice && (
                            <p className="mt-1.5 text-[10px] italic text-[#7a8784]">{msg.notice}</p>
                          )}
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
            </div>
          )}

          {activeTab === 'Perfil' && (
            <div className="mt-5 lg:mt-0">
              <div className="w-full rounded-[28px] bg-white p-5 shadow-[0_12px_40px_rgba(27,63,57,0.08)] sm:p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6a7b77]">
                  Ficha clínica
                </p>
                {isAuthenticated && session?.user ? (
                  <form onSubmit={handleProfileSave} className="mt-3 space-y-3.5">
                    <div>
                      <h2 className="text-xl font-semibold">{session.user.fullName}</h2>
                      <p className="text-xs text-[#6f7e7a]">{session.user.email}</p>
                      {session.assignedProfessionalName && (
                        <p className="mt-1 text-xs font-medium text-[#1c685a]">
                          Profesional asignado: {session.assignedProfessionalName}
                        </p>
                      )}
                    </div>

                    <label className="block">
                      <span className="text-[11px] font-semibold text-[#55635f]">Nombre completo</span>
                      <input
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        required
                        minLength={3}
                        className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none focus:border-[#2c7467]"
                      />
                    </label>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-[11px] font-semibold text-[#55635f]">
                          Fecha de cirugía
                        </span>
                        <input
                          type="date"
                          value={profileSurgeryDate}
                          onChange={(e) => setProfileSurgeryDate(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none focus:border-[#2c7467]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-[#55635f]">
                          Peso inicial (kg)
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min={30}
                          max={400}
                          value={profileInitialWeight}
                          onChange={(e) => setProfileInitialWeight(e.target.value)}
                          placeholder="Ej. 108"
                          className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none focus:border-[#2c7467]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-[#55635f]">
                          Altura (cm)
                        </span>
                        <input
                          type="number"
                          min={100}
                          max={250}
                          value={profileHeightCm}
                          onChange={(e) => setProfileHeightCm(e.target.value)}
                          placeholder="Ej. 165"
                          className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none focus:border-[#2c7467]"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-[11px] font-semibold text-[#55635f]">
                        Técnica quirúrgica
                      </span>
                      <select
                        value={profileTechnique}
                        onChange={(e) => setProfileTechnique(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none focus:border-[#2c7467]"
                      >
                        <option value="">Por asignar</option>
                        <option value="gastric-sleeve">Manga gástrica</option>
                        <option value="roux-en-y">Bypass en Y de Roux</option>
                      </select>
                    </label>

                    {profileMessage && (
                      <p
                        className={`rounded-xl px-3 py-2 text-xs ${
                          profileMessage.type === 'ok'
                            ? 'bg-[#e6f4ed] text-[#146c5a]'
                            : 'bg-[#fff0ed] text-[#a84638]'
                        }`}
                      >
                        {profileMessage.text}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="rounded-xl bg-[#173f39] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingProfile ? 'Guardando…' : 'Guardar ficha'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#dce5e2] px-4 py-2.5 text-xs font-semibold text-[#173f39]"
                      >
                        <LogOut size={14} />
                        Cerrar sesión
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-3">
                    <h2 className="text-lg font-semibold">Accede a tu perfil clínico</h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#6f7e7a]">
                      Configura tu fecha de cirugía, técnica quirúrgica y acceso al asistente nutricional.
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
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-around border-t border-[#e4e9e7] bg-white/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        {navItems.map(({ label, icon: Icon }) => {
          const active = activeTab === label
          return (
            <button
              type="button"
              key={label}
              onClick={() => setActiveTab(label)}
              className={`flex min-w-16 flex-col items-center gap-1 text-[10px] font-semibold ${
                active ? 'text-[#1c685a]' : 'text-[#8a9693]'
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 2} />
              {label}
            </button>
          )
        })}
      </nav>

      {/* Modal / Sheet */}
      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#102c27]/45 px-3 backdrop-blur-[2px] sm:items-center">
          <button type="button" aria-label="Cerrar registro" onClick={closeSheet} className="absolute inset-0" />
          <div className="relative z-10 mb-2 max-h-[88vh] w-full max-w-[420px] overflow-y-auto rounded-[28px] bg-white p-5 shadow-2xl sm:mb-0">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#74827e]">
                  Bitácora de hoy
                </p>
                <h2 className="mt-1 text-xl font-semibold">Registrar {sheet.toLowerCase()}</h2>
              </div>
              <button
                type="button"
                onClick={closeSheet}
                className="grid size-9 place-items-center rounded-full bg-[#eef2f0]"
              >
                <X size={18} />
              </button>
            </div>

            {sheetError && (
              <p className="mt-3 rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#a84638]">
                {sheetError}
              </p>
            )}
            {sheetSuccess && (
              <p className="mt-3 rounded-xl bg-[#e6f4ed] px-3 py-2 text-xs text-[#146c5a]">
                {sheetSuccess}
              </p>
            )}

            {sheet === 'Alimentos' && (
              <form onSubmit={handleMealSubmit} className="mt-4 space-y-3">
                <label className="block">
                  <span className="text-xs font-semibold text-[#566460]">Momento del día</span>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealEntry['type'])}
                    className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                  >
                    {Object.entries(MEAL_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#566460]">Alimento o preparación</span>
                  <input
                    required
                    value={mealFood}
                    onChange={(e) => setMealFood(e.target.value)}
                    placeholder="Ej. Puré de zapallo con pollo deshilachado"
                    className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#3f8175]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#566460]">Volumen (ml)</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={mealVolumeMl}
                      onChange={(e) => setMealVolumeMl(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#566460]">Proteína (g)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={mealProteinGrams}
                      onChange={(e) => setMealProteinGrams(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                    />
                  </label>
                </div>

                {overMaxVolume && (
                  <div className="rounded-xl border border-[#f2c6be] bg-[#fff0ed] p-3 text-xs text-[#a84638]">
                    Atención: {volumeNum} ml supera tu volumen máximo pautado de{' '}
                    {targets.maxMealVolumeMl} ml por ingesta.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingLog}
                  className="w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingLog ? 'Guardando…' : 'Guardar ingesta'}
                </button>
              </form>
            )}

            {sheet === 'Agua' && (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl bg-[#eff6f9] p-4 text-center">
                  <p className="text-xs text-[#27677f]">Total consumido hoy</p>
                  <p className="mt-1 text-2xl font-bold text-[#173f39]">
                    {waterActual} / {targets.dailyWaterMl} ml
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[100, 150, 250].map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      disabled={savingLog}
                      onClick={() => void handleAddWater(ml)}
                      className="rounded-xl border border-[#dce6ea] bg-[#f7fbfd] py-3 text-xs font-semibold text-[#1c5c72] transition hover:border-[#27677f] disabled:opacity-60"
                    >
                      +{ml} ml
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={savingLog || waterActual === 0}
                    onClick={() => void handleAddWater(-150)}
                    className="rounded-xl border border-[#e3e9e6] bg-white py-2.5 text-xs font-semibold text-[#55635f] transition hover:border-[#a84638] hover:text-[#a84638] disabled:opacity-40"
                  >
                    Restar 150 ml
                  </button>
                  <button
                    type="button"
                    disabled={savingLog || waterActual === 0}
                    onClick={() => void handleSetWater(0)}
                    className="rounded-xl border border-[#f2c6be] bg-[#fff4f1] py-2.5 text-xs font-semibold text-[#a84638] transition hover:bg-[#ffe8e2] disabled:opacity-40"
                  >
                    Reiniciar hoy (0 ml)
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const parsed = Number(customWaterMl)
                    if (Number.isFinite(parsed) && parsed !== 0) {
                      void handleAddWater(parsed)
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="number"
                    min={10}
                    max={1500}
                    value={customWaterMl}
                    onChange={(e) => setCustomWaterMl(e.target.value)}
                    className="flex-1 rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3.5 py-2.5 text-xs outline-none"
                    placeholder="Cantidad en ml"
                  />
                  <button
                    type="submit"
                    disabled={savingLog}
                    className="rounded-xl bg-[#173f39] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    Sumar ml
                  </button>
                </form>
              </div>
            )}

            {sheet === 'Suplementos' && (
              <div className="mt-4 space-y-2.5">
                {SUPPLEMENT_OPTIONS.map((item) => {
                  const checked = todayLog?.supplements.includes(item.value) ?? false
                  return (
                    <button
                      key={item.value}
                      type="button"
                      disabled={savingLog}
                      onClick={() => void handleToggleSupplement(item.value)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-xs transition ${
                        checked
                          ? 'border-[#1b6759] bg-[#eef7f4] text-[#173f39]'
                          : 'border-[#e3e9e6] bg-white text-[#4b5955]'
                      }`}
                    >
                      <span className="font-semibold">{item.label}</span>
                      <span
                        className={`grid size-6 place-items-center rounded-full ${
                          checked ? 'bg-[#1b6759] text-white' : 'bg-[#eef2f0] text-transparent'
                        }`}
                      >
                        <Check size={13} />
                      </span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={closeSheet}
                  className="mt-2 w-full rounded-2xl bg-[#173f39] py-3 text-xs font-semibold text-white"
                >
                  Listo
                </button>
              </div>
            )}

            {sheet === 'Síntomas' && (
              <form onSubmit={handleSymptomsSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Náuseas', checked: nausea, set: setNausea },
                    { label: 'Vómitos', checked: vomiting, set: setVomiting },
                    { label: 'Diarrea', checked: diarrhea, set: setDiarrhea },
                    {
                      label: 'Taquicardia postprandial',
                      checked: tachycardia,
                      set: setTachycardia,
                    },
                  ].map((item) => (
                    <label
                      key={item.label}
                      className="flex items-center gap-2 rounded-xl border border-[#e3e9e6] p-2.5 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="accent-[#173f39]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#566460]">Frec. cardiaca (lpm)</span>
                    <input
                      type="number"
                      min={30}
                      max={240}
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                      placeholder="Ej. 84"
                      className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#566460]">Peso hoy (kg)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={30}
                      max={400}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="Ej. 99.4"
                      className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold text-[#566460]">Notas clínicas</span>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={symptomNotes}
                    onChange={(e) => setSymptomNotes(e.target.value)}
                    placeholder="Describe tolerancia o molestias…"
                    className="mt-1 w-full rounded-xl border border-[#dfe6e3] bg-[#f8faf9] px-3 py-2 text-xs outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={savingLog}
                  className="w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingLog ? 'Guardando…' : 'Guardar síntomas y peso'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
