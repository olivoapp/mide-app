import { useApp } from '../app/context'
import { mailtoUrl, respondUrl, shareText, whatsappUrl } from '../lib/share'
import type { Invitation, Test } from '../lib/types'
import { toast } from '../lib/toast'
import { Badge, LinkButton, Button } from './ui'

/** Nombre + botones WhatsApp, Correo y Copiar. */
export default function ShareRow({ test, inv, compact }: { test: Test; inv: Invitation; compact?: boolean }) {
  const { membership } = useApp()
  const msg = shareText(test, inv, membership.org.name)
  const url = respondUrl(inv.token)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copiado.')
    } catch {
      prompt('Copia el link:', url)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!compact && (
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{inv.multi ? 'Link abierto' : inv.person_name || 'Sin nombre'}</div>
          <div className="truncate text-xs text-black/50">{inv.multi ? url : [inv.person_email, inv.person_phone].filter(Boolean).join(' · ') || url}</div>
        </div>
      )}
      <LinkButton variant="secondary" className="px-3 py-2" href={whatsappUrl(inv.person_phone, msg.body)} target="_blank" rel="noreferrer">
        <span className="text-emerald-600">●</span> WhatsApp
      </LinkButton>
      <LinkButton variant="secondary" className="px-3 py-2" href={mailtoUrl(inv.person_email, msg.subject, msg.body)}>
        Correo
      </LinkButton>
      <Button variant="secondary" className="px-3 py-2" onClick={copy}>
        Copiar link
      </Button>
      {inv.multi && compact && <Badge tone="blue">Abierto</Badge>}
    </div>
  )
}
