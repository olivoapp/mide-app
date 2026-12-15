import { describe, expect, it } from 'vitest'
import { validateTest } from './questions'
import { TEMPLATES } from './templates'

describe('plantillas', () => {
  it.each(TEMPLATES.map((t) => [t.title, t] as const))('%s es válida', (_, t) => {
    expect(validateTest(t)).toEqual([])
  })
  it('la de personalidad tiene 10 frases por dimensión', () => {
    const p = TEMPLATES.find((t) => t.key === 'personalidad')!
    const by = new Map<string, number>()
    for (const q of p.questions) by.set(q.dimension!, (by.get(q.dimension!) ?? 0) + 1)
    expect([...by.values()]).toEqual([10, 10, 10, 10, 10])
  })
  it('los ids no se repiten entre opciones', () => {
    for (const t of TEMPLATES) {
      const ids = t.questions.flatMap((q) => [q.id, ...(q.options ?? []).map((o) => o.id)])
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})
