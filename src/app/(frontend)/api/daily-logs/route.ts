import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import {
  calculateBmi,
  computeExerciseStats,
  DEFAULT_TARGETS,
  evaluateClinicalAlerts,
  getBmiCategory,
  getLimaDateKey,
  getMascotState,
  getRecoveryInfo,
  normalizeId,
  type NutritionalTargets,
} from '@/lib/clinical'

const MEAL_TYPES = ['desayuno', 'media-mañana', 'almuerzo', 'media-tarde', 'cena'] as const
const SUPPLEMENTS = ['multivitamínico', 'calcio', 'hierro', 'vitamina-b12', 'proteína'] as const

type MealType = (typeof MEAL_TYPES)[number]
type SupplementType = (typeof SUPPLEMENTS)[number]

type MealItem = {
  id?: string | null
  type: MealType
  food: string
  volumeMl?: number | null
  proteinGrams?: number | null
}

async function getPatientTargets(
  payload: Payload,
  patientId: string | number,
): Promise<NutritionalTargets> {
  const res = await payload.find({
    collection: 'prescriptions',
    overrideAccess: true,
    where: { patient: { equals: normalizeId(patientId) } },
    sort: '-effectiveFrom',
    limit: 1,
    depth: 0,
  })
  const doc = res.docs[0]
  if (!doc) return DEFAULT_TARGETS
  return {
    dailyProteinGrams: doc.dailyProteinGrams ?? DEFAULT_TARGETS.dailyProteinGrams,
    dailyWaterMl: doc.dailyWaterMl ?? DEFAULT_TARGETS.dailyWaterMl,
    maxMealVolumeMl: doc.maxMealVolumeMl ?? DEFAULT_TARGETS.maxMealVolumeMl,
  }
}

async function findLogByDateKey(
  payload: Payload,
  patientId: string | number,
  dateKey: string,
) {
  const res = await payload.find({
    collection: 'daily-logs',
    overrideAccess: true,
    where: {
      and: [
        { patient: { equals: normalizeId(patientId) } },
        { dateKey: { equals: dateKey } },
      ],
    },
    limit: 1,
    depth: 0,
  })
  return res.docs[0] ?? null
}

function serializeLog(doc: Record<string, any> | null) {
  if (!doc) return null
  const dateKey =
    typeof doc.dateKey === 'string' && doc.dateKey
      ? doc.dateKey
      : typeof doc.date === 'string'
        ? doc.date.slice(0, 10)
        : getLimaDateKey()

  return {
    id: String(doc.id),
    date: doc.date,
    dateKey,
    weightKg: typeof doc.weightKg === 'number' ? doc.weightKg : null,
    waterMl: typeof doc.waterMl === 'number' ? doc.waterMl : 0,
    proteinGrams: typeof doc.proteinGrams === 'number' ? doc.proteinGrams : 0,
    exerciseCompleted: Boolean(doc.exerciseCompleted),
    exerciseMinutes: typeof doc.exerciseMinutes === 'number' ? doc.exerciseMinutes : 0,
    supplements: Array.isArray(doc.supplements) ? doc.supplements : [],
    meals: Array.isArray(doc.meals)
      ? doc.meals.map((meal: Record<string, any>) => ({
          id: meal.id ? String(meal.id) : undefined,
          type: meal.type,
          food: meal.food,
          volumeMl: typeof meal.volumeMl === 'number' ? meal.volumeMl : null,
          proteinGrams: typeof meal.proteinGrams === 'number' ? meal.proteinGrams : 0,
        }))
      : [],
    symptoms: {
      nausea: Boolean(doc.symptoms?.nausea),
      vomiting: Boolean(doc.symptoms?.vomiting),
      diarrhea: Boolean(doc.symptoms?.diarrhea),
      postprandialTachycardia: Boolean(doc.symptoms?.postprandialTachycardia),
      heartRate: typeof doc.symptoms?.heartRate === 'number' ? doc.symptoms.heartRate : null,
      notes: typeof doc.symptoms?.notes === 'string' ? doc.symptoms.notes : '',
    },
  }
}

