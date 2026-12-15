import { money, sbuFor } from './payroll'

/**
 * Calculadoras laborales de Ecuador (Código del Trabajo). Son una ayuda: revisa con tu contador
 * o abogado laboral antes de pagar una liquidación. Revisado: diciembre de 2026.
 */

export const HOURS_MONTH = 240

/** Art. 55 y 49: suplementarias 50 %, extraordinarias 100 % (24:00 a 06:00, fines de semana y feriados), nocturno 25 %. */
export function overtime(salary: number, h50: number, h100: number, night = 0) {
  const hour = Math.max(0, salary) / HOURS_MONTH
  const s = money(hour * 1.5 * Math.max(0, h50))
  const e = money(hour * 2 * Math.max(0, h100))
  const n = money(hour * 0.25 * Math.max(0, night))
  const warnings: string[] = []
  if (h50 > 12) warnings.push('Las horas suplementarias no pueden pasar de 4 al día ni 12 a la semana (art. 55).')
  return { hour: money(hour), h50: s, h100: e, night: n, total: money(s + e + n), warnings }
}

const DAY = 86_400_000
const toDate = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00`)
/** Días entre dos fechas, contando ambas. */
export const daysBetween = (a: string, b: string) => Math.max(0, Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY) + 1)

/** Años de servicio: completos y con la fracción como año entero (art. 188). */
export function serviceYears(start: string, end: string) {
  const s = toDate(start)
  // El último día trabajado cuenta completo: se mide hasta el día siguiente.
  const e = new Date(toDate(end).getTime() + DAY)
  const at = (years: number) => {
    const d = new Date(s)
    d.setFullYear(s.getFullYear() + years)
    return d
  }
  let full = Math.max(0, e.getFullYear() - s.getFullYear())
  while (full > 0 && at(full) > e) full--
  const started = e > at(full) ? full + 1 : full
  return { full, started, days: daysBetween(start, end) }
}

/** Inicio del período del décimo tercero (1 de diciembre anterior) y del cuarto (según región). */
export function d13PeriodStart(end: string): string {
  const e = toDate(end)
  const y = e.getMonth() === 11 ? e.getFullYear() : e.getFullYear() - 1
  return `${y}-12-01`
}
export function d14PeriodStart(end: string, region: 'sierra' | 'costa'): string {
  const e = toDate(end)
  const m = region === 'costa' ? 2 : 7 // marzo o agosto (0 = enero)
  const y = e.getMonth() >= m ? e.getFullYear() : e.getFullYear() - 1
  return `${y}-${String(m + 1).padStart(2, '0')}-01`
}

/** Décimo tercero: lo ganado en el período / 12. */
export const decimoTercero = (earnedInPeriod: number) => money(Math.max(0, earnedInPeriod) / 12)
/** Décimo cuarto: un SBU por año completo, proporcional a los días (año de 360). */
export const decimoCuarto = (days: number, year: number) => money((sbuFor(year).sbu * Math.min(360, Math.max(0, days))) / 360)

/** Art. 69: 15 días; desde el sexto año, un día más por año, hasta 15 adicionales. */
export function vacationDays(fullYears: number) {
  const extra = Math.max(0, Math.min(15, fullYears - 5))
  return { base: 15, extra, total: 15 + extra }
}
/** Valor de vacaciones: 1/24 de lo ganado en el año. */
export const vacationValue = (earnedInYear: number) => money(Math.max(0, earnedInYear) / 24)

export type EndCause = 'renuncia' | 'despido' | 'mutuo' | 'prueba'
export const END_CAUSES: Record<EndCause, { label: string; hint: string }> = {
  renuncia: { label: 'Renuncia con desahucio', hint: 'El trabajador avisa con 15 días: recibe 25 % por año (art. 185).' },
  despido: { label: 'Despido intempestivo', hint: 'Indemnización del art. 188 más la bonificación del 25 % por año.' },
  mutuo: { label: 'Mutuo acuerdo', hint: 'Recibe la bonificación del 25 % por año (art. 185).' },
  prueba: { label: 'Fin del período de prueba', hint: 'Dentro de los 90 días de prueba: solo lo pendiente, sin bonificación.' },
}

export interface SettlementInput {
  cause: EndCause
  salary: number
  start: string
  end: string
  region: 'sierra' | 'costa'
  d13Monthly: boolean
  d14Monthly: boolean
  /** Días del último mes que todavía no se pagan. */
  unpaidDays: number
  /** Días de vacaciones que no tomó. */
  vacationDaysPending: number
}

export interface SettlementItem {
  label: string
  amount: number
  note?: string
}

export function settlement(i: SettlementInput) {
  const salary = Math.max(0, i.salary)
  const years = serviceYears(i.start, i.end)
  const items: SettlementItem[] = []
  const add = (label: string, amount: number, note?: string) => amount > 0 && items.push({ label, amount: money(amount), note })

  add('Sueldo pendiente', (salary * Math.min(30, Math.max(0, i.unpaidDays))) / 30, `${i.unpaidDays} días`)
  if (!i.d13Monthly) {
    const from = maxDate(d13PeriodStart(i.end), i.start)
    const d = Math.min(360, daysBetween(from, i.end))
    add('Décimo tercero proporcional', (salary * d) / 360, `desde ${from}`)
  }
  if (!i.d14Monthly) {
    const from = maxDate(d14PeriodStart(i.end, i.region), i.start)
    add('Décimo cuarto proporcional', decimoCuarto(Math.min(360, daysBetween(from, i.end)), toDate(i.end).getFullYear()), `desde ${from}`)
  }
  add('Vacaciones no gozadas', (salary / 30) * Math.max(0, i.vacationDaysPending), `${i.vacationDaysPending} días`)
  if (i.cause !== 'prueba') add('Bonificación por desahucio (25 % por año)', salary * 0.25 * years.full, `${years.full} años completos`)
  if (i.cause === 'despido') {
    const months = years.started <= 3 ? 3 : Math.min(25, years.started)
    add('Indemnización por despido (art. 188)', salary * months, `${months} sueldos`)
  }
  const warnings: string[] = []
  if (i.cause === 'prueba' && years.days > 90) warnings.push('El período de prueba dura máximo 90 días: después ya no aplica esta causa.')
  if (toDate(i.end) < toDate(i.start)) warnings.push('La fecha de salida es anterior a la de ingreso.')
  return { years, items, total: money(items.reduce((s, x) => s + x.amount, 0)), warnings }
}

const maxDate = (a: string, b: string) => (toDate(a) >= toDate(b) ? a : b)

export interface ProfitWorker {
  name: string
  days: number
  dependents: number
}

/** Art. 97: 15 % de la utilidad; 10 % por días trabajados y 5 % por días × cargas familiares. */
export function profitSharing(profit: number, workers: ProfitWorker[]) {
  const pool = Math.max(0, profit) * 0.15
  const p10 = pool * (10 / 15)
  const p5 = pool * (5 / 15)
  const days = workers.reduce((s, w) => s + Math.max(0, w.days), 0)
  const weighted = workers.reduce((s, w) => s + Math.max(0, w.days) * Math.max(0, w.dependents), 0)
  const rows = workers.map((w) => {
    const a = days ? (p10 * Math.max(0, w.days)) / days : 0
    const b = weighted ? (p5 * Math.max(0, w.days) * Math.max(0, w.dependents)) / weighted : 0
    return { ...w, part10: money(a), part5: money(b), total: money(a + b) }
  })
  return { pool: money(pool), p10: money(p10), p5: money(p5), rows, undistributed5: weighted ? 0 : money(p5) }
}
