import { describe, expect, it } from 'vitest'
import { inviteMessage, mailtoUrl, normalizePhone, respondUrl, whatsappUrl } from './share'

describe('share', () => {
  it('arma el link para responder', () => {
    expect(respondUrl('abc', 'https://x.github.io/mide-app/#/pruebas')).toBe('https://x.github.io/mide-app/#/r/abc')
  })
  it('normaliza celulares', () => {
    expect(normalizePhone('099 123 4567')).toBe('593991234567')
    expect(normalizePhone('991234567')).toBe('593991234567')
    expect(normalizePhone('+593 99-123-4567')).toBe('593991234567')
    expect(normalizePhone('+1 (305) 555-1234')).toBe('13055551234')
    expect(normalizePhone('abc')).toBeNull()
  })
  it('arma links de WhatsApp y correo', () => {
    expect(whatsappUrl('0991234567', 'hola tú')).toBe('https://wa.me/593991234567?text=hola%20t%C3%BA')
    expect(whatsappUrl(null, 'x')).toBe('https://wa.me/?text=x')
    expect(mailtoUrl('a@b.ec', 'Asunto', 'L1\nL2')).toBe('mailto:a@b.ec?subject=Asunto&body=L1%0AL2')
  })
  it('escribe el mensaje según el tipo', () => {
    const m = inviteMessage({ org: 'Acme', testTitle: '360', kind: 'desempeno', url: 'U', person: 'María José Pérez', evaluated: 'Luis', timeLimitMin: 15 })
    expect(m.subject).toBe('Acme: 360')
    expect(m.body).toContain('Hola María,')
    expect(m.body).toContain('desempeño de Luis')
    expect(m.body).toContain('15 minutos')
    expect(inviteMessage({ org: 'Acme', testTitle: 'Clima', kind: 'encuesta', url: 'U' }).body.startsWith('Hola,')).toBe(true)
  })
})
