import { listInvitations, listResponses, listTests } from '../cloud/api'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { useLiveReload } from '../app/useLiveReload'
import { useNow } from '../app/useNow'
import { ago } from '../lib/format'
import { KIND_LABEL } from '../lib/types'
import { href } from '../router'
import { Badge, Card, Empty, ErrorBox, LevelBadge, LinkButton, PageHeader, ScoreBar, Spinner, Stat } from '../components/ui'

export default function Home() {
  const { membership } = useApp()
  const orgId = membership.org.id
  const { data, error, loading, reload } = useAsync(
    async () => {
      const [tests, invitations, responses] = await Promise.all([listTests(orgId), listInvitations(orgId), listResponses(orgId)])
      return { tests, invitations, responses }
    },
    [orgId],
  )
  useLiveReload(reload)
  const now = useNow()

  const hello = membership.display_name ? `Hola, ${membership.display_name.split(' ')[0]}` : 'Hola'
  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const { tests, invitations, responses } = data!
  const testById = new Map(tests.map((t) => [t.id, t]))
  const active = tests.filter((t) => !t.archived)
  const pending = invitations.filter((i) => !i.multi && (i.status === 'pendiente' || i.status === 'en_curso'))
  const weekAgo = now - 7 * 864e5
  const thisWeek = responses.filter((r) => Date.parse(r.created_at) > weekAgo)
  const stale = pending.filter((i) => Date.parse(i.created_at) < now - 3 * 864e5)

  return (
    <>
      <PageHeader
        title={hello}
        subtitle={membership.org.name}
        actions={<LinkButton href={href('/pruebas?nueva=1')}>+ Nueva prueba</LinkButton>}
      />

      {tests.length === 0 ? (
        <Empty
          title="Empieza creando tu primera prueba"
          action={<LinkButton href={href('/pruebas?nueva=1')}>Crear prueba</LinkButton>}
        >
          Usa una plantilla lista (personalidad, razonamiento, desempeño, clima laboral) o arma la tuya. Luego mandas el link por WhatsApp o correo y Mide califica solo.
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Pruebas activas" value={active.length} />
            <Stat label="Por responder" value={pending.length} hint={stale.length ? `${stale.length} hace más de 3 días` : undefined} />
            <Stat label="Respuestas (7 días)" value={thisWeek.length} />
            <Stat label="Respuestas en total" value={responses.length} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
            <Card>
              <h2 className="mb-3 font-bold">Últimas respuestas</h2>
              {responses.length === 0 ? (
                <p className="text-sm text-black/60">Todavía nadie responde. Abre una prueba y envíala.</p>
              ) : (
                <ul className="-mx-2 divide-y divide-black/5">
                  {responses.slice(0, 10).map((r) => {
                    const t = testById.get(r.test_id)
                    return (
                      <li key={r.id}>
                        <a href={href(`/respuesta/${r.id}`)} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-black/[0.03]">
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold">
                              {r.respondent_name || 'Anónimo'}
                              {r.evaluated_name && <span className="font-normal text-black/50"> → {r.evaluated_name}</span>}
                            </div>
                            <div className="truncate text-xs text-black/50">
                              {t?.title ?? 'Prueba'} · {ago(r.created_at)}
                            </div>
                          </div>
                          {r.score?.overall != null && (
                            <div className="hidden w-32 sm:block">
                              <ScoreBar value={r.score.overall} compact />
                            </div>
                          )}
                          {r.score?.passed != null ? (
                            <Badge tone={r.score.passed ? 'green' : 'red'}>{r.score.passed ? 'Aprobó' : 'No aprobó'}</Badge>
                          ) : (
                            <LevelBadge value={r.score?.overall} />
                          )}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <div className="space-y-6">
              <Card>
                <h2 className="mb-3 font-bold">Pruebas activas</h2>
                <ul className="space-y-2">
                  {active.slice(0, 6).map((t) => {
                    const n = responses.filter((r) => r.test_id === t.id).length
                    return (
                      <li key={t.id}>
                        <a href={href(`/prueba/${t.id}`)} className="block rounded-xl p-2 hover:bg-black/[0.03]">
                          <div className="truncate font-semibold">{t.title}</div>
                          <div className="text-xs text-black/50">
                            {KIND_LABEL[t.kind]} · {n} {n === 1 ? 'respuesta' : 'respuestas'}
                          </div>
                        </a>
                      </li>
                    )
                  })}
                </ul>
                <a href={href('/pruebas')} className="mt-2 inline-block text-sm font-semibold text-brand">
                  Ver todas →
                </a>
              </Card>
              {stale.length > 0 && (
                <Card className="bg-accent-soft ring-accent/30">
                  <h2 className="font-bold">Recuérdales</h2>
                  <p className="mt-1 mb-3 text-sm text-black/70">Estas personas recibieron el link hace más de 3 días y no han terminado.</p>
                  <ul className="space-y-1 text-sm">
                    {stale.slice(0, 6).map((i) => (
                      <li key={i.id}>
                        <a className="font-semibold text-brand" href={href(`/prueba/${i.test_id}/envios`)}>
                          {i.person_name || 'Sin nombre'}
                        </a>{' '}
                        <span className="text-black/50">· {testById.get(i.test_id)?.title}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}