function buildDailyInsights(
  user: {
    surgeryDate?: string | null
    heightCm?: number | null
    initialWeightKg?: number | null
  },
  serializedLogs: Array<NonNullable<ReturnType<typeof serializeLog>>>,
  todayKey: string,
  targets: NutritionalTargets,
) {
  const todayLog = serializedLogs.find((item) => item.dateKey === todayKey) ?? null
  const alerts = evaluateClinicalAlerts(todayLog, targets)
  const recovery = getRecoveryInfo(typeof user.surgeryDate === 'string' ? user.surgeryDate : null)
  const exerciseStats = computeExerciseStats(serializedLogs, todayKey, recovery.exerciseUnlocked)
  const mascot = getMascotState({
    proteinActual: todayLog?.proteinGrams ?? 0,
    proteinTarget: targets.dailyProteinGrams,
    waterActual: todayLog?.waterMl ?? 0,
    waterTarget: targets.dailyWaterMl,
    exerciseUnlocked: recovery.exerciseUnlocked,
    exerciseCompletedToday: exerciseStats.completedToday,
    hasAlerts: alerts.length > 0,
    daysSinceSurgery: recovery.daysSinceSurgery,
  })

  const heightCm = typeof user.heightCm === 'number' ? user.heightCm : null
  const initialWeightKg = typeof user.initialWeightKg === 'number' ? user.initialWeightKg : null
  const weightLogsAsc = [...serializedLogs]
    .filter((l) => typeof l.weightKg === 'number')
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))

  const latestWeightKg =
    weightLogsAsc.length > 0
      ? (weightLogsAsc[weightLogsAsc.length - 1].weightKg as number)
      : initialWeightKg

  const currentBmi =
    heightCm && latestWeightKg ? calculateBmi(latestWeightKg, heightCm) : null
  const initialBmi =
    heightCm && initialWeightKg ? calculateBmi(initialWeightKg, heightCm) : null

  const bmiHistory =
    heightCm
      ? weightLogsAsc.map((l) => ({
          dateKey: l.dateKey,
          weightKg: l.weightKg as number,
          bmi: calculateBmi(l.weightKg as number, heightCm),
        }))
      : []

  return {
    todayLog,
    alerts,
    exerciseStats,
    mascot,
    bmi: {
      heightCm,
      initialWeightKg,
      latestWeightKg,
      initialBmi,
      currentBmi,
      category: currentBmi !== null ? getBmiCategory(currentBmi) : null,
      history: bmiHistory,
    },
  }
}

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })
  if (user.role === 'professional') {
    return Response.json({ error: 'Esta ruta es exclusiva para pacientes.' }, { status: 403 })
  }

  const payload = await getPayload({ config })
  const todayKey = getLimaDateKey()
  const targets = await getPatientTargets(payload, user.id)

  const recentRes = await payload.find({
    collection: 'daily-logs',
    overrideAccess: true,
    where: {
      patient: { equals: normalizeId(user.id) },
    },
    sort: '-dateKey',
    limit: 35,
    depth: 0,
  })

  const serializedLogs = recentRes.docs.map((doc) => serializeLog(doc as Record<string, any>)!)
  const insights = buildDailyInsights(user, serializedLogs, todayKey, targets)

  return Response.json({
    todayKey,
    todayLog: insights.todayLog,
    recentLogs: serializedLogs,
    targets,
    alerts: insights.alerts,
    exerciseStats: insights.exerciseStats,
    mascot: insights.mascot,
    bmi: insights.bmi,
  })
}

