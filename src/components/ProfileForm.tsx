import { useState } from 'react'
import { newId } from '../lib/questions'
import { EDUCATION_LEVELS, EDUCATION_STATUS, splitList, type Course, type Education, type Experience, type Profile, type Step } from '../lib/profile'
import { Button, Card, Check, Input, Select, TextArea } from './ui'

type Set = (p: Profile) => void

/** Un paso del formulario de hoja de vida. */
export default function ProfileStep({ step, p, set, lockEmail }: { step: Step; p: Profile; set: Set; lockEmail?: boolean }) {
  if (step === 'datos') return <Personal p={p} set={set} lockEmail={lockEmail} />
  if (step === 'formacion') return <EducationList p={p} set={set} />
  if (step === 'experiencia') return <ExperienceList p={p} set={set} />
  if (step === 'conocimientos') return <Knowledge p={p} set={set} />
  return null
}

function Personal({ p, set, lockEmail }: { p: Profile; set: Set; lockEmail?: boolean }) {
  const f = (k: keyof Profile) => (e: { target: { value: string } }) => set({ ...p, [k]: e.target.value })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Input label="Nombres y apellidos" value={p.full_name} onChange={f('full_name')} autoComplete="name" />
      </div>
      <Input label="Correo" type="email" value={p.email} onChange={f('email')} autoComplete="email" disabled={lockEmail} hint={lockEmail ? '(no se puede cambiar)' : undefined} />
      <Input label="Celular" type="tel" value={p.phone} onChange={f('phone')} autoComplete="tel" placeholder="0991234567" />
      <Input label="Cédula o pasaporte" hint="(opcional)" value={p.id_number} onChange={f('id_number')} inputMode="numeric" />
      <Input label="Ciudad" value={p.city} onChange={f('city')} autoComplete="address-level2" />
      <Input label="Fecha de nacimiento" hint="(opcional)" type="date" value={p.birth_date} onChange={f('birth_date')} />
      <Input label="LinkedIn o portafolio" hint="(opcional)" value={p.linkedin} onChange={f('linkedin')} placeholder="https://" />
      <div className="sm:col-span-2">
        <TextArea label="Cuéntanos de ti" hint="(perfil profesional, 2 o 3 líneas)" rows={3} value={p.summary} onChange={f('summary')} maxLength={1500} />
      </div>
      <Input label="Aspiración salarial" hint="(opcional)" value={p.salary_expectation} onChange={f('salary_expectation')} placeholder="Ej. $800" />
      <Input label="Disponibilidad" hint="(opcional)" value={p.availability} onChange={f('availability')} placeholder="Inmediata, 15 días…" />
    </div>
  )
}

function ItemCard({ title, onRemove, children }: { title: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <Card className="space-y-3 bg-paper/50">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">{title}</span>
        <button type="button" onClick={onRemove} className="text-sm font-semibold text-red-700">
          Quitar
        </button>
      </div>
      {children}
    </Card>
  )
}

