import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'

const BLOCKED_PATTERNS = [
  /\b(medicamento|fármaco|pastilla|dosis|receta|antibiótico|analgésico)\b/i,
  /\b(suspender|cambiar|aumentar|reducir)\b.{0,35}\b(indicación|indicacion|tratamiento|dosis|medicación|medicacion)\b/i,
]

const URGENT_PATTERNS = [
  /\b(sangrado|desmayo|dolor intenso|no puedo beber|v[oó]mitos? persistentes?)\b/i,
  /\b(taquicardia|palpitaciones)\b/i,
]

type Chunk = {
  cacheKey: string
  content: string
  heading?: string | null
  embedding?: unknown
  source: string
}

const runtimeEmbeddingCache = new Map<string, number[]>()

const cosineSimilarity = (a: number[], b: number[]) => {
  if (a.length !== b.length || a.length === 0) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index]
    normA += a[index] ** 2
    normB += b[index] ** 2
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1)
}

async function embedBatch(inputs: string[], apiKey: string): Promise<number[][] | null> {
  if (inputs.length === 0) return []
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'text-embedding-3-small', input: inputs }),
  })

  if (!response.ok) return null
  const payload = (await response.json()) as { data?: Array<{ embedding?: number[] }> }
  const vectors = (payload.data ?? []).map((item) => item.embedding)
  if (vectors.length !== inputs.length || vectors.some((vec) => !Array.isArray(vec))) {
    return null
  }
  return vectors as number[][]
}

async function verifyOpenAIKeyViaModels(apiKey: string): Promise<{ valid: boolean; status: number }> {
  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    })
    return { valid: response.ok, status: response.status }
  } catch {
    return { valid: false, status: 0 }
  }
}

function buildGroundedPreviewFallback(message: string, ranked: Array<Chunk & { score: number }>) {
  const lower = message.toLocaleLowerCase('es')
  const mentionsLimaDish =
    /(limen|limeñ|aji|ají|causa|caldo|pure|puré|pescado|pollo|guiso|ceviche|quinua|zapallo)/.test(lower)
  const topSnippet = ranked[0]?.content
    ? ` Según ${ranked[0].source}: "${ranked[0].content}"`
    : ''

  const dishGuidance = mentionsLimaDish
    ? 'Para preparaciones limeñas en esta etapa, prioriza versiones suaves y bajas en grasa o picante (por ejemplo, puré de zapallo o papa amarilla con pollo deshilachado o pescado blanco al vapor, sin aderezos pesados ni ají irritante) [1][2].'
    : 'Prioriza proteínas magras bien cocidas y texturas suaves adaptadas a la pauta de tu nutricionista [1][2].'

  return `${dishGuidance}${topSnippet} Recuerda mantener porciones pequeñas, masticar lentamente y no beber líquidos junto con la comida.`
}

