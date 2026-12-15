import { Card } from './ui'

const OK = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']

/** Adjuntar la hoja de vida (PDF o Word, hasta 5 MB). Es opcional: el formulario ya es un CV. */
export default function CvPicker({ file, onFile, hasCv }: { file: File | null; onFile: (f: File | null) => void; hasCv?: boolean }) {
  const bad = file && (!OK.includes(file.type) || file.size > 5 * 1024 * 1024)
  return (
    <Card className="space-y-3">
      <p className="text-sm text-black/70">
        Con lo que llenaste ya tienes tu hoja de vida en la plataforma. Si además tienes tu CV en PDF o Word, adjúntalo (opcional, hasta 5 MB).
      </p>
      {hasCv && !file && <p className="text-sm text-brand">✓ Ya tenemos tu hoja de vida. Sube otra solo si quieres cambiarla.</p>}
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-black/15 p-6 text-center hover:bg-black/[0.02]">
        <span className="text-3xl">📄</span>
        <span className="font-semibold">{file ? file.name : 'Toca para elegir tu archivo'}</span>
        <span className="text-xs text-black/50">PDF, DOC o DOCX</span>
        <input
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {bad && <p className="text-sm text-red-700">Ese archivo no sirve: debe ser PDF o Word y pesar menos de 5 MB.</p>}
      {file && (
        <button type="button" className="text-sm font-semibold text-red-700" onClick={() => onFile(null)}>
          Quitar archivo
        </button>
      )}
    </Card>
  )
}
