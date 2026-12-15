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
  invite_code: string
}

export interface Member {
  org_id: string
  user_id: string
  role: 'admin' | 'miembro'
  display_name: string
  email: string | null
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