export async function POST(request: Request) {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })
  if (user.role === 'professional') {
    return Response.json({ error: 'Esta ruta es exclusiva para pacientes.' }, { status: 403 })
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body.action !== 'string') {
    return Response.json({ error: 'Acción de bitácora inválida.' }, { status: 400 })
  }

  const dateKey =
    typeof body.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)
      ? body.dateKey
      : getLimaDateKey()

  const payload = await getPayload({ config })
  const patientId = normalizeId(user.id)
  const existing = await findLogByDateKey(payload, patientId, dateKey)
  const targets = await getPatientTargets(payload, patientId)

  const currentMeals: MealItem[] = Array.isArray(existing?.meals)
    ? existing.meals.map((m) => ({
        type: m.type as MealType,
        food: m.food,
        volumeMl: m.volumeMl ?? null,
        proteinGrams: m.proteinGrams ?? 0,
      }))
    : []

  const currentSupplements: SupplementType[] = Array.isArray(existing?.supplements)
    ? (existing.supplements.filter((s): s is SupplementType =>
        SUPPLEMENTS.includes(s as SupplementType),
      ) as SupplementType[])
    : []

  let waterMl = typeof existing?.waterMl === 'number' ? existing.waterMl : 0
  let weightKg = typeof existing?.weightKg === 'number' ? existing.weightKg : undefined
  let exerciseCompleted = Boolean(existing?.exerciseCompleted)
  let exerciseMinutes = typeof existing?.exerciseMinutes === 'number' ? existing.exerciseMinutes : 0
  const meals = [...currentMeals]
  let supplements = [...currentSupplements]
  let symptoms = {
    nausea: Boolean(existing?.symptoms?.nausea),
    vomiting: Boolean(existing?.symptoms?.vomiting),
    diarrhea: Boolean(existing?.symptoms?.diarrhea),
    postprandialTachycardia: Boolean(existing?.symptoms?.postprandialTachycardia),
    heartRate:
      typeof existing?.symptoms?.heartRate === 'number'
        ? existing.symptoms.heartRate
        : undefined,
    notes: typeof existing?.symptoms?.notes === 'string' ? existing.symptoms.notes : undefined,
  }

  switch (body.action) {
    case 'add-meal': {
      const mealType = body.type as MealType
      const food = typeof body.food === 'string' ? body.food.trim() : ''
      const volumeMl =
        body.volumeMl !== undefined && body.volumeMl !== null && body.volumeMl !== ''
          ? Number(body.volumeMl)
          : undefined
      const proteinGrams =
        body.proteinGrams !== undefined && body.proteinGrams !== null && body.proteinGrams !== ''
          ? Number(body.proteinGrams)
          : 0

      if (!MEAL_TYPES.includes(mealType)) {
        return Response.json({ error: 'Momento de ingesta inválido.' }, { status: 400 })
      }
      if (!food) {
        return Response.json({ error: 'Ingresa el alimento o preparación.' }, { status: 400 })
      }
      if (volumeMl !== undefined && (!Number.isFinite(volumeMl) || volumeMl < 0 || volumeMl > 500)) {
        return Response.json({ error: 'El volumen debe estar entre 0 y 500 ml.' }, { status: 400 })
      }
      if (!Number.isFinite(proteinGrams) || proteinGrams < 0 || proteinGrams > 100) {
        return Response.json({ error: 'La proteína por ingesta debe estar entre 0 y 100 g.' }, { status: 400 })
      }
      if (meals.length >= 8) {
        return Response.json({ error: 'Máximo 8 ingestas por día.' }, { status: 400 })
      }

      meals.push({
        type: mealType,
        food,
        volumeMl: volumeMl !== undefined ? Math.round(volumeMl) : undefined,
        proteinGrams: Math.round(proteinGrams),
      })
      break
    }

    case 'delete-meal': {
      const index = Number(body.mealIndex)
      if (!Number.isInteger(index) || index < 0 || index >= meals.length) {
        return Response.json({ error: 'Ingesta no encontrada.' }, { status: 400 })
      }
      meals.splice(index, 1)
      break
    }

    case 'add-water': {
      if (body.waterMl !== undefined) {
        const exact = Number(body.waterMl)
        if (!Number.isFinite(exact) || exact < 0 || exact > 6000) {
          return Response.json({ error: 'El agua debe estar entre 0 y 6000 ml.' }, { status: 400 })
        }
        waterMl = Math.round(exact)
      } else {
        const delta = Number(body.deltaMl)
        if (!Number.isFinite(delta) || delta < -2000 || delta > 2000) {
          return Response.json({ error: 'Cantidad de agua inválida.' }, { status: 400 })
        }
        waterMl = Math.min(6000, Math.max(0, Math.round(waterMl + delta)))
      }
      break
    }

    case 'toggle-supplement': {
      const supplement = body.supplement as SupplementType
      if (!SUPPLEMENTS.includes(supplement)) {
        return Response.json({ error: 'Suplemento inválido.' }, { status: 400 })
      }
      if (supplements.includes(supplement)) {
        supplements = supplements.filter((item) => item !== supplement)
      } else {
        supplements.push(supplement)
      }
      break
    }

    case 'toggle-exercise': {
      const recovery = getRecoveryInfo(typeof user.surgeryDate === 'string' ? user.surgeryDate : null)
      if (!recovery.exerciseUnlocked) {
        return Response.json(
          { error: 'La caminata diaria se habilita a partir del día 8 postoperatorio.' },
          { status: 403 },
        )
      }
      const nextCompleted =
        typeof body.completed === 'boolean' ? body.completed : !exerciseCompleted
      const requestedMinutes =
        body.minutes !== undefined && body.minutes !== null && body.minutes !== ''
          ? Number(body.minutes)
          : 20

      if (!Number.isFinite(requestedMinutes) || requestedMinutes < 0 || requestedMinutes > 300) {
        return Response.json({ error: 'Los minutos deben estar entre 0 y 300.' }, { status: 400 })
      }

      exerciseCompleted = nextCompleted
      exerciseMinutes = nextCompleted ? Math.max(1, Math.round(requestedMinutes)) : 0
      break
    }

    case 'save-symptoms': {
      let heartRate: number | undefined
      if (body.heartRate !== undefined && body.heartRate !== null && body.heartRate !== '') {
        const parsedHr = Number(body.heartRate)
        if (!Number.isFinite(parsedHr) || parsedHr < 30 || parsedHr > 240) {
          return Response.json(
            { error: 'La frecuencia cardiaca debe estar entre 30 y 240 lpm.' },
            { status: 400 },
          )
        }
        heartRate = Math.round(parsedHr)
      }

      const notes =
        typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : undefined

      symptoms = {
        nausea: Boolean(body.nausea),
        vomiting: Boolean(body.vomiting),
        diarrhea: Boolean(body.diarrhea),
        postprandialTachycardia: Boolean(body.postprandialTachycardia),
        heartRate,
        notes,
      }

      if (body.weightKg !== undefined && body.weightKg !== null && body.weightKg !== '') {
        const parsedWeight = Number(body.weightKg)
        if (!Number.isFinite(parsedWeight) || parsedWeight < 30 || parsedWeight > 400) {
          return Response.json({ error: 'El peso debe estar entre 30 y 400 kg.' }, { status: 400 })
        }
        weightKg = Number(parsedWeight.toFixed(1))
      }
      break
    }

    case 'save-weight': {
      const parsedWeight = Number(body.weightKg)
      if (!Number.isFinite(parsedWeight) || parsedWeight < 30 || parsedWeight > 400) {
        return Response.json({ error: 'El peso debe estar entre 30 y 400 kg.' }, { status: 400 })
      }
      weightKg = Number(parsedWeight.toFixed(1))
      break
    }

    default:
      return Response.json({ error: 'Acción no soportada.' }, { status: 400 })
  }

  const mealsProtein = meals.reduce((sum, item) => sum + (item.proteinGrams ?? 0), 0)
  const proteinGrams = Math.min(300, Math.round(mealsProtein))

  const logData = {
    patient: patientId,
    date: `${dateKey}T12:00:00.000Z`,
    dateKey,
    weightKg,
    waterMl,
    proteinGrams,
    exerciseCompleted,
    exerciseMinutes,
    supplements,
    meals: meals.map((m) => ({
      type: m.type,
      food: m.food,
      volumeMl: m.volumeMl ?? undefined,
      proteinGrams: m.proteinGrams ?? 0,
    })),
    symptoms,
  }

  const saved = existing
    ? await payload.update({
        collection: 'daily-logs',
        id: existing.id,
        user,
        overrideAccess: false,
        data: logData,
      })
    : await payload.create({
        collection: 'daily-logs',
        user,
        overrideAccess: false,
        data: logData,
      })

  const serialized = serializeLog(saved as Record<string, any>)
  const recentRes = await payload.find({
    collection: 'daily-logs',
    overrideAccess: true,
    where: { patient: { equals: patientId } },
    sort: '-dateKey',
    limit: 35,
    depth: 0,
  })
  const recentSerialized = recentRes.docs.map((doc) => serializeLog(doc as Record<string, any>)!)
  const insights = buildDailyInsights(user, recentSerialized, getLimaDateKey(), targets)

  return Response.json({
    ok: true,
    todayLog: serialized,
    targets,
    alerts: insights.alerts,
    exerciseStats: insights.exerciseStats,
    mascot: insights.mascot,
    bmi: insights.bmi,
  })
}
