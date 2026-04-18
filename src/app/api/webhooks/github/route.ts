import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyHmacSignature } from '@/lib/encryption'
import { inngest } from '@/lib/inngest/client'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-hub-signature-256') ?? ''
  const eventType = req.headers.get('x-github-event') ?? 'unknown'
  const deliveryId = req.headers.get('x-github-delivery') ?? ''

  const body = await req.text()

  if (!verifyHmacSignature(body, signature, process.env.WEBHOOK_SECRET!)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Store raw event for audit/replay
  await supabase.from('webhook_events').insert({
    event_type: eventType,
    payload,
    delivery_id: deliveryId,
  })

  // Fire Inngest event for async processing
  await inngest.send({
    name: `github/${eventType}`,
    data: payload,
  })

  return NextResponse.json({ received: true }, { status: 200 })
}
