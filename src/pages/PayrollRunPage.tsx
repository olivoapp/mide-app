import { useState } from 'react'
import { deleteRun, getRun, listEmployees, saveRun, setRunStatus, type PayrollRun } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtMoney } from '../lib/format'
import { toast } from '../lib/toast'
import { computeLine, employeesFor, periodDate, periodLabel, periodTitle, totalsOf, type Employee, type PayrollInput, type PayrollLine } from '../lib/payroll'
import { go } from '../router'
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Spinner, Stat } from '../components/ui'

const YM = /^\d{4}-(0[1-9]|1[0-2])$/

export default function PayrollRunPage({ ym }: { ym: string }) {
  const { membership } = useApp()
  const org = membership.org
  const valid = YM.test(ym)
  const emp = useAsync(() => (valid ? listEmployees(org.id) : Promise.resolve([])), [org.id, ym])
  const run = useAsync(() => (valid ? getRun(org.id, periodDate(ym)) : Promise.resolve(null)), [org.id, ym])

  if (!valid) return <Empty title="Ese mes no existe" action={<Button onClick={() => go('/nomina')}>Volver a nómina</Button>} />
  const error = emp.error || run.error
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!emp.data || run.data === undefined) return <Spinner />
  return <RunEditor key={`${run.data?.id ?? 'nuevo'}-${run.data?.status ?? ''}`} ym={ym} orgId={org.id} orgName={org.name} employees={emp.data} run={run.data} reload={run.reload} />
}

type Field = keyof PayrollInput
const FIELDS: { k: Field; label: string; short: string; hours?: boolean }[] = [
  { k: 'days', label: 'Días trabajados', short: 'Días', hours: true },
  { k: 'ot50', label: 'Horas suplementarias (50 %)', short: 'H. 50 %', hours: true },
  { k: 'ot100', label: 'Horas extraordinarias (100 %)', short: 'H. 100 %', hours: true },
  { k: 'commissions', label: 'Comisiones y bonos', short: 'Comisiones' },
  { k: 'advances', label: 'Anticipos y préstamos', short: 'Anticipos' },
  { k: 'otherDeductions', label: 'Otros descuentos', short: 'Otros desc.' },
  { k: 'incomeTax', label: 'Impuesto a la renta', short: 'Imp. renta' },
]

