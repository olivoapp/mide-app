import { useState } from 'react'
import { removeMember, signOut, type Membership } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { toast } from '../lib/toast'
import { Button, Card, Logo } from '../components/ui'

/** Pantalla para quien todavía no fue aprobado: no ve nada de la empresa. */
export default function Pending({ membership, userId, onChange }: { membership: Membership; userId: string; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState('')
  const newOrg = membership.org.approved === false
  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key)
    try {
      await fn()
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 text-center lg:p-8">
        <Logo className="mx-auto size-14" />
        <div className="mx-auto mt-6 grid size-12 place-items-center rounded-full bg-accent-soft text-2xl">⏳</div>
        <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight">Esperando aprobación</h1>
        <p className="mt-3 text-black/60">
          {newOrg ? (
            <>
              Tu empresa <b className="text-ink">{membership.org.name}</b> fue creada. El equipo de TALENT ASSESS debe aprobarla antes de que puedas usarla.
            </>
          ) : (
            <>
              Pediste entrar a <b className="text-ink">{membership.org.name}</b>. Un administrador de la empresa debe aprobarte; mientras tanto no puedes ver su información.
            </>
          )}
        </p>
        <p className="mt-3 text-sm text-black/45">¿Te mandaron una prueba o una vacante? No necesitas cuenta: usa el link que te enviaron.</p>
        <div className="mt-6 grid gap-2">
          <Button busy={busy === 'check'} onClick={() => run('check', async () => (await onChange(), toast('Todavía no te aprueban.')))}>
            Volver a revisar
          </Button>
          <Button
            variant="secondary"
            busy={busy === 'cancel'}
            onClick={() => confirm('¿Cancelar tu solicitud?') && run('cancel', async () => (await removeMember(membership.org.id, userId), await onChange()))}
          >
            Cancelar solicitud
          </Button>
          <Button variant="ghost" onClick={() => void signOut()}>
            Cerrar sesión
          </Button>
        </div>
      </Card>
    </div>
  )
}
