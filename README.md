# Mide · Evalúa a tu equipo

App web para **escoger personal, evaluar el desempeño, tomar exámenes y hacer encuestas**. Las pruebas se mandan por link (WhatsApp o correo), se responden desde el celular sin crear cuenta y **se califican solas**.

## Qué hace

- **4 tipos de prueba:** selección de personal, evaluación de desempeño (360°), examen de conocimientos y encuesta interna (puede ser anónima).
- **Plantillas listas:** personalidad (Cinco Grandes, IPIP de dominio público), razonamiento lógico y numérico, atención al cliente, desempeño por competencias y clima laboral. Todo se puede cambiar.
- **Preguntas:** una opción, varias opciones, escala del 1 al 5 (agrupada por lo que mide, con preguntas al revés) y respuesta escrita. Puntos, nota mínima, tiempo límite, mezclar el orden y mostrar el puntaje al terminar.
- **Envío:** un link por persona (pegas la lista desde Excel) o un link abierto (para un anuncio de empleo o un grupo). Mensaje listo para WhatsApp o correo. Fecha límite opcional.
- **Calificación automática en la base de datos:** las respuestas correctas nunca llegan al navegador de quien responde.
- **Resultados:** ranking, aprobados, tiempo, promedio por dimensión o competencia, las preguntas que más se fallan, desempeño por persona (con y sin autoevaluación), resultados de encuestas y reporte individual imprimible (PDF). Exporta a **Excel**.
- **Avisos:** la app avisa en vivo cuando alguien termina; "Recuérdales" muestra a quien no ha respondido en 3 días. Correo opcional (ver abajo).
- **Equipo:** varias personas de RR. HH. comparten la misma empresa con un código de invitación.

## Cómo ponerla a funcionar (una sola vez)

1. **Base de datos.** Entra a [Supabase](https://supabase.com/dashboard) → tu proyecto → **SQL Editor** → **New query**, pega todo el contenido de [`supabase/schema.sql`](supabase/schema.sql) y toca **Run**. Se puede volver a ejecutar sin perder datos (por ejemplo, después de una actualización).
2. **Publicación.** Cada cambio en `main` se publica solo con GitHub Actions en GitHub Pages: `https://olivoapp.github.io/mide-app/`. GitHub Pages con un repo **privado** necesita un plan de pago de GitHub. Si no lo tienes, hay dos salidas: hacer el repo público (el código no tiene claves secretas; los datos están protegidos en Supabase) o publicarlo gratis en Netlify, Vercel o Cloudflare Pages conectando el repo (comando `npm run build`, carpeta `dist`).
3. Abre la app, **crea tu cuenta**, crea tu empresa y comparte el **código** (pestaña Equipo) con tus compañeros.

### Supabase

Por defecto usa el mismo proyecto de Supabase que Olivo (`src/cloud/client.ts`); las tablas de Mide empiezan con `mide_` y no tocan las de Olivo. Para usar un proyecto propio: créalo, ejecuta `supabase/schema.sql` y cambia la URL y la clave **publishable** en `src/cloud/client.ts` (o las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`). Nunca uses la clave `service_role` en la app.

### Aviso por correo (opcional)

1. Crea una cuenta gratis en [resend.com](https://resend.com) y copia tu API key.
2. En Supabase → **Edge Functions** → crea la función `aviso-completada` con el código de [`supabase/functions/aviso-completada/index.ts`](supabase/functions/aviso-completada/index.ts). En **Edge Functions → Secrets** agrega `RESEND_API_KEY`.
3. En **Database → Webhooks** crea uno: tabla `mide_responses`, evento **Insert**, tipo **Supabase Edge Function** → `aviso-completada`.
4. En cada prueba → Ajustes → "Avisarme por correo" escribe el correo que recibe los avisos.

## Para programar

```bash
npm install
npm run dev      # http://localhost:5173
npm run check    # tipos + lint + pruebas + build
npm run test:db  # prueba supabase/schema.sql en un Postgres local (necesita psql)
```

React 19, TypeScript, Vite, Tailwind 4, Supabase y exceljs. La lógica está en `src/lib/` (con pruebas), las llamadas a Supabase en `src/cloud/api.ts`, las pantallas en `src/pages/` y `src/components/`. La calificación vive en la función `mide_score` de `supabase/schema.sql`.

> Los resultados son una ayuda para decidir, no un diagnóstico psicológico. Las pruebas psicométricas comerciales (Evaluar, Raven, 16PF, etc.) tienen derechos de autor y no se deben copiar.
