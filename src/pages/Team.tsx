import { useState } from 'react'
import { changePassword, listMembers, newInviteCode, removeMember, updateOrg, setDisplayName, setMemberRole, signOut } from '../cloud/api'
import { friendlyError } from '../cloud/errors'
import { useApp } from '../app/context'
import { useAsync } from '../app/useAsync'
import { toast } from '../lib/toast'
import { Badge, Button, Card, ErrorBox, Input, Modal, PageHeader, Select, Spinner } from '../components/ui'
import Welcome from './Welcome'

export default function Team() {
  const { session, membership, memberships, switchOrg, reloadMemberships } = useApp()
  const org = membership.org
  const me = session.user.id
  const isAdmin = membership.role === 'admin'
  const { data: members, error, loading, reload } = useAsync(() => listMembers(org.id), [org.id])
  const [orgName, setOrgName] = useState(org.name)
  const [contact, setContact] = useState(org.contact_email ?? '')
  const contactOk = !contact.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim())
  const [myName, setMyName] = useState(membership.display_name)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState('')
  const [adding, setAdding] = useState(false)

  async function run(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key)
    try {
      await fn()
      toast(msg)
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy('')
    }
  }

  const admins = members?.filter((m) => m.role === 'admin').length ?? 0

  return (
    <>
      <PageHeader title="Equipo" subtitle={org.name} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-bold">Invita a tu equipo</h2>
          <p className="text-sm text-black/60">
            Tus compañeros de RR. HH. o jefes crean su cuenta en TALENT ASSESS y entran con este código. Verán las mismas pruebas y resultados.
          </p>
          <div className="flex items-center gap-3">
            <code className="rounded-xl bg-brand-soft px-4 py-2 font-mono text-2xl font-bold tracking-widest text-brand">{org.invite_code}</code>
            <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(org.invite_code).then(() => toast('Código copiado.'))}>
              Copiar
            </Button>
          </div>
          {isAdmin && (
            <Button
              variant="ghost"
              busy={busy === 'code'}
              onClick={() =>
                confirm('¿Cambiar el código? El viejo deja de servir (quienes ya entraron siguen dentro).') &&
                run('code', async () => (await newInviteCode(org.id), await reloadMemberships()), 'Código nuevo listo.')
              }
            >
              Cambiar código
            </Button>
          )}
          {isAdmin && (
            <div className="grid gap-3 border-t border-black/5 pt-4">
              <Input label="Nombre de la empresa" hint="lo ven los candidatos" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
              <Input
                label="Correo de contacto"
                hint="sale en el aviso de privacidad y en el portal del candidato"
                type="email"
                placeholder="seleccion@tuempresa.com"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
              {!contactOk && <p className="-mt-2 text-xs text-red-700">Revisa el correo.</p>}
              <Button
                className="justify-self-start"
                variant="secondary"
                disabled={!orgName.trim() || !contactOk || (orgName === org.name && contact.trim() === (org.contact_email ?? ''))}
                busy={busy === 'org'}
                onClick={() => run('org', async () => (await updateOrg(org.id, orgName, contact), await reloadMemberships()), 'Datos de la empresa guardados.')}
              >
                Guardar
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Personas ({members?.length ?? '…'})</h2>
          {loading && !members ? (
            <Spinner />
          ) : error ? (
            <ErrorBox>{error}</ErrorBox>
          ) : (
            <ul className="divide-y divide-black/5">
              {members!.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-[12rem] flex-1">
                    <div className="truncate font-semibold">
                      {m.display_name || 'Sin nombre'} {m.user_id === me && <span className="font-normal text-black/40">(tú)</span>}
                    </div>
                    <div className="truncate text-xs text-black/50">{m.email}</div>
                  </div>
                  {isAdmin && m.user_id !== me ? (
                    <>
                      <Select
                        className="w-auto py-1.5 text-sm"
                        value={m.role}
                        aria-label="Rol"
                        onChange={(e) => run('role', async () => (await setMemberRole(org.id, m.user_id, e.target.value as 'admin' | 'miembro'), reload()), 'Rol cambiado.')}
                      >
                        <option value="admin">Administrador</option>
                        <option value="miembro">Miembro</option>
                      </Select>
                      <Button
                        variant="danger"
                        className="px-3 py-1.5"
                        onClick={() => confirm(`¿Quitar a ${m.display_name || m.email} del equipo?`) && run('rm', async () => (await removeMember(org.id, m.user_id), reload()), 'Quitado del equipo.')}
                      >
                        Quitar
                      </Button>
                    </>
                  ) : (
                    <Badge tone={m.role === 'admin' ? 'blue' : 'gray'}>{m.role === 'admin' ? 'Administrador' : 'Miembro'}</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-black/50">Los administradores pueden cambiar el código, el nombre de la empresa y quitar personas. Todos pueden crear pruebas y ver resultados.</p>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-bold">Tu cuenta</h2>
          <div className="text-sm text-black/60">{session.user.email}</div>
          <div className="flex gap-2">
            <Input label="Tu nombre" value={myName} onChange={(e) => setMyName(e.target.value)} />
            <Button
              className="self-end"
              variant="secondary"
              disabled={!myName.trim() || myName === membership.display_name}
              busy={busy === 'name'}
              onClick={() => run('name', async () => (await setDisplayName(org.id, me, myName), await reloadMemberships(), reload()), 'Nombre guardado.')}
            >
              Guardar
            </Button>
          </div>
          <div className="flex gap-2">
            <Input label="Contraseña nueva" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <Button
              className="self-end"
              variant="secondary"
              disabled={pw.length < 6}
              busy={busy === 'pw'}
              onClick={() => run('pw', async () => (await changePassword(pw), setPw('')), 'Contraseña cambiada.')}
            >
              Cambiar
            </Button>
          </div>
          {isAdmin && admins <= 1 && (members?.length ?? 0) > 1 && (
            <p className="text-xs text-black/50">Eres el único administrador: si te vas, nombra a otro antes.</p>
          )}
          <div className="flex flex-wrap gap-2 border-t border-black/5 pt-4">
            <Button variant="secondary" onClick={() => signOut()}>
              Cerrar sesión
            </Button>
            <Button
              variant="danger"
              disabled={isAdmin && admins <= 1 && (members?.length ?? 0) > 1}
              onClick={() =>
                confirm(`¿Salir de ${org.name}? Necesitarás el código para volver.`) &&
                run('leave', async () => (await removeMember(org.id, me), await reloadMemberships()), 'Saliste del equipo.')
              }
            >
              Salir de esta empresa
            </Button>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-bold">Empresas</h2>
          <p className="text-sm text-black/60">Si trabajas con más de una empresa o área, cambia aquí entre ellas.</p>
          {memberships.length > 1 && (
            <Select value={org.id} onChange={(e) => switchOrg(e.target.value)} aria-label="Empresa">
              {memberships.map((m) => (
                <option key={m.org.id} value={m.org.id}>
                  {m.org.name}
                </option>
              ))}
            </Select>
          )}
          <Button variant="secondary" onClick={() => setAdding(true)}>
            + Crear o unirme a otra
          </Button>
        </Card>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Otra empresa" wide>
        <div className="-m-4">
          <Welcome
            defaultName={membership.display_name}
            onDone={async () => {
              await reloadMemberships()
              setAdding(false)
              toast('Listo. Cámbiate de empresa aquí mismo.')
            }}
          />
        </div>
      </Modal>
    </>
  )
}
