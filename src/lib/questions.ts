import type { AnswerValue, Kind, Question, QType, Test, TestSettings } from './types'

/** Copia profunda (structuredClone no existe en iPhones viejos). */
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function blankQuestion(type: QType): Question {
  const q: Question = { id: newId(), type, text: '', required: type !== 'text' }
  if (type === 'single' || type === 'multi') {
    q.options = [
      { id: newId(), text: '' },
      { id: newId(), text: '' },
    ]
    q.points = 1
  }
  return q
}

/** ¿La pregunta suma puntos? (tiene al menos una opción correcta). */
export function isGraded(q: Question): boolean {
  return (q.type === 'single' || q.type === 'multi') && (q.options ?? []).some((o) => o.correct)
}

/** Problemas que impiden usar la prueba. Vacío = todo bien. */
export function validateTest(t: Pick<Test, 'title' | 'kind' | 'questions' | 'settings'>): string[] {
  const errors: string[] = []
  if (!t.title.trim()) errors.push('Ponle un nombre a la prueba.')
  if (t.questions.length === 0) errors.push('Agrega al menos una pregunta.')
  const ids = new Set<string>()
  t.questions.forEach((q, i) => {
    const n = `Pregunta ${i + 1}`
    if (ids.has(q.id)) errors.push(`${n}: está repetida.`)
    ids.add(q.id)
    if (!q.text.trim()) errors.push(`${n}: falta el texto.`)
    if (q.type === 'single' || q.type === 'multi') {
      const opts = q.options ?? []
      if (opts.length < 2) errors.push(`${n}: necesita al menos 2 opciones.`)
      if (opts.some((o) => !o.text.trim())) errors.push(`${n}: hay una opción vacía.`)
      if (q.type === 'single' && opts.filter((o) => o.correct).length > 1)
        errors.push(`${n}: es de una sola opción, marca solo una correcta.`)
      if (t.kind === 'conocimiento' && !opts.some((o) => o.correct)) errors.push(`${n}: marca la respuesta correcta.`)
    }
  })
  const pass = t.settings.passScore
  if (pass != null && (pass < 0 || pass > 100)) errors.push('La nota mínima va de 0 a 100.')
  const lim = t.settings.timeLimitMin
  if (lim != null && (lim < 1 || lim > 600)) errors.push('El tiempo límite va de 1 a 600 minutos.')
  return errors
}

export function isAnswered(v: AnswerValue | undefined): boolean {
  if (v == null) return false
  if (Array.isArray(v)) return v.length > 0
  if (typeof v === 'string') return v.trim() !== ''
  return true
}

export function isRequired(q: Question): boolean {
  return q.required ?? true
}

/** Preguntas obligatorias sin responder (índices). */
export function missingAnswers(questions: Question[], answers: Record<string, AnswerValue>): number[] {
  return questions.flatMap((q, i) => (isRequired(q) && !isAnswered(answers[q.id]) ? [i] : []))
}

/** Mezcla estable: con la misma semilla, el mismo orden (así no cambia al recargar). */
export function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Ajustes iniciales según el tipo de prueba. */
export function defaultSettings(kind: Kind): TestSettings {
  switch (kind) {
    case 'conocimiento':
      return { passScore: 70, timeLimitMin: 20, shuffle: true }
    case 'seleccion':
      return { passScore: 60, timeLimitMin: 30 }
    case 'desempeno':
      return {}
    case 'encuesta':
      return { anonymous: true }
  }
}

/** Nivel según el puntaje (0-100). */
export function level(pct: number | null | undefined): { label: string; tone: 'bad' | 'mid' | 'good' | 'top' | 'none' } {
  if (pct == null || Number.isNaN(pct)) return { label: 'Sin puntaje', tone: 'none' }
  if (pct < 40) return { label: 'Bajo', tone: 'bad' }
  if (pct < 60) return { label: 'Medio', tone: 'mid' }
  if (pct < 80) return { label: 'Bueno', tone: 'good' }
  return { label: 'Alto', tone: 'top' }
}

/** Dimensiones usadas en las preguntas de escala, en orden de aparición. */
export function dimensionsOf(questions: Question[]): string[] {
  const out: string[] = []
  for (const q of questions)
    if (q.type === 'likert') {
      const d = q.dimension?.trim() || 'General'
      if (!out.includes(d)) out.push(d)
    }
  return out
}
