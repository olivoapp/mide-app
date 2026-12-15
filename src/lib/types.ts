import type { Profile } from './profile'
import type { AppStatus, VacancyStatus } from './recruit'

/** Tipos de prueba. */
export type Kind = 'seleccion' | 'desempeno' | 'conocimiento' | 'encuesta'

export const KIND_LABEL: Record<Kind, string> = {
  seleccion: 'Selección de personal',
  desempeno: 'Evaluación de desempeño',
  conocimiento: 'Examen de conocimientos',
  encuesta: 'Encuesta interna',
}

export const KIND_HINT: Record<Kind, string> = {
  seleccion: 'Para postulantes: personalidad, razonamiento y conocimientos.',
  desempeno: 'El jefe, los compañeros o la misma persona califican a un empleado.',
  conocimiento: 'Preguntas con respuesta correcta: capacitaciones, procesos, productos.',
  encuesta: 'Clima laboral, satisfacción u opiniones. Puede ser anónima.',
}

/** single: una opción · multi: varias · likert: escala 1 a 5 · text: respuesta libre. */
export type QType = 'single' | 'multi' | 'likert' | 'text'

export const QTYPE_LABEL: Record<QType, string> = {
  single: 'Una opción',
  multi: 'Varias opciones',
  likert: 'Escala del 1 al 5',
  text: 'Respuesta escrita',
}

export interface Option {
  id: string
  text: string
  correct?: boolean
}

export interface Question {
  id: string
  type: QType
  text: string
  required?: boolean
  options?: Option[]
  /** Puntos de la pregunta (opciones con respuesta correcta). Por defecto 1. */
  points?: number
  /** Escala: qué mide (por ejemplo "Responsabilidad"). */
  dimension?: string
  /** Escala: pregunta al revés (estar de acuerdo baja el puntaje). */
  reverse?: boolean
}

export interface TestSettings {
  intro?: string
  /** Minutos para responder (vacío = sin límite). */
  timeLimitMin?: number | null
  /** Nota mínima para aprobar, de 0 a 100. */
  passScore?: number | null
  anonymous?: boolean
  shuffle?: boolean
  askEmail?: boolean
  /** Mostrar el puntaje a la persona al terminar. */
  showScore?: boolean
  /** Textos de la escala 1 a 5. */
  scaleLabels?: string[]
  /** Correo que recibe el aviso cuando alguien termina (opcional). */
  notifyEmail?: string
}

export interface Test {
  id: string
  org_id: string
  kind: Kind
  title: string
  description: string
  questions: Question[]
  settings: TestSettings
  archived: boolean
  created_at: string
  updated_at: string
}

export type InvitationStatus = 'pendiente' | 'en_curso' | 'completada' | 'cerrada'

export interface Invitation {
  id: string
  org_id: string
  test_id: string
  token: string
  multi: boolean
  application_id?: string | null
  person_name: string
  person_email: string | null
  person_phone: string | null
  grp: string
  evaluated_name: string
  relation: string
  status: InvitationStatus
  expires_at: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export interface DimensionScore {
  avg: number
  pct: number
  n: number
}

export interface Score {
  points: number
  maxPoints: number
  percent: number | null
  dimensions: Record<string, DimensionScore>
  overall: number | null
  passed: boolean | null
}

export type AnswerValue = string | string[] | number

export interface ResponseRow {
  id: string
  org_id: string
  test_id: string
  invitation_id: string
  respondent_name: string
  respondent_email: string | null
  grp: string
  evaluated_name: string
  relation: string
  answers: Record<string, AnswerValue>
  score: Score
  started_at: string | null
  duration_sec: number | null
  late: boolean
  created_at: string
}

export interface Org {
  id: string
  name: string
  slug: string
  contact_email?: string | null
  /** false: empresa nueva esperando la aprobación del dueño de TALENT ASSESS. */
  approved?: boolean
}

export interface Member {
  org_id: string
  user_id: string
  role: import('./roles').Role
  display_name: string
  email: string | null
  /** Acceso a nómina (el administrador siempre lo tiene). */
  payroll?: boolean
  /** false: pidió entrar con el código y espera aprobación. */
  approved?: boolean
  joined_at: string
}

export const DEFAULT_SCALE = [
  'Totalmente en desacuerdo',
  'En desacuerdo',
  'Ni de acuerdo ni en desacuerdo',
  'De acuerdo',
  'Totalmente de acuerdo',
]

export const PERFORMANCE_SCALE = ['Muy por debajo', 'Por debajo', 'Cumple', 'Supera', 'Excepcional']

/** Lo que ve quien responde (sin respuestas correctas). */
export interface PublicTest {
  status: InvitationStatus | 'no_existe' | 'vencida'
  org?: string
  multi?: boolean
  person_name?: string
  evaluated_name?: string
  relation?: string
  started_at?: string | null
  now?: string
  test?: {
    title: string
    kind: Kind
    description: string
    settings: TestSettings
    questions: Question[]
  }
}

// ---------- Reclutamiento ----------


export interface Vacancy {
  id: string
  org_id: string
  title: string
  area: string
  location: string
  modality: string
  contract: string
  salary: string
  description: string
  functions: string
  education: string
  education_level: string
  experience_years: number
  competencies: string[]
  skills: string[]
  extra: string
  battery: string[]
  /** Pesos del ranking de ajuste (ver lib/fit.ts). */
  weights: Partial<Record<'experiencia' | 'estudios' | 'conocimientos' | 'pruebas', number>>
  eval_days: number
  status: VacancyStatus
  closes_at: string | null
  created_at: string
  updated_at: string
}

export interface Candidate {
  id: string
  org_id: string
  email: string
  full_name: string
  phone: string
  profile: Profile
  cv_path: string | null
  consent_at: string | null
  consent_version: string | null
  created_at: string
  updated_at: string
}

export interface Application {
  id: string
  org_id: string
  vacancy_id: string
  candidate_id: string
  portal_token: string
  status: AppStatus
  profile: Profile
  cv_path: string | null
  notes: string
  rating: number | null
  created_at: string
  updated_at: string
}

export interface AppEvent {
  id: number
  application_id: string
  kind: string
  detail: string
  actor: string | null
  created_at: string
}

export type PublicJob = Pick<
  Vacancy,
  'id' | 'title' | 'area' | 'location' | 'modality' | 'contract' | 'salary' | 'description' | 'functions' | 'education' | 'education_level' | 'experience_years' | 'competencies' | 'skills' | 'extra' | 'closes_at' | 'created_at'
> & { evaluations: number }

export interface PortalData {
  status: 'ok' | 'no_existe'
  org?: string
  slug?: string
  org_id?: string
  contact?: string | null
  vacancy?: { id: string; title: string }
  stage?: string
  applied_at?: string
  profile?: Profile
  has_cv?: boolean
  tests?: { token: string; title: string; status: string; expires_at: string | null; minutes: number | null; questions: number }[]
}
