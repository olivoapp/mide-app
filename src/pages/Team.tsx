import { useState } from "react";
import {
  changePassword,
  getInviteCode,
  listMembers,
  newInviteCode,
  removeMember,
  updateOrg,
  setDisplayName,
  setMemberApproved,
  setMemberPayroll,
  amOwner,
  pendingOrgs,
  reviewOrg,
  setMemberRole,
  signOut,
} from "../cloud/api";
import { friendlyError } from "../cloud/errors";
import { useApp } from "../app/context";
import { useAsync } from "../app/useAsync";
import { toast } from "../lib/toast";
import { ROLE_ORDER, ROLES, roleLabel, type Role } from "../lib/roles";
import {
  Badge,
  Button,
  Card,
  ErrorBox,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from "../components/ui";
import Welcome from "./Welcome";

export default function Team() {
  const { session, membership, memberships, switchOrg, reloadMemberships } =
    useApp();
  const org = membership.org;
  const me = session.user.id;
  const isAdmin = membership.role === "admin";
  const {
    data: members,
    error,
    loading,
    reload,
  } = useAsync(() => listMembers(org.id), [org.id]);
  const { data: code, error: codeError, reload: reloadCode } = useAsync(
    async () => (isAdmin ? getInviteCode(org.id) : ""),
    [org.id, isAdmin],
  );
  const [orgName, setOrgName] = useState(org.name);
  const [contact, setContact] = useState(org.contact_email ?? "");
  const contactOk =
    !contact.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim());
  const [myName, setMyName] = useState(membership.display_name);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState("");
  const [adding, setAdding] = useState(false);

  async function run(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key);
    try {
      await fn();
      toast(msg);
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy("");
    }
  }

  const admins = members?.filter((m) => m.role === "admin" && m.approved !== false).length ?? 0;
  const pending = members?.filter((m) => m.approved === false) ?? [];
  const active = members?.filter((m) => m.approved !== false);
  const { data: owner } = useAsync(() => amOwner(), []);
  const { data: orgsWaiting, reload: reloadOrgs } = useAsync(async () => (owner ? pendingOrgs() : []), [owner]);

  return (
    <>
      <PageHeader title="Equipo" subtitle={org.name} />
      <div className="grid gap-4 lg:grid-cols-2">
        {isAdmin && pending.length > 0 && (
          <Card className="ring-2 ring-accent/30 lg:col-span-2">
            <h2 className="font-bold">Solicitudes para entrar ({pending.length})</h2>
            <p className="mt-1 text-sm text-black/60">Estas personas usaron el código. No ven nada hasta que las apruebes. Si no las conoces, recházalas.</p>
            <ul className="mt-3 divide-y divide-black/5">
              {pending.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-[12rem] flex-1">
                    <div className="truncate font-semibold">{m.display_name || 'Sin nombre'}</div>
                    <div className="truncate text-xs text-black/50">
                      {m.email} · pidió entrar el {new Date(m.joined_at).toLocaleDateString('es-EC')}
                    </div>
                  </div>
                  <Button busy={busy === 'ok' + m.user_id} onClick={() => run('ok' + m.user_id, async () => (await setMemberApproved(org.id, m.user_id), reload()), 'Aprobado: ya puede entrar como Reclutador.')}>
                    Aprobar
                  </Button>
                  <Button
                    variant="danger"
                    busy={busy === 'no' + m.user_id}
                    onClick={() => confirm(`¿Rechazar a ${m.display_name || m.email}?`) && run('no' + m.user_id, async () => (await removeMember(org.id, m.user_id), reload()), 'Solicitud rechazada.')}
                  >
                    Rechazar
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {owner && orgsWaiting && orgsWaiting.length > 0 && (
          <Card className="ring-2 ring-brand/30 lg:col-span-2">
            <h2 className="font-bold">Empresas nuevas por aprobar ({orgsWaiting.length})</h2>
            <p className="mt-1 text-sm text-black/60">Alguien creó una cuenta y una empresa nueva sin código. Como dueño de TALENT ASSESS, decides si puede usar la plataforma.</p>
            <ul className="mt-3 divide-y divide-black/5">
              {orgsWaiting.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-[12rem] flex-1">
                    <div className="truncate font-semibold">{o.name}</div>
                    <div className="truncate text-xs text-black/50">
                      {[o.admin_name, o.admin_email, new Date(o.created_at).toLocaleDateString('es-EC')].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <Button busy={busy === 'ook' + o.id} onClick={() => run('ook' + o.id, async () => (await reviewOrg(o.id, true), reloadOrgs()), 'Empresa aprobada.')}>
                    Aprobar
                  </Button>
                  <Button
                    variant="danger"
                    busy={busy === 'ono' + o.id}
                    onClick={() => confirm(`¿Rechazar y borrar la empresa ${o.name}?`) && run('ono' + o.id, async () => (await reviewOrg(o.id, false), reloadOrgs()), 'Empresa rechazada.')}
                  >
                    Rechazar
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="space-y-4">
          <h2 className="font-bold">Invita a tu equipo</h2>
          <p className="text-sm text-black/60">
            {isAdmin
              ? "Tus compañeros de RR. HH. o jefes crean su cuenta en TALENT ASSESS y entran con este código. Empiezan como Reclutador; luego les eliges el rol."
              : "Para sumar a alguien, pídele el código de invitación a un administrador."}
          </p>
          {isAdmin && codeError && <ErrorBox>{codeError}</ErrorBox>}
          {isAdmin && !codeError && (
            <div className="flex items-center gap-3">
              <code className="rounded-xl bg-brand-soft px-4 py-2 font-mono text-2xl font-bold tracking-widest text-brand">
                {code ?? "…"}
              </code>
              <Button
                variant="secondary"
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(code ?? "")
                    .then(() => toast("Código copiado."))
                }
              >
                Copiar
              </Button>
            </div>
          )}
          {isAdmin && (
            <Button
              variant="ghost"
              busy={busy === "code"}
              onClick={() =>
                confirm(
                  "¿Cambiar el código? El viejo deja de servir (quienes ya entraron siguen dentro).",
                ) &&
                run(
                  "code",
                  async () => (await newInviteCode(org.id), reloadCode()),
                  "Código nuevo listo.",
                )
              }
            >
              Cambiar código
            </Button>
          )}
          {isAdmin && (
            <div className="grid gap-3 border-t border-black/5 pt-4">
              <Input
                label="Nombre de la empresa"
                hint="lo ven los candidatos"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
              <Input
                label="Correo de contacto"
                hint="sale en el aviso de privacidad y en el portal del candidato"
                type="email"
                placeholder="seleccion@tuempresa.com"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
              {!contactOk && (
                <p className="-mt-2 text-xs text-red-700">Revisa el correo.</p>
              )}
              <Button
                className="justify-self-start"
                variant="secondary"
                disabled={
                  !orgName.trim() ||
                  !contactOk ||
                  (orgName === org.name &&
                    contact.trim() === (org.contact_email ?? ""))
                }
                busy={busy === "org"}
                onClick={() =>
                  run(
                    "org",
                    async () => (
                      await updateOrg(org.id, orgName, contact),
                      await reloadMemberships()
                    ),
                    "Datos de la empresa guardados.",
                  )
                }
              >
                Guardar
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">
            Personas ({active?.length ?? "…"})
          </h2>
          {loading && !members ? (
            <Spinner />
          ) : error ? (
            <ErrorBox>{error}</ErrorBox>
          ) : (
            <ul className="divide-y divide-black/5">
              {active!.map((m) => (
                <li
                  key={m.user_id}
                  className="flex flex-wrap items-center gap-2 py-3"
                >
                  <div className="min-w-[12rem] flex-1">
                    <div className="truncate font-semibold">
                      {m.display_name || "Sin nombre"}{" "}
                      {m.user_id === me && (
                        <span className="font-normal text-black/40">(tú)</span>
                      )}
                    </div>
                    <div className="truncate text-xs text-black/50">
                      {m.email}
                    </div>
                  </div>
                  {isAdmin && m.user_id !== me ? (
                    <>
                      <Select
                        className="w-auto py-1.5 text-sm"
                        value={m.role}
                        aria-label="Rol"
                        onChange={(e) =>
                          run(
                            "role",
                            async () => (
                              await setMemberRole(
                                org.id,
                                m.user_id,
                                e.target.value as Role,
                              ),
                              reload()
                            ),
                            "Rol cambiado.",
                          )
                        }
                      >
                        {ROLE_ORDER.map((r) => (
                          <option key={r} value={r}>
                            {ROLES[r].label}
                          </option>
                        ))}
                      </Select>
                      {m.role !== "admin" && (
                        <label
                          className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-black/70 ring-1 ring-black/10"
                          title="Puede ver y hacer los roles de pago"
                        >
                          <input
                            type="checkbox"
                            className="size-4 accent-[#56652a]"
                            checked={!!m.payroll}
                            onChange={(e) =>
                              run(
                                "pay",
                                async () => (
                                  await setMemberPayroll(
                                    org.id,
                                    m.user_id,
                                    e.target.checked,
                                  ),
                                  reload()
                                ),
                                e.target.checked
                                  ? "Ahora tiene acceso a nómina."
                                  : "Ya no tiene acceso a nómina.",
                              )
                            }
                          />
                          Nómina
                        </label>
                      )}
                      <Button
                        variant="danger"
                        className="px-3 py-1.5"
                        onClick={() =>
                          confirm(
                            `¿Quitar a ${m.display_name || m.email} del equipo?`,
                          ) &&
                          run(
                            "rm",
                            async () => (
                              await removeMember(org.id, m.user_id),
                              reload()
                            ),
                            "Quitado del equipo.",
                          )
                        }
                      >
                        Quitar
                      </Button>
                    </>
                  ) : (
                    <span className="flex gap-1.5">
                      <Badge tone={ROLES[m.role]?.tone ?? "gray"}>
                        {roleLabel(m.role)}
                      </Badge>
                      {m.role !== "admin" && m.payroll && (
                        <Badge tone="blue">Nómina</Badge>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-3 space-y-1 text-xs text-black/60">
            {ROLE_ORDER.map((r) => (
              <li key={r}>
                <b>{ROLES[r].label}:</b> {ROLES[r].desc}
              </li>
            ))}
          </ul>
          <a
            href="./manual/"
            target="_blank"
            rel="noopener"
            className="mt-3 inline-block text-sm font-semibold text-brand"
          >
            📘 Abrir el manual de uso →
          </a>
          <p className="mt-2 text-xs text-black/40">
            Quien entra con el código empieza como Reclutador; el administrador
            le cambia el rol. <b>Nómina</b> solo la ven los administradores y a
            quienes les marques la casilla. Los candidatos nunca entran aquí:
            usan solo sus links.
          </p>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-bold">Tu cuenta</h2>
          <div className="text-sm text-black/60">{session.user.email}</div>
          <div className="flex gap-2">
            <Input
              label="Tu nombre"
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
            />
            <Button
              className="self-end"
              variant="secondary"
              disabled={!myName.trim() || myName === membership.display_name}
              busy={busy === "name"}
              onClick={() =>
                run(
                  "name",
                  async () => (
                    await setDisplayName(org.id, me, myName),
                    await reloadMemberships(),
                    reload()
                  ),
                  "Nombre guardado.",
                )
              }
            >
              Guardar
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              label="Contraseña nueva"
              type="password"
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
            <Button
              className="self-end"
              variant="secondary"
              disabled={pw.length < 6}
              busy={busy === "pw"}
              onClick={() =>
                run(
                  "pw",
                  async () => (await changePassword(pw), setPw("")),
                  "Contraseña cambiada.",
                )
              }
            >
              Cambiar
            </Button>
          </div>
          {isAdmin && admins <= 1 && (active?.length ?? 0) > 1 && (
            <p className="text-xs text-black/50">
              Eres el único administrador: si te vas, nombra a otro antes.
            </p>
          )}
          <div className="flex flex-wrap gap-2 border-t border-black/5 pt-4">
            <Button variant="secondary" onClick={() => signOut()}>
              Cerrar sesión
            </Button>
            <Button
              variant="danger"
              disabled={isAdmin && admins <= 1 && (active?.length ?? 0) > 1}
              onClick={() =>
                confirm(
                  `¿Salir de ${org.name}? Necesitarás el código para volver.`,
                ) &&
                run(
                  "leave",
                  async () => (
                    await removeMember(org.id, me),
                    await reloadMemberships()
                  ),
                  "Saliste del equipo.",
                )
              }
            >
              Salir de esta empresa
            </Button>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-bold">Empresas</h2>
          <p className="text-sm text-black/60">
            Si trabajas con más de una empresa o área, cambia aquí entre ellas.
          </p>
          {memberships.length > 1 && (
            <Select
              value={org.id}
              onChange={(e) => switchOrg(e.target.value)}
              aria-label="Empresa"
            >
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
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Otra empresa"
        wide
      >
        <div className="-m-4">
          <Welcome
            defaultName={membership.display_name}
            onDone={async () => {
              await reloadMemberships();
              setAdding(false);
              toast("Listo. Cámbiate de empresa aquí mismo.");
            }}
          />
        </div>
      </Modal>
    </>
  );
}
