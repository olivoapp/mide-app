export interface PersonInput {
  name: string
  email: string
  phone: string
}

const EMAIL = /[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/

/**
 * Lee una lista pegada (de Excel, WhatsApp o escrita a mano): una persona por línea.
 * En cada línea busca el correo y el celular; lo demás es el nombre.
 *   "Ana Pérez, ana@x.com, 0991234567"  ·  "Luis Mora\t0987654321"
 */
export function parsePeople(text: string): PersonInput[] {
  const out: PersonInput[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line) continue
    const email = line.match(EMAIL)?.[0] ?? ''
    if (email) line = line.replace(email, ' ')
    const phoneMatch = line.match(/\+?\d[\d\s-]{6,}\d/)
    const phone = phoneMatch ? phoneMatch[0].replace(/[\s-]/g, '') : ''
    if (phoneMatch) line = line.replace(phoneMatch[0], ' ')
    const name = line
      .split(/[\t,;|]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
    // Fila de títulos ("Nombre, Correo, Celular").
    if (!email && !phone && /^(nombres?|name)$|\b(correo|e-?mail|celular|tel[eé]fono)\b/i.test(name)) continue
    if (!name && !email && !phone) continue
    out.push({ name, email, phone })
  }
  return out
}
