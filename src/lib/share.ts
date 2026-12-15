import { fmtDate } from './format'
import type { Invitation, Kind, Test } from './types'

/** Link para responder. */
export function respondUrl(token: string, base = location.origin + location.pathname): string {
  return `${base.replace(/#.*$/, '')}#/r/${token}`
}

/** Celular de Ecuador a formato internacional para WhatsApp (0991234567 → 593991234567). */
export function normalizePhone(raw: string, country = '593'): string | null {
  let d = raw.replace(/[^\d+]/g, '')
  if (d.startsWith('+')) d = d.slice(1)
  else if (d.startsWith('00')) d = d.slice(2)
  else if (d.startsWith('0')) d = country + d.slice(1)
  else if (d.length === 9 && d.startsWith('9')) d = country + d
  return /^\d{8,15}$/.test(d) ? d : null
}

export function whatsappUrl(phone: string | null | undefined, text: string): string {
  const p = phone ? normalizePhone(phone) : null
  return `https://wa.me/${p ?? ''}?text=${encodeURIComponent(text)}`
}

export function mailtoUrl(email: string | null | undefined, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(email ?? '').replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export interface MessageInput {
  org: string
  testTitle: string
  kind: Kind
  url: string
  person?: string
  evaluated?: string
  expires?: string | null
  timeLimitMin?: number | null
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

/** Mensaje listo para WhatsApp o correo. */
export function inviteMessage(m: MessageInput): { subject: string; body: string } {
  const hola = m.person?.trim() ? `Hola ${firstName(m.person)},` : 'Hola,'
  let what: string
  switch (m.kind) {
    case 'seleccion':
      what = `${m.org} te invita a completar la evaluación "${m.testTitle}" como parte del proceso de selección.`
      break
    case 'desempeno':
      what = m.evaluated?.trim()
        ? `${m.org} te pide completar la evaluación de desempeño de ${m.evaluated.trim()} ("${m.testTitle}").`
        : `${m.org} te pide completar la evaluación de desempeño "${m.testTitle}".`
      break
    case 'conocimiento':
      what = `${m.org} te invita a rendir el examen "${m.testTitle}".`
      break
    case 'encuesta':
      what = `${m.org} quiere conocer tu opinión en la encuesta "${m.testTitle}".`
      break
  }
  const lines = [hola, '', what, '', `Responde aquí desde tu celular o computadora: ${m.url}`]
  if (m.timeLimitMin) lines.push(`Tienes ${m.timeLimitMin} minutos desde que empiezas. Busca un lugar tranquilo.`)
  if (m.expires) lines.push(`Disponible hasta el ${m.expires}.`)
  lines.push('', '¡Gracias!')
  return { subject: `${m.org}: ${m.testTitle}`, body: lines.join('\n') }
}

/** Mensaje para un envío concreto. */
export function shareText(test: Pick<Test, 'title' | 'kind' | 'settings'>, inv: Invitation, org: string) {
  return inviteMessage({
    org,
    testTitle: test.title,
    kind: test.kind,
    url: respondUrl(inv.token),
    person: inv.person_name,
    evaluated: inv.evaluated_name,
    expires: inv.expires_at ? fmtDate(inv.expires_at) : null,
    timeLimitMin: test.settings.timeLimitMin,
  })
}

/** Link público del portal de empleos de una empresa y de una vacante. */
export function jobsUrl(slug: string, base = location.origin + location.pathname): string {
  return `${base.replace(/#.*$/, '')}#/empleos/${slug}`
}

export function jobUrl(id: string, base = location.origin + location.pathname): string {
  return `${base.replace(/#.*$/, '')}#/empleo/${id}`
}
