import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'

export async function GET() {
  try {
    const token = process.env.BLOB_READ_WRITE_TOKEN
    const blob = await put('debug-test.txt', 'test del blob', {
      access: 'public',
      addRandomSuffix: false,
    })
    return NextResponse.json({ ok: true, url: blob.url, tokenPrefix: token?.slice(0, 15) || null })
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: (e as Error).message, tokenExists: Boolean(process.env.BLOB_READ_WRITE_TOKEN) },
      { status: 500 }
    )
  }
}
