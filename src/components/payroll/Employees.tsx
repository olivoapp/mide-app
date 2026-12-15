import { useState } from 'react'
import { deleteEmployee, saveEmployee, type EmployeeDraft } from '../../cloud/api'
import { friendlyError } from '../../cloud/errors'
import { fmtDate, fmtMoney } from '../../lib/format'
import { sbuFor, type Employee } from '../../lib/payroll'
import { serviceYears } from '../../lib/labor'
import { isCedula } from '../../lib/profile'
import { toast } from '../../lib/toast'
import { Badge, Button, Card, Check, Empty, ErrorBox, Input, Modal, Select, TextArea } from '../ui'

const today = () => new Date().toISOString().slice(0, 10)

function blankEmployee(): EmployeeDraft {
  return {
    full_name: '',
    id_number: '',
    position: '',
    area: '',
    email: '',
    start_date: today(),
    end_date: null,
    salary: sbuFor(new Date().getFullYear()).sbu,
    region: 'sierra',
    d13_monthly: false,
    d14_monthly: false,
    reserve_monthly: false,
    candidate_id: null,
    notes: '',
  }
}

const pick = (e: Employee): EmployeeDraft => {
  const { id: _i, org_id: _o, created_at: _c, updated_at: _u, ...rest } = e
  return rest
}

