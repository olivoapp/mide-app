import { useMemo, useState } from 'react'
import { deleteVacancy, getVacancy, listAppInvitations, listApplications, listCandidates, listResponsesFor, listTests } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { useLiveReload } from '../app/useLiveReload'
import { plural } from '../lib/format'
import { byFit } from '../lib/fit'
import { buildRows } from '../lib/rank'
import { VACANCY_STATUS } from '../lib/recruit'
import { canEdit } from '../lib/roles'
import type { Vacancy } from '../lib/types'
import { toast } from '../lib/toast'
import { go, href, useRoute } from '../router'
import { Badge, Button, Empty, ErrorBox, LinkButton, PageHeader, Spinner, Tabs } from '../components/ui'
import Compare from '../components/Compare'
import Ranking from '../components/Ranking'
import VacancyEditor from '../components/VacancyEditor'
import { jobUrl as jobLink } from '../lib/share'

export default function VacancyPage({ id, tab }: { id: string; tab?: string }) {
  const { membership } = useApp()
  const orgId = membership.org.id
  const [override, setOverride] = useState<Vacancy | null>(null)
  const ids = (useRoute().query.get('ids') ?? '').split(',').filter(Boolean)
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
    return buildRows(v, data.apps, data.candidates, data.tests, data.invitations, data.responses).sort(byFit)
  }, [data, override])

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const v = override ?? data?.vacancy
  if (!v) return <ErrorBox>Esta vacante no existe o no es de tu empresa.</ErrorBox>
  const editor = canEdit(membership.role)
  const current = tab === 'editar' && editor ? 'editar' : tab === 'comparar' ? 'comparar' : 'postulaciones'
  const compared = ids.map((i) => rows.find((r) => r.a.id === i)).filter((r) => r != null)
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
          ...(current === 'comparar' ? [{ id: 'comparar' as const, label: `Comparación (${compared.length})` }] : []),
          ...(editor ? [{ id: 'editar' as const, label: 'Vacante y pruebas' }] : []),
        ]}
      />
      <div className="mt-5">
        {current === 'comparar' ? (
          compared.length >= 2 ? (
            <Compare vacancy={v} rows={compared} />
          ) : (
            <Empty title="Elige a quién comparar" action={<LinkButton href={href(`/vacante/${v.id}`)}>Ver postulaciones</LinkButton>}>
              Marca de 2 a 4 candidatos en la lista y toca "Comparar".
            </Empty>
          )
        ) : current === 'editar' ? (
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
          <Ranking vacancy={v} rows={rows} onVacancy={setOverride} canEdit={editor} />
        )}
      </div>
    </>
  )
}
