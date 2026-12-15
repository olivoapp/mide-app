import { describe, expect, it } from 'vitest'
import { answerText, byEvaluated, dimensionAverages, isCorrect, questionStats, ranking, summarize } from './reports'
import type { Question, ResponseRow, Score } from './types'

const score = (overall: number | null, extra: Partial<Score> = {}): Score => ({
  points: 0, maxPoints: 0, percent: overall, dimensions: {}, overall, passed: null, ...extra,
})
let n = 0
const resp = (p: Partial<ResponseRow>): ResponseRow => ({
  id: String(++n), org_id: 'o', test_id: 't', invitation_id: 'i', respondent_name: 'X', respondent_email: null,
  grp: '', evaluated_name: '', relation: '', answers: {}, score: score(null), started_at: null,
  duration_sec: null, late: false, created_at: '2026-12-01T00:00:00Z', ...p,
})

describe('ranking', () => {
  it('ordena por puntaje, desempata por tiempo y comparte puesto en empate', () => {
    const r = ranking([
      resp({ respondent_name: 'A', score: score(70), duration_sec: 300 }),
      resp({ respondent_name: 'B', score: score(90), duration_sec: 500 }),
      resp({ respondent_name: 'C', score: score(70), duration_sec: 200 }),
      resp({ respondent_name: 'D', score: score(null) }),
    ])
    expect(r.map((x) => `${x.position}${x.response.respondent_name}`)).toEqual(['1B', '2C', '2A', '4D'])
  })
})

describe('summarize', () => {
  it('saca promedio, aprobados y minutos', () => {
    const s = summarize([
      resp({ score: score(80, { passed: true }), duration_sec: 600 }),
      resp({ score: score(50, { passed: false }), duration_sec: 300, late: true }),
      resp({ score: score(null) }),
    ])
    expect(s).toEqual({ count: 3, average: 65, passRate: 50, avgMinutes: 7.5, late: 1 })
    expect(summarize([]).average).toBeNull()
  })
})

describe('desempeño', () => {
  const dims = (o: number) => ({ Equipo: { avg: 0, pct: o, n: 1 } })
  const rs = [
    resp({ evaluated_name: 'Ana', relation: 'Jefe', score: score(80, { dimensions: dims(80) }) }),
    resp({ evaluated_name: 'Ana', relation: 'Autoevaluación', score: score(100, { dimensions: dims(100) }) }),
    resp({ evaluated_name: 'Luis', relation: 'Compañero', score: score(50, { dimensions: dims(50) }) }),
  ]
  it('agrupa por persona y separa la autoevaluación', () => {
    const [ana, luis] = byEvaluated(rs)
    expect(ana).toMatchObject({ name: 'Ana', count: 2, overall: 90, others: 80, self: 100, dimensions: { Equipo: 90 } })
    expect(luis).toMatchObject({ name: 'Luis', self: null })
  })
  it('promedia dimensiones', () => {
    expect(dimensionAverages(rs)).toEqual({ Equipo: 77 })
  })
})

describe('preguntas', () => {
  const qs: Question[] = [
    { id: 'a', type: 'single', text: '2+2', options: [{ id: 'x', text: '3' }, { id: 'y', text: '4', correct: true }] },
    { id: 'm', type: 'multi', text: 'pares', options: [{ id: '1', text: '2', correct: true }, { id: '2', text: '3' }, { id: '3', text: '4', correct: true }] },
    { id: 'l', type: 'likert', text: 'me gusta' },
    { id: 't', type: 'text', text: 'comenta' },
  ]
  it('cuenta respuestas por pregunta', () => {
    const st = questionStats(qs, [
      resp({ answers: { a: 'y', m: ['3', '1'], l: 5, t: 'bien' } }),
      resp({ answers: { a: 'x', m: ['1'], l: 4, t: ' ' } }),
    ])
    expect(st[0]).toMatchObject({ total: 2, correctRate: 50 })
    expect(st[1]).toMatchObject({ correctRate: 50 })
    expect(st[2]).toMatchObject({ counts: [0, 0, 0, 1, 1], average: 4.5 })
    expect(st[3]).toMatchObject({ answers: ['bien'] })
  })
  it('muestra y corrige respuestas', () => {
    expect(answerText(qs[1], ['1', '3'])).toBe('2, 4')
    expect(answerText(qs[2], 4, ['a', 'b', 'c', 'De acuerdo', 'e'])).toBe('4 · De acuerdo')
    expect(isCorrect(qs[0], 'y')).toBe(true)
    expect(isCorrect(qs[1], ['1'])).toBe(false)
    expect(isCorrect(qs[2], 3)).toBeNull()
  })
})
