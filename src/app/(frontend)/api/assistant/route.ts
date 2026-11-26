import https from 'node:https'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { getCurrentAppUser } from '@/lib/app-auth'
import { DEFAULT_TARGETS, getRecoveryInfo, normalizeId } from '@/lib/clinical'

function postJsonIpv4(
  urlString: string,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  timeoutMs = 20000,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString)
    const payload = JSON.stringify(body)
    const req = https.request(
      {
        hostname: url.hostname,
        port: url.port ? Number(url.port) : 443,
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        family: 4,
        timeout: timeoutMs,
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 500,
            body: Buffer.concat(chunks).toString('utf8'),
          })
        })
      },
    )
    req.on('timeout', () => req.destroy(new Error('ETIMEDOUT')))
    req.on('error', reject)
    req.write(payload)
    req.end()
  })
}

const BLOCKED_PATTERNS = [
  /\b(medicamento|fármaco|farmaco|pastilla|dosis|receta|antibiótico|antibiotico|analgésico|analgesico|omeprazol|ibuprofeno|paracetamol)\b/i,
  /\b(suspender|cambiar|aumentar|reducir|tomar)\b.{0,35}\b(indicación|indicacion|tratamiento|dosis|medicación|medicacion|pastilla)\b/i,
]

const URGENT_PATTERNS = [
  /\b(sangrado|desmayo|dolor intenso|no puedo beber|v[oó]mitos? persistentes?|hematemesis|melena)\b/i,
  /\b(taquicardia|palpitaciones)\b/i,
]

const SPANISH_STOPWORDS = new Set([
  'para', 'como', 'cómo', 'esta', 'este', 'esto', 'estos', 'estas', 'sobre',
  'pero', 'porque', 'cuando', 'donde', 'quien', 'cual', 'unos', 'unas', 'tiene',
  'tengo', 'puedo', 'quiero', 'hacer', 'tomar', 'comer', 'algo', 'despues',
  'después', 'antes', 'entre', 'hacia', 'desde', 'hasta', 'muy', 'mas', 'más',
])

type Chunk = {
  content: string
  heading?: string | null
  embedding?: unknown
  source: string
}

const normalizeText = (value: string) =>
  value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const extractTerms = (message: string) =>
  normalizeText(message)
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 3 && !SPANISH_STOPWORDS.has(term))

function buildLocalRagAnswer(
  message: string,
  ranked: Array<Chunk & { score: number }>,
  maxMealVolumeMl: number,
) {
  const lower = normalizeText(message)
  const mentionsLimaDish =
    /(limen|aji|causa|caldo|pure|pescado|pollo|guiso|ceviche|quinua|zapallo|papa|sudado|almuerzo|cena)/.test(
      lower,
    )

  const snippets = ranked
    .slice(0, 2)
    .filter((item) => item.content)
    .map(
      (item, index) =>
        `[${index + 1}] ${item.source}${item.heading ? ` (${item.heading})` : ''}: ${item.content}`,
    )

  const intro = mentionsLimaDish
    ? `Para preparaciones limeñas en tu etapa actual, prioriza proteínas magras bien cocidas, texturas suaves sin aderezos pesados ni ají irritante, y respeta un volumen máximo de ${maxMealVolumeMl} ml por ingesta.`
    : `De acuerdo con las guías clínicas cargadas, prioriza proteína de alto valor biológico, porciones de hasta ${maxMealVolumeMl} ml, masticación lenta y separación de líquidos por 30 minutos.`

  if (snippets.length === 0) {
    return `${intro} Recuerda seguir la pauta personalizada de tu nutricionista.`
  }

  return `${intro}\n\nRespaldo clínico:\n${snippets.join('\n')}`
}

async function saveChatTurn(
  payload: Payload,
  patientId: number,
  userMessage: string,
  assistantReply: {
    text: string
    badge: string
    tone: 'normal' | 'warning' | 'danger'
    sources?: string[]
    notice?: string
  },
) {
  await payload.create({
    collection: 'assistant-messages',
    overrideAccess: true,
    data: {
      patient: patientId,
      role: 'user',
      text: userMessage,
      tone: 'normal',
    },
  })

  await payload.create({
    collection: 'assistant-messages',
    overrideAccess: true,
    data: {
      patient: patientId,
      role: 'assistant',
      text: assistantReply.text,
      badge: assistantReply.badge,
      tone: assistantReply.tone,
      sources: assistantReply.sources ?? [],
      notice: assistantReply.notice,
    },
  })
}

export async function GET() {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })

  const payload = await getPayload({ config })
  const res = await payload.find({
    collection: 'assistant-messages',
    overrideAccess: true,
    where: {
      patient: { equals: normalizeId(user.id) },
    },
    sort: 'createdAt',
    limit: 60,
    depth: 0,
  })

  return Response.json({
    messages: res.docs.map((doc) => ({
      id: String(doc.id),
      role: doc.role,
      text: doc.text,
      badge: doc.badge ?? undefined,
      tone: doc.tone ?? 'normal',
      sources: Array.isArray(doc.sources) ? doc.sources.map(String) : undefined,
      notice: doc.notice ?? undefined,
      createdAt: doc.createdAt,
    })),
  })
}