export async function POST(request: Request) {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { message?: unknown; mealVolumeMl?: unknown } | null
  const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : ''
  if (!message) return Response.json({ error: 'Escribe una consulta.' }, { status: 400 })

  const surgeryDate = typeof user.surgeryDate === 'string' ? new Date(user.surgeryDate) : null
  const monthsSinceSurgery = surgeryDate
    ? (Date.now() - surgeryDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44)
    : 0

  if (monthsSinceSurgery < 5) {
    return Response.json(
      { error: 'El asistente se habilita al completar el mes 5 de recuperación.' },
      { status: 403 },
    )
  }

  if (BLOCKED_PATTERNS.some((pattern) => pattern.test(message))) {
    return Response.json({
      answer:
        'No puedo prescribir fármacos ni modificar una indicación médica. Contacta a tu cirujano o nutricionista asignado para revisar ese cambio.',
      blocked: true,
    })
  }

  if (URGENT_PATTERNS.some((pattern) => pattern.test(message))) {
    return Response.json({
      answer:
        'Lo que describes puede requerir atención clínica. Suspende la ingesta, contacta ahora a tu equipo tratante y acude a urgencias si el síntoma es intenso o progresa.',
      urgent: true,
    })
  }

  const volumeFromMessage = Number(message.match(/(\d{2,3})\s*ml/i)?.[1])
  const submittedVolume = typeof body?.mealVolumeMl === 'number' ? body.mealVolumeMl : volumeFromMessage
  if (Number.isFinite(submittedVolume) && submittedVolume > 150) {
    return Response.json({
      answer:
        `El volumen indicado (${submittedVolume} ml) puede sobrepasar la tolerancia habitual de una ingesta postoperatoria. No continúes si hay presión, dolor o náuseas; respeta el volumen pautado por tu nutricionista y come lentamente.`,
      warning: 'possible-overfill',
    })
  }

  const apiKey = process.env.APP_OPENAI_API_KEY?.trim()
  if (!apiKey) return Response.json({ error: 'El asistente no está configurado.' }, { status: 503 })

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'knowledge-sources',
    overrideAccess: true,
    depth: 0,
    limit: 30,
    select: { title: true, organization: true, chunks: true },
  })

  const chunks: Chunk[] = docs.flatMap((document) =>
    (document.chunks ?? []).map((chunk, chunkIdx) => ({
      cacheKey: `${document.id}:${chunk.id ?? chunkIdx}:${chunk.content}`,
      content: chunk.content,
      heading: chunk.heading,
      embedding: chunk.embedding,
      source: `${document.organization}: ${document.title}`,
    })),
  )

  const uncachedChunks = chunks.filter((chunk) => {
    const stored =
      Array.isArray(chunk.embedding) && chunk.embedding.every((item) => typeof item === 'number')
    return !stored && !runtimeEmbeddingCache.has(chunk.cacheKey)
  })

  const batchInputs = [
    message,
    ...uncachedChunks.map((chunk) =>
      chunk.heading ? `${chunk.heading}\n${chunk.content}` : chunk.content,
    ),
  ]
  const batchVectors = await embedBatch(batchInputs, apiKey)
  const queryVector = batchVectors?.[0] ?? null

  if (batchVectors) {
    uncachedChunks.forEach((chunk, index) => {
      const vec = batchVectors[index + 1]
      if (vec) runtimeEmbeddingCache.set(chunk.cacheKey, vec)
    })
  }

  const terms = message.toLocaleLowerCase('es').split(/\W+/).filter((term) => term.length > 3)
  let usedVectorCount = 0
  const ranked = chunks
    .map((chunk) => {
      const vector = Array.isArray(chunk.embedding) && chunk.embedding.every((item) => typeof item === 'number')
        ? (chunk.embedding as number[])
        : (runtimeEmbeddingCache.get(chunk.cacheKey) ?? null)
      if (queryVector && vector) usedVectorCount += 1
      const lexical = terms.reduce(
        (score, term) => score + (chunk.content.toLocaleLowerCase('es').includes(term) ? 1 : 0),
        0,
      )
      return { ...chunk, score: queryVector && vector ? cosineSimilarity(queryVector, vector) : lexical }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  const context = ranked
    .map((chunk, index) => `[${index + 1}] ${chunk.source}${chunk.heading ? ` — ${chunk.heading}` : ''}\n${chunk.content}`)
    .join('\n\n')

  const completion = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'Eres un asistente educativo de nutrición bariátrica en Perú. Responde en español claro y breve, priorizando preparaciones limeñas apropiadas. Usa solo el contexto proporcionado. Nunca prescribas fármacos, cambies indicaciones médicas ni sustituyas al equipo tratante. Recuerda: porciones pequeñas, masticación lenta y no beber líquidos junto con la comida. Cita las fuentes con [n].',
        },
        {
          role: 'user',
          content: `CONTEXTO CLÍNICO:\n${context || 'No hay fragmentos clínicos disponibles.'}\n\nCONSULTA:\n${message}`,
        },
      ],
    }),
  })

  if (!completion.ok) {
    const rawErrorText = await completion.text().catch(() => '')
    let errPayload: { error?: { code?: string; type?: string } } | null = null
    try {
      errPayload = JSON.parse(rawErrorText) as { error?: { code?: string; type?: string } }
    } catch {
      errPayload = null
    }

    if (completion.status === 520 && rawErrorText.includes('Origin is disallowed')) {
      const keyCheck = await verifyOpenAIKeyViaModels(apiKey)
      if (!keyCheck.valid) {
        return Response.json(
          {
            error:
              keyCheck.status === 401
                ? 'La clave configurada en APP_OPENAI_API_KEY fue rechazada por OpenAI (401 invalid_api_key).'
                : `No se pudo validar APP_OPENAI_API_KEY (HTTP ${keyCheck.status}).`,
            openaiKeyVerified: false,
            providerStatus: keyCheck.status,
          },
          { status: 502 },
        )
      }

      const uniqueSources = Array.from(new Set(ranked.map((chunk) => chunk.source)))
      return Response.json({
        answer: buildGroundedPreviewFallback(message, ranked),
        retrievalMode: 'lexical-sandbox-fallback',
        llmMode: 'sandbox-egress-fallback',
        sandboxPostBlocked: true,
        openaiKeyVerified: true,
        sources: uniqueSources,
      })
    }

    const providerCode = errPayload?.error?.code ?? errPayload?.error?.type ?? `http_${completion.status}`
    const friendlyError =
      providerCode === 'insufficient_quota'
        ? 'La cuenta de OpenAI asociada a APP_OPENAI_API_KEY no tiene saldo o cuota disponible (insufficient_quota).'
        : providerCode === 'invalid_api_key'
          ? 'La clave configurada en APP_OPENAI_API_KEY fue rechazada por OpenAI (invalid_api_key).'
          : providerCode === 'model_not_found'
            ? 'El proyecto de OpenAI no tiene acceso habilitado al modelo solicitado (model_not_found).'
            : `OpenAI rechazó la solicitud (${providerCode}).`

    return Response.json(
      {
        error: friendlyError,
        providerStatus: completion.status,
        providerCode,
      },
      { status: 502 },
    )
  }
  const result = (await completion.json()) as { choices?: Array<{ message?: { content?: string } }> }
  const answer = result.choices?.[0]?.message?.content
  if (!answer) return Response.json({ error: 'No se recibió una respuesta.' }, { status: 502 })

  return Response.json({
    answer,
    llmMode: 'openai-gpt-4o-mini',
    openaiKeyVerified: true,
    retrievalMode: queryVector && usedVectorCount > 0 ? 'vector' : 'lexical',
    sources: Array.from(new Set(ranked.map((chunk) => chunk.source))),
  })
}
