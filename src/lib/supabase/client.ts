import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

let client: SupabaseClient<Database> | null = null

export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!supabaseUrl && !supabaseAnonKey) return null

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be configured.')
  }

  if (!client) client = createClient<Database>(supabaseUrl, supabaseAnonKey)
  return client
}
