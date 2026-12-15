import { experienceYears, highestEducation, normalizeProfile, type Profile } from '../lib/profile'
import { Badge, Card } from './ui'
import { fmtYears } from '../lib/format'

const ym = (s: string) => {
  if (!/^\d{4}-\d{2}$/.test(s)) return ''
  const [y, m] = s.split('-')
  return `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][Number(m) - 1]} ${y}`
}

/** Hoja de vida tal como la ve el equipo (o el candidato al revisar). */
export default function ProfileView({ profile, compact }: { profile: Profile | Partial<Profile>; compact?: boolean }) {
  const p = normalizeProfile(profile)
  const years = experienceYears(p)
  return (
    <div className="space-y-4">
      <Card className="print-plain">
        <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {!compact && <Row k="Nombre" v={p.full_name} />}
          <Row k="Correo" v={p.email} />
          <Row k="Celular" v={p.phone} />
          <Row k="Cédula" v={p.id_number} />
          <Row k="Ciudad" v={p.city} />
          <Row k="Nacimiento" v={p.birth_date} />
          <Row k="LinkedIn" v={p.linkedin} />
          <Row k="Aspiración" v={p.salary_expectation} />
          <Row k="Disponibilidad" v={p.availability} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="blue">{years > 0 ? `${fmtYears(years)} de experiencia` : 'Sin experiencia'}</Badge>
          <Badge tone="gray">{highestEducation(p)}</Badge>
        </div>
        {p.summary && <p className="mt-3 text-sm whitespace-pre-wrap text-black/70">{p.summary}</p>}
      </Card>

      <Section title="Experiencia">
        {p.experience.length === 0 && <Empty />}
        {p.experience.map((x) => (
          <div key={x.id} className="break-inside-avoid">
            <div className="font-semibold">
              {x.position} · <span className="font-normal">{x.company}</span>
            </div>
            <div className="text-xs text-black/50">
              {ym(x.start)} – {x.current ? 'actualidad' : ym(x.end)}
            </div>
            {x.description && <p className="mt-1 text-sm whitespace-pre-wrap text-black/70">{x.description}</p>}
          </div>
        ))}
      </Section>

      <Section title="Formación">
        {p.education.length === 0 && <Empty />}
        {p.education.map((x) => (
          <div key={x.id}>
            <div className="font-semibold">{x.title || x.level}</div>
            <div className="text-xs text-black/50">
              {[x.level, x.institution, x.status, x.year].filter(Boolean).join(' · ')}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Cursos, conocimientos e idiomas">
        {p.skills.length + p.languages.length + p.courses.length === 0 && <Empty />}
        {p.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {p.skills.map((s) => (
              <Badge key={s} tone="blue">
                {s}
              </Badge>
            ))}
          </div>
        )}
        {p.languages.length > 0 && <div className="text-sm">Idiomas: {p.languages.join(', ')}</div>}
        {p.courses.map((c) => (
          <div key={c.id} className="text-sm">
            <b>{c.name}</b>
            <span className="text-black/50"> · {[c.institution, c.year, c.hours && `${c.hours} h`].filter(Boolean).join(' · ')}</span>
          </div>
        ))}
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="print-plain">
      <h3 className="mb-3 font-bold">{title}</h3>
      <div className="space-y-3">{children}</div>
    </Card>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  if (!v) return null
  return (
    <div className="flex justify-between gap-3 sm:block">
      <span className="text-black/50">{k}: </span>
      <span className="font-medium break-all">{v}</span>
    </div>
  )
}

const Empty = () => <p className="text-sm text-black/40">Sin registrar.</p>
