'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useApp, type Route } from '@/stores/app-store'
import { api } from '@/lib/api'
import { BackofficeLayout } from '../backoffice-layout'
import { Seo } from '../seo'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import {
  LayoutDashboard,
  ImagePlus,
  FolderOpen,
  Wallet,
  UploadCloud,
  X,
  FileImage,
  AlertCircle,
  CheckCircle2,
  Gift,
  CreditCard,
} from 'lucide-react'

const NAV: { label: string; route: Route; icon: React.ReactNode }[] = [
  { label: 'Panel', route: { name: 'dashboard' }, icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Subir imágenes', route: { name: 'upload' }, icon: <ImagePlus className="h-4 w-4" /> },
  { label: 'Mis imágenes', route: { name: 'my-media' }, icon: <FolderOpen className="h-4 w-4" /> },
  { label: 'Comprar créditos', route: { name: 'credits' }, icon: <Wallet className="h-4 w-4" /> },
]

export function UploadView() {
  const { user, navigate, refreshUser, categories } = useApp()
  const [categoryId, setCategoryId] = useState('')
  const [subcategoryId, setSubcategoryId] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [description, setDescription] = useState('')
  const [externalLink, setExternalLink] = useState('')
  const [seoKeywords, setSeoKeywords] = useState('')
  const [tags, setTags] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressDetail, setProgressDetail] = useState('')
  const [budget, setBudget] = useState<{ freeRemaining: number; creditsAvailable: number; freeLimitPerCategory: number; pricePerImage: number } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    const run = async () => {
      if (!categoryId) {
        if (active) setBudget(null)
        return
      }
      try {
        const b = await api.uploadBudget(categoryId)
        if (active) setBudget(b)
      } catch {
        if (active) setBudget(null)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [categoryId, uploading])

  const subcategories = categories.find((c) => c.id === categoryId)?.children || []

  const handleFiles = useCallback((incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
    setFiles((prev) => [...prev, ...arr])
  }, [])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleFiles(e.dataTransfer.files)
  }

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const canUpload = categoryId && files.length > 0 && !uploading

  // Calcula cuántos archivos por lote (Vercel limita ~4.5MB por request)
  const getBatchSize = (fileList: File[]): number => {
    const avgSize = fileList.reduce((a, f) => a + f.size, 0) / fileList.length
    const maxBatchBytes = 4 * 1024 * 1024 // 4MB objetivo (margen de seguridad)
    const bySize = Math.max(1, Math.floor(maxBatchBytes / Math.max(avgSize, 1)))
    return Math.min(20, bySize) // máximo 20 por lote
  }

  const submit = async () => {
    if (!categoryId || files.length === 0) return
    setUploading(true)
    setProgress(0)
    setProgressDetail('Preparando…')

    const batchSize = getBatchSize(files)
    const totalBatches = Math.ceil(files.length / batchSize)
    let totalUploaded = 0
    let totalFreeUsed = 0
    let totalPaidUsed = 0
    const failedBatches: number[] = []

    try {
      for (let i = 0; i < totalBatches; i++) {
        const batch = files.slice(i * batchSize, (i + 1) * batchSize)
        setProgressDetail(`Subiendo ${totalUploaded + batch.length} de ${files.length} imágenes (lote ${i + 1}/${totalBatches})…`)

        const form = new FormData()
        form.append('categoryId', categoryId)
        if (subcategoryId) form.append('subcategoryId', subcategoryId)
        if (description) form.append('description', description)
        if (externalLink) form.append('externalLink', externalLink)
        if (seoKeywords) form.append('seoKeywords', seoKeywords)
        if (tags) form.append('tags', tags)
        batch.forEach((f) => form.append('files', f))

        try {
          const res = await api.uploadMass(form)
          totalUploaded += res.uploaded
          totalFreeUsed += res.freeUsed
          totalPaidUsed += res.paidUsed
          setProgress(Math.round(((i + 1) / totalBatches) * 100))
          setProgressDetail(`${totalUploaded} de ${files.length} imágenes subidas (${Math.round(((i + 1) / totalBatches) * 100)}%)`)
        } catch (err) {
          const e = err as Error & { kind?: string }
          // Si es error de créditos, detener todo inmediatamente
          if (e.kind === 'credits') {
            throw err
          }
          // Otro error: registrar el lote fallido y continuar
          failedBatches.push(i + 1)
          console.error(`Lote ${i + 1} falló:`, e.message)
        }
      }

      await refreshUser()

      // Resultado final
      if (totalUploaded > 0) {
        const msg =
          totalPaidUsed > 0
            ? `${totalUploaded} imagen(es) subida(s): ${totalFreeUsed} gratis y ${totalPaidUsed} pagada(s) ($${(totalPaidUsed * (budget?.pricePerImage ?? 0.1)).toFixed(2)}).`
            : `${totalUploaded} imagen(es) subida(s) exitosamente.`
        toast.success(msg)
      }

      if (failedBatches.length > 0) {
        toast.warning(`${failedBatches.length} lote(s) fallaron, pero ${totalUploaded} imágenes se subieron bien. Lotes fallidos: ${failedBatches.join(', ')}`)
      }

      if (totalUploaded === 0 && failedBatches.length > 0) {
        toast.error('No se pudo subir ninguna imagen. Revisa tu conexión e intenta de nuevo.')
        setUploading(false)
        setProgress(0)
        setProgressDetail('')
        return
      }

      // limpiar y redirigir
      setFiles([])
      setDescription('')
      setExternalLink('')
      setSeoKeywords('')
      setTags('')
      setProgress(100)
      setProgressDetail('¡Completado!')
      setTimeout(() => {
        setUploading(false)
        setProgress(0)
        setProgressDetail('')
        navigate({ name: 'my-media' })
      }, 1500)
    } catch (err) {
      const e = err as Error & { status?: number; kind?: string }
      setUploading(false)
      setProgress(0)
      setProgressDetail('')
      toast.error(e.message)
    }
  }

  if (!user) {
    navigate({ name: 'login' })
    return null
  }

  // cálculo de costo
  const freeRemaining = budget?.freeRemaining ?? 0
  const creditsAvailable = budget?.creditsAvailable ?? user.credits
  const paidCount = Math.max(0, files.length - freeRemaining)
  const cost = paidCount * (budget?.pricePerImage ?? 0.1)

  return (
    <BackofficeLayout title="Mi cuenta" description="Sube tus imágenes" items={NAV} activeRoute="upload">
      <Seo title="Subir imágenes | MediaPortal" />

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ImagePlus className="h-6 w-6" /> Subir imágenes
          </h1>
          <p className="text-muted-foreground text-sm">
            Arrastra cientos de imágenes de una sola vez — se suben automáticamente en lotes
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Formulario */}
          <div className="space-y-4">
            {/* Categoría */}
            <Card className="p-5 space-y-3">
              <Label>Categoría *</Label>
              <Select value={categoryId} onValueChange={(v) => { setCategoryId(v); setSubcategoryId('') }}>
                <SelectTrigger><SelectValue placeholder="Selecciona una categoría" /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} ({c.mediaCount})</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {subcategories.length > 0 && (
                <>
                  <Label>Subcategoría (opcional)</Label>
                  <Select value={subcategoryId} onValueChange={setSubcategoryId}>
                    <SelectTrigger><SelectValue placeholder="Sin subcategoría" /></SelectTrigger>
                    <SelectContent>
                      {subcategories.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name} ({s.mediaCount})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
            </Card>

            {/* Metadatos comunes */}
            <Card className="p-5 space-y-3">
              <div className="text-sm font-medium">Metadatos comunes (aplican a todos los archivos)</div>
              <div className="space-y-1.5">
                <Label className="text-xs">Descripción</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descripción general de estas imágenes…" rows={2} />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Enlace externo</Label>
                  <Input value={externalLink} onChange={(e) => setExternalLink(e.target.value)} placeholder="https://…" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Tags</Label>
                  <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tag1, tag2, tag3" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Palabras clave SEO</Label>
                <Input value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} placeholder="keyword1, keyword2…" />
              </div>
            </Card>
          </div>

          {/* Dropzone + presupuesto */}
          <div className="space-y-4">
            <Card className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                    <Gift className="h-3.5 w-3.5" /> GRATIS RESTANTES
                  </div>
                  <div className="text-xl font-bold mt-1">{freeRemaining}</div>
                  <div className="text-[10px] text-muted-foreground">en esta categoría</div>
                </div>
                <div className="rounded-lg border p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                    <CreditCard className="h-3.5 w-3.5" /> CRÉDITOS
                  </div>
                  <div className="text-xl font-bold mt-1">{creditsAvailable}</div>
                  <div className="text-[10px] text-muted-foreground">disponibles</div>
                </div>
              </div>
            </Card>

            {/* Dropzone */}
            <Card
              className={`p-8 border-2 border-dashed transition-colors cursor-pointer ${
                dragOver ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
              }`}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
              <div className="flex flex-col items-center text-center gap-3 py-6">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <UploadCloud className="h-7 w-7" />
                </div>
                <div>
                  <p className="font-medium text-lg">Arrastra tus imágenes aquí</p>
                  <p className="text-sm text-muted-foreground">Puedes arrastrar cientos de archivos a la vez</p>
                  <p className="text-xs text-muted-foreground mt-1">imágenes, GIFs y vídeos · se suben en lotes automáticos</p>
                </div>
                <Button variant="outline" size="sm">Seleccionar archivos</Button>
              </div>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => e.target.files && handleFiles(e.target.files)}
              />
            </Card>

            {/* Lista de archivos */}
            {files.length > 0 && (
              <Card className="p-4 space-y-2 max-h-64 overflow-y-auto">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-md border p-2">
                    <FileImage className="h-5 w-5 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{f.name}</div>
                      <div className="text-[10px] text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</div>
                    </div>
                    {i >= freeRemaining && (
                      <Badge variant="secondary" className="text-amber-600">$0.10</Badge>
                    )}
                    <button onClick={(e) => { e.stopPropagation(); removeFile(i) }} className="text-muted-foreground hover:text-destructive">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </Card>
            )}

            {/* Resumen de costo */}
            {files.length > 0 && (
              <Card className="p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Total archivos</span>
                  <span className="font-medium">{files.length}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1"><Gift className="h-3.5 w-3.5" /> Gratis</span>
                  <span className="font-medium">{Math.min(files.length, freeRemaining)}</span>
                </div>
                {paidCount > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1"><CreditCard className="h-3.5 w-3.5" /> De pago</span>
                    <span className="font-medium">{paidCount} = ${cost.toFixed(2)}</span>
                  </div>
                )}
                {paidCount > 0 && paidCount > creditsAvailable && (
                  <div className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-xs text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      No tienes suficientes créditos. Necesitas {paidCount} pero tienes {creditsAvailable}.
                      <button className="underline ml-1" onClick={() => navigate({ name: 'credits' })}>Comprar créditos</button>
                    </span>
                  </div>
                )}
              </Card>
            )}

            {uploading && (
              <div className="space-y-3 rounded-xl border-2 border-primary/30 bg-primary/5 p-4">
                <Progress value={progress} className="h-3" />
                <div className="text-center space-y-1">
                  <p className="text-base font-bold text-primary">{progress}%</p>
                  {progressDetail && (
                    <p className="text-sm text-muted-foreground">{progressDetail}</p>
                  )}
                </div>
                <p className="text-xs text-center text-muted-foreground">
                  ⏳ No cierres esta página mientras se suben las imágenes
                </p>
              </div>
            )}

            {/* Botón grande y muy visible para guardar */}
            {files.length > 0 && !uploading && (
              <div className="rounded-xl border-4 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-2">
                <p className="text-center text-base font-bold text-emerald-700 dark:text-emerald-300">
                  👇 PASO FINAL: haz clic aquí para guardar 👇
                </p>
                <Button
                  className="w-full h-20 text-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg"
                  size="lg"
                  disabled={paidCount > 0 && paidCount > creditsAvailable}
                  onClick={submit}
                >
                  💾 SUBIR Y GUARDAR {files.length} {files.length === 1 ? 'IMAGEN' : 'IMÁGENES'}
                </Button>
                <p className="text-center text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                  ⚠️ Si NO haces clic, tus imágenes NO se guardarán
                </p>
              </div>
            )}

            {files.length === 0 && !uploading && (
              <div className="rounded-xl border-2 border-dashed border-muted-foreground/30 p-6 text-center">
                <p className="text-base text-muted-foreground">
                  📁 Primero selecciona tus archivos arriba
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Después aparecerá aquí el botón verde para guardarlos
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </BackofficeLayout>
  )
}
