import { useState } from 'react'
import { updateVacancy, type VacancyDraft } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { EDUCATION_LEVELS, splitList } from '../lib/profile'
import { CONTRACTS, MODALITIES } from '../lib/recruit'
import { KIND_LABEL, type Test, type Vacancy } from '../lib/types'
import { toast } from '../lib/toast'
import { href } from '../router'
import { Badge, Button, Card, Check, ErrorBox, Input, Select, TextArea } from './ui'

const pick = (v: Vacancy): VacancyDraft => {
  const { id: _i, org_id: _o, created_at: _c, updated_at: _u, ...rest } = v
  return rest
}

export default function VacancyEditor({ vacancy, tests, onSaved }: { vacancy: Vacancy; tests: Test[]; onSaved: (v: Vacancy) => void }) {
  const [d, setD] = useState<VacancyDraft>(() => pick(vacancy))
  const [skills, setSkills] = useState(vacancy.skills.join(', '))
  const [comps, setComps] = useState(vacancy.competencies.join(', '))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dirty = JSON.stringify(d) !== JSON.stringify(pick(vacancy))
  const f = (k: keyof VacancyDraft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  const active = tests.filter((t) => !t.archived)

  async function save(patch: Partial<VacancyDraft> = {}) {
    const next = { ...d, ...patch }
    if (!next.title.trim()) return setError('Escribe el nombre del cargo.')
    if (next.status === 'publicada' && !next.description.trim()) return setError('Antes de publicar, escribe la descripción del puesto.')
    setError('')
    setBusy(true)
    try {
      const v = await updateVacancy(vacancy.id, next)
      setD(pick(v))
      toast(patch.status === 'publicada' ? 'Vacante publicada en tu portal de empleos.' : 'Guardado.')
      onSaved(v)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h2 className="font-bold">El cargo</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Nombre del cargo" value={d.title} onChange={f('title')} />
          <Input label="Área" value={d.area} onChange={f('area')} placeholder="Ej. Contabilidad" />
          <Input label="Ciudad" value={d.location} onChange={f('location')} placeholder="Ej. Guayaquil" />
          <Input label="Sueldo" hint="(opcional, se muestra en el portal)" value={d.salary} onChange={f('salary')} placeholder="Ej. $700 o A convenir" />
          <Select label="Modalidad" value={d.modality} onChange={f('modality')}>
            {MODALITIES.map((m) => <option key={m}>{m}</option>)}
          </Select>
          <Select label="Tipo de contrato" value={d.contract} onChange={f('contract')}>
            {CONTRACTS.map((m) => <option key={m}>{m}</option>)}
          </Select>
        </div>
        <TextArea label="Descripción del puesto" rows={3} value={d.description} onChange={f('description')} />
        <TextArea label="Funciones" hint="(una por línea)" rows={4} value={d.functions} onChange={f('functions')} />
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold">Requisitos</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Estudios mínimos" value={d.education_level} onChange={f('education_level')}>
            <option value="">No se exige</option>
            {EDUCATION_LEVELS.map((l) => <option key={l}>{l}</option>)}
          </Select>
          <Input label="Carrera o título" hint="(opcional)" value={d.education} onChange={f('education')} placeholder="Ej. Contabilidad y Auditoría" />
          <Input
            label="Años de experiencia"
            type="number"
            min={0}
            max={50}
            value={d.experience_years}
            onChange={(e) => setD({ ...d, experience_years: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })}
          />
        </div>
        <TextArea
          label="Conocimientos y habilidades técnicas"
          hint="(separados por comas: se buscan en el CV de cada candidato)"
          rows={2}
          value={skills}
          placeholder="Excel, NIIF, facturación electrónica, SAP"
          onChange={(e) => (setSkills(e.target.value), setD({ ...d, skills: splitList(e.target.value) }))}
        />
        <TextArea
          label="Competencias"
          hint="(separadas por comas)"
          rows={2}
          value={comps}
          placeholder="Atención al detalle, trabajo en equipo, orientación al cliente"
          onChange={(e) => (setComps(e.target.value), setD({ ...d, competencies: splitList(e.target.value) }))}
        />
        <TextArea label="Requisitos adicionales" hint="(opcional)" rows={2} value={d.extra} onChange={f('extra')} placeholder="Licencia tipo B, disponibilidad para viajar…" />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Batería de evaluaciones</h2>
        <p className="text-sm text-black/60">
          Las pruebas que marques se mandan solas a cada persona que postule. Créalas o edítalas en{' '}
          <a className="font-semibold text-brand" href={href('/pruebas')}>Pruebas</a>.
        </p>
        {active.length === 0 && <p className="text-sm text-black/50">Todavía no tienes pruebas. Crea una (por ejemplo desde una plantilla) y vuelve aquí.</p>}
        {active.map((t) => (
          <Check
            key={t.id}
            checked={d.battery.includes(t.id)}
            onChange={(on) => setD({ ...d, battery: on ? [...d.battery, t.id] : d.battery.filter((x) => x !== t.id) })}
          >
            <b>{t.title}</b> <Badge>{KIND_LABEL[t.kind]}</Badge>{' '}
            <span className="text-black/50">
              · {t.questions.length} preguntas{t.settings.timeLimitMin ? ` · ${t.settings.timeLimitMin} min` : ''}
            </span>
          </Check>
        ))}
        <div className="grid gap-4 border-t border-black/5 pt-3 sm:grid-cols-2">
          <Input
            label="Días para completarlas"
            type="number"
            min={1}
            max={60}
            value={d.eval_days}
            onChange={(e) => setD({ ...d, eval_days: Math.max(1, Math.min(60, Number(e.target.value) || 7)) })}
          />
          <Input
            label="Recibir postulaciones hasta"
            hint="(opcional)"
            type="date"
            value={d.closes_at ? d.closes_at.slice(0, 10) : ''}
            onChange={(e) => setD({ ...d, closes_at: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null })}
          />
        </div>
      </Card>

      <ErrorBox>{error}</ErrorBox>
      <div className="no-print sticky bottom-20 z-30 flex flex-wrap gap-2 rounded-2xl bg-white/95 p-3 shadow-lg ring-1 ring-black/5 backdrop-blur lg:bottom-4">
        <Button busy={busy} disabled={!dirty} onClick={() => save()}>
          Guardar
        </Button>
        {d.status !== 'publicada' && (
          <Button variant="secondary" busy={busy} onClick={() => save({ status: 'publicada' })}>
            Guardar y publicar
          </Button>
        )}
        {d.status === 'publicada' && (
          <Button variant="danger" busy={busy} onClick={() => confirm('¿Cerrar la vacante? Dejará de recibir postulaciones.') && save({ status: 'cerrada' })}>
            Cerrar vacante
          </Button>
        )}
        {dirty && <span className="self-center text-sm text-black/50">Cambios sin guardar</span>}
      </div>
    </div>
  )
}
