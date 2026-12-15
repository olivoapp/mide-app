import { useState, type ReactNode } from 'react'
import { fmtMoney } from '../../lib/format'
import { END_CAUSES, decimoCuarto, decimoTercero, overtime, profitSharing, serviceYears, settlement, vacationDays, type EndCause } from '../../lib/labor'
import { sbuFor, type Employee } from '../../lib/payroll'
import { Button, Card, Check, ErrorBox, Input, Select, Tabs } from '../ui'

type Calc = 'horas' | 'decimos' | 'vacaciones' | 'liquidacion' | 'utilidades'
const CALCS: { id: Calc; label: string }[] = [
  { id: 'horas', label: 'Horas extra' },
  { id: 'decimos', label: 'Décimos' },
  { id: 'vacaciones', label: 'Vacaciones' },
  { id: 'liquidacion', label: 'Liquidación' },
  { id: 'utilidades', label: 'Utilidades' },
]

const num = (s: string) => {
  const x = Number(String(s).replace(',', '.'))
  return Number.isFinite(x) ? x : 0
}
const today = () => new Date().toISOString().slice(0, 10)

function Result({ rows, total, totalLabel = 'Total' }: { rows: { label: ReactNode; value: number; note?: string }[]; total: number; totalLabel?: string }) {
  return (
    <div className="rounded-2xl bg-ink p-5 text-white">
      <dl className="space-y-2 text-sm">
        {rows.map((r, i) => (
          <div key={i} className="flex items-baseline justify-between gap-4">
            <dt className="text-white/70">
              {r.label}
              {r.note && <span className="ml-1 text-xs text-white/40">({r.note})</span>}
            </dt>
            <dd className="font-semibold tabular-nums">{fmtMoney(r.value)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-4">
        <span className="text-xs font-semibold tracking-widest text-white/60 uppercase">{totalLabel}</span>
        <span className="text-3xl font-extrabold tabular-nums">{fmtMoney(total)}</span>
      </div>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-black/50">{children}</p>
}

/** Elegir un empleado llena el sueldo y las fechas. */
function PickEmployee({ employees, onPick }: { employees: Employee[]; onPick: (e: Employee) => void }) {
  if (!employees.length) return null
  return (
    <Select
      label="Llenar con un empleado"
      value=""
      onChange={(ev) => {
        const e = employees.find((x) => x.id === ev.target.value)
        if (e) onPick(e)
      }}
    >
      <option value="">Elegir…</option>
      {employees.map((e) => (
        <option key={e.id} value={e.id}>
          {e.full_name}
        </option>
      ))}
    </Select>
  )
}

export default function Calculators({ employees }: { employees: Employee[] }) {
  const [calc, setCalc] = useState<Calc>('horas')
  return (
    <div className="space-y-4">
      <Tabs value={calc} onChange={setCalc} items={CALCS} />
      {calc === 'horas' && <Overtime employees={employees} />}
      {calc === 'decimos' && <Decimos />}
      {calc === 'vacaciones' && <Vacations employees={employees} />}
      {calc === 'liquidacion' && <Settlement employees={employees} />}
      {calc === 'utilidades' && <Profits employees={employees} />}
      <Note>Son cálculos de ayuda según el Código del Trabajo (revisado en diciembre de 2026). Antes de pagar una liquidación, revísala con tu contador o abogado laboral.</Note>
    </div>
  )
}

function Overtime({ employees }: { employees: Employee[] }) {
  const [salary, setSalary] = useState(String(sbuFor(new Date().getFullYear()).sbu))
  const [h50, setH50] = useState('')
  const [h100, setH100] = useState('')
  const [night, setNight] = useState('')
  const r = overtime(num(salary), num(h50), num(h100), num(night))
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="font-bold">Horas extra</h2>
        <PickEmployee employees={employees} onPick={(e) => setSalary(String(e.salary))} />
        <Input label="Sueldo mensual" type="number" min={0} step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} />
        <Input label="Horas suplementarias" hint="50 % · después de la jornada, hasta las 24:00" type="number" min={0} value={h50} onChange={(e) => setH50(e.target.value)} />
        <Input label="Horas extraordinarias" hint="100 % · de 24:00 a 06:00, fines de semana y feriados" type="number" min={0} value={h100} onChange={(e) => setH100(e.target.value)} />
        <Input label="Horas de jornada nocturna" hint="recargo 25 % · de 19:00 a 06:00 dentro de la jornada" type="number" min={0} value={night} onChange={(e) => setNight(e.target.value)} />
      </Card>
      <div className="space-y-3">
        <Result
          rows={[
            { label: 'Valor de la hora normal', value: r.hour, note: 'sueldo ÷ 240' },
            { label: 'Suplementarias', value: r.h50, note: `${num(h50)} h × 1,5` },
            { label: 'Extraordinarias', value: r.h100, note: `${num(h100)} h × 2` },
            { label: 'Recargo nocturno', value: r.night, note: `${num(night)} h × 0,25` },
          ]}
          total={r.total}
          totalLabel="A pagar"
        />
        {r.warnings.map((w) => (
          <ErrorBox key={w}>{w}</ErrorBox>
        ))}
        <Note>Arts. 49 y 55 del Código del Trabajo. Las horas extra suman para el IESS, el décimo tercero y los fondos de reserva.</Note>
      </div>
    </div>
  )
}

function Decimos() {
  const [earned, setEarned] = useState('')
  const [months, setMonths] = useState('12')
  const year = new Date().getFullYear()
  const d13 = decimoTercero(num(earned))
  const d14 = decimoCuarto(Math.round(num(months) * 30), year)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="font-bold">Décimo tercero y cuarto</h2>
        <Input
          label="Todo lo ganado del 1 de diciembre al 30 de noviembre"
          hint="sueldo + horas extra + comisiones"
          type="number"
          min={0}
          step="0.01"
          value={earned}
          onChange={(e) => setEarned(e.target.value)}
        />
        <Input label="Meses trabajados en el período del décimo cuarto" type="number" min={0} max={12} value={months} onChange={(e) => setMonths(e.target.value)} />
        <Note>
          Décimo tercero: se paga hasta el 24 de diciembre. Décimo cuarto: hasta el 15 de marzo en Costa y Galápagos (período del 1 de marzo al 28 de febrero) o hasta el 15 de agosto en Sierra y Amazonía (del 1 de agosto
          al 31 de julio). Si el trabajador lo pidió, se pagan cada mes.
        </Note>
      </Card>
      <Result
        rows={[
          { label: 'Décimo tercero', value: d13, note: 'lo ganado ÷ 12' },
          { label: 'Décimo cuarto', value: d14, note: `básico ${fmtMoney(sbuFor(year).sbu)} × ${num(months)}/12` },
        ]}
        total={d13 + d14}
      />
    </div>
  )
}

function Vacations({ employees }: { employees: Employee[] }) {
  const [start, setStart] = useState('')
  const [salary, setSalary] = useState(String(sbuFor(new Date().getFullYear()).sbu))
  const years = start ? serviceYears(start, today()).full : 0
  const v = vacationDays(years)
  const value = (num(salary) / 30) * v.total
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="font-bold">Vacaciones</h2>
        <PickEmployee
          employees={employees}
          onPick={(e) => {
            setStart(e.start_date)
            setSalary(String(e.salary))
          }}
        />
        <Input label="Fecha de ingreso" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input label="Sueldo mensual" type="number" min={0} step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} />
        <Note>
          Art. 69: 15 días seguidos al año, incluidos los no laborables. Desde el sexto año, un día más por cada año, hasta 15 días adicionales (estos se pueden pagar en dinero). Si no las toma, se pagan con 1/24 de lo ganado en el
          año.
        </Note>
      </Card>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-4 text-center">
            <div className="text-xs text-black/50">Años cumplidos</div>
            <div className="text-2xl font-extrabold">{years}</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-xs text-black/50">Días adicionales</div>
            <div className="text-2xl font-extrabold">{v.extra}</div>
          </Card>
          <Card className="bg-brand p-4 text-center text-white ring-0">
            <div className="text-xs text-white/70">Días este año</div>
            <div className="text-2xl font-extrabold">{v.total}</div>
          </Card>
        </div>
        <Result rows={[{ label: 'Valor de los días de vacaciones', value: value, note: `${v.total} días × sueldo ÷ 30` }]} total={value} totalLabel="Si se pagan" />
      </div>
    </div>
  )
}

