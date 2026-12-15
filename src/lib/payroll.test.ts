import { describe, expect, it } from 'vitest'
import { computeLine, defaultDays, employeesFor, reserveShare, sbuFor, totalsOf, type Employee } from './payroll'

const emp = (p: Partial<Employee> = {}): Employee => ({
  id: 'e1', org_id: 'o', full_name: 'Luis Mora', id_number: '', position: 'Asistente', area: '', email: '',
  start_date: '2024-03-01', end_date: null, salary: 800, region: 'sierra',
  d13_monthly: false, d14_monthly: false, reserve_monthly: false, candidate_id: null, notes: '', created_at: '', updated_at: '', ...p,
})

describe('sbu', () => {
  it('2026 es 482; un año sin dato usa el último y avisa', () => {
    expect(sbuFor(2026)).toEqual({ sbu: 482, exact: true, year: 2026 })
    expect(sbuFor(2027)).toEqual({ sbu: 482, exact: false, year: 2026 })
  })
})

describe('días', () => {
  it('mes completo, entra a mitad de mes o sale', () => {
    expect(defaultDays(emp(), '2026-12')).toBe(30)
    expect(defaultDays(emp({ start_date: '2026-12-16' }), '2026-12')).toBe(15)
    expect(defaultDays(emp({ start_date: '2027-01-02' }), '2026-12')).toBe(0)
    expect(defaultDays(emp({ end_date: '2026-12-10' }), '2026-12')).toBe(10)
    expect(defaultDays(emp({ end_date: '2026-11-30' }), '2026-12')).toBe(0)
    expect(defaultDays(emp({ start_date: '2026-12-31' }), '2026-12')).toBe(1)
  })
})

describe('fondos de reserva', () => {
  it('desde el mes 13', () => {
    expect(reserveShare(emp({ start_date: '2026-01-01' }), '2026-12', 30)).toBe(0)
    expect(reserveShare(emp({ start_date: '2025-12-01' }), '2026-12', 30)).toBe(1)
    expect(reserveShare(emp({ start_date: '2025-12-16' }), '2026-12', 30)).toBe(0.5)
    expect(reserveShare(emp({ start_date: '2024-01-01' }), '2026-12', 30)).toBe(1)
  })
})

describe('rol', () => {
  it('sueldo de 800, mes completo, décimos acumulados', () => {
    const l = computeLine(emp(), '2026-12')
    expect(l.taxable).toBe(800)
    expect(l.iessPersonal).toBe(75.6)
    expect(l.d13).toBe(66.67)
    expect(l.d14).toBe(40.17)
    expect(l.reserve).toBe(66.64)
    expect(l.totalIncome).toBe(800) // los décimos y fondos se acumulan
    expect(l.net).toBe(724.4)
    expect(l.iessEmployer).toBe(97.2)
    expect(l.vacation).toBe(33.33)
  })
  it('mensualiza décimos y fondos, horas extra y descuentos', () => {
    const l = computeLine(emp({ d13_monthly: true, d14_monthly: true, reserve_monthly: true }), '2026-12', { ot50: 4, ot100: 2, commissions: 50, advances: 100, incomeTax: 10 })
    // hora = 800/240 = 3,333…; 4 h al 50 % = 20; 2 h al 100 % = 13,33
    expect([l.ot50, l.ot100]).toEqual([20, 13.33])
    expect(l.taxable).toBe(883.33)
    expect(l.iessPersonal).toBe(83.47)
    expect(l.totalIncome).toBe(1070.69)
    expect(l.totalDeductions).toBe(193.47)
    expect(l.net).toBe(Math.round((l.totalIncome - l.totalDeductions) * 100) / 100)
  })
  it('días a mano y valores raros', () => {
    const l = computeLine(emp(), '2026-12', { days: 15, ot50: -3, commissions: Number.NaN })
    expect(l.earned).toBe(400)
    expect(l.ot50).toBe(0)
    expect(l.commissions).toBe(0)
    expect(computeLine(emp(), '2026-12', { days: 45 }).days).toBe(30)
  })
  it('totales y quién entra en el mes', () => {
    const list = [emp(), emp({ id: 'e2', full_name: 'Ana', start_date: '2027-02-01' }), emp({ id: 'e3', full_name: 'Bea', salary: 482 })]
    const inRun = employeesFor(list, '2026-12')
    expect(inRun.map((e) => e.full_name)).toEqual(['Bea', 'Luis Mora'])
    const t = totalsOf(inRun.map((e) => computeLine(e, '2026-12')))
    expect(t.employees).toBe(2)
    expect(t.iessPersonal).toBe(121.15)
  })
})
