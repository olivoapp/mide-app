import { useState } from 'react'
import { listEmployees, listRuns } from '../cloud/api'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtMoney } from '../lib/format'
import { currentPeriod, periodLabel, periodTitle, sbuFor } from '../lib/payroll'
import { go, href } from '../router'
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Spinner, Stat, Tabs } from '../components/ui'
import Employees from '../components/payroll/Employees'
import Calculators from '../components/payroll/Calculators'
import Law from '../components/payroll/Law'

type Tab = 'empleados' | 'roles' | 'calculadoras' | 'ley'
const TABS: { id: Tab; label: string }[] = [
  { id: 'roles', label: 'Roles de pago' },
  { id: 'empleados', label: 'Empleados' },
  { id: 'calculadoras', label: 'Calculadoras' },
  { id: 'ley', label: 'Ley y fechas' },
]

export default function Payroll({ tab }: { tab?: string }) {
  const { membership } = useApp()
  const org = membership.org
  const current: Tab = TABS.some((t) => t.id === tab) ? (tab as Tab) : 'roles'
  const emp = useAsync(() => listEmployees(org.id), [org.id])
  const runs = useAsync(() => listRuns(org.id), [org.id])
  const [month, setMonth] = useState(currentPeriod())
  const { sbu, exact, year } = sbuFor(new Date().getFullYear())

  return (
    <>
      <PageHeader
        title="Nómina"
        subtitle={
          <>
            Roles de pago, cálculos y legislación laboral de Ecuador · Básico {year}: <b>{fmtMoney(sbu)}</b>
            {!exact && ' (falta actualizar el básico de este año)'}
          </>
        }
      />
      <div className="mb-5">
        <Tabs value={current} onChange={(t) => go(`/nomina/${t}`)} items={TABS} />
      </div>
      {(emp.error || runs.error) && <ErrorBox>{emp.error || runs.error}</ErrorBox>}

      {current === 'empleados' && (emp.loading && !emp.data ? <Spinner /> : <Employees orgId={org.id} employees={emp.data ?? []} onChange={emp.reload} />)}

      {current === 'roles' && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-end gap-3">
            <div className="min-w-[12rem] flex-1">
              <h2 className="font-bold">Hacer el rol de un mes</h2>
              <p className="text-sm text-black/60">Elige el mes. Se calcula solo con tus empleados; tú escribes horas extra, comisiones y descuentos.</p>
            </div>
            <div className="w-44">
              <Input type="month" aria-label="Mes" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <Button disabled={!month} onClick={() => go(`/nomina/rol/${month}`)}>
              Abrir rol
            </Button>
          </Card>
          {emp.data && emp.data.length === 0 && (
            <Card className="bg-brand-soft/60 text-sm">
              Primero agrega a tus empleados en la pestaña{' '}
              <a className="font-semibold text-brand" href={href('/nomina/empleados')}>
                Empleados
              </a>
              .
            </Card>
          )}
          {runs.loading && !runs.data ? (
            <Spinner />
          ) : !runs.data?.length ? (
            <Empty title="Todavía no hay roles guardados">Abre el rol del mes, revísalo y guárdalo. Cuando lo pagues, ciérralo para que nadie lo cambie.</Empty>
          ) : (
            <Card className="p-0">
              <ul className="divide-y divide-black/5">
                {runs.data.map((r) => {
                  const ym = r.period.slice(0, 7)
                  return (
                    <li key={r.id}>
                      <a href={href(`/nomina/rol/${ym}`)} className="flex items-center gap-3 px-5 py-4 hover:bg-black/[0.02]">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold">{periodTitle(ym)}</div>
                          <div className="text-xs text-black/50">{r.totals.employees ?? r.lines.length} empleados</div>
                        </div>
                        <Badge tone={r.status === 'cerrado' ? 'green' : 'amber'}>{r.status === 'cerrado' ? 'Cerrado' : 'Borrador'}</Badge>
                        <div className="shrink-0 text-right">
                          <div className="text-xs text-black/50">Neto a pagar</div>
                          <div className="font-bold tabular-nums">{fmtMoney(r.totals.net ?? 0)}</div>
                        </div>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
          {runs.data && runs.data.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Último neto pagado" value={fmtMoney(runs.data[0].totals.net ?? 0)} hint={periodLabel(runs.data[0].period.slice(0, 7))} />
              <Stat label="Pago al IESS" value={fmtMoney(runs.data[0].totals.iessPayment ?? 0)} hint="personal + patronal + fondos" />
              <Stat label="Costo empresa" value={fmtMoney(runs.data[0].totals.employerCost ?? 0)} hint="con décimos y provisiones" />
            </div>
          )}
        </div>
      )}

      {current === 'calculadoras' && <Calculators employees={emp.data ?? []} />}
      {current === 'ley' && <Law />}
    </>
  )
}