export async function DELETE() {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })

  const payload = await getPayload({ config })
  await payload.delete({
    collection: 'assistant-messages',
    overrideAccess: true,
    where: {
      patient: { equals: normalizeId(user.id) },
    },
  })

  return Response.json({ ok: true })
}

export async function POST(request: Request) {
  const user = await getCurrentAppUser()
  if (!user) return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as {
    message?: unknown
    mealVolumeMl?: unknown
  } | null
  const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : ''
  if (!message) return Response.json({ error: 'Escribe una consulta.' }, { status: 400 })

  const recovery = getRecoveryInfo(typeof user.surgeryDate === 'string' ? user.surgeryDate : null)
  const isUnlocked = user.role === 'professional' ? true : recovery.assistantUnlocked

  if (!isUnlocked) {
    return Response.json(
      { error: 'El asistente se habilita al completar el mes 5 de recuperación.' },
      { status: 403 },
    )
  }

  const payload = await getPayload({ config })
  const patientId = normalizeId(user.id)

  if (BLOCKED_PATTERNS.some((pattern) => pattern.test(message))) {
    const answer =
      'No puedo prescribir fármacos ni modificar una indicación médica. Contacta a tu cirujano o nutricionista asignado para revisar ese cambio.'
    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: 'Guardrail: bloqueo farmacológico',
      tone: 'warning',
    })
    return Response.json({ answer, blocked: true })
  }

  if (URGENT_PATTERNS.some((pattern) => pattern.test(message))) {
    const answer =
      'Lo que describes puede requerir atención clínica. Suspende la ingesta, contacta ahora a tu equipo tratante y acude a urgencias si el síntoma es intenso o progresa.'
    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: 'Guardrail: alerta clínica urgente',
      tone: 'danger',
    })
    return Response.json({ answer, urgent: true })
  }

  const prescriptionRes = await payload.find({
    collection: 'prescriptions',
    overrideAccess: true,
    where: { patient: { equals: patientId } },
    sort: '-effectiveFrom',
    limit: 1,
    depth: 0,
  })
  const prescription = prescriptionRes.docs[0]
  const maxMealVolumeMl = prescription?.maxMealVolumeMl ?? DEFAULT_TARGETS.maxMealVolumeMl
  const dailyProteinGrams = prescription?.dailyProteinGrams ?? DEFAULT_TARGETS.dailyProteinGrams
  const dailyWaterMl = prescription?.dailyWaterMl ?? DEFAULT_TARGETS.dailyWaterMl

  const volumeMatch = message.match(/(\d{2,4})\s*ml/i)?.[1]
  const volumeFromMessage = volumeMatch ? Number(volumeMatch) : Number.NaN
  const submittedVolume =
    typeof body?.mealVolumeMl === 'number' ? body.mealVolumeMl : volumeFromMessage

  if (Number.isFinite(submittedVolume) && submittedVolume > maxMealVolumeMl) {
    const answer = `El volumen indicado (${submittedVolume} ml) supera el máximo pautado de ${maxMealVolumeMl} ml por ingesta. Reduce la porción, come lentamente y detén la ingesta ante cualquier presión o náusea.`
    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: 'Guardrail: riesgo de sobrellenado',
      tone: 'warning',
    })
    return Response.json({ answer, warning: 'possible-overfill' })
  }

  const { docs } = await payload.find({
    collection: 'knowledge-sources',
    overrideAccess: true,
    depth: 0,
    limit: 30,
    select: { title: true, organization: true, chunks: true },
  })

  const chunks: Chunk[] = docs.flatMap((document) =>
    (document.chunks ?? []).map((chunk) => ({
      content: chunk.content,
      heading: chunk.heading,
      embedding: chunk.embedding,
      source: `${document.organization}: ${document.title}`,
    })),
  )

  const terms = extractTerms(message)
  const ranked = chunks
    .map((chunk) => {
      const normalizedHeading = normalizeText(chunk.heading ?? '')
      const normalizedContent = normalizeText(chunk.content)
      const lexicalScore = terms.reduce((score, term) => {
        const headingHit = normalizedHeading.includes(term) ? 2 : 0
        const contentHit = normalizedContent.includes(term) ? 1 : 0
        return score + headingHit + contentHit
      }, 0)
      return { ...chunk, score: lexicalScore }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  const topSources = Array.from(new Set(ranked.filter((c) => c.content).map((c) => c.source)))
  const context = ranked
    .map(
      (chunk, index) =>
        `[${index + 1}] ${chunk.source}${chunk.heading ? ` — ${chunk.heading}` : ''}\n${chunk.content}`,
    )
    .join('\n\n')

  const groqKey = process.env.GROQ_API_KEY?.trim()
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim()
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000'

  const llmProvider = groqKey
    ? {
        mode: 'groq' as const,
        label: 'Groq',
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: groqKey,
        model: process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
        extraHeaders: {} as Record<string, string>,
      }
    : openRouterKey
      ? {
          mode: 'openrouter' as const,
          label: 'OpenRouter',
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model: process.env.OPENROUTER_MODEL?.trim() || 'openrouter/free',
          extraHeaders: {
            'HTTP-Referer': siteUrl,
            'X-Title': 'Asclepius Bariatric Care',
          },
        }
      : null

  if (!llmProvider) {
    const answer = buildLocalRagAnswer(message, ranked, maxMealVolumeMl)
    const notice = 'GROQ_API_KEY no está configurada; respondiendo con el motor RAG clínico local.'
    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: 'RAG clínico local (ASMBS/IFSO/MINSA/CENAN)',
      tone: 'normal',
      sources: topSources,
      notice,
    })
    return Response.json({
      answer,
      llmMode: 'local-rag-fallback',
      retrievalMode: 'lexical',
      providerNotice: notice,
      sources: topSources,
    })
  }

  const patientSummary = [
    `Fase actual: ${recovery.phaseTitle}`,
    user.surgeryTechnique ? `Técnica: ${user.surgeryTechnique}` : null,
    `Metas diarias: ${dailyProteinGrams} g proteína, ${dailyWaterMl} ml agua, máximo ${maxMealVolumeMl} ml por ingesta`,
  ]
    .filter(Boolean)
    .join(' | ')

  try {
    const completion = await postJsonIpv4(
      llmProvider.endpoint,
      {
        Authorization: `Bearer ${llmProvider.apiKey}`,
        'Content-Type': 'application/json',
        ...llmProvider.extraHeaders,
      },
      {
        model: llmProvider.model,
        temperature: 0.2,
        max_tokens: 450,
        messages: [
          {
            role: 'system',
            content:
              'Eres Asistente Nutri de Asclepius, asistente educativo de nutrición bariátrica en Perú. Responde en español claro y breve, priorizando preparaciones limeñas seguras. Usa exclusivamente el contexto clínico proporcionado. Nunca prescribas fármacos, modifiques dosis ni sustituyas al equipo médico. Recuerda siempre porciones pequeñas, masticación lenta y separar líquidos 30 minutos de las comidas. Cita las fuentes como [1], [2].',
          },
          {
            role: 'user',
            content: `PERFIL CLÍNICO:\n${patientSummary}\n\nCONTEXTO CLÍNICO:\n${context || 'No hay fragmentos disponibles.'}\n\nCONSULTA:\n${message}`,
          },
        ],
      },
    )

    if (completion.status < 200 || completion.status >= 300) {
      const answer = buildLocalRagAnswer(message, ranked, maxMealVolumeMl)
      const notice = `${llmProvider.label} devolvió HTTP ${completion.status}; se usó respaldo RAG local.`
      await saveChatTurn(payload, patientId, message, {
        text: answer,
        badge: 'RAG clínico local (ASMBS/IFSO/MINSA/CENAN)',
        tone: 'normal',
        sources: topSources,
        notice,
      })
      return Response.json({
        answer,
        llmMode: 'local-rag-fallback',
        retrievalMode: 'lexical',
        providerNotice: notice,
        sources: topSources,
      })
    }

    const result = JSON.parse(completion.body) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const answer = result.choices?.[0]?.message?.content?.trim()

    if (!answer) {
      const fallbackAnswer = buildLocalRagAnswer(message, ranked, maxMealVolumeMl)
      const notice = `${llmProvider.label} devolvió una respuesta vacía; se usó respaldo RAG local.`
      await saveChatTurn(payload, patientId, message, {
        text: fallbackAnswer,
        badge: 'RAG clínico local (ASMBS/IFSO/MINSA/CENAN)',
        tone: 'normal',
        sources: topSources,
        notice,
      })
      return Response.json({
        answer: fallbackAnswer,
        llmMode: 'local-rag-fallback',
        retrievalMode: 'lexical',
        providerNotice: notice,
        sources: topSources,
      })
    }

    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: `${llmProvider.label} · ${llmProvider.model}`,
      tone: 'normal',
      sources: topSources,
    })

    return Response.json({
      answer,
      llmMode: llmProvider.mode,
      model: llmProvider.model,
      retrievalMode: 'lexical',
      sources: topSources,
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'error desconocido'
    const answer = buildLocalRagAnswer(message, ranked, maxMealVolumeMl)
    const notice = `No se pudo conectar con ${llmProvider.label} (${reason}); se usó respaldo RAG local.`
    await saveChatTurn(payload, patientId, message, {
      text: answer,
      badge: 'RAG clínico local (ASMBS/IFSO/MINSA/CENAN)',
      tone: 'normal',
      sources: topSources,
      notice,
    })
    return Response.json({
      answer,
      llmMode: 'local-rag-fallback',
      retrievalMode: 'lexical',
      providerNotice: notice,
      sources: topSources,
    })
  }
}
