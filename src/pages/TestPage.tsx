import { useState } from 'react'
import { deleteTest, getTest, listInvitations, listResponses, updateTest, createTest } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { useLiveReload } from '../app/useLiveReload'
import { KIND_LABEL, type Test } from '../lib/types'
import { toast } from '../lib/toast'
import { go, href } from '../router'
import { Badge, Button, ErrorBox, LinkButton, PageHeader, Spinner, Tabs } from '../components/ui'
import Results from '../components/Results'
import Invitations from '../components/Invitations'
import Editor from '../components/Editor'
import SendModal from '../components/SendModal'
import { canSeeResults, hiddenResultsText } from '../lib/roles'

type Tab = 'resultados' | 'envios' | 'preguntas' | 'ajustes'
const TABS: Tab[] = ['resultados', 'envios', 'preguntas', 'ajustes']

export default function TestPage({ id, tab }: { id: string; tab?: string }) {
  const { membership } = useApp()
  const orgId = membership.org.id
  const current: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : 'resultados'
  const [sending, setSending] = useState(false)
  const [override, setOverride] = useState<Test | null>(null)
  const { data, error, loading, reload } = useAsync(
    async () => {
      const [test, invitations, responses] = await Promise.all([getTest(id), listInvitations(orgId, id), listResponses(orgId, id)])
      setOverride(null)
      return { test, invitations, responses }
    },
    [id, orgId],
  )
  useLiveReload(reload)

  if (loading && !data) return <Spinner />
  if (error && !data) return <ErrorBox>{error}</ErrorBox>
  const test = override ?? data?.test
  if (!test) return <ErrorBox>Esta prueba no existe o no es de tu empresa.</ErrorBox>
  const { invitations, responses } = data!
  const pending = invitations.filter((i) => !i.multi && (i.status === 'pendiente' || i.status === 'en_curso')).length

  async function archive(v: boolean) {
    try {
      setOverride(await updateTest(test!.id, { archived: v }))
      toast(v ? 'Prueba archivada: sus links ya no aceptan respuestas.' : 'Prueba activa de nuevo.')
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }
  async function duplicate() {
    try {
      const t = await createTest(orgId, { kind: test!.kind, title: `${test!.title} (copia)`, description: test!.description, questions: test!.questions, settings: test!.settings })
      toast('Copia creada.')
      go(`/prueba/${t.id}/preguntas`)
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }
  async function remove() {
    if (!confirm(`¿Borrar “${test!.title}” con todos sus envíos y ${responses.length} respuestas? No se puede deshacer.`)) return
    try {
      await deleteTest(test!.id)
      toast('Prueba borrada.')
      go('/pruebas')
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  return (
    <>
      <PageHeader
        back="/pruebas"
        title={test.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{KIND_LABEL[test.kind]}</Badge>
            {test.archived && <Badge tone="red">Archivada</Badge>}
            <span className="text-sm">{test.questions.length} preguntas{test.settings.timeLimitMin ? ` · ${test.settings.timeLimitMin} min` : ''}</span>
          </span>
        }
        actions={
          <>
            <LinkButton variant="secondary" href={href(`/vista/${test.id}`)}>
              Vista previa
            </LinkButton>
            {!test.archived && <Button onClick={() => setSending(true)}>Enviar</Button>}
          </>
        }
      />
      {!canSeeResults(membership.role, test) && (
        <div className="mb-4 rounded-2xl bg-brand-soft p-4 text-sm text-brand">
          {hiddenResultsText(membership.role)} Puedes enviarla y ver quién la terminó, pero no sus resultados.
        </div>
      )}
      <Tabs
        value={current}
        onChange={(t) => go(`/prueba/${test.id}/${t}`)}
        items={[
          { id: 'resultados', label: `Resultados (${responses.length})` },
          { id: 'envios', label: `Envíos${pending ? ` · faltan ${pending}` : ''}` },
          { id: 'preguntas', label: 'Preguntas' },
          { id: 'ajustes', label: 'Ajustes' },
        ]}
      />
      <div className="mt-5">
        {current === 'resultados' && <Results test={test} responses={responses} onSend={() => setSending(true)} />}
        {current === 'envios' && <Invitations test={test} invitations={invitations} responses={responses} onSend={() => setSending(true)} onChange={reload} />}
        {(current === 'preguntas' || current === 'ajustes') && (
          <>
            <Editor key={`${test.id}-${test.updated_at}`} test={test} part={current} responsesCount={responses.length} onSaved={setOverride} />
            {current === 'ajustes' && (
              <div className="mt-8 flex flex-wrap gap-2 border-t border-black/10 pt-6">
                <Button variant="secondary" onClick={duplicate}>
                  Duplicar prueba
                </Button>
                <Button variant="secondary" onClick={() => archive(!test.archived)}>
                  {test.archived ? 'Volver a activar' : 'Archivar (cerrar todos los links)'}
                </Button>
                <Button variant="danger" onClick={remove}>
                  Borrar prueba
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      {sending && <SendModal test={test} open onClose={() => setSending(false)} onCreated={reload} />}
    </>
  )
}
