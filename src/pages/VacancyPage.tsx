import { useMemo, useState } from 'react'
import { deleteVacancy, getVacancy, listAppInvitations, listApplications, listCandidates, listResponsesFor, listTests } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { useLiveReload } from '../app/useLiveReload'
import { fmtDate, fmtYears, plural } from '../lib/format'
import { checkRequirements } from '../lib/match'
import { highestEducation, normalizeProfile } from '../lib/profile'
import { APP_STATUS, APP_STATUS_ORDER, VACANCY_STATUS, type AppStatus } from '../lib/recruit'
import type { Vacancy } from '../lib/types'
import { toast } from '../lib/toast'
import { go, href } from '../router'
import { Badge, Button, Card, Empty, ErrorBox, LinkButton, PageHeader, ScoreBar, Select, Spinner, Tabs } from '../components/ui'
import VacancyEditor from '../components/VacancyEditor'
import { jobUrl as jobLink } from '../lib/share'

export default function VacancyPage({ id, tab }: { id: string; tab?: string }) {
  const { membership } = useApp()
  const orgId = membership.org.id
  const [override, setOverride] = useState<Vacancy | null>(null)
  const [status, setStatus] = useState<'' | AppStatus>('')
  const { data, error, loading, reload } = useAsync(async () => {
    const [vacancy, tests, apps, candidates] = await Promise.all([getVacancy(id), listTests(orgId), listApplications(orgId, { vacancyId: id }), listCandidates(orgId)])
    const invitations = await listAppInvitations(orgId, apps.map((a) => a.id))
    const responses = await listResponsesFor(orgId, invitations.map((i) => i.id))
    setOverride(null)
    return { vacancy, tests, apps, candidates, invitations, responses }
  }, [id, orgId])
  useLiveReload(reload)

  const rows = useMemo(() => {
    if (!data?.vacancy) return []
    const v = override ?? data.vacancy
    return data.apps.map((a) => {
      const inv = data.invitations.filter((i) => i.application_id === a.id)
      const resp = data.responses.filter((r) => inv.some((i) => i.id === r.invitation_id))
      const scores = resp.map((r) => r.score?.overall).filter((x): x is number => x != null)
      return {
        a,
        cand: data.candidates.find((c) => c.id === a.candidate_id),
        check: checkRequirements(v, a.profile),
        done: inv.filter((i) => i.status === 'completada').length,
        total: inv.length,
        avg: scores.length ? scores.reduce((x, y) => x + y, 0) / scores.length : null,
      }
    })
  }, [data, override])

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const v = override ?? data?.vacancy
  if (!v) return <ErrorBox>Esta vacante no existe o no es de tu empresa.</ErrorBox>
  const current = tab === 'editar' ? 'editar' : 'postulaciones'
  const shown = rows.filter((r) => !status || r.a.status === status)
  const st = VACANCY_STATUS[v.status]
  const jobUrl = jobLink(v.id)

  async function remove() {
    if (!confirm(`¿Borrar la vacante “${v!.title}” con sus ${rows.length} postulaciones? No se puede deshacer.`)) return
    try {
      await deleteVacancy(v!.id)
      toast('Vacante borrada.')
      go('/vacantes')
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  return (
    <>
      <PageHeader
        back="/vacantes"
        title={v.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            <span className="text-sm">{[v.area, v.location, plural(v.battery.length, 'prueba', 'pruebas')].filter(Boolean).join(' · ')}</span>
          </span>
        }
        actions={
          v.status === 'publicada' && (
            <>
              <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(jobUrl).then(() => toast('Link de la vacante copiado.'))}>
                Copiar link
              </Button>
              <LinkButton variant="secondary" href={jobUrl} target="_blank" rel="noreferrer">
                Ver en el portal
              </LinkButton>
            </>
          )
        }
      />
      <Tabs
        value={current}
        onChange={(t) => go(`/vacante/${v.id}/${t}`)}
        items={[
          { id: 'postulaciones', label: `Postulaciones (${rows.length})` },
          { id: 'editar', label: 'Vacante y pruebas' },
        ]}
      />
      <div className="mt-5">
        {current === 'editar' ? (
          <>
            <VacancyEditor key={v.updated_at} vacancy={v} tests={data!.tests} onSaved={setOverride} />
            <div className="mt-8 border-t border-black/10 pt-6">
              <Button variant="danger" onClick={remove}>
                Borrar vacante
              </Button>
            </div>
          </>
        ) : rows.length === 0 ? (
          <Empty
            title="Todavía nadie postula"
            action={v.status === 'publicada' ? undefined : <LinkButton href={href(`/vacante/${v.id}/editar`)}>Completar y publicar</LinkButton>}
          >
            {v.status === 'publicada' ? 'Comparte el link de la vacante o de tu portal de empleos.' : 'Esta vacante es un borrador: complétala y publícala para recibir postulaciones.'}
          </Empty>
        ) : (
          <Card className="overflow-x-auto p-0">
            <div className="flex flex-wrap items-center gap-3 px-5 pt-5">
              <Select value={status} onChange={(e) => setStatus(e.target.value as AppStatus | '')} className="w-auto py-2 text-sm" aria-label="Estado">
                <option value="">Todos los estados</option>
                {APP_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {APP_STATUS[s].label} ({rows.filter((r) => r.a.status === s).length})
                  </option>
                ))}
              </Select>
              <span className="text-xs text-black/50">El ranking de ajuste al perfil llega en la siguiente fase.</span>
            </div>
            <table className="mt-3 w-full min-w-[46rem] text-sm">
              <thead className="text-left text-xs text-black/50 uppercase">
                <tr>
                  <th className="px-5 py-2">Candidato</th>
                  <th className="py-2">Estado</th>
                  <th className="py-2">Requisitos</th>
                  <th className="py-2">Pruebas</th>
                  <th className="w-40 py-2 pr-5">Puntaje medio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {shown.map(({ a, cand, check, done, total, avg }) => {
                  const p = normalizeProfile(a.profile)
                  return (
                    <tr key={a.id} className="hover:bg-black/[0.02]">
                      <td className="px-5 py-3">
                        <a href={href(`/postulacion/${a.id}`)} className="font-semibold text-brand hover:underline">
                          {cand?.full_name ?? p.full_name}
                        </a>
                        <div className="text-xs text-black/50">
                          {fmtYears(check.years)} · {highestEducation(p)} · {fmtDate(a.created_at)}
                        </div>
                      </td>
                      <td className="py-3">
                        <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
                      </td>
                      <td className="py-3 text-xs">{check.total ? `${check.met} de ${check.total}` : '—'}</td>
                      <td className="py-3 text-xs">{total ? `${done} de ${total}` : '—'}</td>
                      <td className="py-3 pr-5">{avg != null ? <ScoreBar value={avg} compact /> : <span className="text-xs text-black/40">—</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {shown.length === 0 && <p className="p-5 text-center text-sm text-black/50">Nadie en este estado.</p>}
          </Card>
        )}
      </div>
    </>
  )
}