function Settlement({ employees }: { employees: Employee[] }) {
  const [cause, setCause] = useState<EndCause>('renuncia')
  const [salary, setSalary] = useState(String(sbuFor(new Date().getFullYear()).sbu))
  const [start, setStart] = useState('')
  const [end, setEnd] = useState(today())
  const [region, setRegion] = useState<'sierra' | 'costa'>('sierra')
  const [d13m, setD13m] = useState(false)
  const [d14m, setD14m] = useState(false)
  const [unpaid, setUnpaid] = useState('0')
  const [vac, setVac] = useState('0')
  const ready = start && end
  const r = ready
    ? settlement({ cause, salary: num(salary), start, end, region, d13Monthly: d13m, d14Monthly: d14m, unpaidDays: num(unpaid), vacationDaysPending: num(vac) })
    : null
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="font-bold">Liquidación (finiquito)</h2>
        <PickEmployee
          employees={employees}
          onPick={(e) => {
            setSalary(String(e.salary))
            setStart(e.start_date)
            if (e.end_date) setEnd(e.end_date)
            setRegion(e.region)
            setD13m(e.d13_monthly)
            setD14m(e.d14_monthly)
          }}
        />
        <Select label="Motivo de salida" value={cause} onChange={(e) => setCause(e.target.value as EndCause)}>
          {(Object.keys(END_CAUSES) as EndCause[]).map((k) => (
            <option key={k} value={k}>
              {END_CAUSES[k].label}
            </option>
          ))}
        </Select>
        <Note>{END_CAUSES[cause].hint}</Note>
        <Input label="Último sueldo mensual" type="number" min={0} step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Ingreso" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Input label="Último día" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          <Input label="Días del mes sin pagar" type="number" min={0} max={30} value={unpaid} onChange={(e) => setUnpaid(e.target.value)} />
          <Input label="Días de vacaciones no tomadas" type="number" min={0} value={vac} onChange={(e) => setVac(e.target.value)} />
        </div>
        <Select label="Región" value={region} onChange={(e) => setRegion(e.target.value as 'sierra' | 'costa')}>
          <option value="sierra">Sierra y Amazonía</option>
          <option value="costa">Costa y Galápagos</option>
        </Select>
        <Check checked={d13m} onChange={setD13m}>
          Cobraba el décimo tercero cada mes
        </Check>
        <Check checked={d14m} onChange={setD14m}>
          Cobraba el décimo cuarto cada mes
        </Check>
      </Card>
      <div className="space-y-3">
        {!r ? (
          <Card className="text-sm text-black/60">Escribe la fecha de ingreso para ver la liquidación.</Card>
        ) : (
          <>
            <Card className="flex items-center justify-between p-4 text-sm">
              <span className="text-black/60">Tiempo de servicio</span>
              <b>
                {r.years.full} {r.years.full === 1 ? 'año completo' : 'años completos'} · {r.years.days} días
              </b>
            </Card>
            <Result rows={r.items.map((x) => ({ label: x.label, value: x.amount, note: x.note }))} total={r.total} totalLabel="Total a liquidar" />
            {r.warnings.map((w) => (
              <ErrorBox key={w}>{w}</ErrorBox>
            ))}
            <Note>
              Despido intempestivo (art. 188): hasta 3 años, 3 sueldos; más de 3 años, un sueldo por año (la fracción cuenta como año), máximo 25. Desahucio (art. 185): 25 % del último sueldo por año completo. A esto se le
              resta el aporte personal al IESS del sueldo pendiente. Los fondos de reserva acumulados en el IESS los retira el trabajador.
            </Note>
          </>
        )}
      </div>
    </div>
  )
}

