import { isGraded } from './fit'
import type { Test } from './types'

/** Roles del equipo. Se hacen cumplir en la base de datos (RLS); aquí solo se adapta la pantalla. */
export type Role = 'admin' | 'psicologo' | 'reclutador' | 'jefe'

export const ROLES: Record<Role, { label: string; desc: string; tone: 'blue' | 'green' | 'amber' | 'gray' }> = {
  admin: { label: 'Administrador', desc: 'Todo, incluido el equipo, los roles y los datos de la empresa.', tone: 'blue' },
  psicologo: { label: 'Psicólogo', desc: 'Todo menos el equipo. Ve los resultados de personalidad.', tone: 'green' },
  reclutador: { label: 'Reclutador', desc: 'Vacantes, candidatos, pruebas y resultados, menos los de personalidad.', tone: 'amber' },
  jefe: { label: 'Jefe de área', desc: 'Solo mira candidatos y pruebas con nota; califica con estrellas y anota. No edita.', tone: 'gray' },
}
export const ROLE_ORDER: Role[] = ['admin', 'psicologo', 'reclutador', 'jefe']

export const roleLabel = (r: string) => ROLES[r as Role]?.label ?? r
export const canEdit = (r: string) => r === 'admin' || r === 'psicologo' || r === 'reclutador'
export const isPersonality = (t: Pick<Test, 'kind' | 'questions'>) => t.kind === 'seleccion' && !isGraded(t)

/** Igual que mide_can_see_results en la base de datos. */
export function canSeeResults(r: string, t: Pick<Test, 'kind' | 'questions'>): boolean {
  if (r === 'admin' || r === 'psicologo') return true
  if (r === 'reclutador') return !isPersonality(t)
  if (r === 'jefe') return isGraded(t)
  return false
}

export function hiddenResultsText(r: string): string {
  return r === 'jefe'
    ? 'Como jefe de área ves solo los resultados de pruebas con respuestas correctas.'
    : 'Los resultados de personalidad solo los ven psicólogos y administradores.'
}

/** Nómina: el administrador siempre; los demás solo si él les dio acceso. */
export const canPayroll = (m: { role: string; payroll?: boolean }) => m.role === 'admin' || !!m.payroll
