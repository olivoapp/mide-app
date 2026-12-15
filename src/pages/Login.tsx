import { useState } from "react";
import { signIn, signUp } from "../cloud/api";
import { friendlyError } from "../cloud/errors";
import { Button, ErrorBox, Input, Logo } from "../components/ui";

export default function Login() {
  const [mode, setMode] = useState<"entrar" | "crear">("entrar");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "crear" && !name.trim()) return setError("Escribe tu nombre.");
    if (password.length < 6)
      return setError("La contraseña debe tener al menos 6 caracteres.");
    setBusy(true);
    try {
      if (mode === "entrar") await signIn(email, password);
      else await signUp(email, password, name);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-40 -right-40 size-[34rem] rounded-full bg-brand/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-32 size-[30rem] rounded-full bg-accent/40 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logo className="size-10" />
          <span className="leading-tight">
            <span className="block text-base font-extrabold tracking-[0.08em]">
              TALENT ASSESS
            </span>
            <span className="block text-[10px] font-semibold tracking-[0.28em] text-[#b9c48a] uppercase">
              Talent analytics
            </span>
          </span>
        </div>
        <div className="relative my-auto max-w-md">
          <h1 className="font-display text-5xl leading-[1.05] font-semibold tracking-tight">
            El talento correcto, <em className="text-[#b9c48a]">con datos.</em>
          </h1>
          <p className="mt-5 text-lg text-white/65">
            Vacantes, evaluaciones, ranking de candidatos y nómina en un solo
            lugar.
          </p>
          <ul className="mt-10 space-y-4 text-sm text-white/75">
            {[
              "Portal de empleos y postulación en línea",
              "Pruebas que se califican solas",
              "Ranking de ajuste y comparación de finalistas",
              "Roles de pago y legislación laboral de Ecuador",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-6 place-items-center rounded-full bg-white/10 text-xs text-[#b9c48a]">
                  ✓
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/35">
          Recruitment · Assessment · Analytics
        </p>
      </aside>
      <div className="flex min-h-dvh items-center justify-center p-4 lg:min-h-0">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center lg:text-left">
            <Logo className="mx-auto size-14 lg:hidden" />
            <h1 className="mt-4 text-3xl font-extrabold tracking-[0.06em] text-brand lg:hidden">
              TALENT ASSESS
            </h1>
            <p className="mt-1 text-xs font-semibold tracking-widest text-accent uppercase lg:hidden">
              Recruitment · Assessment · Analytics
            </p>
            <p className="mt-3 text-black/60 lg:hidden">
              Reclutamiento, selección y evaluación de talento en un solo lugar.
            </p>
            <h2 className="hidden font-display text-4xl font-semibold tracking-tight lg:block">
              {mode === "entrar" ? "Bienvenido" : "Crea tu cuenta"}
            </h2>
            <p className="mt-2 hidden text-black/55 lg:block">
              {mode === "entrar"
                ? "Entra con tu correo y contraseña."
                : "Para ti y tu equipo de talento humano."}
            </p>
          </div>
          <form
            onSubmit={submit}
            className="space-y-4 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/[0.06]"
          >
            <h2 className="text-lg font-bold">
              {mode === "entrar" ? "Entrar" : "Crear cuenta"}
            </h2>
            {mode === "crear" && (
              <Input
                label="Tu nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            )}
            <Input
              label="Correo"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            <Input
              label="Contraseña"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "entrar" ? "current-password" : "new-password"
              }
            />
            <ErrorBox>{error}</ErrorBox>
            <Button type="submit" busy={busy} className="w-full">
              {mode === "entrar" ? "Entrar" : "Crear cuenta"}
            </Button>
            <p className="text-center text-sm text-black/60">
              {mode === "entrar" ? "¿Primera vez?" : "¿Ya tienes cuenta?"}{" "}
              <button
                type="button"
                className="font-semibold text-brand"
                onClick={() => (
                  setMode(mode === "entrar" ? "crear" : "entrar"),
                  setError("")
                )}
              >
                {mode === "entrar" ? "Crea tu cuenta" : "Entra"}
              </button>
            </p>
          </form>
          <p className="mt-6 text-center text-xs text-black/40">
            ¿Te mandaron una prueba? Abre el link que te enviaron; no necesitas
            cuenta.
          </p>
        </div>
      </div>
    </div>
  );
}
