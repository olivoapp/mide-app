import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import type { AnswerValue, Invitation, Member, Org, PublicTest, ResponseRow, Test } from '../lib/types'
import { supabase } from './client'

const sb = () => supabase()

function ok<R extends { data: unknown; error: unknown }>(r: R): NonNullable<R['data']> {
  if (r.error) throw r.error
  return r.data as NonNullable<R['data']>
}

// ---------- Sesión ----------

export async function getSession(): Promise<Session | null> {
  return (await sb().auth.getSession()).data.session
}

export function onAuthChange(cb: (s: Session | null) => void): () => void {
  const { data } = sb().auth.onAuthStateChange((_e, s) => cb(s))
  return () => data.subscription.unsubscribe()
}

export async function signIn(email: string, password: string) {
  ok(await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password }))
}

export async function signUp(email: string, password: string, name: string) {
  const r = ok(await sb().auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { name: name.trim() } } }))
  if (!r.session) throw new Error('Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego entra con tu contraseña.')
}

export async function signOut() {
  await sb().auth.signOut()
}

export async function changePassword(password: string) {
  ok(await sb().auth.updateUser({ password }))
}

// ---------- Empresa y equipo ----------

export interface Membership {
  org: Org
  role: Member['role']
  display_name: string
}

export async function myMemberships(userId: string): Promise<Membership[]> {
  const rows = ok(
    await sb()
      .from('mide_members')
      .select('role, display_name, mide_orgs(id, name, invite_code)')
      .eq('user_id', userId)
      .order('joined_at'),
  ) as unknown as { role: Member['role']; display_name: string; mide_orgs: Org }[]
  return rows.filter((r) => r.mide_orgs).map((r) => ({ org: r.mide_orgs, role: r.role, display_name: r.display_name }))
}

export async function createOrg(name: string, displayName: string): Promise<string> {
  return ok(await sb().rpc('mide_create_org', { p_name: name, p_display: displayName })) as string
}

export async function joinOrg(code: string, displayName: string): Promise<string> {
  return ok(await sb().rpc('mide_join_org', { p_code: code, p_display: displayName })) as string
}

export async function newInviteCode(orgId: string): Promise<string> {
  return ok(await sb().rpc('mide_new_invite_code', { p_org: orgId })) as string
}

export async function renameOrg(orgId: string, name: string) {
  ok(await sb().from('mide_orgs').update({ name: name.trim() }).eq('id', orgId))
}

export async function listMembers(orgId: string): Promise<Member[]> {
  return ok(await sb().from('mide_members').select('*').eq('org_id', orgId).order('joined_at')) as Member[]
}

export async function setMemberRole(orgId: string, userId: string, role: Member['role']) {
  ok(await sb().from('mide_members').update({ role }).eq('org_id', orgId).eq('user_id', userId))
}

export async function setDisplayName(orgId: string, userId: string, display_name: string) {
  ok(await sb().from('mide_members').update({ display_name: display_name.trim() }).eq('org_id', orgId).eq('user_id', userId))
}

export async function removeMember(orgId: string, userId: string) {
  ok(await sb().from('mide_members').delete().eq('org_id', orgId).eq('user_id', userId))
}

// ---------- Pruebas ----------

export async function listTests(orgId: string): Promise<Test[]> {
  return ok(await sb().from('mide_tests').select('*').eq('org_id', orgId).order('created_at', { ascending: false })) as Test[]
}

export async function getTest(id: string): Promise<Test | null> {
  return ok(await sb().from('mide_tests').select('*').eq('id', id).maybeSingle()) as Test | null
}

export type TestDraft = Pick<Test, 'kind' | 'title' | 'description' | 'questions' | 'settings'>

export async function createTest(orgId: string, draft: TestDraft): Promise<Test> {
  return ok(await sb().from('mide_tests').insert({ ...draft, org_id: orgId }).select().single()) as Test
}

export async function updateTest(id: string, patch: Partial<TestDraft & { archived: boolean }>): Promise<Test> {
  return ok(await sb().from('mide_tests').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select().single()) as Test
}

export async function deleteTest(id: string) {
  ok(await sb().from('mide_tests').delete().eq('id', id))
}

export async function rescore(testId: string): Promise<number> {
  return ok(await sb().rpc('mide_rescore', { p_test: testId })) as number
}

// ---------- Envíos ----------

export async function listInvitations(orgId: string, testId?: string): Promise<Invitation[]> {
  let q = sb().from('mide_invitations').select('*').eq('org_id', orgId)
  if (testId) q = q.eq('test_id', testId)
  return ok(await q.order('created_at', { ascending: false }).limit(2000)) as Invitation[]
}

export type InvitationDraft = Pick<Invitation, 'test_id' | 'multi' | 'person_name' | 'grp' | 'evaluated_name' | 'relation'> & {
  person_email?: string | null
  person_phone?: string | null
  expires_at?: string | null
}

export async function createInvitations(orgId: string, drafts: InvitationDraft[]): Promise<Invitation[]> {
  if (!drafts.length) return []
  return ok(await sb().from('mide_invitations').insert(drafts.map((d) => ({ ...d, org_id: orgId }))).select()) as Invitation[]
}

export async function closeInvitation(id: string) {
  ok(await sb().from('mide_invitations').update({ status: 'cerrada' }).eq('id', id))
}

export async function reopenInvitation(id: string) {
  ok(await sb().from('mide_invitations').update({ status: 'pendiente' }).eq('id', id))
}

export async function deleteInvitation(id: string) {
  ok(await sb().from('mide_invitations').delete().eq('id', id))
}

// ---------- Respuestas ----------

export async function listResponses(orgId: string, testId?: string): Promise<ResponseRow[]> {
  let q = sb().from('mide_responses').select('*').eq('org_id', orgId)
  if (testId) q = q.eq('test_id', testId)
  return ok(await q.order('created_at', { ascending: false }).limit(5000)) as ResponseRow[]
}

export async function getResponse(id: string): Promise<ResponseRow | null> {
  return ok(await sb().from('mide_responses').select('*').eq('id', id).maybeSingle()) as ResponseRow | null
}

export async function deleteResponse(id: string) {
  ok(await sb().from('mide_responses').delete().eq('id', id))
}

/** Avisa cuando alguien termina una prueba (mientras la app está abierta). */
export function watchResponses(orgId: string, cb: (r: ResponseRow) => void): () => void {
  const ch: RealtimeChannel = sb()
    .channel(`mide-resp-${orgId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mide_responses', filter: `org_id=eq.${orgId}` }, (p) =>
      cb(p.new as ResponseRow),
    )
    .subscribe()
  return () => void sb().removeChannel(ch)
}

// ---------- Responder (sin cuenta) ----------

export async function openInvitation(token: string): Promise<PublicTest> {
  return ok(await sb().rpc('mide_open', { p_token: token })) as PublicTest
}

export async function startInvitation(token: string): Promise<string> {
  return ok(await sb().rpc('mide_start', { p_token: token })) as string
}

export async function submitInvitation(
  token: string,
  answers: Record<string, AnswerValue>,
  extra: { name?: string; email?: string; started?: string } = {},
): Promise<{ ok: boolean; score: number | null }> {
  return ok(
    await sb().rpc('mide_submit', {
      p_token: token,
      p_answers: answers,
      p_name: extra.name ?? null,
      p_email: extra.email ?? null,
      p_started: extra.started ?? null,
    }),
  ) as { ok: boolean; score: number | null }
}