function RunEditor({
  ym,
  orgId,
  orgName,
  employees,
  run,
  reload,
}: {
  ym: string
  orgId: string
  orgName: string
  employees: Employee[]
  run: PayrollRun | null
  reload: () => Promise<void>
}) {
  const closed = run?.status === 'cerrado'
  const [inputs, setInputs] = useState<Record<string, PayrollInput>>(run?.inputs ?? {})
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState('')
  const [slip, setSlip] = useState<PayrollLine | null>(null)

  const people = employeesFor(employees, ym)
  const lines: PayrollLine[] = closed ? run.lines : people.map((e) => computeLine(e, ym, inputs[e.id]))
  const totals = totalsOf(lines)

  function setField(id: string, k: Field, raw: string) {
    const v = raw === '' ? undefined : Number(raw.replace(',', '.'))
    setInputs((all) => ({ ...all, [id]: { ...all[id], [k]: v != null && Number.isFinite(v) ? v : undefined } }))
    setDirty(true)
  }

  async function act(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key)
    try {
      await fn()
      toast(msg)
      setDirty(false)
      await reload()
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }

  const save = () => act('save', () => saveRun(orgId, periodDate(ym), { inputs, lines, totals }), 'Rol guardado.')
  const close = () =>
    confirm('¿Cerrar el rol? Ya no se podrá cambiar (solo reabriéndolo). Hazlo cuando ya hayas pagado.') &&
    act('close', () => saveRun(orgId, periodDate(ym), { inputs, lines, totals, status: 'cerrado' }), 'Rol cerrado.')
  const reopen = () => run && confirm('¿Reabrir el rol para corregirlo? Se volverá a calcular con los datos actuales de los empleados.') && act('reopen', () => setRunStatus(run.id, 'borrador'), 'Rol reabierto.')
  const erase = () =>
    run &&
    confirm('¿Borrar este borrador? Se pierden las horas extra y descuentos escritos.') &&
    act('erase', async () => {
      await deleteRun(run.id)
      go('/nomina')
    }, 'Borrador borrado.')

  async function excel() {
    setBusy('excel')
    try {
      const { exportPayroll } = await import('../export/payrollExcel')
      await exportPayroll(orgName, ym, lines, totals)
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <div className="no-print">
        <PageHeader
          back="/nomina"
          title={`Rol de ${periodLabel(ym)}`}
          subtitle={
            <span className="flex flex-wrap items-center gap-2">
              <Badge tone={closed ? 'green' : 'amber'}>{closed ? 'Cerrado' : run ? 'Borrador guardado' : 'Nuevo, sin guardar'}</Badge>
              {dirty && <Badge tone="red">Cambios sin guardar</Badge>}
            </span>
          }
          actions={
            <>
              {!closed && (
                <Button busy={busy === 'save'} onClick={save} disabled={!lines.length}>
                  Guardar
                </Button>
              )}
              {!closed && (
                <Button variant="secondary" busy={busy === 'close'} onClick={close} disabled={!lines.length}>
                  Cerrar rol
                </Button>
              )}
              {closed && (
                <Button variant="secondary" busy={busy === 'reopen'} onClick={reopen}>
                  Reabrir
                </Button>
              )}
              <Button variant="secondary" busy={busy === 'excel'} onClick={excel} disabled={!lines.length}>
                Excel
              </Button>
              <Button variant="secondary" onClick={() => window.print()} disabled={!lines.length}>
                Imprimir roles
              </Button>
            </>
          }
        />

        {!lines.length ? (
          <Empty title="Nadie trabajó este mes" action={<Button onClick={() => go('/nomina/empleados')}>Ir a empleados</Button>}>
            Agrega a tus empleados con su fecha de ingreso y aparecerán aquí.
          </Empty>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Neto a pagar" value={fmtMoney(totals.net)} hint={`${totals.employees} empleados`} />
              <Stat label="Total ingresos" value={fmtMoney(totals.totalIncome)} />
              <Stat label="Pago al IESS" value={fmtMoney(totals.iessPayment)} hint="hasta el 15 del mes siguiente" />
              <Stat label="Costo empresa" value={fmtMoney(totals.employerCost)} hint="con décimos y provisiones" />
            </div>

            {closed ? (
              <Card className="bg-brand-soft/60 text-sm">Este rol está cerrado: los valores quedaron guardados tal como se pagaron. Para corregirlo, reábrelo.</Card>
            ) : (
              <p className="text-sm text-black/60">Escribe horas extra, comisiones y descuentos. Los días salen solos (mes de 30 días). Toca el neto para ver el rol.</p>
            )}

            <div className="space-y-3 md:hidden">
              {lines.map((l) => (
                <Card key={l.employeeId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{l.name}</div>
                      <div className="truncate text-xs text-black/50">
                        {l.position || '—'} · {fmtMoney(l.salary)}
                      </div>
                    </div>
                    <button className="shrink-0 text-right" onClick={() => setSlip(l)}>
                      <div className="text-[11px] text-black/50">Neto · ver rol</div>
                      <div className="font-bold text-brand tabular-nums">{fmtMoney(l.net)}</div>
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5">
                    {FIELDS.map((f) => {
                      const value = closed && f.k === 'days' ? l.days : inputs[l.employeeId]?.[f.k]
                      return (
                        <label key={f.k} className="block">
                          <span className="mb-0.5 block truncate text-[10px] font-semibold text-black/50 uppercase">{f.short}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            disabled={closed}
                            step={f.hours ? 1 : 0.01}
                            placeholder={f.k === 'days' ? String(l.days) : '0'}
                            value={value ?? ''}
                            onChange={(e) => setField(l.employeeId, f.k, e.target.value)}
                            className="w-full rounded-lg border border-black/10 bg-white px-2 py-1.5 text-sm tabular-nums outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-paper"
                          />
                        </label>
                      )
                    })}
                  </div>
                </Card>
              ))}
            </div>

            <Card className="hidden overflow-x-auto p-0 md:block">
              <table className="w-full min-w-[54rem] text-sm">
                <thead className="bg-paper text-left text-[11px] tracking-wide text-black/50 uppercase">
                  <tr>
                    <th className="sticky left-0 bg-paper px-4 py-3">Empleado</th>
                    <th className="px-2 py-3 text-right">Sueldo</th>
                    {FIELDS.map((f) => (
                      <th key={f.k} className="px-1 py-3 text-right" title={f.label}>
                        {f.short}
                      </th>
                    ))}
                    <th className="px-2 py-3 text-right">IESS</th>
                    <th className="px-4 py-3 text-right">Neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {lines.map((l) => (
                    <tr key={l.employeeId} className="align-middle">
                      <td className="sticky left-0 max-w-[11rem] bg-white px-4 py-2">
                        <div className="truncate font-semibold">{l.name}</div>
                        <div className="truncate text-xs text-black/50">{l.position || '—'}</div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmtMoney(l.salary)}</td>
                      {FIELDS.map((f) => {
                        const value = closed && f.k === 'days' ? l.days : inputs[l.employeeId]?.[f.k]
                        return (
                          <td key={f.k} className="px-1 py-2 text-right">
                            {closed ? (
                              <span className="tabular-nums">{f.hours ? (value ?? '—') : value ? fmtMoney(value) : '—'}</span>
                            ) : (
                              <input
                                aria-label={`${f.label} de ${l.name}`}
                                type="number"
                                inputMode="decimal"
                                min={0}
                                max={f.k === 'days' ? 30 : undefined}
                                step={f.hours ? 1 : 0.01}
                                placeholder={f.k === 'days' ? String(l.days) : '0'}
                                value={value ?? ''}
                                onChange={(e) => setField(l.employeeId, f.k, e.target.value)}
                                className="w-[4.25rem] rounded-lg border border-black/10 bg-white px-1.5 py-1.5 text-right tabular-nums outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                              />
                            )}
                          </td>
                        )
                      })}
                      <td className="px-2 py-2 text-right text-black/60 tabular-nums">{fmtMoney(l.iessPersonal)}</td>
                      <td className="px-4 py-2 text-right">
                        <button className="font-bold text-brand tabular-nums underline-offset-4 hover:underline" onClick={() => setSlip(l)}>
                          {fmtMoney(l.net)}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-paper font-bold">
                  <tr>
                    <td className="sticky left-0 bg-paper px-4 py-3">Total</td>
                    <td colSpan={FIELDS.length + 2} className="px-2 py-3 text-right tabular-nums">
                      {fmtMoney(totals.iessPersonal)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmtMoney(totals.net)}</td>
                  </tr>
                </tfoot>
              </table>
            </Card>

            <Card className="text-sm text-black/60">
              <b className="text-ink">Cómo se calcula.</b> Hora normal = sueldo ÷ 240. Aporte personal 9,45 % y patronal 12,15 % sobre sueldo, horas extra y comisiones. Décimos y fondos de reserva se suman al neto solo si
              el empleado los cobra cada mes; si no, quedan provisionados. Fondos de reserva desde el mes 13. El impuesto a la renta lo escribes tú (depende de los gastos personales de cada uno).
            </Card>

            {run && !closed && (
              <div className="text-right">
                <Button variant="ghost" busy={busy === 'erase'} onClick={erase}>
                  Borrar borrador
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Roles individuales para imprimir: uno por hoja. */}
      <div className="hidden print:block">
        {lines.map((l) => (
          <div key={l.employeeId} className="break-after-page">
            <Slip line={l} org={orgName} ym={ym} />
          </div>
        ))}
      </div>

      {slip && (
        <Modal open onClose={() => setSlip(null)} title={slip.name} wide>
          <Slip line={slip} org={orgName} ym={ym} />
        </Modal>
      )}
    </>
  )
}

function Row({ label, value, note }: { label: string; value: number; note?: string }) {
  if (!value) return null
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
      <span>
        {label}
        {note && <span className="ml-1 text-xs text-black/40">{note}</span>}
      </span>
      <span className="tabular-nums">{fmtMoney(value)}</span>
    </div>
  )
}

/** Rol de pagos individual (pantalla e impresión). */
export function Slip({ line: l, org, ym }: { line: PayrollLine; org: string; ym: string }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 ring-1 ring-black/5 print:rounded-none print:p-0 print:ring-0">
      <div className="flex items-start justify-between gap-4 border-b-2 border-brand pb-4">
        <div>
          <div className="text-xs font-semibold tracking-widest text-accent uppercase">Rol de pagos</div>
          <div className="text-xl font-extrabold">{org}</div>
        </div>
        <div className="text-right text-sm font-semibold">{periodTitle(ym)}</div>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 py-4 text-sm sm:grid-cols-4">
        <div className="col-span-2">
          <dt className="text-xs text-black/50">Empleado</dt>
          <dd className="font-semibold">{l.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-black/50">Cédula</dt>
          <dd>{l.idNumber || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-black/50">Días</dt>
          <dd>{l.days}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-black/50">Cargo</dt>
          <dd>{l.position || '—'}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-black/50">Sueldo mensual</dt>
          <dd>{fmtMoney(l.salary)}</dd>
        </div>
      </dl>
      <div className="grid gap-6 border-t border-black/10 pt-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-xs font-bold tracking-wide text-brand uppercase">Ingresos</div>
          <Row label="Sueldo ganado" value={l.earned} />
          <Row label="Horas suplementarias" value={l.ot50} />
          <Row label="Horas extraordinarias" value={l.ot100} />
          <Row label="Comisiones y bonos" value={l.commissions} />
          {l.d13Paid && <Row label="Décimo tercero" value={l.d13} note="mensual" />}
          {l.d14Paid && <Row label="Décimo cuarto" value={l.d14} note="mensual" />}
          {l.reservePaid && <Row label="Fondos de reserva" value={l.reserve} />}
          <div className="mt-1 flex justify-between border-t border-black/10 pt-2 text-sm font-bold">
            <span>Total ingresos</span>
            <span className="tabular-nums">{fmtMoney(l.totalIncome)}</span>
          </div>
        </div>
        <div>
          <div className="mb-1 text-xs font-bold tracking-wide text-accent uppercase">Descuentos</div>
          <Row label="Aporte IESS 9,45 %" value={l.iessPersonal} />
          <Row label="Anticipos y préstamos" value={l.advances} />
          <Row label="Otros descuentos" value={l.otherDeductions} />
          <Row label="Impuesto a la renta" value={l.incomeTax} />
          <div className="mt-1 flex justify-between border-t border-black/10 pt-2 text-sm font-bold">
            <span>Total descuentos</span>
            <span className="tabular-nums">{fmtMoney(l.totalDeductions)}</span>
          </div>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between rounded-xl bg-ink px-5 py-4 text-white print:bg-white print:text-ink print:ring-2 print:ring-ink">
        <span className="text-xs font-semibold tracking-widest uppercase opacity-70">Neto a recibir</span>
        <span className="text-2xl font-extrabold tabular-nums">{fmtMoney(l.net)}</span>
      </div>
      {(!l.d13Paid || !l.d14Paid || !l.reservePaid) && (
        <p className="mt-3 text-xs text-black/50">
          Acumulado este mes (no incluido en el neto): {[!l.d13Paid && `décimo tercero ${fmtMoney(l.d13)}`, !l.d14Paid && `décimo cuarto ${fmtMoney(l.d14)}`, !l.reservePaid && l.reserve > 0 && `fondos de reserva ${fmtMoney(l.reserve)} (al IESS)`]
            .filter(Boolean)
            .join(' · ')}
          .
        </p>
      )}
      <div className="mt-12 grid grid-cols-2 gap-10 text-center text-xs text-black/60">
        <div className="border-t border-black/40 pt-2">Firma del empleador</div>
        <div className="border-t border-black/40 pt-2">Recibí conforme · {l.name}</div>
      </div>
    </div>
  )
}
