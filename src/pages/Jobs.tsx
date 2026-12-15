import { useEffect, useState } from 'react'
import { getJobs } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import type { PublicJob } from '../lib/types'
import { fmtDate } from '../lib/format'
import { href } from '../router'
import { Badge, Card, Empty, ErrorBox, Input, Spinner } from '../components/ui'
import PublicShell from '../components/PublicShell'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Portal de empleos público de una empresa. */
export default function Jobs({ slug }: { slug: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getJobs>> | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    getJobs(slug).then(setData, (e) => setError(friendlyError(e)))
  }, [slug])
  useEffect(() => {
    if (data?.org) document.title = `Empleos · ${data.org}`
  }, [data])

  if (error) return <PublicShell><ErrorBox>{error}</ErrorBox></PublicShell>
  if (!data) return <Spinner />
  if (data.status !== 'ok') return <PublicShell><Empty title="Este portal de empleos no existe">Revisa que el link esté completo.</Empty></PublicShell>
  const jobs = (data.jobs ?? []).filter((j) => !q || norm(`${j.title} ${j.area} ${j.location}`).includes(norm(q)))

  return (
    <PublicShell org={data.org} slug={data.slug}>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Vacantes disponibles</h1>
      <p className="mt-1 text-black/60">Postula en pocos minutos desde tu celular. No necesitas crear cuenta.</p>
      {(data.jobs?.length ?? 0) > 4 && <Input className="mt-4" placeholder="Buscar por cargo, área o ciudad" value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className="mt-6 space-y-3">
        {jobs.map((j) => <JobCard key={j.id} j={j} />)}
        {jobs.length === 0 && <Empty title="No hay vacantes abiertas por ahora">Vuelve pronto.</Empty>}
      </div>
    </PublicShell>
  )
}

function JobCard({ j }: { j: PublicJob }) {
  return (
    <a href={href(`/empleo/${j.id}`)} className="block">
      <Card className="transition hover:ring-brand/40">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-lg font-bold">{j.title}</h2>
          {j.salary && <Badge tone="green">{j.salary}</Badge>}
        </div>
        <div className="mt-1 text-sm text-black/60">{[j.area, j.location, j.modality, j.contract].filter(Boolean).join(' · ')}</div>
        {j.description && <p className="mt-2 line-clamp-2 text-sm text-black/70">{j.description}</p>}
        <div className="mt-3 text-xs text-black/40">
          Publicada el {fmtDate(j.created_at)}
          {j.closes_at && ` · hasta el ${fmtDate(j.closes_at)}`}
        </div>
      </Card>
    </a>
  )
}
