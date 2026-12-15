import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { level } from '../lib/questions'
import { onToast } from '../lib/toast'
import { href } from '../router'

const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-white shadow-sm shadow-brand/30 hover:bg-brand-dark disabled:bg-brand/50 disabled:shadow-none',
  secondary: 'bg-white text-ink ring-1 ring-black/10 hover:bg-black/[0.03] disabled:opacity-50',
  ghost: 'text-brand hover:bg-brand-soft disabled:opacity-50',
  danger: 'bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50',
}

export function Button({ variant = 'primary', className, busy, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      disabled={p.disabled || busy}
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition', VARIANT[variant], className)}
    >
      {busy && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  )
}

export function LinkButton({ href, variant = 'primary', className, children, ...p }: { href: string; variant?: Variant; className?: string; children: ReactNode; target?: string; rel?: string }) {
  return (
    <a href={href} {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition', VARIANT[variant], className)}>
      {children}
    </a>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-2xl bg-white p-4 shadow-soft ring-1 ring-black/[0.06] lg:p-5', className)}>{children}</div>
}

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <span className="mb-1.5 block text-sm font-semibold">
      {children}
      {hint && <span className="ml-1 font-normal text-black/50">{hint}</span>}
    </span>
  )
}

const inputCls = 'w-full rounded-xl border border-black/15 bg-white px-3 py-2 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20'

export function Input({ label, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; hint?: ReactNode }) {
  const input = <input {...p} className={cx(inputCls, className)} />
  return label ? (
    <label className="block">
      <Label hint={hint}>{label}</Label>
      {input}
    </label>
  ) : (
    input
  )
}

export function TextArea({ label, hint, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; hint?: ReactNode }) {
  const ta = <textarea rows={3} {...p} className={cx(inputCls, 'resize-y', className)} />
  return label ? (
    <label className="block">
      <Label hint={hint}>{label}</Label>
      {ta}
    </label>
  ) : (
    ta
  )
}

export function Select({ label, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: ReactNode }) {
  const s = (
    <select {...p} className={cx(className?.includes('w-auto') ? inputCls.replace('w-full ', '') : inputCls, 'pr-8', className)}>
      {children}
    </select>
  )
  return label ? (
    <label className="block">
      <Label>{label}</Label>
      {s}
    </label>
  ) : (
    s
  )
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#56652a]" />
      <span className="text-sm">{children}</span>
    </label>
  )
}

const TONE: Record<string, string> = {
  gray: 'bg-black/5 text-black/70',
  blue: 'bg-brand-soft text-brand',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-accent-soft text-amber-800',
  red: 'bg-red-50 text-red-700',
}

export function Badge({ tone = 'gray', children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', TONE[tone])}>{children}</span>
}

const LEVEL_COLOR = { bad: 'bg-red-500', mid: 'bg-amber-400', good: 'bg-emerald-500', top: 'bg-brand', none: 'bg-black/20' }

export function ScoreBar({ value, compact }: { value: number | null | undefined; compact?: boolean }) {
  const l = level(value)
  return (
    <div className="flex items-center gap-2">
      <div className={cx('h-2 flex-1 overflow-hidden rounded-full bg-black/5', compact ? 'min-w-12' : 'min-w-20')}>
        <div className={cx('h-full rounded-full', LEVEL_COLOR[l.tone])} style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
      </div>
      <span className="w-9 text-right text-sm font-bold tabular-nums">{value == null ? '—' : Math.round(value)}</span>
    </div>
  )
}

export function LevelBadge({ value }: { value: number | null | undefined }) {
  const l = level(value)
  const tone = { bad: 'red', mid: 'amber', good: 'green', top: 'blue', none: 'gray' }[l.tone] as keyof typeof TONE
  return <Badge tone={tone}>{l.label}</Badge>
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="-m-1 rounded-full p-1 text-2xl leading-none text-black/40 hover:bg-black/5" aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-black/10 px-6 py-10 text-center">
      <p className="font-bold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-black/60">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-black/50">
      <span className="size-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      {label}
    </div>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return children ? <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{children}</div> : null
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-soft ring-1 ring-black/[0.06] lg:p-4">
      <div className="text-[10px] font-bold tracking-[0.06em] text-black/45 uppercase lg:text-[10.5px] lg:tracking-[0.12em]">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums lg:text-[1.75rem]">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-black/50">{hint}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[] }) {
  return (
    <div className="no-print -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {items.map((it) => (
        <button
          key={it.id}
          onClick={() => onChange(it.id)}
          className={cx('rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition', value === it.id ? 'bg-ink text-white' : 'bg-white text-black/70 ring-1 ring-black/10 hover:bg-black/5')}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string; tone: 'ok' | 'error' }[]>([])
  useEffect(
    () =>
      onToast((m) => {
        setItems((xs) => [...xs, m])
        setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== m.id)), m.tone === 'error' ? 6000 : 3500)
      }),
    [],
  )
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {items.map((m) => (
        <div key={m.id} className={cx('pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg', m.tone === 'error' ? 'bg-red-700' : 'bg-ink')}>
          {m.text}
        </div>
      ))}
    </div>
  )
}

export function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#151513" />
      <path d="M20 19h24l9 10-21 23L11 29z" fill="#56652a" />
      <path d="M20 19l6 10h12l6-10z" fill="#b9c48a" />
      <path d="M26 29h12l-6 23z" fill="#b9c48a" opacity={0.85} />
      <path d="M38 29h15L32 52z" fill="#7a1f2e" />
      <path d="M11 29h42M20 19l6 10 6-10 6 10 6-10M26 29l6 23 6-23" stroke="#151513" strokeWidth={1.2} fill="none" strokeLinejoin="round" />
    </svg>
  )
}

export function PageHeader({ title, back, subtitle, actions }: { title: ReactNode; back?: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 lg:mb-6">
      {back && (
        <a href={href(back)} className="no-print mb-2 inline-block text-sm font-semibold text-brand">
          ← Atrás
        </a>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight lg:text-[2.1rem]">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-black/60 lg:text-base">{subtitle}</div>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  )
}
