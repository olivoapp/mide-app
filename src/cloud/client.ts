import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Proyecto de Supabase. La URL y la clave "publishable" son públicas (están hechas
 * para ir en la app); los datos los protegen las reglas RLS de supabase/schema.sql.
 * Para usar otro proyecto: cambia estos dos valores o define VITE_SUPABASE_URL y
 * VITE_SUPABASE_ANON_KEY al compilar.
 */
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://kqiuezpsagqsnyldpabh.supabase.co'
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || 'sb_publishable_Mw_VMXa_U815cGcfF3nSow__CLlW8wT'

let client: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  client ??= createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'mide-auth' },
  })
  return client
}
