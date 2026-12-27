// Repara las imágenes rotas: re-subiendo los archivos locales a Vercel Blob
// y actualizando los registros en la base de datos de producción.
const BASE = 'https://mediaportal-ten.vercel.app'

let cookieCache: string | null = null
async function getCookie(): Promise<string> {
  if (cookieCache) return cookieCache
  const text = await Bun.file('/tmp/cookies.txt').text()
  const line = text.split('\n').find(l => l.includes('mp_session'))
  // Netscape cookie format: domain \t flag \t path \t secure \t expiry \t name \t value
  const parts = line!.trim().split('\t')
  cookieCache = parts[5] + '=' + parts[6]
  return cookieCache
}

async function main() {
  const cookie = await getCookie()
  const all = JSON.parse(await Bun.file('/tmp/media-all.json').text())
  const broken = all.items.filter((m: any) => !m.url.includes('blob.vercel-storage.com'))
  console.log('Imagenes rotas a reparar:', broken.length)

  let ok = 0, fail = 0
  for (const old of broken) {
    try {
      const localPath = '/home/z/my-project/public/uploads/' + old.url.replace('/uploads/', '')
      const file = Bun.file(localPath)
      if (!(await file.exists())) {
        console.log('SKIP (no existe local):', old.title)
        fail++
        continue
      }

      // 1. Subir archivo a la nube con nombre derivado del titulo
      const ext = old.url.match(/\.(jpg|jpeg|png|gif|webp)$/i)?.[1] || 'jpg'
      const safeName = old.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.' + ext
      const form = new FormData()
      form.append('categoryId', old.categoryId)
      if (old.subcategoryId) form.append('subcategoryId', old.subcategoryId)
      if (old.description) form.append('description', old.description)
      if (old.externalLink) form.append('externalLink', old.externalLink)
      if (old.seoKeywords) form.append('seoKeywords', old.seoKeywords)
      if (old.tags) form.append('tags', old.tags)
      form.append('files', file, safeName)

      const upRes = await fetch(BASE + '/api/upload-media', { method: 'POST', headers: { cookie }, body: form })
      const upJson = await upRes.json()
      if (!upRes.ok) {
        console.log('ERROR subiendo:', old.title, '->', upJson.error)
        fail++
        continue
      }
      const newMedia = upJson.media[0]

      // 2. Copiar metadatos al nuevo registro
      const putRes = await fetch(BASE + '/api/media/' + newMedia.id, {
        method: 'PUT',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          title: old.title,
          altText: old.altText || old.title,
          seoTitle: old.seoTitle || null,
          seoDescription: old.seoDescription || null,
          externalLink: old.externalLink || null,
        }),
      })
      if (!putRes.ok) console.log('AVISO: metadatos no copiados para', old.title)

      // 3. Borrar el registro roto
      const delRes = await fetch(BASE + '/api/media/' + old.id, { method: 'DELETE', headers: { cookie } })
      if (!delRes.ok) console.log('AVISO: no se pudo borrar registro roto', old.id)

      ok++
      console.log('OK:', old.title, '->', newMedia.url.slice(0, 75))
    } catch (e: any) {
      console.log('FALLO:', old.title, e.message)
      fail++
    }
  }
  console.log(`\nReparadas: ${ok}, fallidas: ${fail}`)
}

main()
