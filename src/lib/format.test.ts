import { describe, expect, it } from 'vitest'
import { ago, fmtDuration } from './format'

describe('format', () => {
  it('duración', () => {
    expect(fmtDuration(45)).toBe('45 s')
    expect(fmtDuration(125)).toBe('2 min')
    expect(fmtDuration(150)).toBe('2 min y medio')
    expect(fmtDuration(3900)).toBe('1 h 5 min')
  })
  it('hace cuánto', () => {
    const now = Date.parse('2026-12-15T12:00:00Z')
    expect(ago('2026-12-15T11:59:30Z', now)).toBe('ahora')
    expect(ago('2026-12-15T11:30:00Z', now)).toBe('hace 30 min')
    expect(ago('2026-12-14T11:00:00Z', now)).toBe('ayer')
  })
})
