import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { es as adminLanguage } from '@payloadcms/translations/languages/es'
import { buildConfig } from 'payload'
import { Admins } from './collections/Admins'
import { AssistantMessages } from './collections/AssistantMessages'
import { DailyLogs } from './collections/DailyLogs'
import { Folders } from './collections/Folders'
import { KnowledgeSources } from './collections/KnowledgeSources'
import { Media } from './collections/Media'
import { Prescriptions } from './collections/Prescriptions'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const databaseUrl = process.env.DATABASE_URI || 'file:./data/recupera.db'
if (databaseUrl.startsWith('file:')) {
  const dbPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), databaseUrl.replace(/^file:/, ''))
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
}

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || 'recupera-local-dev-secret-change-in-production',
  cors: '*',
  db: sqliteAdapter({
    client: {
      url: databaseUrl,
    },
    push: true,
  }),
  editor: lexicalEditor(),
  admin: {
    user: Admins.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'es',
    supportedLanguages: { es: adminLanguage },
  },
  collections: [
    Admins,
    Users,
    DailyLogs,
    Prescriptions,
    KnowledgeSources,
    AssistantMessages,
    Media,
    Folders,
    Tags,
  ],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  plugins: [mcpPlugin({})],
})
