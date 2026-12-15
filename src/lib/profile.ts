/** Hoja de vida del candidato (se guarda como JSON en la base de datos). */

export const EDUCATION_LEVELS = [
  'Primaria',
  'Bachillerato',
  'Técnico',
  'Tecnólogo',
  'Tercer nivel (grado)',
  'Cuarto nivel (maestría o especialidad)',
  'Doctorado',
] as const

export const EDUCATION_STATUS = ['Graduado', 'En curso', 'Incompleto'] as const

export interface Education {
  id: string
  level: string
  title: string
  institution: string
  status: string
  year: string
}

export interface Experience {
  id: string
  position: string
  company: string
  /** "2023-04" */
  start: string
  end: string
  current: boolean
  description: string
}

export interface Course {
  id: string
  name: string
  institution: string
  year: string
  hours: string
}

export interface Profile {
  full_name: string
  email: string
  phone: string
  id_number: string
  city: string
  birth_date: string
  linkedin: string
  summary: string
  education: Education[]
  experience: Experience[]
  courses: Course[]
  skills: string[]
  languages: string[]
  salary_expectation: string
  availability: string
  consent?: boolean
  consent_version?: string
}

export function blankProfile(): Profile {
  return {
    full_name: '', email: '', phone: '', id_number: '', city: '', birth_date: '', linkedin: '', summary: '',
    education: [], experience: [], courses: [], skills: [], languages: [], salary_expectation: '', availability: '',
  }
}

/** Completa con valores vacíos lo que falte (perfiles viejos o incompletos). */
export function normalizeProfile(p: Partial<Profile> | null | undefined): Profile {
  const b = blankProfile()
  const x = { ...b, ...(p ?? {}) }
  return {
    ...x,
    education: Array.isArray(x.education) ? x.education : [],
    experience: Array.isArray(x.experience) ? x.experience : [],
    courses: Array.isArray(x.courses) ? x.courses : [],
    skills: Array.isArray(x.skills) ? x.skills : [],
    languages: Array.isArray(x.languages) ? x.languages : [],
  }
}

/** Valida la cédula ecuatoriana (10 dígitos, provincia y dígito verificador). */
export function isCedula(raw: string): boolean {
  const c = raw.replace(/\D/g, '')
  if (c.length !== 10) return false
  const prov = Number(c.slice(0, 2))
  if (!((prov >= 1 && prov <= 24) || prov === 30) || Number(c[2]) > 5) return false
  let sum = 0
  for (let i = 0; i < 9; i++) {
    let d = Number(c[i]) * (i % 2 === 0 ? 2 : 1)
    if (d > 9) d -= 9
    sum += d
  }
  return (10 - (sum % 10)) % 10 === Number(c[9])
}

export type Step = 'datos' | 'formacion' | 'experiencia' | 'conocimientos' | 'cv' | 'revisar'
export const STEPS: { id: Step; label: string }[] = [
  { id: 'datos', label: 'Datos personales' },
  { id: 'formacion', label: 'Formación' },
  { id: 'experiencia', label: 'Experiencia' },
  { id: 'conocimientos', label: 'Cursos y conocimientos' },
  { id: 'cv', label: 'Hoja de vida' },
  { id: 'revisar', label: 'Revisar y enviar' },
]

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** Errores de un paso del formulario. */
export function validateStep(step: Step, p: Profile): string[] {
  const e: string[] = []
  if (step === 'datos') {
    if (p.full_name.trim().split(/\s+/).length < 2) e.push('Escribe tus nombres y apellidos.')
    if (!EMAIL.test(p.email.trim())) e.push('Escribe un correo válido.')
    if (p.phone.replace(/\D/g, '').length < 7) e.push('Escribe un celular válido.')
    if (p.id_number.trim() && /^\d+$/.test(p.id_number.trim()) && p.id_number.trim().length === 10 && !isCedula(p.id_number))
      e.push('La cédula no es válida. Revísala.')
    if (!p.city.trim()) e.push('Escribe tu ciudad.')
  }
  if (step === 'formacion') {
    p.education.forEach((x, i) => {
      if (!x.level || !x.title.trim() || !x.institution.trim()) e.push(`Formación ${i + 1}: completa nivel, título e institución.`)
    })
  }
  if (step === 'experiencia') {
    p.experience.forEach((x, i) => {
      const n = `Experiencia ${i + 1}`
      if (!x.position.trim() || !x.company.trim()) e.push(`${n}: completa cargo y empresa.`)
      if (!MONTH.test(x.start)) e.push(`${n}: elige el mes de inicio.`)
      if (!x.current && !MONTH.test(x.end)) e.push(`${n}: elige el mes de salida o marca "Trabajo aquí".`)
      if (!x.current && MONTH.test(x.start) && MONTH.test(x.end) && x.end < x.start) e.push(`${n}: la salida es antes del inicio.`)
    })
  }
  return e
}

