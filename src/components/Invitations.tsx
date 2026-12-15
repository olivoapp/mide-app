import { useState } from 'react'
import { closeInvitation, deleteInvitation, reopenInvitation } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { ago, fmtDate } from '../lib/format'
import type { Invitation, InvitationStatus, ResponseRow, Test } from '../lib/types'
import { toast } from '../lib/toast'
import { href } from '../router'
import { useNow } from '../app/useNow'
import { Badge, Button, Card, Empty, Tabs } from './ui'
import ShareRow from './ShareRow'

const STATUS: Record<InvitationStatus, { label: string; tone: 'gray' | 'amber' | 'green' | 'red' }> = {
  pendiente: { label: 'No ha abierto', tone: 'gray' },
  en_curso: { label: 'Empezó', tone: 'amber' },
  completada: { label: 'Terminó', tone: 'green' },
  cerrada: { label: 'Cerrado', tone: 'red' },
}

type Filter = 'todos' | 'faltan' | 'terminaron'

export default function Invitations({ test, invitations, responses, onSend, onChange }: { test: Test; invitations: Invitation[]; responses: ResponseRow[]; onSend: () => void; onChange: () => void }) {
  const [filter, setFilter] = useState<Filter>('todos')
  const [openId, setOpenId] = useState('')
  const [busy, setBusy] = useState('')
  const now = useNow()

  const faltan = invitations.filter((i) => !i.multi && (i.status === 'pendiente' || i.status === 'en_curso'))
  const shown = invitations.filter((i) =>
    filter === 'todos' ? true : filter === 'faltan' ? faltan.includes(i) : i.status === 'completada',
  )
  const expired = (i: Invitation) => i.expires_at && Date.parse(i.expires_at) < now

  async function act(id: string, fn: () => Promise<void>, msg: string) {
    setBusy(id)
    try {
      await fn()
      toast(msg)
      onChange()
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }

  if (invitations.length === 0)
    return (
      <Empty title="Todavía no has enviado esta prueba" action={<Button onClick={onSend}>Enviar</Button>}>
        Crea links para personas (uno por persona) o un link abierto para un grupo o anuncio.
      </Empty>
    )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'todos', label: `Todos (${invitations.length})` },
            { id: 'faltan', label: `Faltan (${faltan.length})` },
            { id: 'terminaron', label: `Terminaron (${invitations.filter((i) => i.status === 'completada').length})` },
          ]}
        />
        <Button onClick={onSend}>+ Enviar</Button>
      </div>
      <Card className="p-2 sm:p-3">
        <ul className="divide-y divide-black/5">
          {shown.map((inv) => {
            const st = STATUS[inv.status]
            const resp = inv.multi ? responses.filter((r) => r.invitation_id === inv.id) : []
            const single = !inv.multi ? responses.find((r) => r.invitation_id === inv.id) : undefined
            const isOpen = openId === inv.id
            return (
              <li key={inv.id} className="px-2 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setOpenId(isOpen ? '' : inv.id)}>
                    <div className="truncate font-semibold">
                      {inv.multi ? '🔗 Link abierto' : inv.person_name || 'Sin nombre'}
                      {inv.evaluated_name && <span className="font-normal text-black/50"> → evalúa a {inv.evaluated_name}</span>}
                    </div>
                    <div className="truncate text-xs text-black/50">
                      {[inv.relation, inv.grp, `creado ${ago(inv.created_at)}`, inv.expires_at && `hasta ${fmtDate(inv.expires_at)}`].filter(Boolean).join(' · ')}
                    </div>
                  </button>
                  {inv.multi ? (
                    <Badge tone={inv.status === 'cerrada' ? 'red' : 'blue'}>
                      {inv.status === 'cerrada' ? 'Cerrado' : `${resp.length} ${resp.length === 1 ? 'respuesta' : 'respuestas'}`}
                    </Badge>
                  ) : (
                    <Badge tone={expired(inv) && inv.status !== 'completada' ? 'red' : st.tone}>
                      {expired(inv) && inv.status !== 'completada' ? 'Venció' : st.label}
                    </Badge>
                  )}
                  {single && (
                    <a href={href(`/respuesta/${single.id}`)} className="text-sm font-semibold text-brand">
                      Ver →
                    </a>
                  )}
                </div>
                {isOpen && (
                  <div className="mt-3 space-y-3 rounded-xl bg-black/[0.03] p-3">
                    {inv.status !== 'completada' && inv.status !== 'cerrada' && <ShareRow test={test} inv={inv} compact />}
                    <div className="flex flex-wrap gap-2">
                      {inv.status === 'cerrada' ? (
                        <Button variant="secondary" busy={busy === inv.id} onClick={() => act(inv.id, () => reopenInvitation(inv.id), 'Link abierto de nuevo.')}>
                          Volver a abrir
                        </Button>
                      ) : (
                        inv.status !== 'completada' && (
                          <Button variant="secondary" busy={busy === inv.id} onClick={() => act(inv.id, () => closeInvitation(inv.id), 'Link cerrado: ya no acepta respuestas.')}>
                            Cerrar link
                          </Button>
                        )
                      )}
                      <Button
                        variant="danger"
                        busy={busy === inv.id}
                        onClick={() =>
                          confirm(`¿Borrar este envío${inv.status === 'completada' || resp.length ? ' y sus respuestas' : ''}? No se puede deshacer.`) &&
                          act(inv.id, () => deleteInvitation(inv.id), 'Envío borrado.')
                        }
                      >
                        Borrar
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {shown.length === 0 && <p className="p-4 text-center text-sm text-black/50">Nada por aquí.</p>}
      </Card>
      <p className="text-xs text-black/50">Toca una fila para reenviar el link, cerrarlo o borrarlo. Para recordarle a alguien, vuelve a mandarle el mismo link.</p>
    </div>
  )
}
