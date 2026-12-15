import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import type { AnswerValue, AppEvent, Application, Candidate, Invitation, Member, Org, PortalData, PublicJob, PublicTest, ResponseRow, Test, Vacancy } from '../lib/types'
import type { Employee, PayrollInput, PayrollLine, PayrollTotals } from '../lib/payroll'
import type { Profile } from '../lib/profile'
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
  payroll: boolean
  /** false: entró con el código y espera que el administrador lo apruebe. */
  approved: boolean
}

/** Puede usar la empresa: su entrada está aprobada y la empresa también. */
export const isActive = (m: Membership) => m.approved && m.org.approved !== false

export async function myMemberships(userId: string): Promise<Membership[]> {
  const q = (cols: string, orgCols: string) =>
    sb().from('mide_members').select(`role, display_name, ${cols}mide_orgs(id, name, slug, contact_email${orgCols})`).eq('user_id', userId).order('joined_at')
  // Si todavía no se corrió el SQL nuevo, la app sigue funcionando con lo que haya.
  const missing = (r: { error: unknown }) => !!r.error && (r.error as { code?: string }).code === '42703'
  let r = await q('payroll, approved, ', ', approved')
  if (missing(r)) r = await q('payroll, ', '')
  if (missing(r)) r = await q('', '')
  const rows = ok(r) as unknown as { role: Member['role']; display_name: string; payroll?: boolean | null; approved?: boolean | null; mide_orgs: Org }[]
  return rows
    .filter((r) => r.mide_orgs)
    .map((r) => ({ org: r.mide_orgs, role: r.role, display_name: r.display_name, payroll: !!r.payroll, approved: r.approved !== false }))
}

export async function createOrg(name: string, displayName: string): Promise<string> {
  return ok(await sb().rpc('mide_create_org', { p_name: name, p_display: displayName })) as string
}

export async function joinOrg(code: string, displayName: string): Promise<string> {
  return ok(await sb().rpc('mide_join_org', { p_code: code, p_display: displayName })) as string
}

export async function getInviteCode(orgId: string): Promise<string> {
  return ok(await sb().rpc('mide_invite_code', { p_org: orgId })) as string
}

export async function newInviteCode(orgId: string): Promise<string> {
  return ok(await sb().rpc('mide_new_invite_code', { p_org: orgId })) as string
}

