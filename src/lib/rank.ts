import { computeFit, isGraded, type FitResult } from './fit'
import { checkRequirements, type RequirementCheck } from './match'
import { normalizeProfile, type Profile } from './profile'
import type { Application, Candidate, Invitation, ResponseRow, Test, Vacancy } from './types'

export interface RankTest {
  test: Test | undefined
  invitation: Invitation
  response: ResponseRow | undefined
  graded: boolean
}

export interface RankRow {
  a: Application
  name: string
  profile: Profile
  check: RequirementCheck
  fit: FitResult
  tests: RankTest[]
  done: number
  total: number
  created_at: string
}

/** Junta todo lo de cada postulación y calcula su ajuste. */
export function buildRows(
  v: Vacancy,
  apps: Application[],
  candidates: Candidate[],
  tests: Test[],
  invitations: Invitation[],
  responses: ResponseRow[],
  now = new Date(),
): RankRow[] {
  return apps.map((a) => {
    const profile = normalizeProfile(a.profile)
    const rt: RankTest[] = invitations
      .filter((i) => i.application_id === a.id)
      .map((invitation) => {
        const test = tests.find((t) => t.id === invitation.test_id)
        return { test, invitation, response: responses.find((r) => r.invitation_id === invitation.id), graded: test ? isGraded(test) : false }
      })
    const fit = computeFit(
      v,
      profile,
      rt.map((t) => ({ testId: t.invitation.test_id, graded: t.graded, score: t.response?.score?.overall ?? null })),
      now,
    )
    return {
      a,
      name: candidates.find((c) => c.id === a.candidate_id)?.full_name || profile.full_name || 'Sin nombre',
      profile,
      check: checkRequirements(v, profile, now),
      fit,
      tests: rt,
      done: rt.filter((t) => t.response || t.invitation.status === 'completada').length,
      total: rt.length,
      created_at: a.created_at,
    }
  })
}
