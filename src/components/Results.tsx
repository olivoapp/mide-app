import { useMemo, useState } from 'react'
import { useApp } from '../app/context'
import { fmtDate, fmtDuration, fmtNum } from '../lib/format'
import { dimensionsOf } from '../lib/questions'
import { byEvaluated, dimensionAverages, questionStats, ranking, summarize, type QuestionStat } from '../lib/reports'
import { DEFAULT_SCALE, type ResponseRow, type Test } from '../lib/types'
import { toast } from '../lib/toast'
import { friendlyError } from '../cloud/errors'
import { href } from '../router'
import { Badge, Button, Card, Empty, LevelBadge, ScoreBar, Select, Stat } from './ui'

export default function Results({ test, responses, onSend }: { test: Test; responses: ResponseRow[]; onSend: () => void }) {
  const { membership } = useApp()
  const groups = useMemo(() => [...new Set(responses.map((r) => r.grp).filter(Boolean))].sort(), [responses])
  const [grp, setGrp] = useState('')
  const [exporting, setExporting] = useState(false)
  const rs = grp ? responses.filter((r) => r.grp === grp) : responses
  const s = summarize(rs)
  const dims = dimensionsOf(test.questions)

  async function excel() {
    setExporting(true)
    try {
      const { exportExcel } = await import('../export/excel')
      await exportExcel(test, rs, membership.org.name)
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setExporting(false)
    }
  }

  if (responses.length === 0)
    return (
      <Empty title="Aún no hay respuestas" action={<Button onClick={onSend}>Enviar la prueba</Button>}>
        Cuando alguien termine, aparecerá aquí con su puntaje, sin que tengas que calificar nada.
      </Empty>
    )

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-2">
        {groups.length > 0 && (
          <Select value={grp} onChange={(e) => setGrp(e.target.value)} className="w-auto py-2 text-sm" aria-label="Filtrar">
            <option value="">Todos los grupos</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </Select>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" busy={exporting} onClick={excel}>
            Descargar Excel
          </Button>
          <Button variant="secondary" onClick={() => print()}>
            PDF / Imprimir
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Respuestas" value={s.count} />
        <Stat label="Promedio" value={fmtNum(s.average)} hint="de 100" />
        {s.passRate != null ? <Stat label="Aprobaron" value={`${s.passRate} %`} hint={`nota mínima ${test.settings.passScore}`} /> : <Stat label="Grupos" value={groups.length || '—'} />}
        <Stat label="Tiempo promedio" value={s.avgMinutes != null ? `${fmtNum(s.avgMinutes)} min` : '—'} hint={s.late ? `${s.late} fuera de tiempo` : undefined} />
      </div>

      {test.kind === 'desempeno' ? (
        <Performance test={test} responses={rs} />
      ) : test.kind === 'encuesta' ? null : (
        <Ranking test={test} responses={rs} dims={dims} />
      )}

      {dims.length > 0 && (
        <Card>
          <h2 className="mb-3 font-bold">Promedio por {test.kind === 'desempeno' ? 'competencia' : 'dimensión'}</h2>
          <div className="space-y-2">
            {Object.entries(dimensionAverages(rs, test)).map(([d, v]) => (
              <div key={d} className="grid grid-cols-[minmax(7rem,12rem)_1fr] items-center gap-3 text-sm">
                <span className="truncate">{d}</span>
                <ScoreBar value={v} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <QuestionStats test={test} responses={rs} />
    </div>
  )
}

function Ranking({ test, responses, dims }: { test: Test; responses: ResponseRow[]; dims: string[] }) {
  const anon = !!test.settings.anonymous
  return (
    <Card className="overflow-x-auto p-0">
      <h2 className="px-5 pt-5 font-bold">Ranking</h2>
      <table className="mt-3 w-full min-w-[36rem] text-sm">
        <thead className="text-left text-xs text-black/50 uppercase">
          <tr>
            <th className="px-5 py-2">#</th>
            <th className="py-2">Nombre</th>
            <th className="w-44 py-2">Puntaje</th>
            {dims.length > 0 && dims.length <= 6 && <th className="py-2">Más alto</th>}
            <th className="py-2">Resultado</th>
            <th className="py-2 pr-5">Tiempo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">
          {ranking(responses).map(({ position, response: r }) => {
            const top = Object.entries(r.score?.dimensions ?? {}).sort((a, b) => b[1].pct - a[1].pct)[0]
            return (
              <tr key={r.id} className="hover:bg-black/[0.02]">
                <td className="px-5 py-3 font-bold text-black/40">{position}</td>
                <td className="py-3">
                  <a href={href(`/respuesta/${r.id}`)} className="font-semibold text-brand hover:underline">
                    {anon ? 'Anónimo' : r.respondent_name || 'Sin nombre'}
                  </a>
                  <div className="text-xs text-black/50">{[r.grp, fmtDate(r.created_at)].filter(Boolean).join(' · ')}</div>
                </td>
                <td className="py-3 pr-3">
                  <ScoreBar value={r.score?.overall} compact />
                </td>
                {dims.length > 0 && dims.length <= 6 && <td className="py-3 text-xs">{top ? top[0] : ''}</td>}
                <td className="py-3">
                  {r.score?.passed != null ? <Badge tone={r.score.passed ? 'green' : 'red'}>{r.score.passed ? 'Aprobó' : 'No aprobó'}</Badge> : <LevelBadge value={r.score?.overall} />}
                </td>
                <td className="py-3 pr-5 text-xs whitespace-nowrap text-black/60">
                  {fmtDuration(r.duration_sec)}
                  {r.late && <Badge tone="red">tarde</Badge>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

function Performance({ test, responses }: { test: Test; responses: ResponseRow[] }) {
  const people = byEvaluated(responses, test)
  const [open, setOpen] = useState('')
  return (
    <Card className="p-0">
      <h2 className="px-5 pt-5 font-bold">Por persona evaluada</h2>
      <ul className="mt-2 divide-y divide-black/5">
        {people.map((p) => (
          <li key={p.name}>
            <button onClick={() => setOpen(open === p.name ? '' : p.name)} className="grid w-full grid-cols-[1fr_8rem] items-center gap-3 px-5 py-3 text-left hover:bg-black/[0.02] sm:grid-cols-[1fr_10rem_auto]">
              <div className="min-w-0">
                <div className="truncate font-semibold">{p.name}</div>
                <div className="text-xs text-black/50">
                  {p.count} {p.count === 1 ? 'evaluación' : 'evaluaciones'}
                  {p.self != null && p.others != null && ` · se puso ${Math.round(p.self)}, los demás ${Math.round(p.others)}`}
                </div>
              </div>
              <ScoreBar value={p.overall} compact />
              <span className="hidden sm:block">
                <LevelBadge value={p.overall} />
              </span>
            </button>
            {open === p.name && (
              <div className="space-y-3 bg-black/[0.02] px-5 py-4">
                {Object.entries(p.dimensions).map(([d, v]) => (
                  <div key={d} className="grid grid-cols-[minmax(7rem,12rem)_1fr] items-center gap-3 text-sm">
                    <span className="truncate">{d}</span>
                    <ScoreBar value={v} />
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  {p.responses.map((r) => (
                    <a key={r.id} href={href(`/respuesta/${r.id}`)} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand ring-1 ring-black/10">
                      {r.relation || 'Evaluación'}: {r.respondent_name || '—'} · {r.score?.overall != null ? Math.round(r.score.overall) : '—'}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function QuestionStats({ test, responses }: { test: Test; responses: ResponseRow[] }) {
  const stats = questionStats(test.questions, responses)
  const scale = test.settings.scaleLabels?.length === 5 ? test.settings.scaleLabels : DEFAULT_SCALE
  const graded = stats.filter((s): s is Extract<QuestionStat, { kind: 'options' }> => s.kind === 'options' && s.correctRate != null)
  const hardest = [...graded].sort((a, b) => (a.correctRate ?? 0) - (b.correctRate ?? 0)).slice(0, 3)
  const [all, setAll] = useState(test.kind === 'encuesta' || graded.length === 0)

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">{test.kind === 'encuesta' ? 'Resultados por pregunta' : 'Por pregunta'}</h2>
        {test.kind !== 'encuesta' && graded.length > 0 && (
          <Button variant="ghost" className="no-print" onClick={() => setAll(!all)}>
            {all ? 'Ocultar' : 'Ver todas'}
          </Button>
        )}
      </div>
      {!all && hardest.length > 0 && (
        <div className="mt-3 space-y-2 text-sm">
          <p className="text-black/60">Las que más fallan (repásalas en la capacitación):</p>
          {hardest.map((h) => (
            <div key={h.question.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.03] px-3 py-2">
              <span className="min-w-0 truncate">{h.question.text}</span>
              <Badge tone={(h.correctRate ?? 0) < 50 ? 'red' : 'amber'}>{h.correctRate} % acierta</Badge>
            </div>
          ))}
        </div>
      )}
      {all && (
        <ol className="mt-3 space-y-5">
          {stats.map((st, i) => (
            <li key={st.question.id} className="text-sm">
              <div className="font-semibold">
                {i + 1}. {st.question.text}
              </div>
              <div className="mt-2 space-y-1">
                {st.kind === 'options' &&
                  st.counts.map((c) => (
                    <Bar key={c.id} label={`${c.correct ? '✓ ' : ''}${c.text}`} n={c.count} total={st.total} good={c.correct} />
                  ))}
                {st.kind === 'likert' && (
                  <>
                    {st.counts.map((c, k) => (
                      <Bar key={k} label={`${k + 1} · ${scale[k]}`} n={c} total={st.total} />
                    ))}
                    <div className="text-xs text-black/50">Promedio: {fmtNum(st.average)} de 5</div>
                  </>
                )}
                {st.kind === 'text' &&
                  (st.answers.length ? (
                    <ul className="max-h-64 space-y-1 overflow-y-auto">
                      {st.answers.map((a, k) => (
                        <li key={k} className="rounded-lg bg-black/[0.03] px-3 py-2 whitespace-pre-wrap">
                          {a}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-black/50">Sin respuestas.</span>
                  ))}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

function Bar({ label, n, total, good }: { label: string; n: number; total: number; good?: boolean }) {
  const pct = total ? Math.round((n / total) * 100) : 0
  return (
    <div className="grid grid-cols-[minmax(6rem,16rem)_1fr_3.5rem] items-center gap-3">
      <span className="truncate text-black/70">{label}</span>
      <div className="h-2 overflow-hidden rounded-full bg-black/5">
        <div className={`h-full rounded-full ${good ? 'bg-emerald-500' : 'bg-brand/70'}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-right text-xs text-black/60 tabular-nums">
        {n} · {pct}%
      </span>
    </div>
  )
}
