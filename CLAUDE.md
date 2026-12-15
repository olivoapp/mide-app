# TALENT ASSESS: contexto para continuar

Lee esto antes de tocar el código. Antes se llamaba "Mide"; el nombre interno `mide_*` (tablas, funciones, `storageKey 'mide-auth'`, bucket `mide-cv`) **no se cambia**.

- Dueño: Daniel (GitHub `olivoapp`), de Ecuador. Responde **siempre en español**, simple y directo; no es programador. Commit y push a `main` está bien (GitHub Actions despliega). No crear PR salvo que lo pida. **No nombrar a su empresa** en la app ni en el repo: en ejemplos usar "Mi Empresa".
- Qué es: SaaS de reclutamiento y evaluación (vacantes, postulación, portal del candidato, banco de candidatos) más evaluaciones (selección, desempeño 360°, exámenes, encuestas) que se califican solas. Ver README.
- Colores: paleta de Olivo (verde oliva `#56652a`, borgoña `#7a1f2e`, negro `#151513`, crema `#f6f5f1`) en `src/index.css`.
- Estructura: `src/lib/` lógica pura con pruebas (`*.test.ts`), `src/cloud/api.ts` todas las llamadas a Supabase, `src/pages/` y `src/components/`. Rutas por hash (`src/router.ts`). Públicas (sin sesión): `#/r/<token>` responder, `#/empleos/<slug>` portal de empleos, `#/empleo/<id>[/postular]`, `#/portal/<token>` portal del candidato. El resto pide sesión.
- Base de datos: `supabase/schema.sql` (idempotente). RLS con `mide_is_member`/`mide_is_admin`; lo público va por funciones `security definer` (`mide_open`, `mide_start`, `mide_submit`, `mide_jobs`, `mide_job`, `mide_apply`, `mide_portal`, `mide_portal_update`, `mide_portal_delete`). **La calificación se hace en la base** (`mide_score`); las respuestas correctas nunca salen (`mide_public_questions`). Si cambias el SQL: `npm run test:db` (Postgres local, `supabase/tests/`) y recuérdale a Daniel ejecutarlo de nuevo en Supabase.
- Supabase: mismo proyecto de Olivo (`kqiuezpsagqsnyldpabh`); URL y clave publishable en `src/cloud/client.ts` (públicas). Nunca pedir ni usar la `service_role`.
- Reglas del producto: no copiar pruebas protegidas ni presentar las propias como certificadas; no simular integraciones que no existen; personalidad o integridad nunca descartan solas; datos personales según LOPDP (consentimiento con versión en `src/lib/consent.ts`, el candidato puede borrar sus datos).
- Manual de uso: `public/manual/index.html` (capturas en `public/manual/img/`, con datos inventados). Si cambian pantallas importantes, actualizarlo.
- Comparte dominio con Olivo (`olivoapp.github.io`): el service worker de Olivo solo responde en la raíz para no tapar `/mide-app/`. La app se compila para iOS 14+ (`build.target` en `vite.config.ts`) y muestra el error en pantalla si no arranca.
- `npm run check` debe pasar antes de cada push.
- Nunca guardar contraseñas ni datos personales reales en el repo.

## Fases

1. Vacantes y postulación: **hecha**.
2. Ranking de ajuste al perfil con pesos y comparación de finalistas: **hecha** (`src/lib/fit.ts`, `src/lib/rank.ts`, `Ranking.tsx`, `Compare.tsx`). El ajuste usa experiencia, estudios, conocimientos y pruebas con respuesta correcta; las de personalidad u opinión no suman (solo se muestran). Pesos por vacante en `mide_vacancies.weights`.
3. Roles: **hecha**. `admin`, `psicologo`, `reclutador` (por defecto al unirse; los antiguos `miembro` se convierten), `jefe`. Se cumplen en la base: `mide_role`, `mide_can_edit`, `mide_can_see_results` (personalidad = prueba de selección sin respuestas correctas: solo admin y psicólogo; el jefe solo ve pruebas con nota) y el trigger `mide_app_guard` (el jefe no cambia estados). El código de invitación solo lo lee el admin (`mide_invite_code`). En pantalla: `src/lib/roles.ts`.
4. Nómina: **hecha**. Solo admin y quien tenga `mide_members.payroll` (casilla "Nómina" en Equipo; `mide_can_payroll`). Tablas `mide_employees` y `mide_payroll_runs` (un rol por mes; cerrado no se cambia: trigger `mide_run_guard`). Cálculos en `src/lib/payroll.ts` (rol: IESS 9,45/12,15 %, fondos desde el mes 13, décimos mensuales o acumulados) y `src/lib/labor.ts` (horas extra, décimos, vacaciones, liquidación, utilidades), con pruebas. Pantallas: `src/pages/Payroll.tsx` (`#/nomina/<pestaña>`), `PayrollRunPage.tsx` (`#/nomina/rol/AAAA-MM`), `src/components/payroll/`. **Cada enero** agregar el básico del año en `SBU_BY_YEAR` (2027: $500 anunciado, falta el acuerdo ministerial) y revisar `Law.tsx`. Los candidatos nunca entran a la app de la empresa: solo usan sus links.
5. Aprobaciones: **hecha**. Quien entra con el código queda pendiente (`mide_members.approved = false`) hasta que el admin lo apruebe en Equipo. Empresas nuevas sin código esperan al dueño de la plataforma (`mide_orgs.approved`, tabla `mide_owners`, `mide_pending_orgs`, `mide_review_org`). Todos los permisos (`mide_is_member`, `mide_is_admin`, `mide_role`, `mide_can_payroll`, Storage) exigen entrada y empresa aprobadas. Pantalla de espera: `src/pages/Pending.tsx`.
6. Recordatorios y correos automáticos a candidatos (Edge Function + Resend).
7. IA para leer CV (necesita clave de API) y pruebas con licencia.

## Pendiente de Daniel

1. Ejecutar `supabase/schema.sql` en Supabase (SQL Editor) después de cada cambio del SQL.
2. Hacer el repo público y en Settings → Pages elegir "GitHub Actions" (el proxy de Claude no puede cambiar ajustes del repo).
3. Dominio propio: comprarlo; luego agregar `public/CNAME`, el registro DNS y el dominio en Settings → Pages.
4. "Olvidé mi contraseña" no está: la cambia un administrador desde Supabase.
