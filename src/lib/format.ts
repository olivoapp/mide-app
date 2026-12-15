const dateFmt = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const fmtDate = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(iso)) : '')
export const fmtDateTime = (iso: string | null | undefined) => (iso ? dateTimeFmt.format(new Date(iso)) : '')

export function fmtDuration(sec: number | null | undefined): string {
  if (sec == null) return ''
  if (sec < 60) return `${sec} s`
  const m = Math.floor(sec / 60)
  if (m < 60) return `${m} min${sec % 60 >= 30 ? ' y medio' : ''}`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

/** Número con coma decimal (93,8). */
export const fmtNum = (x: number | null | undefined, digits = 1) =>
  x == null ? '—' : x.toLocaleString('es-EC', { maximumFractionDigits: digits })

export const fmtPct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(x)}`)

/** "hace 5 min", "ayer"… */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'ahora'
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  if (d === 1) return 'ayer'
  if (d < 30) return `hace ${d} días`
  return fmtDate(iso)
}

/** "1 año", "7,9 años", "sin experiencia". */
export const fmtYears = (y: number) => (y <= 0 ? 'sin experiencia' : `${fmtNum(y)} ${y === 1 ? 'año' : 'años'}`)

/** "1 prueba", "3 pruebas". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const moneyFmt = new Intl.NumberFormat('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Dólares con formato de Ecuador: $1.234,56 */
export const fmtMoney = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '—' : `${x < 0 ? '-' : ''}$${moneyFmt.format(Math.abs(x))}`)
