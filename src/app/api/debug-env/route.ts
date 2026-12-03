import { NextResponse } from 'next/server'

// Endpoint temporal de diagnóstico para ver qué variables llegan al runtime
export async function GET() {
  const customUrl = process.env.MEDIAPORTAL_DB_URL || null
  const customToken = process.env.MEDIAPORTAL_DB_TOKEN || null

  return NextResponse.json({
    NODE_ENV: process.env.NODE_ENV,
    // Base de datos
    hasCustomDbUrl: Boolean(customUrl),
    hasCustomDbToken: Boolean(customToken),
    // Blob storage
    hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    hasBlobStoreId: Boolean(process.env.BLOB_STORE_ID),
    blobStoreIdPrefix: process.env.BLOB_STORE_ID?.slice(0, 20) || null,
    hasOidcToken: Boolean(process.env.VERCEL_OIDC_TOKEN),
    // Combinación que el SDK usa para autenticar
    blobAuthMode: process.env.BLOB_READ_WRITE_TOKEN
      ? 'token'
      : process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN
        ? 'oidc'
        : 'none',
    // Otras
    hasAuthSecret: Boolean(process.env.AUTH_SECRET),
  })
}
