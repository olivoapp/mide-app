import { dimensionsOf } from './questions'
import type { Question, ResponseRow, Test } from './types'

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const round1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10)

export interface Ranked {
  position: number
  response: ResponseRow
}

/** Del mejor al peor. Empate: quien terminó más rápido. Sin puntaje al final. */
export function ranking(responses: ResponseRow[]): Ranked[] {
  const sorted = [...responses].sort((a, b) => {
    const sa = a.score?.overall ?? -1
    const sb = b.score?.overall ?? -1
    if (sb !== sa) return sb - sa
    return (a.duration_sec ?? Infinity) - (b.duration_sec ?? Infinity)
  })
  let position = 0
  let prev: number | null | undefined
  return sorted.map((r, i) => {
    const s = r.score?.overall
    if (i === 0 || s !== prev) position = i + 1
    prev = s
    return { position, response: r }
  })
}

export interface Summary {
  count: number
  average: number | null
  passRate: number | null
  avgMinutes: number | null
  late: number
}

export function summarize(responses: ResponseRow[]): Summary {
  const scored = responses.map((r) => r.score?.overall).filter((x): x is number => x != null)
  const judged = responses.filter((r) => r.score?.passed != null)
  const durs = responses.map((r) => r.duration_sec).filter((x): x is number => x != null)
  return {
    count: responses.length,
    average: round1(avg(scored)),
    passRate: judged.length ? Math.round((judged.filter((r) => r.score.passed).length / judged.length) * 100) : null,
    avgMinutes: durs.length ? Math.round((avg(durs)! / 60) * 10) / 10 : null,
    late: responses.filter((r) => r.late).length,
  }
}

/** Promedio de cada dimensión (0-100) entre varias respuestas. */
export function dimensionAverages(responses: ResponseRow[], test?: Pick<Test, 'questions'>): Record<string, number> {
  const names = test ? dimensionsOf(test.questions) : [...new Set(responses.flatMap((r) => Object.keys(r.score?.dimensions ?? {})))]
  const out: Record<string, number> = {}
  for (const d of names) {
    const v = avg(responses.map((r) => r.score?.dimensions?.[d]?.pct).filter((x): x is number => x != null))
    if (v != null) out[d] = Math.round(v)
  }
  return out
}

export interface PersonEvaluation {
  name: string
  count: number
  overall: number | null
  /** Promedio sin contar la autoevaluación. */
  others: number | null
  self: number | null
  dimensions: Record<string, number>
  responses: ResponseRow[]
}

export const isSelf = (relation: string) => /auto/i.test(relation)

/** Desempeño: junta las evaluaciones por persona evaluada. */
export function byEvaluated(responses: ResponseRow[], test?: Pick<Test, 'questions'>): PersonEvaluation[] {
  const groups = new Map<string, ResponseRow[]>()
  for (const r of responses) {
    const k = r.evaluated_name.trim() || 'Sin nombre'
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  return [...groups.entries()]
    .map(([name, rs]) => {
      const scores = (xs: ResponseRow[]) => round1(avg(xs.map((r) => r.score?.overall).filter((x): x is number => x != null)))
      return {
        name,
        count: rs.length,
        overall: scores(rs),
        others: scores(rs.filter((r) => !isSelf(r.relation))),
        self: scores(rs.filter((r) => isSelf(r.relation))),
        dimensions: dimensionAverages(rs, test),
        responses: rs,
      }
    })
    .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name))
}

export type QuestionStat =
  | { kind: 'options'; question: Question; total: number; counts: { id: string; text: string; count: number; correct: boolean }[]; correctRate: number | null }
  | { kind: 'likert'; question: Question; total: number; counts: number[]; average: number | null }
  | { kind: 'text'; question: Question; total: number; answers: string[] }

/** Cómo respondió todo el grupo cada pregunta (para encuestas y para ver qué pregunta falla más). */
export function questionStats(questions: Question[], responses: ResponseRow[]): QuestionStat[] {
  return questions.map((q): QuestionStat => {
    const vals = responses.map((r) => r.answers?.[q.id]).filter((v) => v != null && v !== '')
    if (q.type === 'likert') {
      const nums = vals.filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5)
      const counts = [1, 2, 3, 4, 5].map((n) => nums.filter((v) => v === n).length)
      return { kind: 'likert', question: q, total: nums.length, counts, average: round1(avg(nums)) }
    }
    if (q.type === 'text') {
      const answers = vals.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      return { kind: 'text', question: q, total: answers.length, answers }
    }
    const opts = q.options ?? []
    const picked = vals.map((v) => (Array.isArray(v) ? v.map(String) : [String(v)]))
    const correctIds = opts.filter((o) => o.correct).map((o) => o.id).sort()
    const right = picked.filter((p) => [...new Set(p)].sort().join('|') === correctIds.join('|')).length
    return {
      kind: 'options',
      question: q,
      total: picked.length,
      counts: opts.map((o) => ({ id: o.id, text: o.text, count: picked.filter((p) => p.includes(o.id)).length, correct: !!o.correct })),
      correctRate: correctIds.length && picked.length ? Math.round((right / picked.length) * 100) : null,
    }
  })
}

/** Texto legible de una respuesta (para el detalle y el Excel). */
export function answerText(q: Question, v: unknown, scale?: string[]): string {
  if (v == null || v === '') return ''
  if (q.type === 'likert') return typeof v === 'number' ? `${v}${scale?.[v - 1] ? ` · ${scale[v - 1]}` : ''}` : ''
  if (q.type === 'text') return String(v)
  const ids = Array.isArray(v) ? v.map(String) : [String(v)]
  return ids.map((id) => q.options?.find((o) => o.id === id)?.text ?? '?').join(', ')
}

/** ¿Acertó? null si la pregunta no tiene respuesta correcta. */
export function isCorrect(q: Question, v: unknown): boolean | null {
  if (q.type !== 'single' && q.type !== 'multi') return null
  const correct = (q.options ?? []).filter((o) => o.correct).map((o) => o.id).sort()
  if (!correct.length) return null
  const given = [...new Set(Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)])].sort()
  return given.join('|') === correct.join('|')
}
