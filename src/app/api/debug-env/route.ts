import { NextResponse } from 'next/server'

// Endpoint temporal de diagnóstico para ver qué variables llegan al runtime
export async function GET() {
  const customUrl = process.env.MEDIAPORTAL_DB_URL || null
  const customToken = process.env.MEDIAPORTAL_DB_TOKEN || null
  const integrationUrl = process.env.TURSO_DATABASE_URL || null

  return NextResponse.json({
    NODE_ENV: process.env.NODE_ENV,
    // Variables personalizadas (las que apuntan a la DB real)
    hasCustomDbUrl: Boolean(customUrl),
    hasCustomDbToken: Boolean(customToken),
    customUrlPrefix: customUrl?.slice(0, 40) || null,
    // Variables de la integración (apuntan a DB vacía)
    hasIntegrationUrl: Boolean(integrationUrl),
    integrationUrlPrefix: integrationUrl?.slice(0, 40) || null,
    // Qué conexión se usará
    usingCustom: Boolean(customUrl && customToken),
    usingIntegration: !customUrl && Boolean(integrationUrl),
    // Almacenamiento de imágenes
    hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    // Otras
    hasAuthSecret: Boolean(process.env.AUTH_SECRET),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
  })
}
