import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Contact = {
  id: string
  name: string | null
  last_message: string | null
  last_message_at: string
  unread_count: number
}

export type Message = {
  id: string
  contact_id: string
  direction: 'inbound' | 'outbound'
  body: string
  status: string
  created_at: string
}
