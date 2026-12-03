// Helper de almacenamiento de imágenes
// - Producción (Vercel): usa Vercel Blob (almacenamiento en la nube)
// - Desarrollo local: guarda en /public/uploads (filesystem)
//
// Estrategia: intentar Blob primero (put), y si falla (ej: desarrollo
// local sin token), usar filesystem como fallback.

import { put, del } from '@vercel/blob'

export type StoredFile = {
  url: string
  filename: string
  size: number
  ext: string
}

/**
 * Guarda un archivo subido. Intenta Vercel Blob primero; si falla,
 * guarda localmente en /public/uploads (solo para desarrollo).
 */
export async function storeFile(file: File | Blob, originalName?: string): Promise<StoredFile> {
  const name = originalName || (file as File).name || 'file'
  const ext = name.split('.').pop()?.toLowerCase() || 'bin'
  const buf = Buffer.from(await file.arrayBuffer())
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`

  // Intentar Vercel Blob (funciona en producción con token configurado)
  try {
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
  } catch (blobError) {
    const errMsg = (blobError as Error).message || String(blobError)
    // En producción: NO ocultar el error del blob (para poder diagnosticar)
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`BLOB_PUT_ERROR: ${errMsg}`)
    }
    // En desarrollo local: fallback a filesystem
    console.log('Blob no disponible, usando filesystem local:', errMsg.slice(0, 100))
  }

  // Desarrollo local: filesystem
  const { writeFile, mkdir } = await import('fs/promises')
  const path = await import('path')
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
      // Vercel Blob
      await del(url)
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
 * Verifica si una URL apunta a un archivo almacenado
 */
export function isStoredUrl(url: string): boolean {
  return url.startsWith('/uploads/') || url.includes('.blob.vercel-storage.com')
}