function EducationList({ p, set }: { p: Profile; set: Set }) {
  const up = (i: number, x: Partial<Education>) => set({ ...p, education: p.education.map((e, j) => (j === i ? { ...e, ...x } : e)) })
  return (
    <div className="space-y-3">
      <p className="text-sm text-black/60">Empieza por tu estudio más alto. Si no tienes estudios formales, sigue al siguiente paso.</p>
      {p.education.map((e, i) => (
        <ItemCard key={e.id} title={`Estudio ${i + 1}`} onRemove={() => set({ ...p, education: p.education.filter((_, j) => j !== i) })}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Nivel" value={e.level} onChange={(ev) => up(i, { level: ev.target.value })}>
              <option value="">Elige…</option>
              {EDUCATION_LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
            <Select label="Estado" value={e.status} onChange={(ev) => up(i, { status: ev.target.value })}>
              {EDUCATION_STATUS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
            <Input label="Título o carrera" value={e.title} onChange={(ev) => up(i, { title: ev.target.value })} placeholder="Ej. Ingeniería Comercial" />
            <Input label="Institución" value={e.institution} onChange={(ev) => up(i, { institution: ev.target.value })} />
            <Input label="Año de graduación" hint="(o esperado)" value={e.year} inputMode="numeric" maxLength={4} onChange={(ev) => up(i, { year: ev.target.value.replace(/\D/g, '') })} />
          </div>
        </ItemCard>
      ))}
      <Button variant="secondary" onClick={() => set({ ...p, education: [...p.education, { id: newId(), level: '', title: '', institution: '', status: 'Graduado', year: '' }] })}>
        + Agregar estudio
      </Button>
    </div>
  )
}

function ExperienceList({ p, set }: { p: Profile; set: Set }) {
  const up = (i: number, x: Partial<Experience>) => set({ ...p, experience: p.experience.map((e, j) => (j === i ? { ...e, ...x } : e)) })
  return (
    <div className="space-y-3">
      <p className="text-sm text-black/60">Empieza por el trabajo más reciente. Cuenta también pasantías y trabajos independientes.</p>
      {p.experience.map((e, i) => (
        <ItemCard key={e.id} title={`Trabajo ${i + 1}`} onRemove={() => set({ ...p, experience: p.experience.filter((_, j) => j !== i) })}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Cargo" value={e.position} onChange={(ev) => up(i, { position: ev.target.value })} />
            <Input label="Empresa" value={e.company} onChange={(ev) => up(i, { company: ev.target.value })} />
            <Input label="Desde" type="month" value={e.start} onChange={(ev) => up(i, { start: ev.target.value })} />
            {e.current ? (
              <div className="flex items-end pb-2 text-sm text-black/60">Hasta hoy</div>
            ) : (
              <Input label="Hasta" type="month" value={e.end} onChange={(ev) => up(i, { end: ev.target.value })} />
            )}
            <div className="sm:col-span-2">
              <Check checked={e.current} onChange={(v) => up(i, { current: v, end: v ? '' : e.end })}>
                Trabajo aquí actualmente
              </Check>
              <TextArea label="Funciones y logros" rows={3} value={e.description} maxLength={2000} onChange={(ev) => up(i, { description: ev.target.value })} />
            </div>
          </div>
        </ItemCard>
      ))}
      <Button
        variant="secondary"
        onClick={() => set({ ...p, experience: [...p.experience, { id: newId(), position: '', company: '', start: '', end: '', current: false, description: '' }] })}
      >
        + Agregar trabajo
      </Button>
    </div>
  )
}

function Knowledge({ p, set }: { p: Profile; set: Set }) {
  const [skills, setSkills] = useState(p.skills.join(', '))
  const [langs, setLangs] = useState(p.languages.join(', '))
  const up = (i: number, x: Partial<Course>) => set({ ...p, courses: p.courses.map((e, j) => (j === i ? { ...e, ...x } : e)) })
  return (
    <div className="space-y-4">
      <TextArea
        label="Conocimientos y habilidades"
        hint="(sepáralos con comas)"
        rows={2}
        value={skills}
        placeholder="Excel avanzado, atención al cliente, contabilidad, SAP, ventas…"
        onChange={(e) => (setSkills(e.target.value), set({ ...p, skills: splitList(e.target.value) }))}
      />
      <Input
        label="Idiomas"
        hint="(con su nivel)"
        value={langs}
        placeholder="Inglés intermedio, Kichwa básico"
        onChange={(e) => (setLangs(e.target.value), set({ ...p, languages: splitList(e.target.value) }))}
      />
      <div className="space-y-3">
        <div className="text-sm font-semibold">Cursos y certificaciones</div>
        {p.courses.map((c, i) => (
          <ItemCard key={c.id} title={`Curso ${i + 1}`} onRemove={() => set({ ...p, courses: p.courses.filter((_, j) => j !== i) })}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Nombre" value={c.name} onChange={(e) => up(i, { name: e.target.value })} />
              <Input label="Institución" value={c.institution} onChange={(e) => up(i, { institution: e.target.value })} />
              <Input label="Año" value={c.year} inputMode="numeric" maxLength={4} onChange={(e) => up(i, { year: e.target.value.replace(/\D/g, '') })} />
              <Input label="Horas" hint="(opcional)" value={c.hours} inputMode="numeric" onChange={(e) => up(i, { hours: e.target.value.replace(/\D/g, '') })} />
            </div>
          </ItemCard>
        ))}
        <Button variant="secondary" onClick={() => set({ ...p, courses: [...p.courses, { id: newId(), name: '', institution: '', year: '', hours: '' }] })}>
          + Agregar curso
        </Button>
      </div>
    </div>
  )
}
