import type { ReactNode } from 'react'
import { href } from '../router'
import { Logo } from './ui'

/** Marco de las páginas públicas (portal de empleos y del candidato). */
export default function PublicShell({ org, slug, children }: { org?: string; slug?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Logo className="size-8" />
          <div className="min-w-0 flex-1">
            {slug ? (
              <a href={href(`/empleos/${slug}`)} className="block truncate font-bold">
                {org ?? 'Empleos'}
              </a>
            ) : (
              <span className="block truncate font-bold">{org ?? 'TALENT ASSESS'}</span>
            )}
            <span className="block text-xs text-black/50">Trabaja con nosotros</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-6 pb-16">{children}</main>
      <footer className="pb-8 text-center text-xs text-black/40">Con la tecnología de TALENT ASSESS</footer>
    </div>
  )
}
