import { useEffect, useState } from 'react'
import { apply, getJob, uploadCv } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { consentText, CONSENT_VERSION } from '../lib/consent'
import { fmtDate } from '../lib/format'
import { blankProfile, normalizeProfile, STEPS, validateStep, type Profile } from '../lib/profile'
import { go, href } from '../router'
import { Badge, Button, Card, Check, Empty, ErrorBox, LinkButton, Spinner } from '../components/ui'
import PublicShell from '../components/PublicShell'
import ProfileStep from '../components/ProfileForm'
import ProfileView from '../components/ProfileView'
import CvPicker from '../components/CvPicker'

type JobData = Awaited<ReturnType<typeof getJob>>

/** Detalle de la vacante y el botón POSTULARME. */
export default function JobPage({ id, applying }: { id: string; applying: boolean }) {
  const [data, setData] = useState<JobData | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getJob(id).then(setData, (e) => setError(friendlyError(e)))
  }, [id])
  useEffect(() => {
    if (data?.job) document.title = `${data.job.title} · ${data.org}`
  }, [data])

  if (error) return <PublicShell><ErrorBox>{error}</ErrorBox></PublicShell>
  if (!data) return <Spinner />
  if (data.status !== 'ok' || !data.job)
    return (
      <PublicShell org={data.org} slug={data.slug}>
        <Empty title={data.status === 'cerrada' ? 'Esta vacante ya cerró' : 'Esta vacante no existe'} action={data.slug && <LinkButton href={href(`/empleos/${data.slug}`)}>Ver otras vacantes</LinkButton>} />
      </PublicShell>
    )
  const j = data.job
  if (applying) return <ApplyWizard data={data} />

  const block = (title: string, text: string) =>
    text.trim() && (
      <div>
        <h2 className="mb-1 font-bold">{title}</h2>
        <p className="text-sm whitespace-pre-wrap text-black/70">{text}</p>
      </div>
    )

  return (
    <PublicShell org={data.org} slug={data.slug}>
      <a href={href(`/empleos/${data.slug}`)} className="text-sm font-semibold text-brand">
        ← Todas las vacantes
      </a>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{j.title}</h1>
      <div className="mt-2 flex flex-wrap gap-2">
        {[j.area, j.location, j.modality, j.contract].filter(Boolean).map((x) => (
          <Badge key={x}>{x}</Badge>
        ))}
        {j.salary && <Badge tone="green">{j.salary}</Badge>}
      </div>
      <Card className="mt-6 space-y-5">
        {block('Sobre el puesto', j.description)}
        {block('Funciones', j.functions)}
        <div>
          <h2 className="mb-1 font-bold">Requisitos</h2>
          <ul className="list-inside list-disc space-y-1 text-sm text-black/70">
            {j.education_level && <li>Estudios: {j.education_level}{j.education && ` (${j.education})`}</li>}
            {!j.education_level && j.education && <li>Estudios: {j.education}</li>}
            {j.experience_years > 0 && <li>Experiencia: {j.experience_years} {j.experience_years === 1 ? 'año' : 'años'} o más</li>}
            {j.skills.length > 0 && <li>Conocimientos: {j.skills.join(', ')}</li>}
            {j.competencies.length > 0 && <li>Competencias: {j.competencies.join(', ')}</li>}
          </ul>
          {j.extra && <p className="mt-2 text-sm whitespace-pre-wrap text-black/70">{j.extra}</p>}
        </div>
        {j.evaluations > 0 && (
          <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">
            Al postular recibirás {j.evaluations} {j.evaluations === 1 ? 'evaluación en línea' : 'evaluaciones en línea'} para completar desde tu celular o computadora.
          </p>
        )}
        {j.closes_at && <p className="text-xs text-black/50">Recibimos postulaciones hasta el {fmtDate(j.closes_at)}.</p>}
      </Card>
      <div className="sticky bottom-4 mt-6">
        <Button className="w-full py-4 text-base shadow-lg" onClick={() => go(`/empleo/${j.id}/postular`)}>
          POSTULARME
        </Button>
      </div>
    </PublicShell>
  )
}

