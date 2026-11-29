export type NutritionalTargets = {
  dailyProteinGrams: number
  dailyWaterMl: number
  maxMealVolumeMl: number
}

export const DEFAULT_TARGETS: NutritionalTargets = {
  dailyProteinGrams: 60,
  dailyWaterMl: 1800,
  maxMealVolumeMl: 150,
}

export type RecoveryInfo = {
  daysSinceSurgery: number | null
  monthsSinceSurgery: number
  weekNumber: number | null
  exerciseUnlocked: boolean
  assistantUnlocked: boolean
  daysRemainingForAssistant: number
  phaseTitle: string
  phaseDescription: string
}

export type ClinicalAlert = {
  id: string
  severity: 'high' | 'medium'
  title: string
  detail: string
}

export type AlertLogInput = {
  waterMl?: number | null
  symptoms?: {
    nausea?: boolean | null
    vomiting?: boolean | null
    diarrhea?: boolean | null
    postprandialTachycardia?: boolean | null
    heartRate?: number | null
    notes?: string | null
  } | null
}

export type ExerciseBadge = {
  id: string
  title: string
  subtitle: string
  requirementDays: number
  unlocked: boolean
}

export type ExerciseStats = {
  exerciseUnlocked: boolean
  completedToday: boolean
  todayMinutes: number
  currentStreak: number
  bestStreak: number
  totalCompletedDays: number
  completedDateKeys: string[]
  badges: ExerciseBadge[]
}

export type MascotState = {
  mood: 'celebrating' | 'happy' | 'encouraging' | 'resting'
  title: string
  message: string
  goalsCompleted: number
  goalsTotal: number
}

/**
 * Normalizes IDs into numeric values for SQLite foreign-key queries and writes.
 */
export function normalizeId(id: string | number): number {
  if (typeof id === 'number') return id
  const trimmed = id.trim()
  if (/^\d+$/.test(trimmed)) return Number(trimmed)
  return -1
}

/**
 * Returns a YYYY-MM-DD key in the America/Lima timezone.
 */
