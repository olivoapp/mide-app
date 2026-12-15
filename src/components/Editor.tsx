import { useEffect, useState } from 'react'
import { rescore, updateTest } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { blankQuestion, dimensionsOf, isGraded, newId, validateTest } from '../lib/questions'
import { DEFAULT_SCALE, KIND_LABEL, QTYPE_LABEL, type Question, type QType, type Test, type TestSettings } from '../lib/types'
import { toast } from '../lib/toast'
import { Badge, Button, Card, Check, ErrorBox, Input, Select, TextArea } from './ui'

type Draft = Pick<Test, 'title' | 'description' | 'kind' | 'questions' | 'settings'>

const pick = (t: Test): Draft => ({ title: t.title, description: t.description, kind: t.kind, questions: t.questions, settings: t.settings })

/** Editor de preguntas y ajustes. part = 'preguntas' | 'ajustes'. */
export default function Editor({ test, part, responsesCount, onSaved }: { test: Test; part: 'preguntas' | 'ajustes'; responsesCount: number; onSaved: (t: Test) => void }) {
  const [draft, setDraft] = useState<Draft>(() => pick(test))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dirty = JSON.stringify(draft) !== JSON.stringify(pick(test))

  // Avisar si se sale con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const setQ = (i: number, q: Question) => setDraft((d) => ({ ...d, questions: d.questions.map((x, j) => (j === i ? q : x)) }))
  const setS = (patch: Partial<TestSettings>) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const qs = [...d.questions]
      const j = i + dir
      if (j < 0 || j >= qs.length) return d
      ;[qs[i], qs[j]] = [qs[j], qs[i]]
      return { ...d, questions: qs }
    })

  async function save() {
    const errs = validateTest(draft)
    if (errs.length) return setError(errs.slice(0, 4).join(' '))
    setError('')
    setBusy(true)
    try {
      const gradingChanged = JSON.stringify(test.questions) !== JSON.stringify(draft.questions) || test.settings.passScore !== draft.settings.passScore
      const saved = await updateTest(test.id, draft)
      if (responsesCount > 0 && gradingChanged) {
        const n = await rescore(test.id)
        toast(`Guardado. Se recalificaron ${n} respuestas.`)
      } else toast('Guardado.')
      onSaved(saved)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  const dims = dimensionsOf(draft.questions)
  const graded = draft.questions.filter(isGraded).length
  const scale = draft.settings.scaleLabels?.length === 5 ? draft.settings.scaleLabels : DEFAULT_SCALE

  return (
    <div className="space-y-4">
      {part === 'preguntas' ? (
        <>
          <Card className="space-y-3">
            <Input label="Nombre de la prueba" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <TextArea label="Descripción" hint="(solo la ve tu equipo)" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} rows={2} />
          </Card>
          <p className="text-sm text-black/60">
            {draft.questions.length} preguntas
            {graded > 0 && ` · ${graded} con respuesta correcta`}
            {dims.length > 0 && ` · escalas: ${dims.join(', ')}`}
          </p>
          {draft.questions.map((q, i) => (
            <QuestionCard
              key={q.id}
              q={q}
              n={i + 1}
              total={draft.questions.length}
              kind={draft.kind}
              dims={dims}
              onChange={(nq) => setQ(i, nq)}
              onMove={(d) => move(i, d)}
              onDelete={() => setDraft((d) => ({ ...d, questions: d.questions.filter((_, j) => j !== i) }))}
              onDuplicate={() =>
                setDraft((d) => {
                  const copy: Question = { ...structuredClone(q), id: newId(), options: q.options?.map((o) => ({ ...o, id: newId() })) }
                  const qs = [...d.questions]
                  qs.splice(i + 1, 0, copy)
                  return { ...d, questions: qs }
                })
              }
            />
          ))}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(QTYPE_LABEL) as QType[]).map((t) => (
              <Button key={t} variant="secondary" onClick={() => setDraft((d) => ({ ...d, questions: [...d.questions, blankQuestion(t)] }))}>
                + {QTYPE_LABEL[t]}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <Card className="space-y-5">
          <div>
            <div className="text-sm font-semibold">Tipo</div>
            <div className="text-black/70">{KIND_LABEL[draft.kind]}</div>
          </div>
          <TextArea
            label="Mensaje de bienvenida"
            hint="(lo ve la persona antes de empezar)"
            value={draft.settings.intro ?? ''}
            onChange={(e) => setS({ intro: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Tiempo límite"
              hint="(minutos, vacío = sin límite)"
              type="number"
              min={1}
              inputMode="numeric"
              value={draft.settings.timeLimitMin ?? ''}
              onChange={(e) => setS({ timeLimitMin: e.target.value ? Number(e.target.value) : null })}
            />
            <Input
              label="Nota mínima para aprobar"
              hint="(0 a 100, vacío = no aplica)"
              type="number"
              min={0}
              max={100}
              inputMode="numeric"
              value={draft.settings.passScore ?? ''}
              onChange={(e) => setS({ passScore: e.target.value ? Number(e.target.value) : null })}
            />
          </div>
          <div className="space-y-1">
            <Check checked={!!draft.settings.shuffle} onChange={(v) => setS({ shuffle: v })}>
              <b>Mezclar el orden de las preguntas</b> para cada persona (evita copiarse).
            </Check>
            <Check checked={!!draft.settings.showScore} onChange={(v) => setS({ showScore: v })}>
              <b>Mostrar el puntaje</b> a la persona al terminar.
            </Check>
            <Check checked={!!draft.settings.askEmail} onChange={(v) => setS({ askEmail: v })}>
              <b>Pedir correo</b> en los links abiertos.
            </Check>
            <Check checked={!!draft.settings.anonymous} onChange={(v) => setS({ anonymous: v })}>
              <b>Anónima:</b> no se guarda el nombre ni el correo de quien responde. Úsala con un link abierto.
            </Check>
          </div>
          {dims.length > 0 && (
            <div>
              <div className="mb-1.5 text-sm font-semibold">Textos de la escala del 1 al 5</div>
              <div className="grid gap-2 sm:grid-cols-5">
                {scale.map((s, i) => (
                  <Input
                    key={i}
                    value={s}
                    aria-label={`Escala ${i + 1}`}
                    onChange={(e) => setS({ scaleLabels: scale.map((x, j) => (j === i ? e.target.value : x)) })}
                  />
                ))}
              </div>
            </div>
          )}
          <Input
            label="Avisarme por correo cuando alguien termine"
            hint="(opcional; necesita el paso extra del manual)"
            type="email"
            placeholder="rrhh@empresa.com"
            value={draft.settings.notifyEmail ?? ''}
            onChange={(e) => setS({ notifyEmail: e.target.value })}
          />
        </Card>
      )}

      <div className="no-print sticky bottom-20 z-30 lg:bottom-4">
        {(dirty || error) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink p-3 pl-4 text-white shadow-lg">
            <span className="text-sm">{error ? <span className="text-red-200">{error}</span> : 'Tienes cambios sin guardar.'}</span>
            <div className="flex gap-2">
              <Button variant="ghost" className="text-white hover:bg-white/10" onClick={() => (setDraft(pick(test)), setError(''))}>
                Descartar
              </Button>
              <Button className="bg-accent text-white hover:bg-accent/90" busy={busy} onClick={save}>
                Guardar
              </Button>
            </div>
          </div>
        )}
      </div>
      {responsesCount > 0 && part === 'preguntas' && (
        <ErrorBox>
          Ya hay {responsesCount} respuestas. Si cambias o borras preguntas, las respuestas viejas se recalifican con las preguntas nuevas.
        </ErrorBox>
      )}
    </div>
  )
}

function QuestionCard({
  q, n, total, kind, dims, onChange, onMove, onDelete, onDuplicate,
}: {
  q: Question
  n: number
  total: number
  kind: Test['kind']
  dims: string[]
  onChange: (q: Question) => void
  onMove: (d: -1 | 1) => void
  onDelete: () => void
  onDuplicate: () => void
}) {
  const opts = q.options ?? []
  const setType = (type: QType) => {
    const base = blankQuestion(type)
    onChange({ ...base, id: q.id, text: q.text, options: type === 'single' || type === 'multi' ? (q.options?.length ? q.options : base.options) : undefined })
  }
  const toggleCorrect = (id: string) =>
    onChange({
      ...q,
      options: opts.map((o) => (q.type === 'single' ? { ...o, correct: o.id === id ? !o.correct : false } : o.id === id ? { ...o, correct: !o.correct } : o)),
    })

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="blue">{n}</Badge>
        <Select value={q.type} onChange={(e) => setType(e.target.value as QType)} className="w-auto py-1.5 text-sm" aria-label="Tipo de pregunta">
          {(Object.keys(QTYPE_LABEL) as QType[]).map((t) => (
            <option key={t} value={t}>
              {QTYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <div className="ml-auto flex gap-1 text-black/50">
          <IconBtn label="Subir" disabled={n === 1} onClick={() => onMove(-1)}>↑</IconBtn>
          <IconBtn label="Bajar" disabled={n === total} onClick={() => onMove(1)}>↓</IconBtn>
          <IconBtn label="Duplicar" onClick={onDuplicate}>⧉</IconBtn>
          <IconBtn label="Borrar" onClick={onDelete}>🗑</IconBtn>
        </div>
      </div>
      <TextArea value={q.text} placeholder="Escribe la pregunta" rows={2} onChange={(e) => onChange({ ...q, text: e.target.value })} aria-label="Pregunta" />

      {(q.type === 'single' || q.type === 'multi') && (
        <div className="space-y-2">
          <p className="text-xs text-black/50">
            {kind === 'encuesta' || kind === 'desempeno'
              ? 'Marca ✓ solo si hay una respuesta correcta (en encuestas normalmente no).'
              : q.type === 'single'
                ? 'Toca ✓ en la respuesta correcta.'
                : 'Toca ✓ en todas las correctas: para ganar el punto tiene que marcarlas todas y ninguna incorrecta.'}
          </p>
          {opts.map((o, j) => (
            <div key={o.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleCorrect(o.id)}
                className={`flex size-9 shrink-0 items-center justify-center rounded-full text-lg font-bold ${o.correct ? 'bg-emerald-500 text-white' : 'bg-black/5 text-black/30 hover:bg-black/10'}`}
                aria-label={o.correct ? 'Correcta' : 'Marcar como correcta'}
                title={o.correct ? 'Correcta' : 'Marcar como correcta'}
              >
                ✓
              </button>
              <Input value={o.text} placeholder={`Opción ${j + 1}`} onChange={(e) => onChange({ ...q, options: opts.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} />
              <IconBtn label="Quitar opción" disabled={opts.length <= 2} onClick={() => onChange({ ...q, options: opts.filter((x) => x.id !== o.id) })}>
                ×
              </IconBtn>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={() => onChange({ ...q, options: [...opts, { id: newId(), text: '' }] })}>
              + Opción
            </Button>
            {opts.some((o) => o.correct) && (
              <label className="flex items-center gap-2 text-sm">
                Puntos
                <input
                  type="number"
                  min={0}
                  className="w-20 rounded-lg border border-black/15 px-2 py-1"
                  value={q.points ?? 1}
                  onChange={(e) => onChange({ ...q, points: Math.max(0, Number(e.target.value) || 0) })}
                />
              </label>
            )}
          </div>
        </div>
      )}

      {q.type === 'likert' && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">
              ¿Qué mide? <span className="font-normal text-black/50">(agrupa preguntas en el reporte)</span>
            </span>
            <input
              list="mide-dims"
              value={q.dimension ?? ''}
              placeholder="Ej. Responsabilidad"
              onChange={(e) => onChange({ ...q, dimension: e.target.value })}
              className="w-full rounded-xl border border-black/15 px-3 py-2.5"
            />
            <datalist id="mide-dims">
              {dims.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>
          <Check checked={!!q.reverse} onChange={(v) => onChange({ ...q, reverse: v })}>
            Pregunta al revés
          </Check>
        </div>
      )}

      <Check checked={q.required ?? true} onChange={(v) => onChange({ ...q, required: v })}>
        Obligatoria
      </Check>
    </Card>
  )
}

function IconBtn({ label, children, ...p }: { label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} {...p} className="flex size-9 items-center justify-center rounded-full hover:bg-black/5 disabled:opacity-30">
      {children}
    </button>
  )
}
