import { useState } from 'react'
import { updateVacancy } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { FIT_KEYS, FIT_LABEL, fitLabel, normalizeWeights, weightShares, type FitWeights } from '../lib/fit'
import { fmtDate, fmtYears } from '../lib/format'
import { highestEducation } from '../lib/profile'
import type { RankRow } from '../lib/rank'
import { APP_STATUS, APP_STATUS_ORDER, type AppStatus } from '../lib/recruit'
import type { Vacancy } from '../lib/types'
import { toast } from '../lib/toast'
import { go, href } from '../router'
import { Badge, Button, Card, Modal, ScoreBar, Select } from './ui'

const MAX_COMPARE = 4

function FitCell({ r }: { r: RankRow }) {
  const l = fitLabel(r.fit.score)
  return (
    <div className="flex items-center gap-2">
      <div className="w-28">
        <ScoreBar value={r.fit.score} compact />
      </div>
      <Badge tone={l.tone}>{l.text}</Badge>
      {r.fit.partial && <span className="text-xs text-black/40" title="Le faltan pruebas por terminar: puede cambiar">parcial</span>}
    </div>
  )
}

/** Ranking de postulantes de una vacante, ordenado por ajuste al perfil. */
export default function Ranking({ vacancy, rows, onVacancy, canEdit }: { vacancy: Vacancy; rows: RankRow[]; onVacancy: (v: Vacancy) => void; canEdit: boolean }) {
  const [status, setStatus] = useState<'' | AppStatus>('')
  const [picked, setPicked] = useState<string[]>([])
  const [weightsOpen, setWeightsOpen] = useState(false)
  const shown = rows.filter((r) => (status ? r.a.status === status : r.a.status !== 'descartado'))
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_COMPARE ? (toast(`Puedes comparar hasta ${MAX_COMPARE}.`, 'error'), p) : [...p, id]))
  const pick = (r: RankRow) => (
    <input
      type="checkbox"
      className="size-5 accent-[#56652a]"
      checked={picked.includes(r.a.id)}
      onChange={() => toggle(r.a.id)}
      aria-label={`Comparar a ${r.name}`}
    />
  )
  const discarded = rows.filter((r) => r.a.status === 'descartado').length

  return (
    <>
      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
          <Select value={status} onChange={(e) => setStatus(e.target.value as AppStatus | '')} className="w-auto py-2 text-sm" aria-label="Estado">
            <option value="">En proceso ({rows.length - discarded})</option>
            {APP_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {APP_STATUS[s].label} ({rows.filter((r) => r.a.status === s).length})
              </option>
            ))}
          </Select>
          {canEdit && (
            <Button variant="secondary" className="py-2 text-sm" onClick={() => setWeightsOpen(true)}>
              Ajustar pesos
            </Button>
          )}
          <Button
            className="py-2 text-sm"
            disabled={picked.length < 2}
            onClick={() => go(`/vacante/${vacancy.id}/comparar?ids=${picked.join(',')}`)}
          >
            Comparar{picked.length ? ` (${picked.length})` : ''}
          </Button>
          <span className="w-full text-xs text-black/50">
            Ordenados por ajuste al perfil. Marca de 2 a {MAX_COMPARE} para compararlos. El ajuste ayuda a priorizar: no descarta a nadie.
          </span>
        </div>

        {/* Computadora: tabla */}
        <div className="hidden overflow-x-auto md:block">
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs text-black/50 uppercase">
              <tr>
                <th className="w-12 pl-5" />
                <th className="w-8 py-2">#</th>
                <th className="py-2">Candidato</th>
                <th className="py-2">Ajuste al perfil</th>
                <th className="py-2">Estado</th>
                <th className="py-2 pr-5">Pruebas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {shown.map((r, i) => (
                <tr key={r.a.id} className="hover:bg-black/[0.02]">
                  <td className="pr-2 pl-5">{pick(r)}</td>
                  <td className="py-3 font-bold text-black/40 tabular-nums">{i + 1}</td>
                  <td className="py-3">
                    <a href={href(`/postulacion/${r.a.id}`)} className="font-semibold text-brand hover:underline">
                      {r.name}
                    </a>
                    <div className="text-xs text-black/50">
                      {fmtYears(r.check.years)} · {highestEducation(r.profile)} · {fmtDate(r.a.created_at)}
                    </div>
                  </td>
                  <td className="py-3">
                    <FitCell r={r} />
                  </td>
                  <td className="py-3">
                    <Badge tone={APP_STATUS[r.a.status].tone}>{APP_STATUS[r.a.status].label}</Badge>
                  </td>
                  <td className="py-3 pr-5 text-xs">{r.total ? `${r.done} de ${r.total}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Celular: tarjetas */}
        <ul className="mt-3 divide-y divide-black/5 md:hidden">
          {shown.map((r, i) => (
            <li key={r.a.id} className="flex gap-3 px-5 py-3">
              <div className="pt-0.5">{pick(r)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-black/40 tabular-nums">{i + 1}.</span>
                  <a href={href(`/postulacion/${r.a.id}`)} className="truncate font-semibold text-brand">
                    {r.name}
                  </a>
                </div>
                <div className="mt-1">
                  <FitCell r={r} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-black/50">
                  <Badge tone={APP_STATUS[r.a.status].tone}>{APP_STATUS[r.a.status].label}</Badge>
                  {fmtYears(r.check.years)} · pruebas {r.total ? `${r.done} de ${r.total}` : '—'}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="p-5 text-center text-sm text-black/50">Nadie en este estado.</p>}
        <div className="h-3" />
      </Card>
      {weightsOpen && <WeightsModal open onClose={() => setWeightsOpen(false)} vacancy={vacancy} onSaved={onVacancy} />}
    </>
  )
}

function WeightsModal({ open, onClose, vacancy, onSaved }: { open: boolean; onClose: () => void; vacancy: Vacancy; onSaved: (v: Vacancy) => void }) {
  const [w, setW] = useState<FitWeights>(() => normalizeWeights(vacancy.weights))
  const [busy, setBusy] = useState(false)
  const shares = weightShares(w)
  const total = FIT_KEYS.reduce((s, k) => s + w[k], 0)
  const na: Record<string, string | null> = {
    experiencia: vacancy.experience_years > 0 ? null : 'la vacante no pide años de experiencia',
    estudios: vacancy.education_level ? null : 'la vacante no pide estudios mínimos',
    conocimientos: vacancy.skills.length ? null : 'la vacante no tiene conocimientos',
    pruebas: vacancy.battery.length ? null : 'la vacante no tiene pruebas',
  }

  async function save() {
    setBusy(true)
    try {
      onSaved(await updateVacancy(vacancy.id, { weights: w }))
      toast('Pesos guardados: el ranking se actualizó.')
      onClose()
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="¿Qué pesa más en esta vacante?">
      <p className="mb-4 text-sm text-black/60">
        Mueve cada barra. El ajuste de cada candidato es el promedio con estos pesos. Solo cuenta lo que la vacante pide; las pruebas de personalidad u opinión no suman (se ven
        al comparar).
      </p>
      <div className="space-y-4">
        {FIT_KEYS.map((k) => (
          <label key={k} className="block">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-semibold">{FIT_LABEL[k]}</span>
              <span className="font-bold tabular-nums">{total ? `${shares[k]} %` : '—'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={w[k]}
              onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })}
              className="w-full accent-[#56652a]"
            />
            {na[k] && <div className="text-xs text-black/40">No cuenta ahora: {na[k]}.</div>}
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button busy={busy} disabled={!total} onClick={save}>
          Guardar
        </Button>
        <Button variant="secondary" onClick={() => setW(normalizeWeights(null))}>
          Volver a los de siempre
        </Button>
      </div>
    </Modal>
  )
}