export function getLimaDateKey(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

/**
 * Shifts a YYYY-MM-DD date key by deltaDays in UTC safely.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return dateKey
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0))
  return utc.toISOString().slice(0, 10)
}

/**
 * Formats a YYYY-MM-DD key into a short Spanish label like "25 nov".
 */
export function formatShortSpanishDate(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  if (!year || !month || !day) return dateKey
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(utcDate)
}

/**
 * Computes postoperative recovery phase, days/months elapsed, exercise & AI assistant unlock states.
 */
export function getRecoveryInfo(surgeryDate: string | null | undefined): RecoveryInfo {
  if (!surgeryDate) {
    return {
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      weekNumber: null,
      exerciseUnlocked: false,
      assistantUnlocked: false,
      daysRemainingForAssistant: 153,
      phaseTitle: 'Fecha por configurar',
      phaseDescription: 'Registra tu fecha de intervención en tu perfil para calcular tu fase clínica.',
    }
  }

  const parsed = new Date(surgeryDate)
  if (Number.isNaN(parsed.getTime())) {
    return {
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      weekNumber: null,
      exerciseUnlocked: false,
      assistantUnlocked: false,
      daysRemainingForAssistant: 153,
      phaseTitle: 'Fecha por configurar',
      phaseDescription: 'Registra una fecha de intervención válida en tu perfil.',
    }
  }

  const diffMs = Math.max(0, Date.now() - parsed.getTime())
  const daysSinceSurgery = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const monthsSinceSurgery = Number((diffMs / (1000 * 60 * 60 * 24 * 30.44)).toFixed(1))
  const weekNumber = Math.max(1, Math.floor(daysSinceSurgery / 7) + 1)
  const exerciseUnlocked = daysSinceSurgery >= 8
  const assistantUnlocked = monthsSinceSurgery >= 5
  const daysRemainingForAssistant = assistantUnlocked ? 0 : Math.max(1, 153 - daysSinceSurgery)

  if (daysSinceSurgery < 14) {
    return {
      daysSinceSurgery,
      monthsSinceSurgery,
      weekNumber,
      exerciseUnlocked,
      assistantUnlocked,
      daysRemainingForAssistant,
      phaseTitle: 'Fase 1 · Líquida clara / completa',
      phaseDescription: 'Prioriza sorbos pequeños frecuentes y tolerancia gástrica estricta.',
    }
  }

  if (daysSinceSurgery < 30) {
    return {
      daysSinceSurgery,
      monthsSinceSurgery,
      weekNumber,
      exerciseUnlocked,
      assistantUnlocked,
      daysRemainingForAssistant,
      phaseTitle: 'Fase 2 · Purés y papillas',
      phaseDescription: 'Texturas homogéneas ricas en proteína y separación estricta de líquidos.',
    }
  }

  if (daysSinceSurgery < 61) {
    return {
      daysSinceSurgery,
      monthsSinceSurgery,
      weekNumber,
      exerciseUnlocked,
      assistantUnlocked,
      daysRemainingForAssistant,
      phaseTitle: 'Fase 3 · Textura blanda',
      phaseDescription: 'Alimentos suaves fáciles de triturar con tenedor y masticación lenta.',
    }
  }

  if (daysSinceSurgery < 153) {
    return {
      daysSinceSurgery,
      monthsSinceSurgery,
      weekNumber,
      exerciseUnlocked,
      assistantUnlocked,
      daysRemainingForAssistant,
      phaseTitle: 'Fase 4 · Transición a sólidos suaves',
      phaseDescription: 'Incorporación gradual de sólidos bien cocidos según prescripción.',
    }
  }

  return {
    daysSinceSurgery,
    monthsSinceSurgery,
    weekNumber,
    exerciseUnlocked,
    assistantUnlocked,
    daysRemainingForAssistant,
    phaseTitle: 'Fase 5 · Alimentación regular adaptada',
    phaseDescription: 'Consolidación de hábitos, control de volumen y soporte educativo con Asistente Nutri.',
  }
}

/**
 * Evaluates clinical alert signals from a daily log against nutritional targets.
 */
export function evaluateClinicalAlerts(
  log: AlertLogInput | null | undefined,
  targets: NutritionalTargets = DEFAULT_TARGETS,
): ClinicalAlert[] {
  if (!log) return []

  const alerts: ClinicalAlert[] = []
  const symptoms = log.symptoms

  if (symptoms?.vomiting) {
    alerts.push({
      id: 'vomiting',
      severity: 'high',
      title: 'Vómitos reportados',
      detail: 'Requiere evaluación de tolerancia oral y descartar obstrucción o deshidratación.',
    })
  }

  if (symptoms?.postprandialTachycardia || (typeof symptoms?.heartRate === 'number' && symptoms.heartRate >= 110)) {
    const hrDetail =
      typeof symptoms?.heartRate === 'number' ? ` (FC: ${symptoms.heartRate} lpm)` : ''
    alerts.push({
      id: 'tachycardia',
      severity: 'high',
      title: 'Taquicardia postprandial / FC elevada',
      detail: `Compatible con síndrome de dumping o intolerancia${hrDetail}. Revisar composición y volumen.`,
    })
  }

  if (symptoms?.nausea || symptoms?.diarrhea) {
    const labels = [symptoms.nausea ? 'náuseas' : null, symptoms.diarrhea ? 'diarrea' : null]
      .filter(Boolean)
      .join(' y ')
    alerts.push({
      id: 'gi-symptoms',
      severity: 'medium',
      title: 'Síntomas gastrointestinales',
      detail: `Se reportó ${labels}. Vigilar fraccionamiento e hidratación.`,
    })
  }

  if (typeof log.waterMl === 'number' && log.waterMl < targets.dailyWaterMl * 0.5) {
    alerts.push({
      id: 'low-hydration',
      severity: 'medium',
      title: 'Hidratación insuficiente',
      detail: `Consumo registrado de ${log.waterMl} ml frente a una meta de ${targets.dailyWaterMl} ml.`,
    })
  }

  return alerts
}

/**
 * Calculates Body Mass Index (BMI / IMC) rounded to 1 decimal place.
 */
export function calculateBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100
  return Number((weightKg / (heightM * heightM)).toFixed(1))
}

/**
 * Returns clinical BMI category label and tone.
 */
export function getBmiCategory(bmi: number): {
  label: string
  tone: 'info' | 'ok' | 'warn' | 'alert'
} {
  if (bmi < 18.5) return { label: 'Bajo peso', tone: 'info' }
  if (bmi < 25) return { label: 'Peso saludable', tone: 'ok' }
  if (bmi < 30) return { label: 'Sobrepeso', tone: 'warn' }
  if (bmi < 35) return { label: 'Obesidad grado I', tone: 'alert' }
  if (bmi < 40) return { label: 'Obesidad grado II', tone: 'alert' }
  return { label: 'Obesidad grado III', tone: 'alert' }
}

/**
 * Computes exercise streaks, calendar days, and multi-week achievement badges.
 */
