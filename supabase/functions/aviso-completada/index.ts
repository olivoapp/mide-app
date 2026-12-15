// Supabase Edge Function (opcional): manda un correo cuando alguien termina una prueba.
// Se activa con un "Database Webhook" sobre INSERT en mide_responses (ver README).
// Necesita el secreto RESEND_API_KEY (cuenta gratis en resend.com) y, si quieres,
// MIDE_FROM (remitente verificado en Resend) y MIDE_APP_URL (link de la app).
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const payload = await req.json().catch(() => null)
  const r = payload?.record
  if (!r?.test_id) return new Response('sin datos', { status: 400 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: test } = await db.from('mide_tests').select('title, settings').eq('id', r.test_id).single()
  const to = test?.settings?.notifyEmail
  if (!to) return new Response('sin correo de aviso')

  const who = r.respondent_name || 'Alguien'
  const score = r.score?.overall != null ? `${Math.round(r.score.overall)} de 100` : 'sin puntaje'
  const passed = r.score?.passed == null ? '' : r.score.passed ? ' · Aprobó' : ' · No aprobó'
  const app = Deno.env.get('MIDE_APP_URL') ?? 'https://olivoapp.github.io/mide-app/'
  const link = `${app}#/respuesta/${r.id}`

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('MIDE_FROM') ?? 'Mide <onboarding@resend.dev>',
      to: [to],
      subject: `${who} terminó “${test.title}”`,
      html: `<p><b>${who}</b> terminó <b>${test.title}</b>: ${score}${passed}.</p><p><a href="${link}">Ver el resultado</a></p>`,
    }),
  })
  return new Response(res.ok ? 'enviado' : await res.text(), { status: res.ok ? 200 : 502 })
})
