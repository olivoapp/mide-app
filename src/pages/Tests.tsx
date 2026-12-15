import { useState } from 'react'
import { createTest, listInvitations, listResponses, listTests } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { defaultSettings, blankQuestion } from '../lib/questions'
import { TEMPLATES, fromTemplate } from '../lib/templates'
import { KIND_HINT, KIND_LABEL, type Kind } from '../lib/types'
import { toast } from '../lib/toast'
import { go, href, useRoute } from '../router'
import { Badge, Button, Empty, ErrorBox, Modal, PageHeader, Spinner, Tabs } from '../components/ui'

const KINDS: Kind[] = ['seleccion', 'desempeno', 'conocimiento', 'encuesta']
const KIND_TONE = { seleccion: 'blue', desempeno: 'green', conocimiento: 'amber', encuesta: 'gray' } as const

export default function Tests() {
  const { membership } = useApp()
  const orgId = membership.org.id
  const route = useRoute()
  const [filter, setFilter] = useState<'activas' | 'archivadas'>('activas')
  const { data, error, loading } = useAsync(
    async () => {
      const [tests, invitations, responses] = await Promise.all([listTests(orgId), listInvitations(orgId), listResponses(orgId)])
      return { tests, invitations, responses }
    },
    [orgId],
  )
  const creating = route.query.get('nueva') === '1'

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const { tests, invitations, responses } = data!
  const shown = tests.filter((t) => (filter === 'activas' ? !t.archived : t.archived))

  return (
    <>
      <PageHeader title="Pruebas" actions={<Button onClick={() => go('/pruebas?nueva=1')}>+ Nueva prueba</Button>} />
      <Tabs
        value={filter}
        onChange={setFilter}
        items={[
          { id: 'activas', label: `Activas (${tests.filter((t) => !t.archived).length})` },
          { id: 'archivadas', label: `Archivadas (${tests.filter((t) => t.archived).length})` },
        ]}
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {shown.map((t) => {
          const resp = responses.filter((r) => r.test_id === t.id).length
          const pend = invitations.filter((i) => i.test_id === t.id && !i.multi && (i.status === 'pendiente' || i.status === 'en_curso')).length
          return (
            <a key={t.id} href={href(`/prueba/${t.id}`)} className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 transition hover:ring-brand/40">
              <Badge tone={KIND_TONE[t.kind]}>{KIND_LABEL[t.kind]}</Badge>
              <h2 className="mt-2 text-lg font-bold">{t.title}</h2>
              <p className="mt-1 text-sm text-black/60">
                {t.questions.length} preguntas · {resp} {resp === 1 ? 'respuesta' : 'respuestas'}
                {pend > 0 && ` · ${pend} por responder`}
              </p>
            </a>
          )
        })}
      </div>
      {shown.length === 0 && (
        <Empty title={filter === 'activas' ? 'No tienes pruebas activas' : 'No hay pruebas archivadas'}>
          {filter === 'activas' && 'Crea una desde una plantilla o en blanco.'}
        </Empty>
      )}
      <NewTest open={creating} onClose={() => go('/pruebas')} orgId={orgId} />
    </>
  )
}

function NewTest({ open, onClose, orgId }: { open: boolean; onClose: () => void; orgId: string }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function make(key: string) {
    setBusy(key)
    setError('')
    try {
      const tpl = TEMPLATES.find((t) => t.key === key)
      const kind = key.replace('blank-', '') as Kind
      const draft = tpl
        ? fromTemplate(tpl)
        : {
            kind,
            title: '',
            description: '',
            questions: [blankQuestion(kind === 'conocimiento' ? 'single' : kind === 'encuesta' || kind === 'desempeno' ? 'likert' : 'single')],
            settings: defaultSettings(kind),
          }
      const t = await createTest(orgId, { ...draft, title: draft.title || `Nueva ${KIND_LABEL[kind].toLowerCase()}` })
      toast(tpl ? 'Prueba creada. Puedes cambiar lo que quieras.' : 'Prueba creada. Escribe tus preguntas.')
      go(`/prueba/${t.id}/${tpl ? '' : 'preguntas'}`)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva prueba" wide>
      <h3 className="mb-2 text-sm font-bold tracking-wide text-black/50 uppercase">Plantillas listas</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map((t) => (
          <button key={t.key} disabled={!!busy} onClick={() => make(t.key)} className="rounded-2xl p-4 text-left ring-1 ring-black/10 transition hover:bg-brand-soft hover:ring-brand/40 disabled:opacity-60">
            <Badge tone={KIND_TONE[t.kind]}>{KIND_LABEL[t.kind]}</Badge>
            <div className="mt-2 font-bold">{busy === t.key ? 'Creando…' : t.title}</div>
            <div className="mt-1 text-sm text-black/60">{t.summary}</div>
          </button>
        ))}
      </div>
      <h3 className="mt-6 mb-2 text-sm font-bold tracking-wide text-black/50 uppercase">En blanco</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {KINDS.map((k) => (
          <button key={k} disabled={!!busy} onClick={() => make(`blank-${k}`)} className="rounded-2xl p-4 text-left ring-1 ring-black/10 transition hover:bg-black/[0.03] disabled:opacity-60">
            <div className="font-bold">{busy === `blank-${k}` ? 'Creando…' : KIND_LABEL[k]}</div>
            <div className="mt-1 text-sm text-black/60">{KIND_HINT[k]}</div>
          </button>
        ))}
      </div>
      <div className="mt-4">
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  )
}
