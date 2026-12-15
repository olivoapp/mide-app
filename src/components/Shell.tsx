import { useEffect, type ReactNode } from "react";
import { amOwner, listMembers, pendingOrgs, watchResponses } from "../cloud/api";
import { useAsync } from "../app/useAsync";
import { useApp } from "../app/context";
import { toast } from "../lib/toast";
import { href, useRoute } from "../router";
import { Empty, Logo } from "./ui";
import { canEdit, canPayroll } from "../lib/roles";
import Home from "../pages/Home";
import Tests from "../pages/Tests";
import TestPage from "../pages/TestPage";
import ResponseDetail from "../pages/ResponseDetail";
import Team from "../pages/Team";
import Preview from "../pages/Preview";
import Vacancies from "../pages/Vacancies";
import VacancyPage from "../pages/VacancyPage";
import ApplicationPage from "../pages/ApplicationPage";
import Candidates from "../pages/Candidates";
import CandidatePage from "../pages/CandidatePage";
import Payroll from "../pages/Payroll";
import PayrollRunPage from "../pages/PayrollRunPage";

const NAV = [
  {
    id: "",
    label: "Inicio",
    icon: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  },
  {
    id: "vacantes",
    label: "Vacantes",
    icon: "M9 6V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1m-11 0h16a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1zm-1 6h18",
  },
  {
    id: "candidatos",
    label: "Candidatos",
    icon: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  },
  {
    id: "pruebas",
    label: "Pruebas",
    icon: "M9 4h6m-7 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm1 5h6m-6 4h4",
  },
  { id: "nomina", label: "Nómina", icon: "M3 7h18v12H3zM3 11h18M7 15h3" },
  {
    id: "equipo",
    label: "Equipo",
    icon: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  },
];

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export default function Shell() {
  const { membership } = useApp();
  // Solicitudes por aprobar (personas con el código y, para el dueño, empresas nuevas).
  const isAdmin = membership.role === "admin";
  const { data: waiting } = useAsync(async () => {
    if (!isAdmin) return 0;
    const people = (await listMembers(membership.org.id)).filter((m) => m.approved === false).length;
    const orgs = (await amOwner()) ? (await pendingOrgs().catch(() => [])).length : 0;
    return people + orgs;
  }, [membership.org.id, isAdmin]);
  const route = useRoute();
  const [p0, p1, p2] = route.parts;
  const section =
    p0 === "prueba" || p0 === "respuesta" || p0 === "vista"
      ? "pruebas"
      : p0 === "vacante" || p0 === "postulacion"
        ? "vacantes"
        : p0 === "candidato"
          ? "candidatos"
          : (p0 ?? "");

  // Aviso en vivo cuando alguien termina.
  useEffect(
    () =>
      watchResponses(membership.org.id, (r) => {
        toast(
          `✅ ${r.respondent_name || "Alguien"} terminó una prueba${r.score?.overall != null ? ` · ${Math.round(r.score.overall)} puntos` : ""}`,
        );
        window.dispatchEvent(new CustomEvent("mide:response"));
      }),
    [membership.org.id],
  );

  const editor = canEdit(membership.role);
  const payroll = canPayroll(membership);
  const nav = NAV.filter(
    (n) => (editor || n.id !== "pruebas") && (payroll || n.id !== "nomina"),
  );

  let page: ReactNode;
  if (!editor && (p0 === "pruebas" || p0 === "prueba" || p0 === "vista"))
    page = (
      <Empty title="Esta sección no es para tu rol">
        Como jefe de área ves las vacantes y los candidatos. Las pruebas las
        maneja el equipo de selección.
      </Empty>
    );
  else if (p0 === "nomina" && !payroll)
    page = (
      <Empty title="No tienes acceso a nómina">
        Pídele a un administrador que te dé acceso en Equipo.
      </Empty>
    );
  else if (p0 === "nomina" && p1 === "rol" && p2)
    page = <PayrollRunPage key={p2} ym={p2} />;
  else if (p0 === "nomina") page = <Payroll tab={p1} />;
  else if (p0 === "pruebas") page = <Tests />;
  else if (p0 === "prueba" && p1) page = <TestPage id={p1} tab={p2} />;
  else if (p0 === "respuesta" && p1) page = <ResponseDetail id={p1} />;
  else if (p0 === "vista" && p1) page = <Preview id={p1} />;
  else if (p0 === "equipo") page = <Team />;
  else if (p0 === "vacantes") page = <Vacancies />;
  else if (p0 === "vacante" && p1) page = <VacancyPage id={p1} tab={p2} />;
  else if (p0 === "postulacion" && p1) page = <ApplicationPage id={p1} />;
  else if (p0 === "candidatos") page = <Candidates />;
  else if (p0 === "candidato" && p1) page = <CandidatePage id={p1} />;
  else page = <Home />;

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-ink p-5 text-white lg:flex">
        <a href={href("/")} className="mb-8 flex items-center gap-3 px-1">
          <Logo className="size-9" />
          <span className="leading-tight">
            <span className="block text-[15px] font-extrabold tracking-[0.08em]">
              TALENT ASSESS
            </span>
            <span className="block text-[9.5px] font-semibold tracking-[0.28em] text-[#b9c48a] uppercase">
              Talent analytics
            </span>
          </span>
        </a>
        <nav className="space-y-1">
          {nav.map((n) => (
            <a
              key={n.id}
              href={href(`/${n.id}`)}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${section === n.id ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}
            >
              {section === n.id && (
                <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-[#b9c48a]" />
              )}
              <Icon d={n.icon} />
              {n.label}
              {n.id === "equipo" && !!waiting && (
                <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{waiting}</span>
              )}
            </a>
          ))}
        </nav>
        <a
          href="./manual/"
          target="_blank"
          rel="noopener"
          className="mt-auto mb-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/55 hover:bg-white/5 hover:text-white"
        >
          <Icon d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0v16m4-14h7" />
          Manual de uso
        </a>
        <a
          href={href("/equipo")}
          className="flex items-center gap-3 rounded-xl border border-white/10 p-3 hover:bg-white/5"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand font-display text-base font-semibold">
            {(membership.display_name || membership.org.name)
              .charAt(0)
              .toUpperCase()}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold">
              {membership.display_name || "Mi cuenta"}
            </span>
            <span className="block truncate text-xs text-white/50">
              {membership.org.name}
            </span>
          </span>
        </a>
      </aside>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pt-3 pb-24 lg:px-8 lg:pt-6 lg:pb-10">
        {page}
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-black/[0.06] bg-white/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgb(21_21_19/0.25)] backdrop-blur-xl lg:hidden">
        {nav.map((n) => (
          <a
            key={n.id}
            href={href(`/${n.id}`)}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${section === n.id ? "text-brand" : "text-black/45"}`}
          >
            <span className="relative">
              <Icon d={n.icon} />
              {n.id === "equipo" && !!waiting && (
                <span className="absolute -top-1.5 -right-2.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">{waiting}</span>
              )}
            </span>
            {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
