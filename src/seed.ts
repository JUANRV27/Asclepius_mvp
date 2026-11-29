import 'dotenv/config'
import config from './payload.config'
import { getPayload, type Payload } from 'payload'
import { getLimaDateKey } from './lib/clinical'
import type { User } from './payload-types'

const daysAgoDate = (days: number): Date => {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - days)
  d.setUTCHours(12, 0, 0, 0)
  return d
}

async function ensureAdmin(payload: Payload) {
  const email = 'admin@recupera.pe'
  const existing = await payload.find({
    collection: 'admins',
    where: { email: { equals: email } },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs.length > 0) return existing.docs[0]

  return payload.create({
    collection: 'admins',
    overrideAccess: true,
    data: {
      email,
      password: 'AdminRecupera2026!',
    },
  })
}

async function upsertUser(
  payload: Payload,
  input: {
    email: string
    password: string
    fullName: string
    role: 'patient' | 'professional'
    surgeryDate?: string
    surgeryTechnique?: 'roux-en-y' | 'gastric-sleeve'
    initialWeightKg?: number
    heightCm?: number
    assignedProfessional?: number
  },
): Promise<User> {
  const existing = await payload.find({
    collection: 'users',
    where: { email: { equals: input.email } },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0) {
    const current = existing.docs[0]
    const updated = await payload.update({
      collection: 'users',
      id: current.id,
      overrideAccess: true,
      data: {
        fullName: input.fullName,
        role: input.role,
        surgeryDate: input.surgeryDate,
        surgeryTechnique: input.surgeryTechnique,
        initialWeightKg: input.initialWeightKg,
        heightCm: input.heightCm,
        assignedProfessional: input.assignedProfessional,
      },
    })
    return updated as User
  }

  return payload.create({
    collection: 'users',
    overrideAccess: true,
    data: input,
  })
}

async function ensurePrescription(
  payload: Payload,
  input: {
    title: string
    patient: number
    professional: number
    effectiveFrom: string
    dailyProteinGrams: number
    dailyWaterMl: number
    maxMealVolumeMl: number
    instructions: string
  },
) {
  const existing = await payload.find({
    collection: 'prescriptions',
    where: {
      and: [
        { patient: { equals: input.patient } },
        { title: { equals: input.title } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs.length > 0) return existing.docs[0]

  return payload.create({
    collection: 'prescriptions',
    overrideAccess: true,
    data: input,
  })
}

async function ensureDailyLog(
  payload: Payload,
  input: {
    patient: number
    daysAgo: number
    weightKg?: number
    waterMl: number
    proteinGrams: number
    exerciseCompleted?: boolean
    exerciseMinutes?: number
    supplements: Array<'multivitamínico' | 'calcio' | 'hierro' | 'vitamina-b12' | 'proteína'>
    meals: Array<{
      type: 'desayuno' | 'media-mañana' | 'almuerzo' | 'media-tarde' | 'cena'
      food: string
      volumeMl: number
      proteinGrams: number
    }>
    symptoms?: {
      nausea?: boolean
      vomiting?: boolean
      diarrhea?: boolean
      postprandialTachycardia?: boolean
      heartRate?: number
      notes?: string
    }
  },
) {
  const logDate = daysAgoDate(input.daysAgo)
  const dateKey = getLimaDateKey(logDate)

  const existing = await payload.find({
    collection: 'daily-logs',
    where: {
      and: [
        { patient: { equals: input.patient } },
        { dateKey: { equals: dateKey } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0) return existing.docs[0]

  return payload.create({
    collection: 'daily-logs',
    overrideAccess: true,
    data: {
      patient: input.patient,
      date: logDate.toISOString(),
      dateKey,
      weightKg: input.weightKg,
      waterMl: input.waterMl,
      proteinGrams: input.proteinGrams,
      exerciseCompleted: input.exerciseCompleted ?? false,
      exerciseMinutes: input.exerciseMinutes ?? 0,
      supplements: input.supplements,
      meals: input.meals,
      symptoms: input.symptoms,
    },
  })
}

async function ensureKnowledgeSource(
  payload: Payload,
  input: {
    title: string
    organization: 'ASMBS' | 'IFSO' | 'MINSA' | 'CENAN'
    edition: string
    sourceUrl: string
    chunks: Array<{ heading: string; content: string }>
  },
) {
  const existing = await payload.find({
    collection: 'knowledge-sources',
    where: { title: { equals: input.title } },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0) return existing.docs[0]

  return payload.create({
    collection: 'knowledge-sources',
    overrideAccess: true,
    data: input,
  })
}

async function runSeed() {
  const payload = await getPayload({ config })

  await ensureAdmin(payload)

  const draCampos = await upsertUser(payload, {
    email: 'dra.campos@recupera.pe',
    password: 'RecuperaDemo2026!',
    fullName: 'Dra. Elena Campos',
    role: 'professional',
  })

  const mariana = await upsertUser(payload, {
    email: 'mariana.torres@recupera.pe',
    password: 'RecuperaDemo2026!',
    fullName: 'Mariana Torres',
    role: 'patient',
    surgeryDate: daysAgoDate(47).toISOString(),
    surgeryTechnique: 'gastric-sleeve',
    initialWeightKg: 108,
    heightCm: 162,
    assignedProfessional: draCampos.id,
  })

  const lucia = await upsertUser(payload, {
    email: 'lucia.paredes@recupera.pe',
    password: 'RecuperaDemo2026!',
    fullName: 'Lucía Paredes',
    role: 'patient',
    surgeryDate: daysAgoDate(195).toISOString(),
    surgeryTechnique: 'roux-en-y',
    initialWeightKg: 114,
    heightCm: 165,
    assignedProfessional: draCampos.id,
  })

  const jose = await upsertUser(payload, {
    email: 'jose.luna@recupera.pe',
    password: 'RecuperaDemo2026!',
    fullName: 'José Luna',
    role: 'patient',
    surgeryDate: daysAgoDate(28).toISOString(),
    surgeryTechnique: 'roux-en-y',
    initialWeightKg: 122,
    heightCm: 174,
    assignedProfessional: draCampos.id,
  })

  const camila = await upsertUser(payload, {
    email: 'camila.rojas@recupera.pe',
    password: 'RecuperaDemo2026!',
    fullName: 'Camila Rojas',
    role: 'patient',
    surgeryDate: daysAgoDate(81).toISOString(),
    surgeryTechnique: 'gastric-sleeve',
    initialWeightKg: 98,
    heightCm: 160,
    assignedProfessional: draCampos.id,
  })

  await ensurePrescription(payload, {
    title: 'Pauta Fase 3 · Textura blanda',
    patient: mariana.id,
    professional: draCampos.id,
    effectiveFrom: daysAgoDate(15).toISOString(),
    dailyProteinGrams: 60,
    dailyWaterMl: 1800,
    maxMealVolumeMl: 150,
    instructions:
      'Priorizar proteína en cada comida principal, masticar 25 veces por bocado y separar líquidos 30 minutos antes y después.',
  })

  await ensurePrescription(payload, {
    title: 'Pauta Fase 5 · Mantenimiento adaptado',
    patient: lucia.id,
    professional: draCampos.id,
    effectiveFrom: daysAgoDate(30).toISOString(),
    dailyProteinGrams: 70,
    dailyWaterMl: 2000,
    maxMealVolumeMl: 150,
    instructions:
      'Mantener 150 ml máximo por toma sólida, evitar azúcares simples para prevenir dumping y sostener calcio separado 2 horas del hierro.',
  })

  await ensurePrescription(payload, {
    title: 'Pauta Fase 2 · Purés hiperproteicos',
    patient: jose.id,
    professional: draCampos.id,
    effectiveFrom: daysAgoDate(10).toISOString(),
    dailyProteinGrams: 60,
    dailyWaterMl: 1600,
    maxMealVolumeMl: 120,
    instructions:
      'Volúmenes estrictos de 100 a 120 ml por toma. Hidratación en sorbos pequeños cada 15 minutos entre comidas.',
  })

  await ensurePrescription(payload, {
    title: 'Pauta Fase 4 · Sólidos suaves',
    patient: camila.id,
    professional: draCampos.id,
    effectiveFrom: daysAgoDate(20).toISOString(),
    dailyProteinGrams: 65,
    dailyWaterMl: 1800,
    maxMealVolumeMl: 150,
    instructions:
      'Introducir un alimento nuevo por día evaluando tolerancia. Mantener suplementación diaria completa.',
  })

  // Bitácoras Mariana (5 días, hoy incluido)
  const marianaHistory = [
    { daysAgo: 4, waterMl: 1500, protein: 50, weightKg: 100.2 },
    { daysAgo: 3, waterMl: 1650, protein: 54, weightKg: 100.0 },
    { daysAgo: 2, waterMl: 1400, protein: 48, weightKg: 99.8 },
    { daysAgo: 1, waterMl: 1750, protein: 58, weightKg: 99.6 },
  ]
  for (const item of marianaHistory) {
    await ensureDailyLog(payload, {
      patient: mariana.id,
      daysAgo: item.daysAgo,
      weightKg: item.weightKg,
      waterMl: item.waterMl,
      proteinGrams: item.protein,
      exerciseCompleted: true,
      exerciseMinutes: 20,
      supplements: ['multivitamínico', 'calcio', 'vitamina-b12'],
      meals: [
        { type: 'desayuno', food: 'Huevo revuelto suave con queso fresco', volumeMl: 120, proteinGrams: 16 },
        { type: 'almuerzo', food: 'Puré de zapallo con pollo deshilachado', volumeMl: 140, proteinGrams: 22 },
        { type: 'cena', food: 'Pescado blanco al vapor con papa amarilla', volumeMl: 130, proteinGrams: item.protein - 38 },
      ],
    })
  }
  await ensureDailyLog(payload, {
    patient: mariana.id,
    daysAgo: 0,
    weightKg: 99.4,
    waterMl: 1200,
    proteinGrams: 42,
    exerciseCompleted: false,
    exerciseMinutes: 0,
    supplements: ['multivitamínico', 'proteína'],
    meals: [
      { type: 'desayuno', food: 'Yogurt griego natural con módulo proteico', volumeMl: 130, proteinGrams: 18 },
      { type: 'media-mañana', food: 'Clara de huevo sancochada picada fina', volumeMl: 90, proteinGrams: 8 },
      { type: 'almuerzo', food: 'Puré de zapallo macre con pollo deshilachado', volumeMl: 140, proteinGrams: 16 },
    ],
  })

  // Bitácoras Lucía (Mes 6+ · racha de 14 días = 2 semanas seguidas para demo de insignia)
  for (let daysAgo = 14; daysAgo >= 1; daysAgo -= 1) {
    await ensureDailyLog(payload, {
      patient: lucia.id,
      daysAgo,
      weightKg: Number((86.2 + daysAgo * 0.15).toFixed(1)),
      waterMl: 2000,
      proteinGrams: 70,
      exerciseCompleted: true,
      exerciseMinutes: 25,
      supplements: daysAgo % 2 === 0 ? ['multivitamínico', 'calcio', 'hierro', 'vitamina-b12'] : ['multivitamínico', 'calcio'],
      meals: [
        { type: 'desayuno', food: 'Omelette de espinaca y queso fresco', volumeMl: 140, proteinGrams: 22 },
        { type: 'almuerzo', food: 'Sudado ligero de pescado blanco con quinua', volumeMl: 150, proteinGrams: 26 },
        { type: 'media-tarde', food: 'Batido de proteína aislado en agua', volumeMl: 150, proteinGrams: 22 },
      ],
    })
  }
  await ensureDailyLog(payload, {
    patient: lucia.id,
    daysAgo: 0,
    weightKg: 86.2,
    waterMl: 1550,
    proteinGrams: 52,
    exerciseCompleted: false,
    exerciseMinutes: 0,
    supplements: ['multivitamínico', 'calcio'],
    meals: [
      { type: 'desayuno', food: 'Omelette de espinaca y queso fresco', volumeMl: 140, proteinGrams: 20 },
      { type: 'almuerzo', food: 'Sudado ligero de pescado blanco con quinua', volumeMl: 150, proteinGrams: 24 },
      { type: 'media-tarde', food: 'Yogurt griego con proteína', volumeMl: 120, proteinGrams: 8 },
    ],
  })

  // Bitácoras José Luna (con alerta clínica hoy)
  await ensureDailyLog(payload, {
    patient: jose.id,
    daysAgo: 2,
    weightKg: 117.1,
    waterMl: 1200,
    proteinGrams: 44,
    supplements: ['multivitamínico'],
    meals: [
      { type: 'desayuno', food: 'Leche descremada sin lactosa con proteína', volumeMl: 120, proteinGrams: 20 },
      { type: 'almuerzo', food: 'Crema de zapallo licuada con pollo', volumeMl: 120, proteinGrams: 24 },
    ],
  })
  await ensureDailyLog(payload, {
    patient: jose.id,
    daysAgo: 1,
    weightKg: 116.8,
    waterMl: 950,
    proteinGrams: 38,
    supplements: ['multivitamínico'],
    meals: [
      { type: 'desayuno', food: 'Papilla de avena con proteína aislada', volumeMl: 110, proteinGrams: 18 },
      { type: 'almuerzo', food: 'Puré suave de camote y pechuga licuada', volumeMl: 120, proteinGrams: 20 },
    ],
    symptoms: { nausea: true, notes: 'Sensación de plenitud rápida al almuerzo.' },
  })
  await ensureDailyLog(payload, {
    patient: jose.id,
    daysAgo: 0,
    weightKg: 116.5,
    waterMl: 650,
    proteinGrams: 30,
    supplements: ['multivitamínico'],
    meals: [
      { type: 'desayuno', food: 'Caldo concentrado de pollo licuado', volumeMl: 120, proteinGrams: 14 },
      { type: 'almuerzo', food: 'Puré de papa amarilla con pescado licuado', volumeMl: 130, proteinGrams: 16 },
    ],
    symptoms: {
      nausea: true,
      postprandialTachycardia: true,
      heartRate: 118,
      notes: 'Palpitaciones 20 minutos después del almuerzo.',
    },
  })

  // Bitácoras Camila Rojas (alta adherencia)
  for (const item of [
    { daysAgo: 2, waterMl: 1800, protein: 62, weightKg: 84.5 },
    { daysAgo: 1, waterMl: 1850, protein: 64, weightKg: 84.2 },
    { daysAgo: 0, waterMl: 1600, protein: 58, weightKg: 84.0 },
  ]) {
    await ensureDailyLog(payload, {
      patient: camila.id,
      daysAgo: item.daysAgo,
      weightKg: item.weightKg,
      waterMl: item.waterMl,
      proteinGrams: item.protein,
      supplements: ['multivitamínico', 'calcio', 'vitamina-b12'],
      meals: [
        { type: 'desayuno', food: 'Tortilla suave de claras con palta', volumeMl: 130, proteinGrams: 18 },
        { type: 'almuerzo', food: 'Pescado a la plancha desmenuzado con quinua', volumeMl: 145, proteinGrams: 24 },
        { type: 'cena', food: 'Pechuga deshilachada con puré de coliflor', volumeMl: 130, proteinGrams: item.protein - 42 },
      ],
    })
  }

  // Fuentes clínicas RAG
  await ensureKnowledgeSource(payload, {
    title: 'Guía Clínica de Nutrición Perioperatoria en Cirugía Bariátrica',
    organization: 'ASMBS',
    edition: 'Actualización 2024',
    sourceUrl: 'https://asmbs.org',
    chunks: [
      {
        heading: 'Meta proteica y control de volumen gástrico',
        content:
          'Los pacientes post-manga gástrica y bypass en Y de Roux requieren entre 60 y 80 g de proteína de alto valor biológico al día. Las porciones sólidas o blandas no deben superar 100 a 150 ml por ingesta en etapas intermedias, masticando lentamente cada bocado (20 a 30 segundos).',
      },
      {
        heading: 'Separación de líquidos e hidratación',
        content:
          'Para evitar distensión del reservorio gástrico, vómitos y vaciamiento rápido, se debe evitar beber líquidos durante las comidas y esperar al menos 30 minutos antes y después de ingerir alimentos sólidos. Meta mínima de hidratación: 1.5 a 1.8 litros diarios en sorbos pequeños.',
      },
      {
        heading: 'Suplementación micronutricional',
        content:
          'La suplementación diaria incluye multivitamínico bariátrico completo, citrato de calcio con vitamina D, vitamina B12 y hierro según control sérico. El calcio debe separarse al menos 2 horas de la toma de hierro para no competir por la absorción.',
      },
    ],
  })

  await ensureKnowledgeSource(payload, {
    title: 'Consenso de Seguimiento Nutricional y Prevención de Complicaciones',
    organization: 'IFSO',
    edition: '2023',
    sourceUrl: 'https://ifso.com',
    chunks: [
      {
        heading: 'Síndrome de dumping y taquicardia postprandial',
        content:
          'El consumo de azúcares simples, bebidas azucaradas o volúmenes elevados puede desencadenar dumping temprano con taquicardia, sudoración, náuseas o mareos dentro de los 15 a 30 minutos posteriores a comer. Ante taquicardia postprandial o vómitos persistentes se debe suspender la ingesta y consultar al equipo bariátrico.',
      },
      {
        heading: 'Progresión de texturas y señales de alarma',
        content:
          'La transición alimentaria progresa desde líquidos claros a purés, textura blanda y finalmente sólidos adaptados hacia el quinto mes. Signos como vómitos repetidos, incapacidad para hidratarse o dolor abdominal intenso requieren valoración médica urgente.',
      },
    ],
  })

  await ensureKnowledgeSource(payload, {
    title: 'Orientación Alimentaria Postoperatoria y Seguridad Alimentaria',
    organization: 'MINSA',
    edition: 'Lineamiento Clínico',
    sourceUrl: 'https://www.gob.pe/minsa',
    chunks: [
      {
        heading: 'Preparaciones locales seguras sin irritantes',
        content:
          'En la gastronomía peruana adaptada, se recomienda evitar ajíes picantes, frituras, aderezos con exceso de aceite, embutidos y bebidas gasificadas durante la recuperación bariátrica. Priorizar cocciones al vapor, sancochado o guisos ligeros sin condimentos irritantes.',
      },
      {
        heading: 'Higiene y cocción de alimentos proteicos',
        content:
          'En pacientes post-cirugía bariátrica se sugiere preferir carnes blancas magras (pollo, pavo, pescado blanco fresco bien cocido) en lugar de preparaciones crudas en etapas tempranas o medias, cuidando la temperatura tibia y textura suave.',
      },
    ],
  })

  await ensureKnowledgeSource(payload, {
    title: 'Tablas Peruanas y Adaptación de Platos Limeños',
    organization: 'CENAN',
    edition: 'Edición Perú',
    sourceUrl: 'https://web.ins.gob.pe',
    chunks: [
      {
        heading: 'Purés y preparaciones limeñas adaptadas',
        content:
          'Alternativas limeñas recomendadas a partir de textura blanda y mes 5+: puré de zapallo macre o papa amarilla enriquecido con pollo deshilachado o huevo; pescado blanco (lenguado, perico o bonito magro) al vapor con quinua bien cocida; causa limeña ligera sin ají irritante y con mínimo aceite vegetal rellena de pollo desmenuzado o atún al agua.',
      },
      {
        heading: 'Caldos y proteínas de alta densidad nutricional',
        content:
          'Un caldo de pollo o pescado debe servirse desgrasado y acompañado de la presa desmenuzada para aportar proteína efectiva, cuidando que el volumen total de la taza no supere los 150 ml por toma para evitar sobrellenado gástrico.',
      },
    ],
  })

  console.log('Seed clínico de Recupera completado correctamente.')
}

runSeed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error ejecutando seed:', error)
    process.exit(1)
  })
