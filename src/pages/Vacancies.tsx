import { useState } from 'react'
import { createVacancy, listApplications, listVacancies } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtDate } from '../lib/format'
import { VACANCY_STATUS } from '../lib/recruit'
import { toast } from '../lib/toast'
import { go, href } from '../router'
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner, Tabs } from '../components/ui'
import JobsLink from '../components/JobsLink'
import { canEdit } from '../lib/roles'

export default function Vacancies() {
  const { membership } = useApp()
  const orgId = membership.org.id
  const [filter, setFilter] = useState<'abiertas' | 'cerradas'>('abiertas')
  const [busy, setBusy] = useState(false)
  const { data, error, loading } = useAsync(async () => {
    const [vacancies, apps] = await Promise.all([listVacancies(orgId), listApplications(orgId)])
    return { vacancies, apps }
  }, [orgId])

  async function create() {
    setBusy(true)
    try {
      const v = await createVacancy(orgId, {
        title: 'Nueva vacante', area: '', location: '', modality: 'Presencial', contract: 'Tiempo completo', salary: '', description: '',
        functions: '', education: '', education_level: '', experience_years: 0, competencies: [], skills: [], extra: '', battery: [], weights: {},
        eval_days: 7, status: 'borrador', closes_at: null,
      })
      go(`/vacante/${v.id}/editar`)
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const { vacancies, apps } = data!
  const shown = vacancies.filter((v) => (filter === 'abiertas' ? v.status !== 'cerrada' : v.status === 'cerrada'))

  return (
    <>
      <PageHeader title="Vacantes" actions={canEdit(membership.role) && <Button busy={busy} onClick={create}>+ Nueva vacante</Button>} />
      <JobsLink />
      <div className="mt-6">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'abiertas', label: `Abiertas (${vacancies.filter((v) => v.status !== 'cerrada').length})` },
            { id: 'cerradas', label: `Cerradas (${vacancies.filter((v) => v.status === 'cerrada').length})` },
          ]}
        />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {shown.map((v) => {
          const a = apps.filter((x) => x.vacancy_id === v.id)
          const st = VACANCY_STATUS[v.status]
          return (
            <a key={v.id} href={href(`/vacante/${v.id}`)} className="block">
              <Card className="h-full transition hover:ring-brand/40">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold">{v.title}</h2>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <p className="mt-1 text-sm text-black/60">{[v.area, v.location].filter(Boolean).join(' · ') || 'Sin área'}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span><b>{a.length}</b> {a.length === 1 ? 'postulación' : 'postulaciones'}</span>
                  <span><b>{a.filter((x) => x.status === 'evaluado').length}</b> por revisar</span>
                  <span><b>{v.battery.length}</b> {v.battery.length === 1 ? 'prueba' : 'pruebas'}</span>
                </div>
                <p className="mt-2 text-xs text-black/40">Creada el {fmtDate(v.created_at)}</p>
              </Card>
            </a>
          )
        })}
      </div>
      {shown.length === 0 && (
        <Empty title={filter === 'abiertas' ? 'No tienes vacantes abiertas' : 'No hay vacantes cerradas'} action={filter === 'abiertas' && <Button onClick={create}>Crear vacante</Button>}>
          {filter === 'abiertas' && 'Crea una vacante, asígnale las pruebas del cargo y publícala: cada persona que postule recibe sus pruebas sola.'}
        </Empty>
      )}
    </>
  )
}
