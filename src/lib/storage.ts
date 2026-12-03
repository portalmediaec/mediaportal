// Helper de almacenamiento de imágenes
// - Producción (Vercel): usa Vercel Blob (almacenamiento en la nube)
//   Autenticación automática vía VERCEL_OIDC_TOKEN + BLOB_STORE_ID (o BLOB_READ_WRITE_TOKEN)
// - Desarrollo local: guarda en /public/uploads (filesystem)

import { put, del } from '@vercel/blob'

// El Blob está disponible si:
// 1. Hay token explícito (BLOB_READ_WRITE_TOKEN), o
// 2. Estamos en Vercel con BLOB_STORE_ID (el SDK usa VERCEL_OIDC_TOKEN automáticamente)
export const isBlobConfigured = (): boolean =>
  Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)
  )

export type StoredFile = {
  url: string
  filename: string
  size: number
  ext: string
}

/**
 * Guarda un archivo subido. Si Vercel Blob está configurado, lo sube a la nube;
 * si no, lo guarda localmente en /public/uploads.
 */
export async function storeFile(file: File | Blob, originalName?: string): Promise<StoredFile> {
  const name = originalName || (file as File).name || 'file'
  const ext = name.split('.').pop()?.toLowerCase() || 'bin'
  const buf = Buffer.from(await file.arrayBuffer())

  // Debug: ver qué ve la función en runtime
  const hasToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN)
  const tokenLen = process.env.BLOB_READ_WRITE_TOKEN?.length || 0
  console.log('DEBUG storeFile: hasToken=', hasToken, 'tokenLen=', tokenLen, 'isBlobConfigured=', isBlobConfigured())

  if (isBlobConfigured()) {
    // Producción: Vercel Blob
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`
    const blob = await put(safeName, buf, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.type || undefined,
    })
    return {
      url: blob.url,
      filename: safeName,
      size: buf.length,
      ext,
    }
  }

  // Desarrollo local: filesystem
  console.log('DEBUG storeFile: usando FILESYSTEM fallback')
  const { writeFile, mkdir } = await import('fs/promises')
  const path = await import('path')
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`
  const dir = path.join(process.cwd(), 'public', 'uploads')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, safeName), buf)
  return {
    url: `/uploads/${safeName}`,
    filename: safeName,
    size: buf.length,
    ext,
  }
}

/**
 * Elimina un archivo. Funciona tanto para Vercel Blob (URL completa)
 * como para filesystem local (path relativo).
 */
export async function deleteStoredFile(url: string): Promise<void> {
  if (!url) return
  try {
    if (url.startsWith('http')) {
      // Vercel Blob: necesita la URL completa
      if (isBlobConfigured()) {
        await del(url)
      }
    } else if (url.startsWith('/uploads/')) {
      // Filesystem local
      const { unlink } = await import('fs/promises')
      const path = await import('path')
      const filepath = path.join(process.cwd(), 'public', url)
      await unlink(filepath).catch(() => {})
    }
  } catch (e) {
    console.error('deleteStoredFile error', e)
  }
}

/**
 * Verifica si una URL apunta a un archivo almacenado (Blob o local)
 */
export function isStoredUrl(url: string): boolean {
  return url.startsWith('/uploads/') || (url.startsWith('http') && isBlobConfigured())
}