interface Worker {
  name: string
  days: string
  dependents: string
}

function Profits({ employees }: { employees: Employee[] }) {
  const [profit, setProfit] = useState('')
  const [workers, setWorkers] = useState<Worker[]>(() =>
    employees.length ? employees.filter((e) => !e.end_date).map((e) => ({ name: e.full_name, days: '360', dependents: '0' })) : [{ name: '', days: '360', dependents: '0' }],
  )
  const r = profitSharing(
    num(profit),
    workers.map((w) => ({ name: w.name, days: num(w.days), dependents: num(w.dependents) })),
  )
  const set = (i: number, k: keyof Worker, v: string) => setWorkers(workers.map((w, j) => (j === i ? { ...w, [k]: v } : w)))
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="font-bold">Reparto de utilidades (15 %)</h2>
        <div className="max-w-xs">
          <Input label="Utilidad del año (antes de impuestos)" type="number" min={0} step="0.01" value={profit} onChange={(e) => setProfit(e.target.value)} />
        </div>
        <Note>
          Art. 97: el 10 % se reparte por días trabajados en el año, y el 5 % por días trabajados × cargas familiares (cónyuge o conviviente, hijos menores de 18 y con discapacidad). Se paga hasta el 15 de abril. Días: 360 si
          trabajó todo el año.
        </Note>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs text-black/50">15 % a repartir</div>
          <div className="text-xl font-extrabold">{fmtMoney(r.pool)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-black/50">10 % por días</div>
          <div className="text-xl font-extrabold">{fmtMoney(r.p10)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-black/50">5 % por cargas</div>
          <div className="text-xl font-extrabold">{fmtMoney(r.p5)}</div>
        </Card>
      </div>
      {r.undistributed5 > 0 && <ErrorBox>Nadie tiene cargas familiares: el 5 % no se reparte por cargas. Revisa con tu contador cómo se distribuye en ese caso.</ErrorBox>}
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[38rem] text-sm">
          <thead className="bg-paper text-left text-xs text-black/50 uppercase">
            <tr>
              <th className="px-4 py-3">Trabajador</th>
              <th className="px-2 py-3">Días</th>
              <th className="px-2 py-3">Cargas</th>
              <th className="px-2 py-3 text-right">10 %</th>
              <th className="px-2 py-3 text-right">5 %</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {r.rows.map((row, i) => (
              <tr key={i}>
                <td className="px-4 py-2">
                  <Input aria-label="Nombre" value={workers[i].name} onChange={(e) => set(i, 'name', e.target.value)} />
                </td>
                <td className="w-24 px-2 py-2">
                  <Input aria-label="Días" type="number" min={0} max={360} value={workers[i].days} onChange={(e) => set(i, 'days', e.target.value)} />
                </td>
                <td className="w-20 px-2 py-2">
                  <Input aria-label="Cargas" type="number" min={0} value={workers[i].dependents} onChange={(e) => set(i, 'dependents', e.target.value)} />
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{fmtMoney(row.part10)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{fmtMoney(row.part5)}</td>
                <td className="px-4 py-2 text-right font-bold tabular-nums">{fmtMoney(row.total)}</td>
                <td className="pr-3">
                  <button className="text-black/40 hover:text-red-700" aria-label="Quitar" onClick={() => setWorkers(workers.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Button variant="secondary" onClick={() => setWorkers([...workers, { name: '', days: '360', dependents: '0' }])}>
        + Agregar trabajador
      </Button>
    </div>
  )
}
