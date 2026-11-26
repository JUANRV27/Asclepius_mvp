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
 * Computes postoperative recovery phase, days/months elapsed, and AI assistant unlock state.
 */
export function getRecoveryInfo(surgeryDate: string | null | undefined): RecoveryInfo {
  if (!surgeryDate) {
    return {
      daysSinceSurgery: null,
      monthsSinceSurgery: 0,
      weekNumber: null,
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
  const assistantUnlocked = monthsSinceSurgery >= 5
  const daysRemainingForAssistant = assistantUnlocked ? 0 : Math.max(1, 153 - daysSinceSurgery)

  if (daysSinceSurgery < 14) {
    return {
      daysSinceSurgery,
      monthsSinceSurgery,
      weekNumber,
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
