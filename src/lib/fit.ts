import { EDUCATION_LEVELS, educationRank, normalizeProfile, type Profile } from './profile'
import { checkRequirements } from './match'
import type { Test, Vacancy } from './types'

/**
 * Ranking de ajuste al perfil: ordena a los postulantes de una vacante.
 * Es una ayuda para priorizar, no descarta a nadie: la decisión es del equipo.
 * Las pruebas de personalidad o de opinión (sin respuestas correctas) NO suman al ajuste:
 * se muestran solo como información.
 */
export type FitKey = 'experiencia' | 'estudios' | 'conocimientos' | 'pruebas'
export type FitWeights = Record<FitKey, number>

export const FIT_KEYS: FitKey[] = ['experiencia', 'estudios', 'conocimientos', 'pruebas']
export const FIT_LABEL: Record<FitKey, string> = {
  experiencia: 'Experiencia',
  estudios: 'Estudios',
  conocimientos: 'Conocimientos',
  pruebas: 'Pruebas',
}
export const DEFAULT_WEIGHTS: FitWeights = { experiencia: 25, estudios: 15, conocimientos: 20, pruebas: 40 }

export function normalizeWeights(w?: Partial<FitWeights> | null): FitWeights {
  const out = { ...DEFAULT_WEIGHTS }
  for (const k of FIT_KEYS) {
    const x = Number(w?.[k])
    if (w && k in w && Number.isFinite(x)) out[k] = Math.max(0, Math.min(100, Math.round(x)))
  }
  return out
}

/** Porcentaje de cada peso sobre el total (para mostrar "40 %"). */
export function weightShares(w: FitWeights): FitWeights {
  const total = FIT_KEYS.reduce((s, k) => s + w[k], 0)
  const out = {} as FitWeights
  for (const k of FIT_KEYS) out[k] = total ? Math.round((w[k] / total) * 100) : 0
  return out
}

/** ¿La prueba tiene respuestas correctas (conocimientos, razonamiento)? Solo esas suman al ajuste. */
export function isGraded(t: Pick<Test, 'questions'>): boolean {
  return t.questions.some((q) => (q.type === 'single' || q.type === 'multi') && q.options?.some((o) => o.correct))
}

export interface TestResult {
  testId: string
  graded: boolean
  /** Puntaje 0 a 100, o null si no la ha terminado. */
  score: number | null
}

export interface FitPart {
  key: FitKey
  weight: number
  /** 0 a 100, o null si no aplica (la vacante no lo pide) o falta el dato. */
  value: number | null
  /** No aplica: la vacante no pide esto. */
  na: boolean
}

export interface FitResult {
  /** 0 a 100, o null si no hay nada que medir. */
  score: number | null
  parts: FitPart[]
  /** Faltan pruebas por terminar: el puntaje puede cambiar. */
  partial: boolean
}

type VacancyReq = Pick<Vacancy, 'experience_years' | 'education_level' | 'skills'> & { weights?: Partial<FitWeights> | null }

export function computeFit(v: VacancyReq, profile: Partial<Profile>, tests: TestResult[], now = new Date()): FitResult {
  const w = normalizeWeights(v.weights)
  const p = normalizeProfile(profile)
  const check = checkRequirements(v, p, now)

  const exp: FitPart = v.experience_years > 0
    ? { key: 'experiencia', weight: w.experiencia, na: false, value: Math.round(Math.min(1, check.years / v.experience_years) * 100) }
    : { key: 'experiencia', weight: w.experiencia, na: true, value: null }

  const need = EDUCATION_LEVELS.indexOf(v.education_level as (typeof EDUCATION_LEVELS)[number])
  let edu: FitPart = { key: 'estudios', weight: w.estudios, na: true, value: null }
  if (need >= 0) {
    const gap = need - educationRank(p)
    edu = { key: 'estudios', weight: w.estudios, na: false, value: gap <= 0 ? 100 : gap === 1 ? 50 : 0 }
  }

  const skills: FitPart = v.skills.length
    ? { key: 'conocimientos', weight: w.conocimientos, na: false, value: Math.round((check.skills.found.length / v.skills.length) * 100) }
    : { key: 'conocimientos', weight: w.conocimientos, na: true, value: null }

  const graded = tests.filter((t) => t.graded)
  const doneScores = graded.map((t) => t.score).filter((x): x is number => x != null)
  const tst: FitPart = graded.length
    ? { key: 'pruebas', weight: w.pruebas, na: false, value: doneScores.length ? Math.round(doneScores.reduce((a, b) => a + b, 0) / doneScores.length) : null }
    : { key: 'pruebas', weight: w.pruebas, na: true, value: null }

  const parts = [exp, edu, skills, tst]
  const used = parts.filter((x) => x.value != null && x.weight > 0)
  const totalW = used.reduce((s, x) => s + x.weight, 0)
  const score = totalW ? Math.round(used.reduce((s, x) => s + x.value! * x.weight, 0) / totalW) : null
  return { score, parts, partial: graded.some((t) => t.score == null) }
}

/** Orden del ranking: mayor ajuste primero; sin puntaje al final; empate por fecha de postulación. */
export function byFit<T extends { fit: FitResult; created_at: string }>(a: T, b: T): number {
  const x = a.fit.score ?? -1
  const y = b.fit.score ?? -1
  return y - x || a.created_at.localeCompare(b.created_at)
}

export function fitLabel(score: number | null): { text: string; tone: 'green' | 'blue' | 'amber' | 'gray' } {
  if (score == null) return { text: 'Sin datos', tone: 'gray' }
  if (score >= 80) return { text: 'Muy alto', tone: 'green' }
  if (score >= 60) return { text: 'Alto', tone: 'blue' }
  if (score >= 40) return { text: 'Medio', tone: 'amber' }
  return { text: 'Bajo', tone: 'gray' }
}
