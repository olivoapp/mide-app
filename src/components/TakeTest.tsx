import { useEffect, useMemo, useRef, useState } from 'react'
import { missingAnswers, shuffled } from '../lib/questions'
import { DEFAULT_SCALE, type AnswerValue, type PublicTest, type Question } from '../lib/types'
import { Button, Card, ErrorBox, Input, Logo, TextArea } from './ui'

const PAGE = 10

export interface TakeProps {
  data: Required<Pick<PublicTest, 'test'>> & PublicTest
  /** Clave para guardar el avance en este navegador (y semilla para mezclar). */
  storageKey: string
  preview?: boolean
  /** Botón para volver (por ejemplo, al portal del candidato). */
  backHref?: string
  onStart: () => Promise<string | null>
  onSubmit: (answers: Record<string, AnswerValue>, extra: { name?: string; email?: string; started?: string }) => Promise<{ score: number | null }>
}

interface Saved {
  answers: Record<string, AnswerValue>
  started?: string
  name?: string
  email?: string
  page?: number
}

function load(key: string): Saved {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as Saved
  } catch {
    return { answers: {} }
  }
}

export default function TakeTest({ data, storageKey, preview, backHref, onStart, onSubmit }: TakeProps) {
  const t = data.test
  const s = t.settings
  const anon = !!s.anonymous
  const [saved, setSaved] = useState<Saved>(() => (preview ? { answers: {} } : load(storageKey)))
  const [stage, setStage] = useState<'intro' | 'questions' | 'done'>(() => (saved.started && !preview ? 'questions' : 'intro'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [score, setScore] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const submitting = useRef(false)

  const questions: Question[] = useMemo(() => (s.shuffle ? shuffled(t.questions, storageKey) : t.questions), [t.questions, s.shuffle, storageKey])
  const pages = Math.max(1, Math.ceil(questions.length / PAGE))
  const page = Math.min(saved.page ?? 0, pages - 1)
  const pageQs = questions.slice(page * PAGE, page * PAGE + PAGE)
  const answered = questions.filter((q) => saved.answers[q.id] != null && saved.answers[q.id] !== '' && !(Array.isArray(saved.answers[q.id]) && (saved.answers[q.id] as string[]).length === 0)).length

  // Guardar el avance en el teléfono (si se cierra el navegador, sigue donde iba).
  useEffect(() => {
    if (!preview && stage !== 'done') localStorage.setItem(storageKey, JSON.stringify(saved))
  }, [saved, storageKey, preview, stage])

  // Reloj.
  const limitMs = s.timeLimitMin ? s.timeLimitMin * 60_000 : null
  const startedMs = saved.started ? Date.parse(saved.started) : null
  // Diferencia entre el reloj del servidor y el del teléfono.
  const [skew] = useState(() => (data.now ? Date.parse(data.now) - Date.now() : 0))
  const left = limitMs && startedMs ? Math.max(0, startedMs + limitMs - (now + skew)) : null
  useEffect(() => {
    if (stage !== 'questions' || !limitMs) return
    const iv = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [stage, limitMs])

  const set = (patch: Partial<Saved>) => setSaved((x) => ({ ...x, ...patch }))
  const answer = (id: string, v: AnswerValue) => setSaved((x) => ({ ...x, answers: { ...x.answers, [id]: v } }))

  async function start() {
    setError('')
    if (data.multi && !anon && !saved.name?.trim()) return setError('Escribe tu nombre completo.')
    if (data.multi && s.askEmail && !anon && !/^\S+@\S+\.\S+$/.test(saved.email ?? '')) return setError('Escribe un correo válido.')
    setBusy(true)
    try {
      const started = (await onStart()) ?? new Date().toISOString()
      set({ started: saved.started ?? started })
      setStage('questions')
      window.scrollTo(0, 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function submit(force = false) {
    if (submitting.current) return
    setError('')
    const missing = missingAnswers(questions, saved.answers)
    if (missing.length && !force) {
      const first = missing[0]
      set({ page: Math.floor(first / PAGE) })
      setError(`Te faltan ${missing.length} ${missing.length === 1 ? 'pregunta obligatoria' : 'preguntas obligatorias'} (la primera es la ${first + 1}).`)
      setTimeout(() => document.getElementById(`q-${questions[first].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
      return
    }
    submitting.current = true
    setBusy(true)
    try {
      // Si se acabó el tiempo, se envía lo que haya: las vacías cuentan como no respondidas.
      const answers = force
        ? Object.fromEntries(questions.map((q) => [q.id, saved.answers[q.id] ?? (q.type === 'multi' ? [] : '')]))
        : saved.answers
      const r = await onSubmit(answers, { name: saved.name, email: saved.email, started: saved.started })
      setScore(r.score)
      if (!preview) localStorage.removeItem(storageKey)
      setStage('done')
      window.scrollTo(0, 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      submitting.current = false
    } finally {
      setBusy(false)
    }
  }

  // Tiempo agotado: enviar solo.
  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  })
  useEffect(() => {
    if (stage !== 'questions' || !limitMs || !startedMs) return
    const id = setTimeout(() => void submitRef.current(true), Math.max(0, startedMs + limitMs - (Date.now() + skew)))
    return () => clearTimeout(id)
  }, [stage, limitMs, startedMs, skew])

  const header = (
    <div className="mb-6 flex items-center gap-3">
      <Logo className="size-9" />
      <div className="min-w-0">
        <div className="truncate text-sm text-black/50">{data.org}</div>
        <div className="truncate font-bold">{t.title}</div>
      </div>
    </div>
  )

  if (stage === 'done')
    return (
      <Shell>
        {header}
        <Card className="py-10 text-center">
          <div className="text-5xl">✅</div>
          <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight">¡Listo, gracias!</h1>
          <p className="mx-auto mt-2 max-w-sm text-black/60">
            {preview ? 'Así termina. En la vista previa no se guarda nada.' : 'Tus respuestas se enviaron. Ya puedes cerrar esta página.'}
          </p>
          {score != null && (
            <div className="mx-auto mt-6 w-fit rounded-2xl bg-brand-soft px-8 py-4">
              <div className="text-sm text-brand">Tu puntaje</div>
              <div className="text-4xl font-extrabold text-brand">{Math.round(score)}<span className="text-lg font-bold"> / 100</span></div>
            </div>
          )}
          {backHref && (
            <a href={backHref} className="mt-6 inline-block rounded-xl bg-brand px-6 py-3 font-semibold text-white">
              Volver a mi portal
            </a>
          )}
        </Card>
      </Shell>
    )

  if (stage === 'intro')
    return (
      <Shell>
        {header}
        <Card className="space-y-4">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {data.person_name ? `Hola, ${data.person_name.split(' ')[0]} 👋` : '¡Hola! 👋'}
          </h1>
          {data.evaluated_name && (
            <p className="rounded-xl bg-brand-soft p-3 text-brand">
              Vas a evaluar a <b>{data.evaluated_name}</b>
              {data.relation && /auto/i.test(data.relation) ? ' (tú mismo).' : '.'}
            </p>
          )}
          <p className="whitespace-pre-wrap text-black/70">{s.intro || 'Lee con calma cada pregunta y responde con sinceridad.'}</p>
          <ul className="space-y-1 text-sm text-black/70">
            <li>📝 {questions.length} preguntas</li>
            {s.timeLimitMin ? <li>⏱️ {s.timeLimitMin} minutos desde que empiezas. Si se acaba el tiempo, se envía lo que tengas.</li> : <li>⏱️ Sin límite de tiempo</li>}
            {anon && <li>🔒 Es anónima: no se guarda tu nombre.</li>}
            <li>💾 Tu avance se guarda en este teléfono o computadora.</li>
          </ul>
          {data.multi && !anon && (
            <div className="space-y-3">
              <Input label="Tu nombre completo" value={saved.name ?? ''} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
              {s.askEmail && <Input label="Tu correo" type="email" value={saved.email ?? ''} onChange={(e) => set({ email: e.target.value })} autoComplete="email" />}
            </div>
          )}
          <ErrorBox>{error}</ErrorBox>
          <Button className="w-full py-3 text-base" busy={busy} onClick={start}>
            Empezar
          </Button>
        </Card>
      </Shell>
    )

  const scale = s.scaleLabels?.length === 5 ? s.scaleLabels : DEFAULT_SCALE
  const mm = left != null ? Math.floor(left / 60000) : 0
  const ss = left != null ? Math.floor((left % 60000) / 1000) : 0

  return (
    <Shell>
      <div className="sticky top-0 z-20 -mx-4 mb-4 border-b border-black/5 bg-paper/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="truncate font-bold">{t.title}</span>
          {left != null && (
            <span className={`rounded-full px-3 py-1 font-bold tabular-nums ${left < 60_000 ? 'bg-red-100 text-red-700' : 'bg-white ring-1 ring-black/10'}`}>
              ⏱️ {mm}:{String(ss).padStart(2, '0')}
            </span>
          )}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/5">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
        <div className="mt-1 text-xs text-black/50">
          {answered} de {questions.length} respondidas{pages > 1 && ` · página ${page + 1} de ${pages}`}
        </div>
      </div>

      <div className="space-y-4">
        {pageQs.map((q, i) => (
          <QuestionView key={q.id} q={q} n={page * PAGE + i + 1} value={saved.answers[q.id]} onChange={(v) => answer(q.id, v)} scale={scale} />
        ))}
      </div>

      <div className="mt-6 space-y-3">
        <ErrorBox>{error}</ErrorBox>
        <div className="flex gap-3">
          {page > 0 && (
            <Button variant="secondary" className="flex-1 py-3" onClick={() => (set({ page: page - 1 }), window.scrollTo(0, 0))}>
              ← Anterior
            </Button>
          )}
          {page < pages - 1 ? (
            <Button className="flex-1 py-3" onClick={() => (set({ page: page + 1 }), setError(''), window.scrollTo(0, 0))}>
              Siguiente →
            </Button>
          ) : (
            <Button className="flex-1 py-3 text-base" busy={busy} onClick={() => submit()}>
              Enviar respuestas
            </Button>
          )}
        </div>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-2xl px-4 pt-6 pb-16">{children}</div>
}

function QuestionView({ q, n, value, onChange, scale }: { q: Question; n: number; value: AnswerValue | undefined; onChange: (v: AnswerValue) => void; scale: string[] }) {
  const required = q.required ?? true
  return (
    <Card>
      <div id={`q-${q.id}`} className="scroll-mt-32" />
      <p className="font-semibold whitespace-pre-wrap">
        <span className="text-black/40">{n}.</span> {q.text}
        {!required && <span className="ml-1 text-xs font-normal text-black/40">(opcional)</span>}
      </p>
      {q.type === 'multi' && <p className="mt-1 text-xs text-black/50">Puedes marcar varias.</p>}
      <div className="mt-3">
        {q.type === 'single' && (
          <div className="space-y-2">
            {(q.options ?? []).map((o) => (
              <Choice key={o.id} selected={value === o.id} onClick={() => onChange(o.id)} round>
                {o.text}
              </Choice>
            ))}
          </div>
        )}
        {q.type === 'multi' && (
          <div className="space-y-2">
            {(q.options ?? []).map((o) => {
              const arr = Array.isArray(value) ? value : []
              const on = arr.includes(o.id)
              return (
                <Choice key={o.id} selected={on} onClick={() => onChange(on ? arr.filter((x) => x !== o.id) : [...arr, o.id])}>
                  {o.text}
                </Choice>
              )
            })}
          </div>
        )}
        {q.type === 'likert' && (
          <div className="grid gap-2 sm:grid-cols-5">
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChange(v)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition sm:flex-col sm:gap-1 sm:text-center ${value === v ? 'bg-brand text-white ring-brand' : 'bg-white ring-black/10 hover:bg-black/[0.03]'}`}
              >
                <span className="text-lg font-extrabold">{v}</span>
                <span className="leading-tight">{scale[v - 1]}</span>
              </button>
            ))}
          </div>
        )}
        {q.type === 'text' && (
          <TextArea rows={4} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} placeholder="Escribe tu respuesta" maxLength={4000} />
        )}
      </div>
    </Card>
  )
}

function Choice({ selected, onClick, round, children }: { selected: boolean; onClick: () => void; round?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left ring-1 transition ${selected ? 'bg-brand-soft ring-2 ring-brand' : 'bg-white ring-black/10 hover:bg-black/[0.03]'}`}
    >
      <span className={`flex size-5 shrink-0 items-center justify-center border-2 ${round ? 'rounded-full' : 'rounded-md'} ${selected ? 'border-brand bg-brand text-white' : 'border-black/25'}`}>
        {selected && <span className="text-xs">✓</span>}
      </span>
      <span>{children}</span>
    </button>
  )
}
