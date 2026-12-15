const MESSAGES: Record<string, string> = {
  no_existe: 'Este link no existe. Revisa que esté completo.',
  ya_respondida: 'Esta evaluación ya fue respondida. ¡Gracias!',
  cerrada: 'Esta evaluación ya está cerrada.',
  vencida: 'El plazo para responder ya venció.',
  faltan_respuestas: 'Faltan preguntas obligatorias por responder.',
  falta_nombre: 'Escribe tu nombre para continuar.',
  respuestas_invalidas: 'No se pudieron leer tus respuestas. Intenta de nuevo.',
  limite: 'Este link ya recibió el máximo de respuestas.',
  vacante_cerrada: 'Esta vacante ya no recibe postulaciones.',
  falta_consentimiento: 'Debes aceptar el aviso de privacidad para postular.',
  correo_invalido: 'Escribe un correo válido.',
  datos_invalidos: 'Revisa tus datos e intenta de nuevo.',
  'mime type': 'Ese archivo no se acepta: sube tu hoja de vida en PDF o Word.',
  'exceeded the maximum allowed size': 'El archivo pesa más de 5 MB.',
  codigo_invalido: 'Ese código no existe. Pídelo de nuevo a quien te invitó.',
  solo_admin: 'Solo un administrador puede hacer esto.',
  rol_cerrado: 'Este rol de pagos está cerrado. Reábrelo para cambiarlo.',
  sin_permiso: 'No tienes permiso para hacer esto.',
  sin_sesion: 'Tu sesión se cerró. Vuelve a entrar.',
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'User already registered': 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  'Failed to fetch': 'Sin conexión a internet. Revisa tu señal e intenta de nuevo.',
}

/** Mensaje en español para mostrar al usuario. */
export function friendlyError(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  for (const [k, v] of Object.entries(MESSAGES)) if (raw.includes(k)) return v
  if (/function .*mide_.* does not exist|relation .*mide_.* does not exist|Could not find the function|schema cache/i.test(raw))
    return 'Falta preparar la base de datos: ejecuta supabase/schema.sql en Supabase (SQL Editor).'
  if (/row-level security|violates row-level|Cannot coerce the result to a single JSON object|PGRST116/i.test(raw))
    return 'No tienes permiso para hacer esto con tu rol. Pídeselo a un administrador.'
  if (/Password should be at least/i.test(raw)) return 'La contraseña debe tener al menos 6 caracteres.'
  if (/rate limit/i.test(raw)) return 'Demasiados intentos. Espera un momento.'
  return raw && raw !== '[object Object]' && raw !== 'undefined' ? raw : 'Algo salió mal. Intenta de nuevo.'
}
