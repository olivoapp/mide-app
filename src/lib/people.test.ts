import { describe, expect, it } from 'vitest'
import { parsePeople } from './people'

describe('parsePeople', () => {
  it('lee nombres, correos y celulares en cualquier orden', () => {
    expect(
      parsePeople(`Nombre\tCorreo\tCelular
Ana Pérez, ana@x.com, 0991234567
Luis Mora\t098 765 4321

pedro@empresa.ec
Rosa; +593 99-111-2222`),
    ).toEqual([
      { name: 'Ana Pérez', email: 'ana@x.com', phone: '0991234567' },
      { name: 'Luis Mora', email: '', phone: '0987654321' },
      { name: '', email: 'pedro@empresa.ec', phone: '' },
      { name: 'Rosa', email: '', phone: '+593991112222' },
    ])
  })
  it('salta la fila de títulos simple', () => {
    expect(parsePeople('Nombres\nAna')).toEqual([{ name: 'Ana', email: '', phone: '' }])
  })
})
