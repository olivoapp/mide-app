import { useState } from 'react'
import { createInvitations, type InvitationDraft } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { parsePeople } from '../lib/people'
import type { Invitation, Test } from '../lib/types'
import { Button, ErrorBox, Input, Modal, Select, TextArea } from './ui'
import ShareRow from './ShareRow'

const RELATIONS = ['Jefe directo', 'Compañero', 'Colaborador a cargo', 'Autoevaluación', 'Cliente']

export default function SendModal({ test, open, onClose, onCreated }: { test: Test; open: boolean; onClose: () => void; onCreated: () => void }) {
  const { membership } = useApp()
  const perf = test.kind === 'desempeno'
  const [mode, setMode] = useState<'personas' | 'abierto'>(test.settings.anonymous ? 'abierto' : 'personas')
  const [people, setPeople] = useState('')
  const [grp, setGrp] = useState('')
  const [evaluated, setEvaluated] = useState('')
  const [relation, setRelation] = useState(RELATIONS[0])
  const [expires, setExpires] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<Invitation[] | null>(null)

  const parsed = parsePeople(people)

  function close() {
    setCreated(null)
    setPeople('')
    setError('')
    onClose()
  }

  async function create() {
    setError('')
    if (mode === 'personas' && parsed.length === 0) return setError('Escribe al menos una persona.')
    if (perf && !evaluated.trim()) return setError('Escribe a quién se va a evaluar.')
    if (parsed.length > 300) return setError('Máximo 300 personas por envío.')
    setBusy(true)
    try {
      const base = {
        test_id: test.id,
        grp: grp.trim(),
        evaluated_name: perf ? evaluated.trim() : '',
        relation: perf ? relation : '',
        expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
      }
      const drafts: InvitationDraft[] =
        mode === 'abierto'
          ? [{ ...base, multi: true, person_name: '' }]
          : parsed.map((p) => ({
              ...base,
              multi: false,
              // Autoevaluación: la persona evaluada responde sobre sí misma.
              person_name: p.name || p.email || p.phone,
              person_email: p.email || null,
              person_phone: p.phone || null,
            }))
      setCreated(await createInvitations(membership.org.id, drafts))
      onCreated()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title={created ? 'Listo: ahora envía los links' : `Enviar “${test.title}”`} wide>
      {created ? (
        <div className="space-y-3">
          <p className="text-sm text-black/60">
            Toca WhatsApp o Correo para mandar el mensaje ya escrito. También puedes copiar el link. Los encontrarás siempre en la pestaña <b>Envíos</b>.
          </p>
          <ul className="divide-y divide-black/5">
            {created.map((inv) => (
              <li key={inv.id} className="py-3">
                <ShareRow test={test} inv={inv} />
              </li>
            ))}
          </ul>
          <Button className="w-full" onClick={close}>
            Terminar
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <ModeCard active={mode === 'personas'} onClick={() => setMode('personas')} title="A personas" text="Un link para cada uno. Sabes quién respondió y quién falta." />
            <ModeCard
              active={mode === 'abierto'}
              onClick={() => setMode('abierto')}
              title="Link abierto"
              text="Un solo link para todos: para un grupo de WhatsApp, un anuncio de empleo o una encuesta anónima."
            />
          </div>

          {perf && (
            <div className="grid gap-3 rounded-2xl bg-brand-soft p-4 sm:grid-cols-2">
              <Input label="¿A quién se evalúa?" placeholder="Nombre del empleado" value={evaluated} onChange={(e) => setEvaluated(e.target.value)} />
              <Select label="Quien responde es su…" value={relation} onChange={(e) => setRelation(e.target.value)}>
                {RELATIONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
              <p className="text-xs text-black/60 sm:col-span-2">
                Para una evaluación 360°, haz un envío por cada tipo: el jefe, los compañeros y la autoevaluación (el mismo empleado).
              </p>
            </div>
          )}

          {mode === 'personas' && (
            <div>
              <TextArea
                label="Personas"
                hint="(una por línea: nombre, correo y/o celular; puedes pegar desde Excel)"
                rows={5}
                value={people}
                placeholder={'Ana Pérez, ana@correo.com, 0991234567\nLuis Mora, 0987654321'}
                onChange={(e) => setPeople(e.target.value)}
              />
              {parsed.length > 0 && (
                <p className="mt-1 text-xs text-black/60">
                  {parsed.length} {parsed.length === 1 ? 'persona' : 'personas'}: {parsed.slice(0, 4).map((p) => p.name || p.email || p.phone).join(', ')}
                  {parsed.length > 4 && '…'}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={perf ? 'Período o área' : 'Cargo o proceso'}
              hint="(opcional, para filtrar)"
              placeholder={perf ? 'Ej. 2026 · Ventas' : 'Ej. Cajero agencia norte'}
              value={grp}
              onChange={(e) => setGrp(e.target.value)}
            />
            <Input label="Disponible hasta" hint="(opcional)" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </div>
          <ErrorBox>{error}</ErrorBox>
          <Button className="w-full" busy={busy} onClick={create}>
            {mode === 'abierto' ? 'Crear link abierto' : `Crear ${parsed.length || ''} ${parsed.length === 1 ? 'link' : 'links'}`}
          </Button>
        </div>
      )}
    </Modal>
  )
}

function ModeCard({ active, onClick, title, text }: { active: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button onClick={onClick} className={`rounded-2xl p-4 text-left ring-2 transition ${active ? 'bg-brand-soft ring-brand' : 'ring-black/10 hover:bg-black/[0.03]'}`}>
      <div className="font-bold">{title}</div>
      <div className="mt-1 text-sm text-black/60">{text}</div>
    </button>
  )
}
