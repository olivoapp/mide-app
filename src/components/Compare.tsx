import type { ReactNode } from 'react'
import { FIT_LABEL, fitLabel, normalizeWeights, weightShares } from '../lib/fit'
import { fmtYears } from '../lib/format'
import { highestEducation } from '../lib/profile'
import type { RankRow } from '../lib/rank'
import { APP_STATUS } from '../lib/recruit'
import type { Vacancy } from '../lib/types'
import { href } from '../router'
import { Badge, Button, Card, LevelBadge, ScoreBar } from './ui'

/** Comparación lado a lado de 2 a 4 finalistas. Se puede imprimir o guardar en PDF. */
export default function Compare({ vacancy, rows }: { vacancy: Vacancy; rows: RankRow[] }) {
  // Todas las pruebas que tiene alguno, en orden: primero las que suman al ajuste.
  const testIds: string[] = []
  for (const r of rows) for (const t of r.tests) if (!testIds.includes(t.invitation.test_id)) testIds.push(t.invitation.test_id)
  const testInfo = (id: string) => rows.flatMap((r) => r.tests).find((t) => t.invitation.test_id === id)
  testIds.sort((a, b) => Number(testInfo(b)?.graded) - Number(testInfo(a)?.graded))
  const best = Math.max(...rows.map((r) => r.fit.score ?? -1))
  const shares = weightShares(normalizeWeights(vacancy.weights))

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => window.print()}>
          Imprimir o guardar PDF
        </Button>
        <span className="text-xs text-black/50">El ajuste es una ayuda: revisa la hoja de vida y la entrevista antes de decidir.</span>
        {rows.length > 1 && <span className="w-full text-xs text-black/40 sm:hidden">Desliza la tabla hacia los lados para ver a todos →</span>}
      </div>
      <div className="hidden print:block">
        <h1 className="font-display text-xl font-semibold tracking-tight">Comparación de candidatos · {vacancy.title}</h1>
      </div>
      <Card className="overflow-x-auto p-0 print-plain">
        <table className="w-full border-separate border-spacing-0 px-3 sm:px-5">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-white" />
              {rows.map((r) => (
                <th key={r.a.id} className="px-3 pt-5 pb-3 text-left align-bottom">
                  <a href={href(`/postulacion/${r.a.id}`)} className="font-bold text-brand hover:underline">
                    {r.name}
                  </a>
                  {r.fit.score != null && r.fit.score === best && <div className="text-xs font-semibold text-accent">Mayor ajuste</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_td]:border-t [&_td]:border-black/5 [&_th]:border-t [&_th]:border-black/5">
            <Row rows={rows} label="Ajuste al perfil">
              {(r) => (
                <div className="space-y-1">
                  <ScoreBar value={r.fit.score} />
                  <Badge tone={fitLabel(r.fit.score).tone}>{fitLabel(r.fit.score).text}</Badge>
                  {r.fit.partial && <div className="text-xs text-black/40">Parcial: le faltan pruebas</div>}
                </div>
              )}
            </Row>
            {r0Parts(rows).map((k) => (
              <Row rows={rows} key={k} label={FIT_LABEL[k]} hint={`pesa ${shares[k]} % del ajuste`}>
                {(r) => {
                  const part = r.fit.parts.find((x) => x.key === k)!
                  return part.na ? <span className="text-black/40">No aplica</span> : <ScoreBar value={part.value} compact />
                }}
              </Row>
            ))}
            {testIds.map((id) => {
              const info = testInfo(id)
              return (
                <Row rows={rows} key={id} label={info?.test?.title ?? 'Prueba'} hint={info?.graded ? 'suma al ajuste' : 'informativa, no suma'}>
                  {(r) => {
                    const t = r.tests.find((x) => x.invitation.test_id === id)
                    if (!t) return <span className="text-black/40">No la tenía</span>
                    if (!t.response) return t.invitation.status === 'completada' ? <Badge>Terminó · reservado</Badge> : <Badge tone="amber">Pendiente</Badge>
                    const sc = t.response.score
                    const dims = Object.entries(sc?.dimensions ?? {})
                    return (
                      <div className="space-y-1">
                        <ScoreBar value={sc?.overall} compact />
                        {sc?.passed != null ? <Badge tone={sc.passed ? 'green' : 'red'}>{sc.passed ? 'Aprobó' : 'No aprobó'}</Badge> : <LevelBadge value={sc?.overall} />}
                        {!t.graded && dims.length > 0 && (
                          <ul className="mt-1 space-y-0.5 text-xs text-black/60">
                            {dims.map(([d, v]) => (
                              <li key={d} className="flex justify-between gap-2">
                                <span className="truncate">{d}</span>
                                <span className="font-semibold tabular-nums">{Math.round(v.pct)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <a href={href(`/respuesta/${t.response.id}`)} className="no-print text-xs font-semibold text-brand">
                          Ver respuestas →
                        </a>
                      </div>
                    )
                  }}
                </Row>
              )
            })}
            <Row rows={rows} label="Años de experiencia">{(r) => fmtYears(r.check.years)}</Row>
            <Row rows={rows} label="Estudio más alto">{(r) => highestEducation(r.profile)}</Row>
            {vacancy.skills.length > 0 && (
              <Row rows={rows} label="Conocimientos pedidos">
                {(r) => (
                  <div className="flex flex-wrap gap-1">
                    {r.check.skills.found.map((s) => (
                      <Badge key={s} tone="green">
                        ✓ {s}
                      </Badge>
                    ))}
                    {r.check.skills.missing.map((s) => (
                      <Badge key={s}>{s}</Badge>
                    ))}
                  </div>
                )}
              </Row>
            )}
            <Row rows={rows} label="Aspiración salarial">{(r) => r.profile.salary_expectation || <span className="text-black/40">—</span>}</Row>
            <Row rows={rows} label="Disponibilidad">{(r) => r.profile.availability || <span className="text-black/40">—</span>}</Row>
            <Row rows={rows} label="Ciudad">{(r) => r.profile.city || <span className="text-black/40">—</span>}</Row>
            <Row rows={rows} label="Estado">{(r) => <Badge tone={APP_STATUS[r.a.status].tone}>{APP_STATUS[r.a.status].label}</Badge>}</Row>
            <Row rows={rows} label="Tu calificación">{(r) => (r.a.rating ? '★'.repeat(r.a.rating) + '☆'.repeat(5 - r.a.rating) : <span className="text-black/40">Sin calificar</span>)}</Row>
            <Row rows={rows} label="Notas">{(r) => (r.a.notes ? <span className="whitespace-pre-wrap">{r.a.notes}</span> : <span className="text-black/40">—</span>)}</Row>
          </tbody>
        </table>
        <div className="h-4" />
      </Card>
    </div>
  )
}

function Row({ rows, label, children, hint }: { rows: RankRow[]; label: ReactNode; children: (r: RankRow) => ReactNode; hint?: ReactNode }) {
  return (
    <tr className="align-top">
      <th className="sticky left-0 z-10 w-28 bg-white py-3 pr-2 sm:w-40 sm:pr-3 text-left text-xs font-semibold text-black/60">
        {label}
        {hint && <div className="font-normal text-black/40">{hint}</div>}
      </th>
      {rows.map((r) => (
        <td key={r.a.id} className="min-w-[9.5rem] px-2 py-3 text-sm sm:min-w-[11rem] sm:px-3">
          {children(r)}
        </td>
      ))}
    </tr>
  )
}

const r0Parts = (rows: RankRow[]) => (rows[0]?.fit.parts ?? []).map((p) => p.key)