export function computeExerciseStats(
  logs: Array<{ dateKey: string; exerciseCompleted?: boolean; exerciseMinutes?: number }>,
  todayKey: string,
  exerciseUnlocked: boolean,
): ExerciseStats {
  const completedSet = new Set<string>()
  let todayMinutes = 0

  for (const log of logs) {
    if (log.exerciseCompleted) {
      completedSet.add(log.dateKey)
      if (log.dateKey === todayKey) {
        todayMinutes = log.exerciseMinutes ?? 20
      }
    }
  }

  const completedToday = completedSet.has(todayKey)

  // Current streak: count backwards from today (or yesterday if today not yet logged)
  let currentStreak = 0
  let cursor = completedToday ? todayKey : shiftDateKey(todayKey, -1)
  while (completedSet.has(cursor)) {
    currentStreak += 1
    cursor = shiftDateKey(cursor, -1)
  }

  // Best streak across sorted completed keys
  const sortedKeys = Array.from(completedSet).sort()
  let bestStreak = 0
  let run = 0
  let prevKey: string | null = null
  for (const key of sortedKeys) {
    if (prevKey && shiftDateKey(prevKey, 1) === key) {
      run += 1
    } else {
      run = 1
    }
    if (run > bestStreak) bestStreak = run
    prevKey = key
  }

  const peakStreak = Math.max(currentStreak, bestStreak)
  const badges: ExerciseBadge[] = [
    {
      id: 'week-1',
      title: '1 semana activa',
      subtitle: '7 días seguidos de caminata',
      requirementDays: 7,
      unlocked: peakStreak >= 7,
    },
    {
      id: 'week-2',
      title: '2 semanas imparable',
      subtitle: '14 días seguidos (2 semanas)',
      requirementDays: 14,
      unlocked: peakStreak >= 14,
    },
    {
      id: 'week-3',
      title: '3 semanas de constancia',
      subtitle: '21 días seguidos (3 semanas)',
      requirementDays: 21,
      unlocked: peakStreak >= 21,
    },
    {
      id: 'week-4',
      title: 'Hábito maestro (4 sem.)',
      subtitle: '28 días seguidos de caminata',
      requirementDays: 28,
      unlocked: peakStreak >= 28,
    },
  ]

  return {
    exerciseUnlocked,
    completedToday,
    todayMinutes,
    currentStreak,
    bestStreak: peakStreak,
    totalCompletedDays: completedSet.size,
    completedDateKeys: sortedKeys,
    badges,
  }
}

/**
 * Computes reactive virtual pet state based on protein, water, exercise, and alerts.
 */
export function getMascotState(input: {
  proteinActual: number
  proteinTarget: number
  waterActual: number
  waterTarget: number
  exerciseUnlocked: boolean
  exerciseCompletedToday: boolean
  hasAlerts: boolean
  daysSinceSurgery: number | null
}): MascotState {
  const proteinDone = input.proteinActual >= input.proteinTarget
  const waterDone = input.waterActual >= input.waterTarget
  const exerciseDone = input.exerciseUnlocked ? input.exerciseCompletedToday : true

  const goalsTotal = input.exerciseUnlocked ? 3 : 2
  const goalsCompleted =
    (proteinDone ? 1 : 0) +
    (waterDone ? 1 : 0) +
    (input.exerciseUnlocked && input.exerciseCompletedToday ? 1 : 0)

  if (input.hasAlerts) {
    return {
      mood: 'resting',
      title: 'Ascle-Pet te cuida hoy',
      message: 'Reportaste síntomas. Prioriza reposo, sorbos pequeños y sigue las pautas de tu equipo.',
      goalsCompleted,
      goalsTotal,
    }
  }

  if (input.daysSinceSurgery !== null && input.daysSinceSurgery < 8) {
    const remaining = Math.max(1, 8 - input.daysSinceSurgery)
    return {
      mood: 'resting',
      title: 'Recuperación inicial',
      message: `En los primeros 7 días prioriza reposo, proteína e hidratación. ¡En ${remaining} día(s) iniciamos caminatas de 20 min!`,
      goalsCompleted,
      goalsTotal,
    }
  }

  if (proteinDone && waterDone && exerciseDone) {
    return {
      mood: 'celebrating',
      title: '¡Día perfecto!',
      message:
        'Cumpliste tu proteína, hidratación y caminata de 20 min. ¡Tu compañero Asclepius está celebrando!',
      goalsCompleted,
      goalsTotal,
    }
  }

  const missing: string[] = []
  if (!proteinDone) missing.push(`${Math.max(0, input.proteinTarget - input.proteinActual)} g de proteína`)
  if (!waterDone) missing.push(`${Math.max(0, input.waterTarget - input.waterActual)} ml de agua`)
  if (input.exerciseUnlocked && !input.exerciseCompletedToday) missing.push('tu caminata de 20 min')

  if (goalsCompleted >= 1) {
    return {
      mood: 'happy',
      title: '¡Vas por muy buen camino!',
      message: `Ya avanzaste hoy. Solo te falta ${missing.join(' y ')} para completar el día.`,
      goalsCompleted,
      goalsTotal,
    }
  }

  return {
    mood: 'encouraging',
    title: '¡Hora de sumar hábitos!',
    message: `Hoy toca cumplir ${missing.join(', ')}. ¡Empieza con un registro rápido!`,
    goalsCompleted,
    goalsTotal,
  }
}
