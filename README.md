# TALENT ASSESS · Reclutamiento y evaluación de talento

App web para **publicar vacantes, recibir postulaciones, evaluar candidatos y empleados** (pruebas, exámenes, desempeño 360° y encuestas). Las evaluaciones se mandan solas a cada postulante, se responden desde el celular sin crear cuenta y **se califican solas**.

## Qué hace

### Reclutamiento (fase 1: vacantes y postulación)

- **Vacantes:** cargo, área, ciudad, modalidad, contrato, sueldo (opcional), descripción, funciones, estudios mínimos, años de experiencia, conocimientos, competencias y requisitos adicionales. Estados: borrador, publicada y cerrada (con fecha de cierre opcional).
- **Batería de evaluaciones por vacante:** marcas las pruebas de la vacante y, al postular, a cada persona le llegan solas a su portal con el plazo que elijas (días).
- **Portal de empleos público** (`#/empleos/<empresa>`): lista de vacantes publicadas, para compartir por WhatsApp o redes.
- **Postulación en 6 pasos** desde el celular, sin crear cuenta: datos, formación, experiencia, cursos y conocimientos, hoja de vida (PDF o Word, hasta 5 MB) y revisión. El avance se guarda en el teléfono. Pide aceptar el aviso de privacidad (LOPDP de Ecuador) y guarda la fecha y la versión.
- **Portal del candidato** (`#/portal/<link>`): ve el estado general de su proceso, hace sus evaluaciones, corrige su hoja de vida o **borra todos sus datos**.
- **Para RR. HH.:**
  - En cada vacante, la lista de postulantes con estado, requisitos que cumple (comparación automática con lo que escribió), pruebas hechas y puntaje medio.
  - En cada postulación: estado (postulado, en evaluación, evaluado, entrevista, finalista, contratado, descartado), calificación con estrellas, notas, historial, resultados de cada prueba, hoja de vida y CV adjunto, y contacto por WhatsApp o correo.
  - **Banco de candidatos** con filtros (texto, experiencia, estudios y conocimientos).
- Ninguna decisión se toma sola: la app ordena y resume, pero las personas deciden. Los resultados de personalidad no se usan para descartar automáticamente.

### Evaluaciones

- **4 tipos de prueba:** selección de personal, evaluación de desempeño (360°), examen de conocimientos y encuesta interna (puede ser anónima).
- **Plantillas listas:** personalidad (Cinco Grandes, IPIP de dominio público), razonamiento lógico y numérico, atención al cliente, desempeño por competencias y clima laboral. Todo se puede cambiar.
- **Preguntas:** una opción, varias opciones, escala del 1 al 5 (agrupada por lo que mide, con preguntas al revés) y respuesta escrita. Puntos, nota mínima, tiempo límite, mezclar el orden y mostrar el puntaje al terminar.
- **Envío** fuera de una vacante: un link por persona (pegas la lista desde Excel) o un link abierto. Mensaje listo para WhatsApp o correo.
- **Calificación automática en la base de datos:** las respuestas correctas nunca llegan al navegador de quien responde.
- **Resultados:** ranking, aprobados, tiempo, promedio por dimensión, las preguntas que más se fallan, desempeño por persona, encuestas y reporte individual imprimible (PDF). Exporta a **Excel**.
- **Equipo:** varias personas de RR. HH. comparten la misma empresa con un código de invitación.

### Ranking y comparación (fase 2)

- **Ajuste al perfil** de 0 a 100 en cada postulación: experiencia, estudios, conocimientos y pruebas con respuesta correcta, con **pesos que eliges en cada vacante** ("Ajustar pesos"). Lo que la vacante no pide no cuenta. Las pruebas de personalidad u opinión **no suman**: solo se muestran.
- Los postulantes salen **ordenados por ajuste**. "Parcial" quiere decir que le faltan pruebas.
- **Comparación lado a lado** de 2 a 4 finalistas (ajuste, cada prueba, experiencia, estudios, conocimientos, aspiración, estado, calificación y notas), para imprimir o guardar en PDF.
- **Correo de contacto** de la empresa (Equipo): sale en el aviso de privacidad y en el portal del candidato.

### Roles (fase 3)

- **Administrador:** todo, incluido el equipo, los roles y el código de invitación.
- **Psicólogo:** todo menos el equipo; ve los resultados de personalidad.
- **Reclutador:** vacantes, candidatos, pruebas y resultados, menos personalidad.
- **Jefe de área:** mira vacantes, candidatos y pruebas con nota; califica y anota, pero no edita ni cambia estados.

