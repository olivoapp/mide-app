/**
 * Rol de pagos de Ecuador (sector privado, relación de dependencia).
 * Es una ayuda de cálculo: revisa con tu contador; lo oficial es lo que declaras en el IESS y el SRI.
 *
 * Fuentes (revisar cada enero):
 *  - Salario básico unificado 2026: USD 482 (Acuerdo MDT-2025-195).
 *  - Aporte personal IESS 9,45 %; patronal 11,15 % + IECE 0,5 % + SECAP 0,5 % = 12,15 %.
 *  - Fondos de reserva: 8,33 % desde el mes 13 de trabajo (Ley de Seguridad Social).
 *  - Décimo tercero: 1/12 de lo ganado. Décimo cuarto: 1 SBU al año (1/12 por mes trabajado).
 *  - Vacaciones: provisión de 1/24 de lo ganado.
 * Hay un proyecto para cobrar IESS sobre los décimos desde 2027: no está aprobado, no se aplica.
 */

export const SBU_BY_YEAR: Record<number, number> = { 2025: 470, 2026: 482 }
export const IESS_PERSONAL = 0.0945
export const IESS_EMPLOYER = 0.1215
export const RESERVE_RATE = 0.0833

/** SBU del año; si falta, usa el último conocido y avisa. */
export function sbuFor(year: number): { sbu: number; exact: boolean; year: number } {
  if (SBU_BY_YEAR[year]) return { sbu: SBU_BY_YEAR[year], exact: true, year }
  const known = Object.keys(SBU_BY_YEAR).map(Number).sort((a, b) => a - b)
  const last = known.filter((y) => y <= year).pop() ?? known[0]
  return { sbu: SBU_BY_YEAR[last], exact: false, year: last }
}

export const money = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100

export interface Employee {
  id: string
  org_id: string
  full_name: string
  id_number: string
  position: string
  area: string
  email: string
  start_date: string
  end_date: string | null
  salary: number
  region: 'sierra' | 'costa'
  d13_monthly: boolean
  d14_monthly: boolean
  reserve_monthly: boolean
  candidate_id: string | null
  notes: string
  created_at: string
  updated_at: string
}

/** Lo que se escribe cada mes por empleado. */
export interface PayrollInput {
  days?: number
  ot50?: number
  ot100?: number
  commissions?: number
  advances?: number
  otherDeductions?: number
  incomeTax?: number
}

export interface PayrollLine {
  employeeId: string
  name: string
  idNumber: string
  position: string
  days: number
  salary: number
  earned: number
  ot50: number
  ot100: number
  commissions: number
  /** Base para IESS, décimo tercero y fondos de reserva. */
  taxable: number
  d13: number
  d14: number
  reserve: number
  d13Paid: boolean
  d14Paid: boolean
  reservePaid: boolean
  iessPersonal: number
  advances: number
  otherDeductions: number
  incomeTax: number
  totalIncome: number
  totalDeductions: number
  net: number
  iessEmployer: number
  vacation: number
  /** Lo que le cuesta a la empresa este mes (con provisiones). */
  employerCost: number
}

export interface PayrollTotals {
  employees: number
  totalIncome: number
  iessPersonal: number
  totalDeductions: number
  net: number
  iessEmployer: number
  employerCost: number
  /** Lo que se paga al IESS: personal + patronal + fondos que no se pagan en el rol. */
  iessPayment: number
}

