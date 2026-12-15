import { cvUrl, deleteCandidate, getCandidate, listApplications, listVacancies } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtDate, fmtDateTime } from '../lib/format'
import { APP_STATUS } from '../lib/recruit'
import { toast } from '../lib/toast'
import { go, href } from '../router'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner } from '../components/ui'
import ProfileView from '../components/ProfileView'
import { canEdit } from '../lib/roles'

export default function CandidatePage({ id }: { id: string }) {
  const { membership } = useApp()
  const orgId = membership.org.id
  const { data, error, loading } = useAsync(async () => {
    const [c, apps, vacancies] = await Promise.all([getCandidate(id), listApplications(orgId, { candidateId: id }), listVacancies(orgId)])
    return { c, apps, vacancies }
  }, [id, orgId])

  if (loading && !data) return <Spinner />
  if (error || !data?.c) return <ErrorBox>{error || 'Este candidato no existe.'}</ErrorBox>
  const { c, apps, vacancies } = data

  async function remove() {
    if (!confirm(`¿Borrar a ${c!.full_name} con su hoja de vida, postulaciones y evaluaciones? No se puede deshacer.`)) return
    try {
      await deleteCandidate(c!)
      toast('Candidato borrado.')
      go('/candidatos')
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  return (
    <>
      <PageHeader
        back="/candidatos"
        title={c.full_name}
        subtitle={`En tu banco desde el ${fmtDate(c.created_at)}`}
        actions={
          <>
            {c.cv_path && (
              <Button variant="secondary" onClick={async () => { try { window.open(await cvUrl(c.cv_path!), '_blank', 'noopener') } catch (e) { toast(friendlyError(e), 'error') } }}>
                Ver CV adjunto
              </Button>
            )}
            <Button variant="secondary" onClick={() => print()}>PDF</Button>
          </>
        }
      />
      <Card className="mb-4">
        <h2 className="mb-3 font-bold">Postulaciones</h2>
        <ul className="divide-y divide-black/5">
          {apps.map((a) => (
            <li key={a.id}>
              <a href={href(`/postulacion/${a.id}`)} className="flex items-center justify-between gap-3 py-3 hover:bg-black/[0.02]">
                <span className="font-semibold">{vacancies.find((v) => v.id === a.vacancy_id)?.title ?? 'Vacante'}</span>
                <span className="flex items-center gap-2 text-xs text-black/50">
                  {fmtDate(a.created_at)} <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
      <ProfileView profile={c.profile} />
      <Card className="no-print mt-6 space-y-2 text-sm">
        <h2 className="font-bold">Datos personales (LOPDP)</h2>
        <p className="text-black/60">
          Autorizó el tratamiento de sus datos el {fmtDateTime(c.consent_at)} (aviso versión {c.consent_version ?? '—'}). Si te pide borrar sus datos, hazlo aquí.
        </p>
        {canEdit(membership.role) && <Button variant="danger" onClick={remove}>Borrar candidato y sus datos</Button>}
      </Card>
    </>
  )
}
