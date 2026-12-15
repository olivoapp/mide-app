import { describe, expect, it } from 'vitest'
import { canEdit, canSeeResults } from './roles'

const personality = { kind: 'seleccion' as const, questions: [{ id: 'a', type: 'likert' as const, text: 'x' }] }
const excel = { kind: 'seleccion' as const, questions: [{ id: 'a', type: 'single' as const, text: 'x', options: [{ id: 'o', text: 'y', correct: true }] }] }
const clima = { kind: 'encuesta' as const, questions: [{ id: 'a', type: 'likert' as const, text: 'x' }] }

describe('roles', () => {
  it('quién ve qué resultados', () => {
    expect([canSeeResults('admin', personality), canSeeResults('psicologo', personality)]).toEqual([true, true])
    expect([canSeeResults('reclutador', personality), canSeeResults('reclutador', excel), canSeeResults('reclutador', clima)]).toEqual([false, true, true])
    expect([canSeeResults('jefe', excel), canSeeResults('jefe', clima)]).toEqual([true, false])
  })
  it('el jefe no edita', () => {
    expect(canEdit('jefe')).toBe(false)
    expect(canEdit('reclutador')).toBe(true)
  })
})
