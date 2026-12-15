import { expect, it } from 'vitest'
import { interpret } from './interpret'

it('interpreta alto, medio, bajo y desconocido', () => {
  expect(interpret('Responsabilidad', 80)).toMatch(/Ordenado/)
  expect(interpret('Responsabilidad', 20)).toMatch(/Flexible/)
  expect(interpret('Responsabilidad', 50)).toMatch(/medio/)
  expect(interpret('Otra', 80)).toBeNull()
})