Los permisos se cumplen en la base de datos, no solo en la pantalla.

**Nadie entra sin permiso:** quien usa el código queda en espera hasta que un administrador lo apruebe en Equipo. Quien crea una empresa nueva espera a que el dueño de TALENT ASSESS la apruebe.

### Nómina (fase 4)

Solo para administradores y a quienes el administrador les marque "Nómina" en Equipo. Los candidatos nunca la ven.

- **Empleados:** sueldo, ingreso y salida, región, décimos y fondos de reserva mensuales o acumulados.
- **Roles de pago:** se calculan solos cada mes (IESS, décimos, fondos de reserva); tú escribes horas extra, comisiones y descuentos. Guardar, cerrar, Excel y roles individuales para imprimir y firmar.
- **Calculadoras:** horas extra, décimos, vacaciones, liquidación (renuncia, despido, mutuo acuerdo) y utilidades.
- **Ley y fechas:** reglas del Código del Trabajo y calendario de pagos.

Es una ayuda de cálculo: revísalo con tu contador.

### Próximas fases

Recordatorios automáticos por correo, lectura de CV con IA (necesita una clave de API) y pruebas psicométricas con licencia (se compran a sus dueños; no se copian).

## Cómo ponerla a funcionar

1. **Base de datos.** En [Supabase](https://supabase.com/dashboard) → tu proyecto → **SQL Editor** → **New query**, pega todo [`supabase/schema.sql`](supabase/schema.sql) y toca **Run**. Se puede volver a ejecutar sin perder datos; **hay que hacerlo después de cada actualización del SQL**. También crea el espacio privado `mide-cv` para las hojas de vida.
2. **Publicación.** Cada cambio en `main` se publica solo con GitHub Actions en GitHub Pages (`https://olivoapp.github.io/mide-app/`). Con el repo privado GitHub Pages necesita plan de pago: hazlo público (Settings → Change visibility; el código no tiene claves secretas) y en Settings → Pages elige **GitHub Actions**.
3. **Dominio propio (recomendado).** Compra un dominio (por ejemplo en Cloudflare o Namecheap), agrega en tu DNS un registro `CNAME` `www` → `olivoapp.github.io`, y en Settings → Pages → Custom domain escribe el dominio. Luego se agrega el archivo `public/CNAME` con ese dominio.
4. Abre la app, **crea tu cuenta**, crea tu empresa y comparte el **código** (Equipo) con tus compañeros. En **Vacantes** está el link de tu portal de empleos.

### Supabase

Por defecto usa el mismo proyecto de Supabase que Olivo (`src/cloud/client.ts`); las tablas empiezan con `mide_` (nombre interno, no se cambia) y no tocan las de Olivo. Para usar un proyecto propio: créalo, ejecuta `supabase/schema.sql` y cambia la URL y la clave **publishable** en `src/cloud/client.ts` (o `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`). Nunca uses la clave `service_role` en la app.

### Aviso por correo (opcional)

1. Crea una cuenta gratis en [resend.com](https://resend.com) y copia tu API key.
2. En Supabase → **Edge Functions** crea `aviso-completada` con [`supabase/functions/aviso-completada/index.ts`](supabase/functions/aviso-completada/index.ts) y en **Secrets** agrega `RESEND_API_KEY`.
3. En **Database → Webhooks** crea uno: tabla `mide_responses`, evento **Insert**, tipo **Supabase Edge Function** → `aviso-completada`.
4. En cada prueba → Ajustes → "Avisarme por correo" escribe el correo que recibe los avisos.

Hoy los candidatos **no** reciben correo automático: al postular ven su link en pantalla y RR. HH. puede reenviarlo (WhatsApp o "Copiar su link").

## Para programar

```bash
npm install
npm run dev      # http://localhost:5173
npm run check    # tipos + lint + pruebas + build
npm run test:db  # prueba supabase/schema.sql en un Postgres local (necesita psql)
```

React 19, TypeScript, Vite, Tailwind 4 (colores de Olivo), Supabase y exceljs. Lógica en `src/lib/` (con pruebas), llamadas a Supabase en `src/cloud/api.ts`, pantallas en `src/pages/` y `src/components/`.

> Los resultados son una ayuda para decidir, no un diagnóstico psicológico. Las pruebas psicométricas comerciales (Evaluar, Raven, 16PF, etc.) tienen derechos de autor y no se deben copiar ni presentar pruebas propias como certificadas.
