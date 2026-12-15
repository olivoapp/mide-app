import { useMemo, useState } from 'react'
import { listApplications, listCandidates, listVacancies } from '../cloud/api'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtDate, fmtYears } from '../lib/format'
import { EDUCATION_LEVELS, educationRank, experienceYears, highestEducation, matchedSkills, normalizeProfile } from '../lib/profile'
import { APP_STATUS } from '../lib/recruit'
import { href } from '../router'
import { Badge, Card, Empty, ErrorBox, Input, PageHeader, Select, Spinner } from '../components/ui'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Banco de candidatos con filtros por experiencia, estudios y conocimientos. */
export default function Candidates() {
  const { membership } = useApp()
  const orgId = membership.org.id
  const { data, error, loading } = useAsync(async () => {
    const [candidates, apps, vacancies] = await Promise.all([listCandidates(orgId), listApplications(orgId), listVacancies(orgId)])
    return { candidates, apps, vacancies }
  }, [orgId])
  const [q, setQ] = useState('')
  const [minYears, setMinYears] = useState('')
  const [minEdu, setMinEdu] = useState('')
  const [skill, setSkill] = useState('')

  const rows = useMemo(
    () =>
      (data?.candidates ?? []).map((c) => {
        const p = normalizeProfile(c.profile)
        return { c, p, years: experienceYears(p), edu: educationRank(p) }
      }),
    [data],
  )

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const { apps, vacancies } = data!
  const eduIdx = EDUCATION_LEVELS.indexOf(minEdu as (typeof EDUCATION_LEVELS)[number])
  const skills = skill.split(',').map((s) => s.trim()).filter(Boolean)
  const shown = rows.filter(
    ({ c, p, years, edu }) =>
      (!q || norm(`${c.full_name} ${c.email} ${c.phone} ${p.city}`).includes(norm(q))) &&
      (!minYears || years >= Number(minYears)) &&
      (eduIdx < 0 || edu >= eduIdx) &&
      (!skills.length || matchedSkills(skills, p).missing.length === 0),
  )

  return (
    <>
      <PageHeader title="Candidatos" subtitle={`${rows.length} en tu banco de talento`} />
      <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Buscar" placeholder="Nombre, correo, ciudad" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input label="Experiencia mínima" hint="(años)" type="number" min={0} value={minYears} onChange={(e) => setMinYears(e.target.value)} />
        <Select label="Estudios mínimos" value={minEdu} onChange={(e) => setMinEdu(e.target.value)}>
          <option value="">Cualquiera</option>
          {EDUCATION_LEVELS.map((l) => <option key={l}>{l}</option>)}
        </Select>
        <Input label="Conocimientos" placeholder="Excel, ventas" value={skill} onChange={(e) => setSkill(e.target.value)} />
      </Card>
      <div className="mt-4 space-y-2">
        {shown.map(({ c, p, years }) => {
          const ca = apps.filter((a) => a.candidate_id === c.id)
          return (
            <a key={c.id} href={href(`/candidato/${c.id}`)} className="block">
              <Card className="flex flex-wrap items-center gap-3 py-4 transition hover:ring-brand/40">
                <div className="min-w-[14rem] flex-1">
                  <div className="font-semibold">{c.full_name}</div>
                  <div className="truncate text-xs text-black/50">
                    {[p.city, years > 0 ? `${fmtYears(years)} de experiencia` : 'sin experiencia', highestEducation(p), `actualizado ${fmtDate(c.updated_at)}`].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ca.slice(0, 3).map((a) => (
                    <Badge key={a.id} tone={APP_STATUS[a.status].tone}>
                      {vacancies.find((v) => v.id === a.vacancy_id)?.title ?? 'Vacante'} · {APP_STATUS[a.status].label}
                    </Badge>
                  ))}
                </div>
              </Card>
            </a>
          )
        })}
        {shown.length === 0 && <Empty title={rows.length ? 'Nadie cumple esos filtros' : 'Todavía no tienes candidatos'}>{!rows.length && 'Aparecen aquí cuando postulan en tu portal de empleos.'}</Empty>}
      </div>
    </>
  )
}
