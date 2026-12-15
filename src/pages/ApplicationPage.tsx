import { useState } from 'react'
import { addNote, cvUrl, deleteApplication, getApplication, getVacancy, listAppInvitations, listEvents, listResponsesFor, listTests, updateApplication } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtDateTime, fmtYears } from '../lib/format'
import { checkRequirements } from '../lib/match'
import { computeFit, FIT_LABEL, fitLabel, isGraded } from '../lib/fit'
import { normalizeProfile } from '../lib/profile'
import { APP_STATUS, APP_STATUS_ORDER, eventText, type AppStatus } from '../lib/recruit'
import { toast } from '../lib/toast'
import { mailtoUrl, whatsappUrl } from '../lib/share'
import { go, href } from '../router'
import { Badge, Button, Card, ErrorBox, LevelBadge, LinkButton, PageHeader, ScoreBar, Select, Spinner, TextArea } from '../components/ui'
import ProfileView from '../components/ProfileView'
import { canEdit } from '../lib/roles'

/** Expediente de una postulación: CV, requisitos, pruebas, estado, notas e historial. */
export default function ApplicationPage({ id }: { id: string }) {
  const { membership, session } = useApp()
  const orgId = membership.org.id
  const { data, error, loading, reload } = useAsync(async () => {
    const a = await getApplication(id)
    if (!a) return null
    const [vacancy, invitations, events, tests] = await Promise.all([getVacancy(a.vacancy_id), listAppInvitations(orgId, [a.id]), listEvents(a.id), listTests(orgId)])
    const responses = await listResponsesFor(orgId, invitations.map((i) => i.id))
    return { a, vacancy, invitations, events, tests, responses }
  }, [id, orgId])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  if (loading && !data) return <Spinner />
  if (error || !data?.a || !data.vacancy) return <ErrorBox>{error || 'Esta postulación no existe.'}</ErrorBox>
  const { a, vacancy, invitations, events, tests, responses } = data
  const p = normalizeProfile(a.profile)
  const check = checkRequirements(vacancy, p)
  const fit = computeFit(
    vacancy,
    p,
    invitations.map((i) => {
      const t = tests.find((x) => x.id === i.test_id)
      return { testId: i.test_id, graded: t ? isGraded(t) : false, score: responses.find((r) => r.invitation_id === i.id)?.score?.overall ?? null }
    }),
  )
  const fl = fitLabel(fit.score)
  const editor = canEdit(membership.role)
  const portalUrl = `${location.origin}${location.pathname}#/portal/${a.portal_token}`

  async function run(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key)
    try {
      await fn()
      toast(msg)
      await reload()
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }

  async function openCv() {
    try {
      window.open(await cvUrl(a.cv_path!), '_blank', 'noopener')
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  const ok = (v: boolean | null) => (v == null ? <span className="text-black/40">No se exige</span> : v ? <span className="text-emerald-700">✓ Cumple</span> : <span className="text-red-700">✗ No cumple</span>)

  return (
    <>
      <PageHeader
        back={`/vacante/${vacancy.id}`}
        title={p.full_name}
        subtitle={<>Postula a <a className="font-semibold text-brand" href={href(`/vacante/${vacancy.id}`)}>{vacancy.title}</a></>}
        actions={
          <>
            {a.cv_path && <Button variant="secondary" onClick={openCv}>Ver CV adjunto</Button>}
            <LinkButton variant="secondary" href={whatsappUrl(p.phone, `Hola ${p.full_name.split(' ')[0]}, te escribimos de ${membership.org.name} por tu postulación a ${vacancy.title}. Tu portal: ${portalUrl}`)} target="_blank" rel="noreferrer">
              WhatsApp
            </LinkButton>
            <LinkButton variant="secondary" href={mailtoUrl(p.email, `${membership.org.name}: ${vacancy.title}`, `Hola ${p.full_name.split(' ')[0]},\n\n`)}>Correo</LinkButton>
            <Button variant="secondary" onClick={() => print()}>PDF</Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <Card className="print-plain">
            <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-black/5 pb-4">
              <div className="min-w-[12rem] flex-1">
                <h2 className="font-bold">Ajuste al perfil</h2>
                <div className="text-xs text-black/50">
                  {fit.parts
                    .filter((x) => !x.na && x.weight > 0)
                    .map((x) => `${FIT_LABEL[x.key]} ${x.value ?? '—'}`)
                    .join(' · ') || 'La vacante no tiene requisitos que medir.'}
                  {fit.partial && ' · parcial: le faltan pruebas'}
                </div>
              </div>
              <div className="w-40">
                <ScoreBar value={fit.score} />
              </div>
              <Badge tone={fl.tone}>{fl.text}</Badge>
            </div>
            <h2 className="mb-3 font-bold">Requisitos de la vacante</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt>Experiencia ({vacancy.experience_years || 0}+ años) · tiene {fmtYears(check.years)}</dt>
                <dd>{ok(check.experienceOk)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Estudios ({vacancy.education_level || '—'})</dt>
                <dd>{ok(check.educationOk)}</dd>
              </div>
              {vacancy.skills.length > 0 && (
                <div>
                  <dt className="mb-1">Conocimientos encontrados en su CV</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {check.skills.found.map((s) => <Badge key={s} tone="green">✓ {s}</Badge>)}
                    {check.skills.missing.map((s) => <Badge key={s} tone="gray">{s}</Badge>)}
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs text-black/40">Comparación automática con lo que escribió: revísala, no la uses sola para descartar.</p>
          </Card>

          <Card className="print-plain">
            <h2 className="mb-3 font-bold">Evaluaciones</h2>
            {invitations.length === 0 && <p className="text-sm text-black/50">Esta vacante no tenía pruebas asignadas cuando postuló.</p>}
            <ul className="divide-y divide-black/5">
              {invitations.map((i) => {
                const t = tests.find((x) => x.id === i.test_id)
                const r = responses.find((x) => x.invitation_id === i.id)
                return (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-[12rem] flex-1">
                      <div className="font-semibold">{t?.title ?? 'Prueba'}</div>
                      <div className="text-xs text-black/50">{r ? `Terminó ${fmtDateTime(r.created_at)}` : i.status === 'en_curso' ? 'Empezó, no ha terminado' : 'No ha empezado'}</div>
                    </div>
                    {r ? (
                      <>
                        <div className="w-36"><ScoreBar value={r.score?.overall} compact /></div>
                        {r.score?.passed != null ? <Badge tone={r.score.passed ? 'green' : 'red'}>{r.score.passed ? 'Aprobó' : 'No aprobó'}</Badge> : <LevelBadge value={r.score?.overall} />}
                        <a className="text-sm font-semibold text-brand" href={href(`/respuesta/${r.id}`)}>Ver →</a>
                      </>
                    ) : (
                      i.status === 'completada' ? (
                        <Badge tone="gray">Terminó · resultado reservado</Badge>
                      ) : (
                        <Badge tone="amber">Pendiente</Badge>
                      )
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>

          <h2 className="pt-2 text-lg font-bold">Hoja de vida</h2>
          <ProfileView profile={p} compact />
        </div>

        {/* En celular, "Estado" va arriba y lo demás después de la hoja de vida. */}
        <div className="no-print space-y-4 max-lg:contents">
          <Card className="space-y-3 max-lg:order-first">
            <Select
              label="Estado"
              disabled={!editor}
              value={a.status}
              onChange={(e) => run('status', () => updateApplication(a.id, { status: e.target.value as AppStatus }), 'Estado cambiado.')}
            >
              {APP_STATUS_ORDER.map((s) => <option key={s} value={s}>{APP_STATUS[s].label}</option>)}
            </Select>
            {!editor && <p className="-mt-1 text-xs text-black/50">El estado lo cambia el equipo de selección. Tú puedes calificar y anotar.</p>}
            <div>
              <div className="mb-1 text-sm font-semibold">Tu calificación</div>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    aria-label={`${n} estrellas`}
                    className={`text-2xl ${a.rating && n <= a.rating ? 'text-accent' : 'text-black/15'}`}
                    onClick={() => run('rating', () => updateApplication(a.id, { rating: a.rating === n ? null : n }), 'Calificación guardada.')}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-black/50">El candidato solo ve un estado general (recibida, evaluaciones, en revisión, seleccionado o finalizado).</p>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-bold">Notas e historial</h2>
            <TextArea rows={2} placeholder="Escribe una observación (entrevista, referencias…)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button
              variant="secondary"
              disabled={!note.trim()}
              busy={busy === 'note'}
              onClick={() => run('note', async () => (await addNote(orgId, a.id, session.user.id, note), setNote('')), 'Nota guardada.')}
            >
              Agregar nota
            </Button>
            <ul className="space-y-2 border-t border-black/5 pt-3 text-sm">
              {events.map((e) => (
                <li key={e.id}>
                  <div className={e.kind === 'nota' ? 'whitespace-pre-wrap' : 'text-black/70'}>{eventText(e.kind, e.detail)}</div>
                  <div className="text-xs text-black/40">{fmtDateTime(e.created_at)}</div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-2 text-sm">
            <h2 className="font-bold">Portal del candidato</h2>
            <p className="text-black/60">Si perdió su link, mándaselo de nuevo:</p>
            <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(portalUrl).then(() => toast('Link copiado.'))}>Copiar su link</Button>
          </Card>

          {editor && <Button
            variant="danger"
            className="w-full"
            onClick={() =>
              confirm('¿Borrar esta postulación y sus evaluaciones? El candidato sigue en tu lista de candidatos.') &&
              run('del', async () => (await deleteApplication(a.id), go(`/vacante/${vacancy.id}`)), 'Postulación borrada.')
            }
          >
            Borrar postulación
          </Button>}
        </div>
      </div>
    </>
  )
}
