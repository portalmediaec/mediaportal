import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSession } from '@/lib/auth'

// GET: historial de pagos del usuario
export async function GET() {
  const user = await getSession()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const payments = await db.payment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  return NextResponse.json({ payments, credits: user.credits })
}

// POST: desactivado. Las compras solo se procesan con PayPal real (/api/paypal/*).
export async function POST() {
  return NextResponse.json(
    { error: 'La compra simulada está desactivada. Los créditos solo se compran con PayPal.' },
    { status: 403 }
  )
}
