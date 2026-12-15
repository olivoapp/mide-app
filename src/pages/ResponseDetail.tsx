import { deleteResponse, getResponse, getTest } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { fmtDateTime, fmtDuration } from '../lib/format'
import { interpret } from '../lib/interpret'
import { dimensionsOf } from '../lib/questions'
import { answerText, isCorrect } from '../lib/reports'
import { DEFAULT_SCALE, KIND_LABEL } from '../lib/types'
import { toast } from '../lib/toast'
import { go } from '../router'
import { Badge, Button, Card, ErrorBox, LevelBadge, PageHeader, ScoreBar, Spinner } from '../components/ui'
import { canEdit } from '../lib/roles'

/** Reporte de una persona (se puede imprimir o guardar como PDF). */
export default function ResponseDetail({ id }: { id: string }) {
  const { membership } = useApp()
  const { data, error, loading } = useAsync(async () => {
    const r = await getResponse(id)
    return { r, test: r ? await getTest(r.test_id) : null }
  }, [id])

  if (loading && !data) return <Spinner />
  if (error || !data?.r || !data.test) return <ErrorBox>{error || 'Esta respuesta no existe.'}</ErrorBox>
  const { r, test } = data
  const anon = !!test.settings.anonymous
  const scale = test.settings.scaleLabels?.length === 5 ? test.settings.scaleLabels : DEFAULT_SCALE
  const dims = dimensionsOf(test.questions).filter((d) => r.score?.dimensions?.[d])
  const sc = r.score

  async function remove() {
    if (!confirm('¿Borrar esta respuesta? No se puede deshacer.')) return
    try {
      await deleteResponse(r!.id)
      toast('Respuesta borrada.')
      go(`/prueba/${test!.id}`)
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  return (
    <>
      <PageHeader
        back={`/prueba/${test.id}`}
        title={anon ? 'Respuesta anónima' : r.respondent_name || 'Sin nombre'}
        subtitle={
          <>
            {test.title} · {KIND_LABEL[test.kind]}
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => print()}>
              PDF / Imprimir
            </Button>
            {canEdit(membership.role) && (
              <Button variant="danger" onClick={remove}>
                Borrar
              </Button>
            )}
          </>
        }
      />
      <div className="hidden text-sm print:block">{membership.org.name}</div>

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Card className="print-plain space-y-3">
          <div>
            <div className="text-xs font-semibold text-black/50 uppercase">Puntaje</div>
            <div className="text-5xl font-extrabold tabular-nums">{sc?.overall != null ? Math.round(sc.overall) : '—'}</div>
            <div className="mt-1 flex flex-wrap gap-2">
              <LevelBadge value={sc?.overall} />
              {sc?.passed != null && <Badge tone={sc.passed ? 'green' : 'red'}>{sc.passed ? 'Aprobó' : 'No aprobó'}</Badge>}
              {r.late && <Badge tone="red">Fuera de tiempo</Badge>}
            </div>
            {sc?.maxPoints > 0 && (
              <div className="mt-2 text-sm text-black/60">
                {sc.points} de {sc.maxPoints} puntos
              </div>
            )}
          </div>
          <dl className="space-y-2 border-t border-black/5 pt-3 text-sm">
            {!anon && r.respondent_email && <Row k="Correo" v={r.respondent_email} />}
            {r.evaluated_name && <Row k="Evaluado" v={r.evaluated_name} />}
            {r.relation && <Row k="Relación" v={r.relation} />}
            {r.grp && <Row k="Grupo" v={r.grp} />}
            <Row k="Fecha" v={fmtDateTime(r.created_at)} />
            {r.duration_sec != null && <Row k="Tiempo" v={fmtDuration(r.duration_sec)} />}
          </dl>
        </Card>

        {dims.length > 0 && (
          <Card className="print-plain">
            <h2 className="mb-3 font-bold">Resultado por {test.kind === 'desempeno' ? 'competencia' : 'dimensión'}</h2>
            <div className="space-y-4">
              {dims.map((d) => {
                const v = sc.dimensions[d]
                const text = interpret(d, v.pct)
                return (
                  <div key={d}>
                    <div className="grid grid-cols-[minmax(7rem,12rem)_1fr] items-center gap-3 text-sm">
                      <span className="font-semibold">{d}</span>
                      <ScoreBar value={v.pct} />
                    </div>
                    {text && <p className="mt-1 text-sm text-black/60">{text}</p>}
                  </div>
                )
              })}
            </div>
          </Card>
        )}
      </div>

      <Card className="print-plain mt-4">
        <h2 className="mb-3 font-bold">Respuestas</h2>
        <ol className="space-y-4">
          {test.questions.map((q, i) => {
            const v = r.answers?.[q.id]
            const ok = isCorrect(q, v)
            const correct = q.options?.filter((o) => o.correct).map((o) => o.text).join(', ')
            return (
              <li key={q.id} className="break-inside-avoid text-sm">
                <div className="font-semibold">
                  {i + 1}. {q.text}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {ok != null && <span className={ok ? 'text-emerald-600' : 'text-red-600'}>{ok ? '✓' : '✗'}</span>}
                  <span className={`whitespace-pre-wrap ${v == null || v === '' ? 'text-black/40 italic' : ''}`}>{answerText(q, v, scale) || 'Sin responder'}</span>
                  {ok === false && correct && <span className="text-xs text-black/50">(correcta: {correct})</span>}
                </div>
              </li>
            )
          })}
        </ol>
      </Card>
      <p className="mt-4 text-xs text-black/40">
        Los resultados son una ayuda para decidir, no un diagnóstico. Compleméntalos con la entrevista y las referencias.
      </p>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-black/50">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  )
}