const monthIndex = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + (m - 1)
}

/** Años de experiencia (sin contar dos veces los trabajos que se cruzan). */
export function experienceYears(p: Pick<Profile, 'experience'>, now = new Date()): number {
  const nowIdx = now.getFullYear() * 12 + now.getMonth()
  const ranges = p.experience
    .filter((x) => MONTH.test(x.start) && (x.current || MONTH.test(x.end)))
    .map((x) => [monthIndex(x.start), Math.min(x.current ? nowIdx : monthIndex(x.end), nowIdx)] as [number, number])
    .filter(([a, b]) => b >= a)
    .sort((a, b) => a[0] - b[0])
  let months = 0
  let cur: [number, number] | null = null
  for (const r of ranges) {
    if (cur && r[0] <= cur[1] + 1) cur[1] = Math.max(cur[1], r[1])
    else {
      if (cur) months += cur[1] - cur[0] + 1
      cur = [...r]
    }
  }
  if (cur) months += cur[1] - cur[0] + 1
  return Math.round((months / 12) * 10) / 10
}

/** Nivel de estudio más alto (índice en EDUCATION_LEVELS; En curso cuenta como el nivel anterior). -1 si no hay. */
export function educationRank(p: Pick<Profile, 'education'>): number {
  let best = -1
  for (const x of p.education) {
    const i = EDUCATION_LEVELS.indexOf(x.level as (typeof EDUCATION_LEVELS)[number])
    if (i < 0) continue
    best = Math.max(best, x.status === 'Graduado' ? i : i - 1)
  }
  return best
}

export function highestEducation(p: Pick<Profile, 'education'>): string {
  let best: Education | null = null
  let bi = -1
  for (const x of p.education) {
    const i = EDUCATION_LEVELS.indexOf(x.level as (typeof EDUCATION_LEVELS)[number])
    if (i > bi) {
      bi = i
      best = x
    }
  }
  return best ? `${best.title || best.level}${best.status !== 'Graduado' ? ` (${best.status.toLowerCase()})` : ''}` : 'Sin registrar'
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Busca cada habilidad pedida en todo el CV del candidato (sin tildes ni mayúsculas). */
export function matchedSkills(required: string[], p: Profile): { found: string[]; missing: string[] } {
  const hay = norm(
    [
      p.summary,
      ...p.skills,
      ...p.languages,
      ...p.courses.map((c) => c.name),
      ...p.experience.map((x) => `${x.position} ${x.description}`),
      ...p.education.map((x) => x.title),
    ].join(' | '),
  )
  const found: string[] = []
  const missing: string[] = []
  for (const r of required) (r.trim() && hay.includes(norm(r)) ? found : missing).push(r)
  return { found, missing }
}

/** Separa una lista escrita con comas o saltos de línea. */
export function splitList(s: string): string[] {
  return [...new Set(s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean))]
}
