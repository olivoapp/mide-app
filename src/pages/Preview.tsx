import { getTest } from '../cloud/api'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { href } from '../router'
import { ErrorBox, Spinner } from '../components/ui'
import TakeTest from '../components/TakeTest'

/** Vista previa: la prueba tal como la verá quien responde. No guarda nada. */
export default function Preview({ id }: { id: string }) {
  const { membership } = useApp()
  const { data: test, error, loading } = useAsync(() => getTest(id), [id])
  if (loading && !test) return <Spinner />
  if (error || !test) return <ErrorBox>{error || 'No existe.'}</ErrorBox>
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm">
        <span>
          <b>Vista previa.</b> Así la verá quien responda. No se guarda nada.
        </span>
        <a href={href(`/prueba/${id}`)} className="font-semibold text-brand">
          Salir
        </a>
      </div>
      <div className="-mx-4 lg:-mx-8">
        <TakeTest
          key={test.updated_at}
          preview
          storageKey={`mide-preview-${id}`}
          data={{
            status: 'pendiente',
            org: membership.org.name,
            multi: false,
            person_name: membership.display_name || 'Ejemplo',
            test: { title: test.title, kind: test.kind, description: test.description, settings: test.settings, questions: test.questions },
          }}
          onStart={async () => new Date().toISOString()}
          onSubmit={async () => ({ score: null })}
        />
      </div>
    </>
  )
}