export async function updateOrg(orgId: string, name: string, contactEmail: string) {
  ok(await sb().from('mide_orgs').update({ name: name.trim(), contact_email: contactEmail.trim() || null }).eq('id', orgId))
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

export async function setMemberApproved(orgId: string, userId: string) {
  ok(await sb().from('mide_members').update({ approved: true }).eq('org_id', orgId).eq('user_id', userId))
}

export async function amOwner(): Promise<boolean> {
  const r = await sb().rpc('mide_is_owner')
  return r.error ? false : !!r.data
}

export interface PendingOrg {
  id: string
  name: string
  created_at: string
  admin_name: string | null
  admin_email: string | null
}

export async function pendingOrgs(): Promise<PendingOrg[]> {
  return ok(await sb().rpc('mide_pending_orgs')) as PendingOrg[]
}

export async function reviewOrg(orgId: string, approve: boolean) {
  ok(await sb().rpc('mide_review_org', { p_org: orgId, p_ok: approve }))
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

// ---------- Vacantes ----------

export async function listVacancies(orgId: string): Promise<Vacancy[]> {
  return ok(await sb().from('mide_vacancies').select('*').eq('org_id', orgId).order('created_at', { ascending: false })) as Vacancy[]
}

export async function getVacancy(id: string): Promise<Vacancy | null> {
  return ok(await sb().from('mide_vacancies').select('*').eq('id', id).maybeSingle()) as Vacancy | null
}

export type VacancyDraft = Omit<Vacancy, 'id' | 'org_id' | 'created_at' | 'updated_at'>

export async function createVacancy(orgId: string, draft: VacancyDraft): Promise<Vacancy> {
  return ok(await sb().from('mide_vacancies').insert({ ...draft, org_id: orgId }).select().single()) as Vacancy
}

export async function updateVacancy(id: string, patch: Partial<VacancyDraft>): Promise<Vacancy> {
  return ok(await sb().from('mide_vacancies').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select().single()) as Vacancy
}

export async function deleteVacancy(id: string) {
  ok(await sb().from('mide_vacancies').delete().eq('id', id))
}

// ---------- Postulaciones y candidatos ----------

export async function listApplications(orgId: string, filter: { vacancyId?: string; candidateId?: string } = {}): Promise<Application[]> {
  let q = sb().from('mide_applications').select('*').eq('org_id', orgId)
  if (filter.vacancyId) q = q.eq('vacancy_id', filter.vacancyId)
  if (filter.candidateId) q = q.eq('candidate_id', filter.candidateId)
  return ok(await q.order('created_at', { ascending: false }).limit(5000)) as Application[]
}

export async function getApplication(id: string): Promise<Application | null> {
  return ok(await sb().from('mide_applications').select('*').eq('id', id).maybeSingle()) as Application | null
}

export async function updateApplication(id: string, patch: Partial<Pick<Application, 'status' | 'notes' | 'rating'>>): Promise<void> {
  ok(await sb().from('mide_applications').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id))
}

export async function deleteApplication(id: string) {
  ok(await sb().from('mide_applications').delete().eq('id', id))
}

export async function listEvents(applicationId: string): Promise<AppEvent[]> {
  return ok(await sb().from('mide_app_events').select('*').eq('application_id', applicationId).order('id', { ascending: false })) as AppEvent[]
}

export async function addNote(orgId: string, applicationId: string, userId: string, text: string) {
  ok(await sb().from('mide_app_events').insert({ org_id: orgId, application_id: applicationId, kind: 'nota', detail: text.trim(), actor: userId }))
}

export async function listCandidates(orgId: string): Promise<Candidate[]> {
  return ok(await sb().from('mide_candidates').select('*').eq('org_id', orgId).order('updated_at', { ascending: false }).limit(5000)) as Candidate[]
}

export async function getCandidate(id: string): Promise<Candidate | null> {
  return ok(await sb().from('mide_candidates').select('*').eq('id', id).maybeSingle()) as Candidate | null
}

export async function deleteCandidate(c: Pick<Candidate, 'id' | 'cv_path'>) {
  ok(await sb().from('mide_candidates').delete().eq('id', c.id))
  if (c.cv_path) await sb().storage.from(CV_BUCKET).remove([c.cv_path])
}

/** Invitaciones (pruebas) de varias postulaciones. */
export async function listAppInvitations(orgId: string, applicationIds?: string[]): Promise<Invitation[]> {
  let q = sb().from('mide_invitations').select('*').eq('org_id', orgId).not('application_id', 'is', null)
  if (applicationIds) q = q.in('application_id', applicationIds.length ? applicationIds : ['00000000-0000-0000-0000-000000000000'])
  return ok(await q.limit(10000)) as Invitation[]
}

export async function listResponsesFor(orgId: string, invitationIds: string[]): Promise<ResponseRow[]> {
  if (!invitationIds.length) return []
  const out: ResponseRow[] = []
  for (let i = 0; i < invitationIds.length; i += 200)
    out.push(...((ok(await sb().from('mide_responses').select('*').eq('org_id', orgId).in('invitation_id', invitationIds.slice(i, i + 200)))) as ResponseRow[]))
  return out
}

// ---------- Hojas de vida (archivos) ----------

export const CV_BUCKET = 'mide-cv'

/** Sube el CV del candidato a la carpeta de la empresa. Devuelve la ruta. */
export async function uploadCv(orgId: string, file: File): Promise<string> {
  const ext = (file.name.split('.').pop() ?? 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf'
  const path = `${orgId}/${typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`}.${ext}`
  ok(await sb().storage.from(CV_BUCKET).upload(path, file, { contentType: file.type || 'application/pdf', upsert: false }))
  return path
}

/** Link temporal (10 minutos) para abrir un CV. */
export async function cvUrl(path: string): Promise<string> {
  const r = ok(await sb().storage.from(CV_BUCKET).createSignedUrl(path, 600))
  return r.signedUrl
}

// ---------- Portal de empleos y del candidato (sin cuenta) ----------

export async function getJobs(slug: string): Promise<{ status: string; org?: string; slug?: string; jobs?: PublicJob[] }> {
  return ok(await sb().rpc('mide_jobs', { p_slug: slug })) as { status: string; org?: string; slug?: string; jobs?: PublicJob[] }
}

export async function getJob(id: string): Promise<{ status: string; org?: string; slug?: string; org_id?: string; contact?: string | null; job?: PublicJob }> {
  return ok(await sb().rpc('mide_job', { p_id: id })) as { status: string; org?: string; slug?: string; org_id?: string; contact?: string | null; job?: PublicJob }
}

export async function apply(vacancyId: string, profile: Profile, cvPath: string | null): Promise<{ portal: string; new: boolean; evaluations: number }> {
  return ok(await sb().rpc('mide_apply', { p_vacancy: vacancyId, p_profile: profile, p_cv_path: cvPath })) as { portal: string; new: boolean; evaluations: number }
}

export async function getPortal(token: string): Promise<PortalData> {
  return ok(await sb().rpc('mide_portal', { p_token: token })) as PortalData
}

export async function updatePortal(token: string, profile: Profile, cvPath: string | null) {
  ok(await sb().rpc('mide_portal_update', { p_token: token, p_profile: profile, p_cv_path: cvPath }))
}

export async function deletePortal(token: string) {
  ok(await sb().rpc('mide_portal_delete', { p_token: token }))
}

// ---------- Nómina ----------

export async function setMemberPayroll(orgId: string, userId: string, payroll: boolean) {
  ok(await sb().from('mide_members').update({ payroll }).eq('org_id', orgId).eq('user_id', userId))
}

export type EmployeeDraft = Omit<Employee, 'id' | 'org_id' | 'created_at' | 'updated_at'>

const toEmployee = (r: Employee): Employee => ({ ...r, salary: Number(r.salary) })

export async function listEmployees(orgId: string): Promise<Employee[]> {
  return (ok(await sb().from('mide_employees').select('*').eq('org_id', orgId).order('full_name')) as Employee[]).map(toEmployee)
}

export async function saveEmployee(orgId: string, id: string | null, d: EmployeeDraft): Promise<Employee> {
  const row = { ...d, end_date: d.end_date || null, updated_at: new Date().toISOString() }
  const q = id
    ? sb().from('mide_employees').update(row).eq('id', id).select().single()
    : sb().from('mide_employees').insert({ ...row, org_id: orgId }).select().single()
  return toEmployee(ok(await q) as Employee)
}

export async function deleteEmployee(id: string) {
  ok(await sb().from('mide_employees').delete().eq('id', id))
}

export interface PayrollRun {
  id: string
  org_id: string
  period: string
  status: 'borrador' | 'cerrado'
  inputs: Record<string, PayrollInput>
  lines: PayrollLine[]
  totals: Partial<PayrollTotals>
  created_at: string
  updated_at: string
}

export async function listRuns(orgId: string): Promise<PayrollRun[]> {
  return ok(await sb().from('mide_payroll_runs').select('*').eq('org_id', orgId).order('period', { ascending: false })) as PayrollRun[]
}

export async function getRun(orgId: string, period: string): Promise<PayrollRun | null> {
  return ok(await sb().from('mide_payroll_runs').select('*').eq('org_id', orgId).eq('period', period).maybeSingle()) as PayrollRun | null
}

export async function saveRun(orgId: string, period: string, patch: Pick<PayrollRun, 'inputs' | 'lines' | 'totals'> & { status?: PayrollRun['status'] }): Promise<PayrollRun> {
  return ok(
    await sb()
      .from('mide_payroll_runs')
      .upsert({ org_id: orgId, period, ...patch }, { onConflict: 'org_id,period' })
      .select()
      .single(),
  ) as PayrollRun
}

export async function setRunStatus(id: string, status: PayrollRun['status']): Promise<PayrollRun> {
  return ok(await sb().from('mide_payroll_runs').update({ status }).eq('id', id).select().single()) as PayrollRun
}

export async function deleteRun(id: string) {
  ok(await sb().from('mide_payroll_runs').delete().eq('id', id))
}
