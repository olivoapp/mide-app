import { useEffect, useState } from 'react'
import { openInvitation, startInvitation, submitInvitation } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import type { PublicTest } from '../lib/types'
import { Button, Card, Logo, Spinner } from '../components/ui'
import TakeTest from '../components/TakeTest'

const CLOSED: Record<string, string> = {
  no_existe: 'Este link no existe. Revisa que esté completo o pide uno nuevo.',
  completada: 'Esta evaluación ya fue respondida. ¡Gracias!',
  cerrada: 'Esta evaluación ya está cerrada.',
  vencida: 'El plazo para responder ya venció. Si necesitas más tiempo, pide un link nuevo.',
}

/** Página pública: quien recibe el link responde aquí, sin cuenta. */
export default function Respond({ token, portal }: { token: string; portal?: string | null }) {
  const [data, setData] = useState<PublicTest | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    openInvitation(token)
      .then((d) => alive && (setData(d), setError('')))
      .catch((e) => alive && setError(friendlyError(e)))
    return () => {
      alive = false
    }
  }, [token, attempt])

  useEffect(() => {
    if (data?.test) document.title = `${data.test.title} · ${data.org ?? 'TALENT ASSESS'}`
  }, [data])

  if (error)
    return (
      <Message title="No se pudo abrir">
        {error}
        <Button className="mt-4" onClick={() => (setError(''), setAttempt((n) => n + 1))}>
          Reintentar
        </Button>
      </Message>
    )
  if (!data) return <Spinner />
  if (!data.test || CLOSED[data.status]) return <Message title={data.org ?? 'TALENT ASSESS'}>{CLOSED[data.status] ?? CLOSED.cerrada}</Message>

  return (
    <TakeTest
      data={data as Required<Pick<PublicTest, 'test'>> & PublicTest}
      backHref={portal ? `#/portal/${portal}` : undefined}
      storageKey={`mide-r-${token}`}
      onStart={async () => {
        try {
          return await startInvitation(token)
        } catch (e) {
          throw new Error(friendlyError(e), { cause: e })
        }
      }}
      onSubmit={async (answers, extra) => {
        try {
          const r = await submitInvitation(token, answers, extra)
          return { score: r.score }
        } catch (e) {
          throw new Error(friendlyError(e), { cause: e })
        }
      }}
    />
  )
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Logo className="mx-auto mb-6 size-12" />
      <Card className="text-center">
        <h1 className="font-display text-xl font-semibold tracking-tight">{title}</h1>
        <div className="mt-2 text-black/70">{children}</div>
      </Card>
    </div>
  )
}
