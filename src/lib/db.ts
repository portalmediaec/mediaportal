import { PrismaClient } from '@prisma/client'
import { PrismaLibSql } from '@prisma/adapter-libsql'

// ─── Configuración de base de datos ───
// Prioridad:
// 1. MEDIAPORTAL_DB_URL + MEDIAPORTAL_DB_TOKEN (añadidas manualmente en Vercel)
// 2. TURSO_DATABASE_URL + TURSO_AUTH_TOKEN (de la integración de Turso)
// 3. SQLite local (desarrollo)
function getTursoConfig() {
  const customUrl = process.env.MEDIAPORTAL_DB_URL
  const customToken = process.env.MEDIAPORTAL_DB_TOKEN
  if (customUrl && customToken) {
    return { url: customUrl, token: customToken }
  }
  const tursoUrl = process.env.TURSO_DATABASE_URL
  const tursoToken = process.env.TURSO_AUTH_TOKEN
  if (tursoUrl && tursoToken) {
    return { url: tursoUrl, token: tursoToken }
  }
  return null
}

// Prisma requiere DATABASE_URL para validar el schema al inicializar.
// Si no existe, la derivamos de la configuración disponible.
if (!process.env.DATABASE_URL) {
  const turso = getTursoConfig()
  if (turso) {
    process.env.DATABASE_URL = `${turso.url}?authToken=${turso.token}`
  } else {
    process.env.DATABASE_URL = 'file:./db/local.db'
  }
}

function createPrismaClient() {
  const turso = getTursoConfig()
  if (turso) {
    // Turso (libSQL) via driver adapter
    const adapter = new PrismaLibSql({ url: turso.url, authToken: turso.token })
    return new PrismaClient({ adapter })
  }
  // Desarrollo local: SQLite
  return new PrismaClient({
    log: process.env.NODE_ENV !== 'production' ? ['warn', 'error'] : ['error'],
  })
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
