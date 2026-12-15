import { useApp } from '../app/context'
import { toast } from '../lib/toast'
import { jobsUrl, whatsappUrl } from '../lib/share'
import { Button, Card, LinkButton } from './ui'

/** El link público del portal de empleos de la empresa. */
export default function JobsLink() {
  const { membership } = useApp()
  const url = jobsUrl(membership.org.slug)
  return (
    <Card className="flex flex-wrap items-center gap-3 bg-brand-soft ring-brand/20">
      <div className="min-w-[14rem] flex-1">
        <div className="text-sm font-bold text-brand">Tu portal de empleos</div>
        <div className="truncate text-sm text-black/60">{url}</div>
      </div>
      <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(url).then(() => toast('Link copiado.'))}>
        Copiar
      </Button>
      <LinkButton variant="secondary" href={whatsappUrl(null, `Estamos contratando en ${membership.org.name}. Mira las vacantes y postula aquí: ${url}`)} target="_blank" rel="noreferrer">
        WhatsApp
      </LinkButton>
      <LinkButton variant="secondary" href={url} target="_blank" rel="noreferrer">
        Ver
      </LinkButton>
    </Card>
  )
}
