import { useCallback, useEffect, useState } from 'react'
import { deletePortal, getPortal, updatePortal, uploadCv } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { fmtDate } from '../lib/format'
import { normalizeProfile, STEPS, validateStep, type Profile } from '../lib/profile'
import { STAGE } from '../lib/recruit'
import type { PortalData } from '../lib/types'
import { toast } from '../lib/toast'
import { href } from '../router'
import { Badge, Button, Card, Empty, ErrorBox, LinkButton, Spinner, Tabs } from '../components/ui'
import PublicShell from '../components/PublicShell'
import ProfileStep from '../components/ProfileForm'
import ProfileView from '../components/ProfileView'
import CvPicker from '../components/CvPicker'

const TEST_STATUS: Record<string, { label: string; tone: 'gray' | 'amber' | 'green' | 'red' }> = {
  pendiente: { label: 'Por hacer', tone: 'amber' },
  en_curso: { label: 'Empezada', tone: 'amber' },
  completada: { label: 'Terminada', tone: 'green' },
  cerrada: { label: 'Cerrada', tone: 'red' },
  vencida: { label: 'Venció', tone: 'red' },
}

/** Portal del candidato: estado del proceso, evaluaciones, actualizar CV y borrar sus datos. */
export default function Portal({ token }: { token: string }) {
  const [data, setData] = useState<PortalData | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const load = useCallback(() => getPortal(token).then(setData, (e) => setError(friendlyError(e))), [token])
  useEffect(() => {
    void load()
  }, [load])

  if (error) return <PublicShell><ErrorBox>{error}</ErrorBox></PublicShell>
  if (!data) return <Spinner />
  if (data.status !== 'ok') return <PublicShell><Empty title="Este link no existe">Revisa que esté completo. Si borraste tus datos, ya no hay nada que mostrar.</Empty></PublicShell>

  const stage = STAGE[data.stage ?? 'recibida'] ?? STAGE.recibida
  const tests = data.tests ?? []
  const pending = tests.filter((t) => t.status === 'pendiente' || t.status === 'en_curso')
  const name = data.profile?.full_name?.split(' ')[0]

  async function remove() {
    if (!confirm('¿Borrar todos tus datos de esta empresa (hoja de vida, postulaciones y evaluaciones)? No se puede deshacer.')) return
    try {
      await deletePortal(token)
      toast('Tus datos fueron borrados.')
      setData({ status: 'no_existe' })
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  return (
    <PublicShell org={data.org} slug={data.slug}>
      <h1 className="font-display text-2xl font-semibold tracking-tight">Hola{name ? `, ${name}` : ''} 👋</h1>
      <p className="text-black/60">
        Postulaste a <b>{data.vacancy?.title}</b> el {fmtDate(data.applied_at)}.
      </p>

      <Card className="mt-5 bg-brand-soft ring-brand/20">
        <div className="text-xs font-semibold tracking-wide text-brand uppercase">Estado de tu proceso</div>
        <div className="mt-1 text-xl font-extrabold text-brand">{stage.label}</div>
        <p className="mt-1 text-sm text-black/70">{stage.text}</p>
      </Card>

      {tests.length > 0 && (
        <Card className="mt-4">
          <h2 className="mb-3 font-bold">Tus evaluaciones {pending.length > 0 && <Badge tone="amber">{pending.length} por hacer</Badge>}</h2>
          <ul className="divide-y divide-black/5">
            {tests.map((t) => {
              const st = TEST_STATUS[t.status] ?? TEST_STATUS.pendiente
              const open = t.status === 'pendiente' || t.status === 'en_curso'
              return (
                <li key={t.token} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{t.title}</div>
                    <div className="text-xs text-black/50">
                      {t.questions} preguntas{t.minutes ? ` · ${t.minutes} min` : ''}
                      {open && t.expires_at && ` · hasta el ${fmtDate(t.expires_at)}`}
                    </div>
                  </div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {open && (
                    <LinkButton href={href(`/r/${t.token}?portal=${token}`)} className="px-4 py-2">
                      {t.status === 'en_curso' ? 'Continuar' : 'Empezar'}
                    </LinkButton>
                  )}
                </li>
              )
            })}
          </ul>
          {pending.length > 0 && <p className="mt-2 text-xs text-black/50">Busca un lugar tranquilo. Las que tienen tiempo empiezan a contar cuando tocas "Empezar".</p>}
        </Card>
      )}

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Tu hoja de vida</h2>
          {!editing && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Actualizar
            </Button>
          )}
        </div>
        {editing ? (
          <EditProfile token={token} initial={normalizeProfile(data.profile)} orgId={data.org_id ?? ''} hasCv={!!data.has_cv} onDone={() => (setEditing(false), void load())} />
        ) : (
          <div className="mt-3">
            <ProfileView profile={data.profile ?? {}} />
            {data.has_cv && <p className="mt-3 text-sm text-brand">📎 Hoja de vida adjunta recibida.</p>}
          </div>
        )}
      </Card>

      <div className="mt-8 rounded-2xl border border-black/10 p-4 text-sm text-black/60">
        <b>Tus datos.</b> Guarda este link: es tu acceso a este portal. Puedes corregir tu información con "Actualizar" o{' '}
        <button className="font-semibold text-red-700 underline" onClick={remove}>
          borrar todos tus datos
        </button>{' '}
        de esta empresa.
        {data.contact && (
          <>
            {' '}¿Dudas? Escribe a{' '}
            <a className="font-semibold text-brand underline" href={`mailto:${data.contact}`}>
              {data.contact}
            </a>
            .
          </>
        )}
      </div>
    </PublicShell>
  )
}

function EditProfile({ token, initial, orgId, hasCv, onDone }: { token: string; initial: Profile; orgId: string; hasCv: boolean; onDone: () => void }) {
  const [p, setP] = useState(initial)
  const [tab, setTab] = useState<string>('datos')
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  async function save() {
    const e = STEPS.flatMap((s) => validateStep(s.id, p))
    setErrors(e)
    if (e.length) return
    setBusy(true)
    try {
      const path = file ? await uploadCv(orgId, file) : null
      await updatePortal(token, p, path)
      toast('Hoja de vida actualizada.')
      onDone()
    } catch (err) {
      setErrors([friendlyError(err)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <Tabs value={tab} onChange={setTab} items={STEPS.filter((s) => s.id !== 'revisar').map((s) => ({ id: s.id, label: s.label }))} />
      {tab === 'cv' ? <CvPicker file={file} onFile={setFile} hasCv={hasCv} /> : <ProfileStep step={tab as never} p={p} set={setP} lockEmail />}
      {errors.length > 0 && (
        <ErrorBox>
          {errors.map((e) => (
            <div key={e}>{e}</div>
          ))}
        </ErrorBox>
      )}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button busy={busy} onClick={save}>
          Guardar cambios
        </Button>
      </div>
    </div>
  )
}
