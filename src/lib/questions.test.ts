import { describe, expect, it } from 'vitest'
import { dimensionsOf, level, missingAnswers, shuffled, validateTest } from './questions'
import type { Question } from './types'

const single: Question = {
  id: 'a',
  type: 'single',
  text: '¿2+2?',
  options: [
    { id: 'x', text: '3' },
    { id: 'y', text: '4', correct: true },
  ],
}

describe('validateTest', () => {
  it('acepta una prueba correcta', () => {
    expect(validateTest({ title: 'Mate', kind: 'conocimiento', questions: [single], settings: { passScore: 70 } })).toEqual([])
  })
  it('pide nombre, preguntas y respuesta correcta en conocimientos', () => {
    expect(validateTest({ title: ' ', kind: 'conocimiento', questions: [], settings: {} })).toHaveLength(2)
    const sinCorrecta = { ...single, options: single.options!.map((o) => ({ ...o, correct: false })) }
    expect(validateTest({ title: 'x', kind: 'conocimiento', questions: [sinCorrecta], settings: {} })).toEqual([
      'Pregunta 1: marca la respuesta correcta.',
    ])
    // En una encuesta, las opciones sin correcta están bien.
    expect(validateTest({ title: 'x', kind: 'encuesta', questions: [sinCorrecta], settings: {} })).toEqual([])
  })
  it('no deja dos correctas en una sola opción ni opciones vacías', () => {
    const q: Question = { ...single, options: [{ id: 'x', text: '', correct: true }, { id: 'y', text: '4', correct: true }] }
    expect(validateTest({ title: 'x', kind: 'conocimiento', questions: [q], settings: {} })).toHaveLength(2)
  })
  it('revisa nota mínima y tiempo', () => {
    expect(validateTest({ title: 'x', kind: 'encuesta', questions: [single], settings: { passScore: 120, timeLimitMin: 0 } })).toHaveLength(2)
  })
})

describe('missingAnswers', () => {
  it('marca las obligatorias vacías', () => {
    const qs: Question[] = [single, { id: 'b', type: 'text', text: 'x', required: false }, { id: 'c', type: 'multi', text: 'y' }]
    expect(missingAnswers(qs, { a: 'y', c: [] })).toEqual([2])
    expect(missingAnswers(qs, { c: ['1'] })).toEqual([0])
  })
})

describe('shuffled', () => {
  it('es estable con la misma semilla y no pierde elementos', () => {
    const xs = Array.from({ length: 20 }, (_, i) => i)
    const a = shuffled(xs, 'abc')
    expect(shuffled(xs, 'abc')).toEqual(a)
    expect([...a].sort((p, q) => p - q)).toEqual(xs)
    expect(a).not.toEqual(xs)
  })
})

describe('level y dimensiones', () => {
  it('pone nivel', () => {
    expect(level(null).tone).toBe('none')
    expect(level(39).label).toBe('Bajo')
    expect(level(60).label).toBe('Bueno')
    expect(level(80).label).toBe('Alto')
  })
  it('lista las dimensiones en orden', () => {
    expect(
      dimensionsOf([
        { id: '1', type: 'likert', text: '', dimension: 'B' },
        { id: '2', type: 'likert', text: '' },
        { id: '3', type: 'likert', text: '', dimension: 'B' },
      ]),
    ).toEqual(['B', 'General'])
  })
})
