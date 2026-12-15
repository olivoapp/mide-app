import { describe, expect, it } from 'vitest'
import { byFit, computeFit, DEFAULT_WEIGHTS, isGraded, normalizeWeights, weightShares } from './fit'
import { blankProfile } from './profile'

const now = new Date('2026-12-15')
const vac = { experience_years: 2, education_level: 'Tercer nivel (grado)', skills: ['Excel', 'NIIF'], weights: {} }
const prof = {
  ...blankProfile(),
  education: [{ id: 'e', level: 'Tercer nivel (grado)', title: 'Contabilidad', institution: 'U', status: 'Graduado', year: '2018' }],
  experience: [{ id: 'x', position: 'Asistente', company: 'A', start: '2024-06', end: '', current: true, description: 'Uso de Excel' }],
  skills: ['Excel'],
}

describe('pesos', () => {
  it('completa con los de siempre y limita de 0 a 100', () => {
    expect(normalizeWeights(null)).toEqual(DEFAULT_WEIGHTS)
    expect(normalizeWeights({ pruebas: 150, estudios: -3 })).toEqual({ ...DEFAULT_WEIGHTS, pruebas: 100, estudios: 0 })
  })
  it('porcentajes sobre el total', () => {
    expect(weightShares({ experiencia: 1, estudios: 1, conocimientos: 1, pruebas: 1 })).toEqual({ experiencia: 25, estudios: 25, conocimientos: 25, pruebas: 25 })
  })
})

describe('isGraded', () => {
  it('solo cuentan las pruebas con respuesta correcta', () => {
    expect(isGraded({ questions: [{ id: 'a', type: 'likert', text: 'x' }] })).toBe(false)
    expect(isGraded({ questions: [{ id: 'a', type: 'single', text: 'x', options: [{ id: 'o', text: 'y', correct: true }] }] })).toBe(true)
  })
})

describe('computeFit', () => {
  it('pondera cada parte', () => {
    const f = computeFit(vac, prof, [{ testId: 't', graded: true, score: 80 }], now)
    // 2,5 años de 2 → 100; estudios 100; 1 de 2 conocimientos → 50; pruebas 80
    expect(f.parts.map((p) => p.value)).toEqual([100, 100, 50, 80])
    expect(f.score).toBe(82)
    expect(f.partial).toBe(false)
  })
  it('personalidad no suma y lo que la vacante no pide no cuenta', () => {
    const f = computeFit({ experience_years: 0, education_level: '', skills: [], weights: {} }, prof, [{ testId: 'p', graded: false, score: 10 }], now)
    expect(f.score).toBeNull()
    expect(f.parts.every((p) => p.na)).toBe(true)
  })
  it('pruebas pendientes: parcial y se calcula con lo que hay', () => {
    const f = computeFit(vac, prof, [{ testId: 't', graded: true, score: null }], now)
    expect(f.partial).toBe(true)
    expect(f.parts[3].value).toBeNull()
    expect(f.score).toBe(Math.round((100 * 25 + 100 * 15 + 50 * 20) / 60))
  })
  it('experiencia parcial: 1 de 2 años es la mitad', () => {
    const f = computeFit(vac, { ...prof, experience: [{ ...prof.experience[0], start: '2025-12', end: '2026-11', current: false }] }, [], now)
    expect(f.parts[0].value).toBe(50)
  })
  it('estudios: un nivel abajo vale la mitad', () => {
    const f = computeFit({ ...vac, education_level: 'Cuarto nivel (maestría o especialidad)' }, prof, [], now)
    expect(f.parts[1].value).toBe(50)
  })
  it('peso cero no cuenta', () => {
    const f = computeFit({ ...vac, weights: { experiencia: 0, estudios: 0, conocimientos: 0 } }, prof, [{ testId: 't', graded: true, score: 70 }], now)
    expect(f.score).toBe(70)
  })
})

describe('byFit', () => {
  it('mayor primero, sin datos al final, empate por fecha', () => {
    const mk = (score: number | null, created_at: string) => ({ fit: { score, parts: [], partial: false }, created_at })
    const list = [mk(null, '1'), mk(70, '3'), mk(90, '2'), mk(70, '1')].sort(byFit)
    expect(list.map((x) => `${x.fit.score}-${x.created_at}`)).toEqual(['90-2', '70-1', '70-3', 'null-1'])
  })
})
