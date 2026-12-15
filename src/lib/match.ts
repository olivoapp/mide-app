import { EDUCATION_LEVELS, educationRank, experienceYears, matchedSkills, normalizeProfile, type Profile } from './profile'
import type { Vacancy } from './types'

export interface RequirementCheck {
  years: number
  experienceOk: boolean | null
  educationOk: boolean | null
  skills: { found: string[]; missing: string[] }
  /** Cuántos requisitos cumple de los que la vacante pide. */
  met: number
  total: number
}

/** Compara el CV con los requisitos de la vacante. Es una ayuda: la decisión es del equipo. */
export function checkRequirements(v: Pick<Vacancy, 'experience_years' | 'education_level' | 'skills'>, profile: Partial<Profile>, now = new Date()): RequirementCheck {
  const p = normalizeProfile(profile)
  const years = experienceYears(p, now)
  const experienceOk = v.experience_years > 0 ? years >= v.experience_years : null
  const need = EDUCATION_LEVELS.indexOf(v.education_level as (typeof EDUCATION_LEVELS)[number])
  const educationOk = need >= 0 ? educationRank(p) >= need : null
  const skills = matchedSkills(v.skills, p)
  const checks = [experienceOk, educationOk].filter((x) => x != null) as boolean[]
  return {
    years,
    experienceOk,
    educationOk,
    skills,
    met: checks.filter(Boolean).length + skills.found.length,
    total: checks.length + v.skills.length,
  }
}