function ApplyWizard({ data }: { data: JobData }) {
  const j = data.job!
  const key = `ta-apply-${j.id}`
  const [p, setP] = useState<Profile>(() => {
    try {
      return normalizeProfile(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      return blankProfile()
    }
  })
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ portal: string; evaluations: number; new: boolean } | null>(null)

  // Guardar el avance en el teléfono.
  useEffect(() => {
    if (!done) localStorage.setItem(key, JSON.stringify(p))
  }, [p, key, done])

  const cur = STEPS[step]
  const next = () => {
    const e = validateStep(cur.id, p)
    setErrors(e)
    if (e.length) return
    setStep(step + 1)
    window.scrollTo(0, 0)
  }

  async function submit() {
    const all = STEPS.flatMap((s) => validateStep(s.id, p))
    if (all.length) return setErrors(all)
    if (!consent) return setErrors(['Para postular debes aceptar el aviso de privacidad.'])
    if (file && file.size > 5 * 1024 * 1024) return setErrors(['Tu archivo pesa más de 5 MB. Quítalo o sube uno más liviano.'])
    setErrors([])
    setBusy(true)
    try {
      const path = file ? await uploadCv(data.org_id!, file) : null
      const r = await apply(j.id, { ...p, consent: true, consent_version: CONSENT_VERSION }, path)
      localStorage.removeItem(key)
      setDone(r)
      window.scrollTo(0, 0)
    } catch (e) {
      setErrors([friendlyError(e)])
    } finally {
      setBusy(false)
    }
  }

  if (done)
    return (
      <PublicShell org={data.org} slug={data.slug}>
        <Card className="py-8 text-center">
          <div className="text-5xl">🎉</div>
          <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">{done.new ? '¡Postulación enviada!' : 'Ya habías postulado a esta vacante'}</h1>
          <p className="mx-auto mt-2 max-w-md text-black/60">
            {done.evaluations > 0
              ? `Ahora completa ${done.evaluations === 1 ? 'tu evaluación' : `tus ${done.evaluations} evaluaciones`} en tu portal de candidato.`
              : 'En tu portal de candidato puedes ver el estado de tu proceso y actualizar tu hoja de vida.'}
          </p>
          <LinkButton className="mt-5 px-8 py-3 text-base" href={href(`/portal/${done.portal}`)}>
            Ir a mi portal
          </LinkButton>
          <p className="mx-auto mt-5 max-w-md rounded-xl bg-accent-soft p-3 text-sm text-accent">
            <b>Guarda este link</b> (cópialo o tómale captura): es tu acceso para ver tu proceso.
            <br />
            <span className="break-all">{location.origin + location.pathname}#/portal/{done.portal}</span>
          </p>
        </Card>
      </PublicShell>
    )

  return (
    <PublicShell org={data.org} slug={data.slug}>
      <a href={href(`/empleo/${j.id}`)} className="text-sm font-semibold text-brand">
        ← {j.title}
      </a>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">Postular a {j.title}</h1>
      <ol className="mt-4 flex gap-1">
        {STEPS.map((s, i) => (
          <li key={s.id} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-black/10'}`} />
        ))}
      </ol>
      <p className="mt-2 text-sm text-black/60">
        Paso {step + 1} de {STEPS.length}: <b>{cur.label}</b>
      </p>

      <div className="mt-5">
        {cur.id === 'cv' ? (
          <CvPicker file={file} onFile={setFile} />
        ) : cur.id === 'revisar' ? (
          <div className="space-y-4">
            <ProfileView profile={p} />
            {file && <p className="text-sm">📎 Hoja de vida adjunta: {file.name}</p>}
            <Card className="space-y-2 text-sm">
              <h2 className="font-bold">Aviso de privacidad</h2>
              {consentText(data.org ?? 'La empresa', data.contact).map((t) => (
                <p key={t} className="text-black/70">{t}</p>
              ))}
              <Check checked={consent} onChange={setConsent}>
                <b>Acepto</b> el tratamiento de mis datos personales para este proceso de selección, incluidos los resultados de las evaluaciones.
              </Check>
            </Card>
          </div>
        ) : (
          <ProfileStep step={cur.id} p={p} set={setP} />
        )}
      </div>

      {errors.length > 0 && (
        <div className="mt-4">
          <ErrorBox>
            {errors.map((e) => (
              <div key={e}>{e}</div>
            ))}
          </ErrorBox>
        </div>
      )}
      <div className="mt-6 flex gap-3">
        {step > 0 && (
          <Button variant="secondary" className="flex-1 py-3" onClick={() => (setStep(step - 1), setErrors([]), window.scrollTo(0, 0))}>
            ← Atrás
          </Button>
        )}
        {cur.id === 'revisar' ? (
          <Button className="flex-1 py-3 text-base" busy={busy} onClick={submit}>
            Confirmar postulación
          </Button>
        ) : (
          <Button className="flex-1 py-3" onClick={next}>
            Siguiente →
          </Button>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-black/40">Tu avance se guarda en este teléfono.</p>
    </PublicShell>
  )
}
