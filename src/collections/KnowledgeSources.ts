import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { professionalOrCMSAdmin } from '@/access/appAccess'

type RawChunk = {
  id?: string
  heading?: string | null
  content?: string
  embedding?: unknown
}

const populateChunkEmbeddings: CollectionBeforeChangeHook = async ({ data }) => {
  const apiKey = process.env.OPENAI_API_KEY || process.env.APP_OPENAI_API_KEY
  const chunks = Array.isArray(data?.chunks) ? (data.chunks as RawChunk[]) : null
  if (!apiKey || !chunks || chunks.length === 0) return data

  const needsEmbedding = chunks.filter(
    (chunk) =>
      typeof chunk?.content === 'string' &&
      chunk.content.trim().length > 0 &&
      !Array.isArray(chunk.embedding),
  )
  if (needsEmbedding.length === 0) return data

  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: needsEmbedding.map((chunk) =>
          chunk.heading ? `${chunk.heading}\n${chunk.content}` : String(chunk.content),
        ),
      }),
    })
    if (!response.ok) return data

    const payload = (await response.json()) as { data?: Array<{ embedding?: number[] }> }
    const vectors = payload.data ?? []
    let vectorIndex = 0
    data.chunks = chunks.map((chunk) => {
      if (
        typeof chunk?.content === 'string' &&
        chunk.content.trim().length > 0 &&
        !Array.isArray(chunk.embedding)
      ) {
        const embedding = vectors[vectorIndex]?.embedding ?? null
        vectorIndex += 1
        return { ...chunk, embedding }
      }
      return chunk
    })
  } catch {
    return data
  }

  return data
}

export const KnowledgeSources: CollectionConfig = {
  slug: 'knowledge-sources',
  labels: {
    singular: 'Fuente clínica',
    plural: 'Fuentes clínicas RAG',
  },
  access: {
    create: professionalOrCMSAdmin,
    read: professionalOrCMSAdmin,
    update: professionalOrCMSAdmin,
    delete: professionalOrCMSAdmin,
  },
  admin: {
    useAsTitle: 'title',
    group: 'Asistente clínico',
    defaultColumns: ['title', 'organization', 'edition', 'updatedAt'],
  },
  hooks: {
    beforeChange: [populateChunkEmbeddings],
  },
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true },
    {
      name: 'organization',
      label: 'Organización',
      type: 'select',
      required: true,
      options: ['ASMBS', 'IFSO', 'MINSA', 'CENAN'],
    },
    { name: 'edition', label: 'Edición o año', type: 'text' },
    { name: 'sourceUrl', label: 'URL oficial', type: 'text' },
    {
      name: 'chunks',
      label: 'Fragmentos indexados',
      type: 'array',
      required: true,
      fields: [
        { name: 'heading', label: 'Sección', type: 'text' },
        { name: 'content', label: 'Contenido', type: 'textarea', required: true },
        {
          name: 'embedding',
          label: 'Vector de embedding',
          type: 'json',
          admin: {
            description: 'Vector generado por el pipeline de indexación; no editar manualmente.',
          },
        },
      ],
    },
  ],
  timestamps: true,
  versions: false,
}
