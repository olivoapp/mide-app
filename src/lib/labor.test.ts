import { describe, expect, it } from 'vitest'
import { d14PeriodStart, d13PeriodStart, decimoCuarto, overtime, profitSharing, serviceYears, settlement, vacationDays } from './labor'

describe('horas extra', () => {
  it('50 %, 100 % y nocturno sobre sueldo/240', () => {
    const o = overtime(480, 4, 2, 10)
    expect(o.hour).toBe(2)
    expect([o.h50, o.h100, o.night, o.total]).toEqual([12, 8, 5, 25])
    expect(overtime(480, 13, 0).warnings.length).toBe(1)
  })
})

describe('tiempo de servicio', () => {
  it('años completos y fracción', () => {
    expect(serviceYears('2022-03-01', '2026-02-27')).toMatchObject({ full: 3, started: 4 })
    expect(serviceYears('2022-03-01', '2026-02-28')).toMatchObject({ full: 4, started: 4 })
    expect(serviceYears('2022-03-01', '2026-03-01')).toMatchObject({ full: 4, started: 5 })
    expect(serviceYears('2026-01-01', '2026-01-01')).toMatchObject({ full: 0, started: 1, days: 1 })
  })
  it('períodos de décimos', () => {
    expect(d13PeriodStart('2026-06-10')).toBe('2025-12-01')
    expect(d13PeriodStart('2026-12-10')).toBe('2026-12-01')
    expect(d14PeriodStart('2026-06-10', 'sierra')).toBe('2025-08-01')
    expect(d14PeriodStart('2026-06-10', 'costa')).toBe('2026-03-01')
    expect(decimoCuarto(360, 2026)).toBe(482)
    expect(decimoCuarto(180, 2026)).toBe(241)
  })
  it('vacaciones', () => {
    expect(vacationDays(4).total).toBe(15)
    expect(vacationDays(8).total).toBe(18)
    expect(vacationDays(40).total).toBe(30)
  })
})

describe('liquidación', () => {
  const base = { salary: 900, start: '2021-01-01', end: '2025-12-31', region: 'sierra' as const, d13Monthly: true, d14Monthly: true, unpaidDays: 0, vacationDaysPending: 0 }
  it('despido: 5 sueldos + 25 % por 5 años completos', () => {
    const s = settlement({ ...base, cause: 'despido' })
    expect(s.years.full).toBe(5)
    expect(s.items.map((x) => x.amount)).toEqual([1125, 4500])
    expect(s.total).toBe(5625)
  })
  it('despido con menos de 3 años: 3 sueldos', () => {
    const s = settlement({ ...base, cause: 'despido', start: '2025-01-01' })
    expect(s.items.find((x) => x.label.startsWith('Indemn'))!.amount).toBe(2700)
  })
  it('renuncia con proporcionales y pendientes', () => {
    const s = settlement({ ...base, cause: 'renuncia', end: '2026-05-30', d13Monthly: false, d14Monthly: false, unpaidDays: 15, vacationDaysPending: 10 })
    const by = Object.fromEntries(s.items.map((x) => [x.label.split(' ')[0], x.amount]))
    expect(by.Sueldo).toBe(450)
    expect(by.Vacaciones).toBe(300)
    expect(s.items.some((x) => x.label.startsWith('Indemn'))).toBe(false)
    expect(s.items.find((x) => x.label.startsWith('Bonif'))!.amount).toBe(225 * 5)
  })
  it('período de prueba: sin bonificación y avisa si pasó de 90 días', () => {
    const s = settlement({ ...base, cause: 'prueba', start: '2025-11-01' })
    expect(s.items.length).toBe(0)
    expect(settlement({ ...base, cause: 'prueba' }).warnings.length).toBe(1)
  })
})

describe('utilidades', () => {
  it('10 % por días y 5 % por días × cargas', () => {
    const r = profitSharing(10000, [
      { name: 'A', days: 360, dependents: 2 },
      { name: 'B', days: 180, dependents: 0 },
    ])
    expect(r.pool).toBe(1500)
    expect(r.rows[0].part10).toBe(666.67)
    expect(r.rows[1].part10).toBe(333.33)
    expect(r.rows[0].part5).toBe(500)
    expect(r.rows[1].part5).toBe(0)
  })
})