const pad = (n: number) => String(n).padStart(2, '0')
/** "2026-12" → primer día del mes. */
export const periodDate = (ym: string) => `${ym}-01`
export const periodLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1))
}
/** "Diciembre de 2026" */
export const periodTitle = (ym: string) => {
  const s = periodLabel(ym)
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const currentPeriod = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}`

function ymd(s: string): [number, number, number] {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return [y, m, d]
}

/** Días trabajados en el mes (mes comercial de 30 días), según ingreso y salida. 0 si no trabajó. */
export function defaultDays(e: Pick<Employee, 'start_date' | 'end_date'>, ym: string): number {
  const [py, pm] = ym.split('-').map(Number)
  const key = py * 12 + pm
  const [sy, sm, sd] = ymd(e.start_date)
  const sKey = sy * 12 + sm
  if (sKey > key) return 0
  let from = sKey === key ? Math.min(sd, 30) : 1
  let to = 30
  if (e.end_date) {
    const [ey, em, ed] = ymd(e.end_date)
    const eKey = ey * 12 + em
    if (eKey < key) return 0
    if (eKey === key) to = Math.min(ed, 30)
  }
  if (from > to) return 0
  from = Math.max(1, from)
  return to - from + 1
}

/** Parte del mes (0 a 1) con derecho a fondos de reserva: desde que cumple 1 año. */
export function reserveShare(e: Pick<Employee, 'start_date'>, ym: string, days: number): number {
  const [py, pm] = ym.split('-').map(Number)
  const [sy, sm, sd] = ymd(e.start_date)
  const annKey = (sy + 1) * 12 + sm
  const key = py * 12 + pm
  if (annKey > key) return 0
  if (annKey < key) return 1
  // Cumple el año este mes: desde el día del aniversario.
  const eligible = Math.max(0, 30 - Math.min(sd, 30) + 1)
  return days ? Math.min(1, eligible / 30) : 0
}

const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0)

export function computeLine(e: Employee, ym: string, input: PayrollInput = {}): PayrollLine {
  const year = Number(ym.slice(0, 4))
  const { sbu } = sbuFor(year)
  const days = input.days != null && Number.isFinite(input.days) ? Math.max(0, Math.min(30, Math.round(input.days))) : defaultDays(e, ym)
  const salary = n(Number(e.salary))
  const hour = salary / 240
  const earned = money((salary * days) / 30)
  const ot50 = money(hour * 1.5 * n(input.ot50))
  const ot100 = money(hour * 2 * n(input.ot100))
  const commissions = money(n(input.commissions))
  const taxable = money(earned + ot50 + ot100 + commissions)
  const d13 = money(taxable / 12)
  const d14 = money(((sbu / 12) * days) / 30)
  const reserve = money(taxable * RESERVE_RATE * reserveShare(e, ym, days))
  const iessPersonal = money(taxable * IESS_PERSONAL)
  const advances = money(n(input.advances))
  const otherDeductions = money(n(input.otherDeductions))
  const incomeTax = money(n(input.incomeTax))
  const totalIncome = money(taxable + (e.d13_monthly ? d13 : 0) + (e.d14_monthly ? d14 : 0) + (e.reserve_monthly ? reserve : 0))
  const totalDeductions = money(iessPersonal + advances + otherDeductions + incomeTax)
  const iessEmployer = money(taxable * IESS_EMPLOYER)
  const vacation = money(taxable / 24)
  return {
    employeeId: e.id,
    name: e.full_name,
    idNumber: e.id_number,
    position: e.position,
    days,
    salary,
    earned,
    ot50,
    ot100,
    commissions,
    taxable,
    d13,
    d14,
    reserve,
    d13Paid: e.d13_monthly,
    d14Paid: e.d14_monthly,
    reservePaid: e.reserve_monthly,
    iessPersonal,
    advances,
    otherDeductions,
    incomeTax,
    totalIncome,
    totalDeductions,
    net: money(totalIncome - totalDeductions),
    iessEmployer,
    vacation,
    employerCost: money(taxable + d13 + d14 + reserve + iessEmployer + vacation),
  }
}

/** Empleados que entran en el rol del mes (trabajaron al menos un día). */
export function employeesFor(list: Employee[], ym: string): Employee[] {
  return list.filter((e) => defaultDays(e, ym) > 0).sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'))
}

export function totalsOf(lines: PayrollLine[]): PayrollTotals {
  const sum = (k: keyof PayrollLine) => money(lines.reduce((s, l) => s + (l[k] as number), 0))
  return {
    employees: lines.length,
    totalIncome: sum('totalIncome'),
    iessPersonal: sum('iessPersonal'),
    totalDeductions: sum('totalDeductions'),
    net: sum('net'),
    iessEmployer: sum('iessEmployer'),
    employerCost: sum('employerCost'),
    iessPayment: money(sum('iessPersonal') + sum('iessEmployer') + lines.reduce((s, l) => s + (l.reservePaid ? 0 : l.reserve), 0)),
  }
}

/** Fecha de pago de los décimos acumulados (para recordarlo). */
export function decimoDates(region: 'sierra' | 'costa'): { d13: string; d14: string } {
  return { d13: 'hasta el 24 de diciembre', d14: region === 'costa' ? 'hasta el 15 de marzo' : 'hasta el 15 de agosto' }
}
