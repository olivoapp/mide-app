# Mide: contexto para continuar

Lee esto antes de tocar el código.

- Dueño: Daniel (GitHub `olivoapp`), de Ecuador. Responde **siempre en español**, simple y directo; no es programador. Hacer commit y push a `main` está bien (GitHub Actions despliega). No crear PR salvo que lo pida.
- Qué es: app web de evaluaciones para el trabajo (parecida a Evaluar.com): selección de personal, desempeño 360°, exámenes y encuestas. Se envían por link, se responden sin cuenta y se califican solas. Ver README.
- Estructura: `src/lib/` lógica pura con pruebas (`*.test.ts`), `src/cloud/api.ts` todas las llamadas a Supabase, `src/pages/` y `src/components/` pantallas, `src/export/excel.ts` Excel (exceljs cargado solo al exportar). Rutas por hash (`src/router.ts`): `#/r/<token>` es la página pública para responder; el resto pide sesión.
- Base de datos: `supabase/schema.sql` (tablas `mide_*`, RLS, y funciones `mide_open`, `mide_start`, `mide_submit`, `mide_score`, `mide_rescore`, `mide_create_org`, `mide_join_org`). **La calificación se hace en la base de datos**; las respuestas correctas nunca se mandan a quien responde (`mide_public_questions`). Si cambias el SQL, corre `npm run test:db` (Postgres local con `supabase/tests/`) y recuérdale a Daniel que lo vuelva a ejecutar en Supabase (SQL Editor).
- Supabase: por ahora el mismo proyecto de Olivo (`kqiuezpsagqsnyldpabh`); URL y clave publishable en `src/cloud/client.ts` (públicas). Nunca pedir ni usar la `service_role`.
- Plantillas en `src/lib/templates.ts`: solo contenido libre (IPIP es dominio público; las de razonamiento son propias). No copiar pruebas comerciales.
- `npm run check` debe pasar antes de cada push.
- Nunca guardar contraseñas ni datos personales del usuario en el repo.

## Pendiente

1. Daniel debe ejecutar `supabase/schema.sql` en Supabase (SQL Editor).
2. GitHub Pages en repo privado necesita plan de pago: si no se puede, hacer el repo público o publicar en Netlify/Vercel.
3. Aviso por correo opcional (Edge Function + Resend), pasos en el README.
4. "Olvidé mi contraseña" no está: por ahora la cambia un administrador desde Supabase (Authentication → Users).
