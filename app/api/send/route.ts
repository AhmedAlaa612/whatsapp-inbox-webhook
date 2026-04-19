import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function POST(req: NextRequest) {
  const { to, message } = await req.json()

  if (!to || !message) {
    return NextResponse.json({ error: 'Missing to or message' }, { status: 400 })
  }

  try {
    // Send via WhatsApp API
    const res = await fetch(
      `https://graph.facebook.com/v25.0/${process.env.PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { body: message },
        }),
      }
    )

    const data = await res.json()
    console.log('WhatsApp API response:', JSON.stringify(data))

    if (!res.ok) {
      console.error('WhatsApp API error:', data)
      return NextResponse.json({ error: data }, { status: 400 })
    }

    // Upsert contact first to avoid foreign key issues
    const { error: contactError } = await supabase.from('contacts').upsert({
      id: to,
      name: to,
      last_message: message,
      last_message_at: new Date().toISOString(),
      unread_count: 0,
    }, { onConflict: 'id' })

    if (contactError) console.error('Contact upsert error:', contactError)

    // Save outbound message
    const { error: messageError } = await supabase.from('messages').insert({
      contact_id: to,
      direction: 'outbound',
      body: message,
      status: 'sent',
    })

    if (messageError) console.error('Message insert error:', messageError)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Send error:', err)
    return NextResponse.json({ error: 'Failed to send' }, { status: 500 })
  }
}