export default function Employees({ orgId, employees, onChange }: { orgId: string; employees: Employee[]; onChange: () => void }) {
  const [editing, setEditing] = useState<{ id: string | null; draft: EmployeeDraft } | null>(null)
  const [showFormer, setShowFormer] = useState(false)
  const now = today()
  const active = employees.filter((e) => !e.end_date || e.end_date >= now)
  const former = employees.filter((e) => e.end_date && e.end_date < now)
  const list = showFormer ? former : active
  const payroll = active.reduce((s, e) => s + Number(e.salary), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[12rem] flex-1 text-sm text-black/60">
          <b className="text-ink">{active.length}</b> activos · sueldos {fmtMoney(payroll)} al mes
        </div>
        {former.length > 0 && (
          <Button variant="ghost" onClick={() => setShowFormer(!showFormer)}>
            {showFormer ? 'Ver activos' : `Ver los que salieron (${former.length})`}
          </Button>
        )}
        <Button onClick={() => setEditing({ id: null, draft: blankEmployee() })}>+ Agregar empleado</Button>
      </div>
      {list.length === 0 ? (
        <Empty title={showFormer ? 'Nadie ha salido' : 'Todavía no tienes empleados'}>
          {!showFormer && 'Agrégalos uno por uno, o desde una postulación con estado "Contratado".'}
        </Empty>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-black/5">
            {list.map((e) => {
              const y = serviceYears(e.start_date, e.end_date ?? now)
              return (
                <li key={e.id}>
                  <button
                    className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-black/[0.02]"
                    onClick={() => setEditing({ id: e.id, draft: pick(e) })}
                  >
                    <div className="min-w-[12rem] flex-1">
                      <div className="font-semibold">{e.full_name}</div>
                      <div className="text-xs text-black/50">
                        {[e.position, e.area, `desde ${fmtDate(e.start_date)}`, y.full ? `${y.full} ${y.full === 1 ? 'año' : 'años'}` : 'menos de 1 año']
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {e.d13_monthly && <Badge>13.º mensual</Badge>}
                      {e.d14_monthly && <Badge>14.º mensual</Badge>}
                      {e.reserve_monthly && <Badge>Fondos mensual</Badge>}
                      {e.end_date && <Badge tone="red">Salió el {fmtDate(e.end_date)}</Badge>}
                    </div>
                    <div className="w-28 text-right font-bold tabular-nums">{fmtMoney(Number(e.salary))}</div>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      {editing && <EmployeeModal orgId={orgId} editing={editing} onClose={() => setEditing(null)} onSaved={onChange} />}
    </div>
  )
}

export function EmployeeModal({
  orgId,
  editing,
  onClose,
  onSaved,
}: {
  orgId: string
  editing: { id: string | null; draft: EmployeeDraft }
  onClose: () => void
  onSaved: () => void
}) {
  const [d, setD] = useState(editing.draft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof EmployeeDraft>(k: K, v: EmployeeDraft[K]) => setD({ ...d, [k]: v })
  const sbu = sbuFor(new Date().getFullYear()).sbu

  async function save() {
    if (!d.full_name.trim()) return setError('Escribe el nombre.')
    if (!d.start_date) return setError('Escribe la fecha de ingreso.')
    if (d.end_date && d.end_date < d.start_date) return setError('La fecha de salida no puede ser antes del ingreso.')
    const salary = Number(d.salary)
    if (!Number.isFinite(salary) || salary < 0) return setError('Revisa el sueldo.')
    setBusy(true)
    setError('')
    try {
      await saveEmployee(orgId, editing.id, { ...d, full_name: d.full_name.trim(), salary })
      toast(editing.id ? 'Empleado guardado.' : 'Empleado agregado.')
      onSaved()
      onClose()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  async function erase() {
    if (!editing.id) return
    if (!confirm(`¿Borrar a ${d.full_name}? Si ya salió de la empresa, mejor pon su fecha de salida: así se conservan sus roles anteriores.`)) return
    try {
      await deleteEmployee(editing.id)
      toast('Empleado borrado.')
      onSaved()
      onClose()
    } catch (e) {
      setError(friendlyError(e))
    }
  }

  return (
    <Modal open onClose={onClose} title={editing.id ? d.full_name || 'Empleado' : 'Nuevo empleado'} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nombres y apellidos" value={d.full_name} onChange={(e) => set('full_name', e.target.value)} />
        <Input
          label="Cédula"
          hint={d.id_number && !isCedula(d.id_number) ? 'revisa: no parece válida' : undefined}
          inputMode="numeric"
          value={d.id_number}
          onChange={(e) => set('id_number', e.target.value.trim())}
        />
        <Input label="Cargo" value={d.position} onChange={(e) => set('position', e.target.value)} />
        <Input label="Área" value={d.area} onChange={(e) => set('area', e.target.value)} />
        <Input label="Correo" type="email" value={d.email} onChange={(e) => set('email', e.target.value)} />
        <Input
          label="Sueldo mensual"
          hint={Number(d.salary) < sbu ? `menor al básico ($${sbu}): solo si es medio tiempo` : undefined}
          type="number"
          min={0}
          step="0.01"
          value={d.salary}
          onChange={(e) => set('salary', e.target.value as unknown as number)}
        />
        <Input label="Fecha de ingreso" type="date" value={d.start_date} onChange={(e) => set('start_date', e.target.value)} />
        <Input label="Fecha de salida" hint="(si ya no trabaja)" type="date" value={d.end_date ?? ''} onChange={(e) => set('end_date', e.target.value || null)} />
        <Select label="Región (décimo cuarto)" value={d.region} onChange={(e) => set('region', e.target.value as 'sierra' | 'costa')}>
          <option value="sierra">Sierra y Amazonía (se paga en agosto)</option>
          <option value="costa">Costa y Galápagos (se paga en marzo)</option>
        </Select>
      </div>
      <div className="mt-4 rounded-2xl bg-paper p-4">
        <div className="mb-1 text-sm font-semibold">¿Qué cobra cada mes? Lo que no marques se acumula y se paga en la fecha de ley.</div>
        <Check checked={d.d13_monthly} onChange={(v) => set('d13_monthly', v)}>
          Décimo tercero mensual
        </Check>
        <Check checked={d.d14_monthly} onChange={(v) => set('d14_monthly', v)}>
          Décimo cuarto mensual
        </Check>
        <Check checked={d.reserve_monthly} onChange={(v) => set('reserve_monthly', v)}>
          Fondos de reserva en el rol (si no, se depositan en el IESS)
        </Check>
        <p className="mt-1 text-xs text-black/50">Mensualizar los décimos lo pide el trabajador por escrito.</p>
      </div>
      <div className="mt-3">
        <TextArea label="Notas" rows={2} value={d.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
      {error && (
        <div className="mt-3">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button busy={busy} onClick={save}>
          Guardar
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        {editing.id && (
          <Button variant="danger" className="ml-auto" onClick={erase}>
            Borrar
          </Button>
        )}
      </div>
    </Modal>
  )
}
