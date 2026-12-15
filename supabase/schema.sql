-- =====================================================================
-- TALENT ASSESS · Reclutamiento, selección y evaluación de talento
-- (las tablas se llaman mide_* por el nombre original del proyecto; no cambiarlas)
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run.
-- Se puede volver a ejecutar sin perder datos (todo es "if not exists"
-- o "create or replace").
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tablas ----------

-- Empresa o equipo de trabajo. Todo lo demás cuelga de aquí.
create table if not exists public.mide_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at timestamptz not null default now()
);

-- Personas que administran (recursos humanos, jefes).
create table if not exists public.mide_members (
  org_id uuid not null references public.mide_orgs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'reclutador' check (role in ('admin', 'psicologo', 'reclutador', 'jefe')),
  display_name text not null default '',
  email text,
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists mide_members_user_idx on public.mide_members (user_id);
-- Roles (fase 3). Los antiguos "miembro" pasan a "reclutador" (podían hacer lo mismo).
alter table public.mide_members drop constraint if exists mide_members_role_check;
update public.mide_members set role = 'reclutador' where role not in ('admin', 'psicologo', 'reclutador', 'jefe');
alter table public.mide_members add constraint mide_members_role_check check (role in ('admin', 'psicologo', 'reclutador', 'jefe'));
alter table public.mide_members alter column role set default 'reclutador';
-- Aprobación: quien entra con el código queda pendiente hasta que un administrador lo apruebe.
-- Los que ya estaban quedan aprobados (default true); mide_join_org inserta false.
alter table public.mide_members add column if not exists approved boolean not null default true;
-- Empresas nuevas: las aprueba el dueño de TALENT ASSESS (mide_owners). Las que ya existían quedan aprobadas.
alter table public.mide_orgs add column if not exists approved boolean not null default true;
create table if not exists public.mide_owners (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.mide_owners enable row level security;
revoke all on public.mide_owners from anon, authenticated;
-- La primera vez: los administradores de las empresas que ya existen son los dueños.
insert into public.mide_owners (user_id)
  select distinct user_id from public.mide_members where role = 'admin' and not exists (select 1 from public.mide_owners)
  on conflict do nothing;

-- Pruebas: preguntas y ajustes en JSON.
create table if not exists public.mide_tests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  kind text not null check (kind in ('seleccion', 'desempeno', 'conocimiento', 'encuesta')),
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '',
  questions jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  archived boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mide_tests_org_idx on public.mide_tests (org_id);

-- Envíos: cada link que se manda. "multi" = link abierto (muchas respuestas).
create table if not exists public.mide_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  test_id uuid not null references public.mide_tests on delete cascade,
  token text not null unique default encode(gen_random_bytes(12), 'hex'),
  multi boolean not null default false,
  person_name text not null default '',
  person_email text,
  person_phone text,
  grp text not null default '',            -- cargo, área o proceso de selección
  evaluated_name text not null default '', -- desempeño: a quién se evalúa
  relation text not null default '',       -- desempeño: jefe, compañero, autoevaluación…
  status text not null default 'pendiente'
    check (status in ('pendiente', 'en_curso', 'completada', 'cerrada')),
  expires_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists mide_inv_org_idx on public.mide_invitations (org_id);
create index if not exists mide_inv_test_idx on public.mide_invitations (test_id);

-- Respuestas con su puntaje (lo calcula la base de datos, no el navegador).
create table if not exists public.mide_responses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  test_id uuid not null references public.mide_tests on delete cascade,
  invitation_id uuid not null references public.mide_invitations on delete cascade,
  respondent_name text not null default '',
  respondent_email text,
  grp text not null default '',
  evaluated_name text not null default '',
  relation text not null default '',
  answers jsonb not null,
  score jsonb not null,
  started_at timestamptz,
  duration_sec integer,
  late boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists mide_resp_org_idx on public.mide_responses (org_id);
create index if not exists mide_resp_test_idx on public.mide_responses (test_id);
create index if not exists mide_resp_inv_idx on public.mide_responses (invitation_id);

-- ---------- Ayudas de permisos ----------

create or replace function public.mide_is_member(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid() and approved) and exists (select 1 from mide_orgs g where g.id = o and g.approved)
$$;

-- Tiene fila en la empresa, aprobada o pendiente (solo para ver el nombre de la empresa y su propia solicitud).
create or replace function public.mide_has_row(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid())
$$;

create or replace function public.mide_is_admin(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid() and role = 'admin' and approved) and exists (select 1 from mide_orgs g where g.id = o and g.approved)
$$;

-- Rol de quien usa la app en esa empresa (null si no es parte).
create or replace function public.mide_role(o uuid) returns text
language sql stable security definer set search_path = public, extensions as $$
  select role from mide_members where org_id = o and user_id = auth.uid() and approved and exists (select 1 from mide_orgs g where g.id = o and g.approved)
$$;

-- Puede crear y cambiar (vacantes, pruebas, envíos, estados). El jefe solo mira, califica y anota.
create or replace function public.mide_can_edit(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(mide_role(o) in ('admin', 'psicologo', 'reclutador'), false)
$$;

-- ¿La prueba tiene respuestas correctas (conocimientos, razonamiento)?
create or replace function public.mide_test_graded(q jsonb) returns boolean
language sql immutable set search_path = public, extensions as $$
  select exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(q) = 'array' then q else '[]'::jsonb end) e
    where e ->> 'type' in ('single', 'multi')
      and jsonb_typeof(e -> 'options') = 'array'
      and exists (select 1 from jsonb_array_elements(e -> 'options') o where o ->> 'correct' = 'true'))
$$;

-- Quién ve los resultados de una prueba:
--   admin y psicólogo: todo.
--   reclutador: todo menos personalidad (pruebas de selección sin respuestas correctas).
--   jefe: solo pruebas con respuestas correctas.
create or replace function public.mide_can_see_results(p_test uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((
    select case mide_role(t.org_id)
      when 'admin' then true
      when 'psicologo' then true
      when 'reclutador' then not (t.kind = 'seleccion' and not mide_test_graded(t.questions))
      when 'jefe' then mide_test_graded(t.questions)
      else false end
    from mide_tests t where t.id = p_test), false)
$$;

-- ---------- Reglas de acceso (RLS) ----------

alter table public.mide_orgs enable row level security;
alter table public.mide_members enable row level security;
alter table public.mide_tests enable row level security;
alter table public.mide_invitations enable row level security;
alter table public.mide_responses enable row level security;

drop policy if exists mide_orgs_select on public.mide_orgs;
create policy mide_orgs_select on public.mide_orgs for select to authenticated using (mide_has_row(id));
drop policy if exists mide_orgs_update on public.mide_orgs;
create policy mide_orgs_update on public.mide_orgs for update to authenticated using (mide_is_admin(id)) with check (mide_is_admin(id));

drop policy if exists mide_members_select on public.mide_members;
create policy mide_members_select on public.mide_members for select to authenticated using (mide_is_member(org_id) or user_id = auth.uid());
drop policy if exists mide_members_update on public.mide_members;
create policy mide_members_update on public.mide_members for update to authenticated
  using (mide_is_admin(org_id) or user_id = auth.uid())
  with check (mide_is_admin(org_id) or (user_id = auth.uid() and role = mide_role(org_id)));
-- Solo se cambia el nombre visible y el rol (nunca de empresa ni de usuario).
revoke update on public.mide_members from anon, authenticated;
grant update (display_name, role) on public.mide_members to authenticated;
revoke update on public.mide_orgs from anon, authenticated;
grant update (name) on public.mide_orgs to authenticated;
-- Correo de contacto para el aviso de privacidad (LOPDP).
alter table public.mide_orgs add column if not exists contact_email text check (contact_email is null or length(contact_email) <= 200);
grant update (name, contact_email) on public.mide_orgs to authenticated;
drop policy if exists mide_members_delete on public.mide_members;
create policy mide_members_delete on public.mide_members for delete to authenticated
  using (mide_is_admin(org_id) or user_id = auth.uid());

drop policy if exists mide_tests_all on public.mide_tests;
drop policy if exists mide_tests_select on public.mide_tests;
create policy mide_tests_select on public.mide_tests for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_tests_edit on public.mide_tests;
create policy mide_tests_edit on public.mide_tests for all to authenticated
  using (mide_can_edit(org_id)) with check (mide_can_edit(org_id));

drop policy if exists mide_inv_select on public.mide_invitations;
create policy mide_inv_select on public.mide_invitations for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_inv_insert on public.mide_invitations;
create policy mide_inv_insert on public.mide_invitations for insert to authenticated
  with check (mide_can_edit(org_id) and exists (
    select 1 from mide_tests t where t.id = test_id and t.org_id = mide_invitations.org_id));
drop policy if exists mide_inv_update on public.mide_invitations;
create policy mide_inv_update on public.mide_invitations for update to authenticated
  using (mide_can_edit(org_id)) with check (mide_can_edit(org_id));
drop policy if exists mide_inv_delete on public.mide_invitations;
create policy mide_inv_delete on public.mide_invitations for delete to authenticated using (mide_can_edit(org_id));

-- Las respuestas solo entran por mide_submit (abajo); el equipo las lee y puede borrarlas.
drop policy if exists mide_resp_select on public.mide_responses;
create policy mide_resp_select on public.mide_responses for select to authenticated
  using (mide_is_member(org_id) and mide_can_see_results(test_id));
drop policy if exists mide_resp_delete on public.mide_responses;
create policy mide_resp_delete on public.mide_responses for delete to authenticated using (mide_can_edit(org_id));

-- ---------- Equipo ----------

create or replace function public.mide_create_org(p_name text, p_display text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into mide_orgs (name) values (trim(p_name)) returning id into new_id;
  insert into mide_members (org_id, user_id, role, display_name, email)
    values (new_id, auth.uid(), 'admin', trim(coalesce(p_display, '')), auth.jwt() ->> 'email');
  return new_id;
end $$;

create or replace function public.mide_join_org(p_code text, p_display text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare o uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select id into o from mide_orgs where invite_code = upper(trim(p_code));
  if o is null then raise exception 'codigo_invalido'; end if;
  insert into mide_members (org_id, user_id, role, display_name, email, approved)
    values (o, auth.uid(), 'reclutador', trim(coalesce(p_display, '')), auth.jwt() ->> 'email', false)
    on conflict (org_id, user_id) do nothing;
  return o;
end $$;

create or replace function public.mide_new_invite_code(p_org uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare c text := upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8));
begin
  if not mide_is_admin(p_org) then raise exception 'solo_admin'; end if;
  update mide_orgs set invite_code = c where id = p_org;
  return c;
end $$;

-- ---------- Calificación ----------
-- answers: { "<id de pregunta>": valor }
--   single → id de opción · multi → [ids] · likert → 1..5 · text → texto
-- Devuelve: points, maxPoints, percent (conocimiento), dimensions (likert por
-- dimensión: avg 1-5, pct 0-100, n), overall (0-100) y passed.

create or replace function public.mide_score(q jsonb, a jsonb, s jsonb)
returns jsonb language plpgsql immutable set search_path = public, extensions as $$
declare
  item jsonb; t text; ans jsonb; pts numeric;
  earned numeric := 0; maxp numeric := 0;
  correct_ids text[]; given text[];
  v numeric; dim text; dims jsonb := '{}'::jsonb; d record;
  dim_out jsonb := '{}'::jsonb; pct numeric; overall numeric; pass numeric;
begin
  for item in select value from jsonb_array_elements(coalesce(q, '[]'::jsonb)) loop
    t := item ->> 'type';
    ans := coalesce(a, '{}'::jsonb) -> (item ->> 'id');
    if t in ('single', 'multi') then
      select array_agg(o ->> 'id' order by o ->> 'id') into correct_ids
        from jsonb_array_elements(coalesce(item -> 'options', '[]'::jsonb)) o
        where (o ->> 'correct')::boolean is true;
      if correct_ids is null then continue; end if; -- sin respuesta correcta: no suma puntos
      pts := greatest(coalesce((item ->> 'points')::numeric, 1), 0);
      maxp := maxp + pts;
      if ans is null or jsonb_typeof(ans) = 'null' then continue; end if;
      if jsonb_typeof(ans) = 'array' then
        select array_agg(x order by x) into given from (select distinct jsonb_array_elements_text(ans) as x) g;
      else
        given := array[ans #>> '{}'];
      end if;
      if given = correct_ids then earned := earned + pts; end if;
    elsif t = 'likert' then
      if ans is null or jsonb_typeof(ans) <> 'number' then continue; end if;
      v := (ans #>> '{}')::numeric;
      if v < 1 or v > 5 then continue; end if;
      if (item ->> 'reverse')::boolean is true then v := 6 - v; end if;
      dim := coalesce(nullif(trim(item ->> 'dimension'), ''), 'General');
      dims := jsonb_set(dims, array[dim], jsonb_build_object(
        'sum', coalesce((dims -> dim ->> 'sum')::numeric, 0) + v,
        'n', coalesce((dims -> dim ->> 'n')::int, 0) + 1));
    end if;
  end loop;

  for d in select key, value from jsonb_each(dims) loop
    dim_out := dim_out || jsonb_build_object(d.key, jsonb_build_object(
      'avg', round((d.value ->> 'sum')::numeric / (d.value ->> 'n')::numeric, 2),
      'pct', round(((d.value ->> 'sum')::numeric / (d.value ->> 'n')::numeric - 1) / 4 * 100),
      'n', (d.value ->> 'n')::int));
  end loop;

  if maxp > 0 then pct := round(earned / maxp * 100, 1); end if;
  if pct is not null then
    overall := pct;
  elsif dim_out <> '{}'::jsonb then
    select round(avg((value ->> 'pct')::numeric), 1) into overall from jsonb_each(dim_out);
  end if;
  pass := nullif(s ->> 'passScore', '')::numeric;

  return jsonb_build_object(
    'points', earned, 'maxPoints', maxp, 'percent', pct,
    'dimensions', dim_out, 'overall', overall,
    'passed', case when pass is null or overall is null then null else overall >= pass end);
end $$;

-- Preguntas sin las respuestas correctas (lo que ve quien responde).
create or replace function public.mide_public_questions(q jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(
    (item - 'correct' - 'reverse' - 'dimension' - 'points')
    || case when item ? 'options' then jsonb_build_object('options',
         (select coalesce(jsonb_agg(o - 'correct' order by k), '[]'::jsonb)
            from jsonb_array_elements(item -> 'options') with ordinality as x(o, k)))
       else '{}'::jsonb end
    order by n), '[]'::jsonb)
  from jsonb_array_elements(coalesce(q, '[]'::jsonb)) with ordinality as e(item, n)
$$;

-- ---------- Responder (sin cuenta, con el link) ----------

create or replace function public.mide_open(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare inv mide_invitations; t mide_tests; org_name text;
begin
  select * into inv from mide_invitations where token = p_token;
  if not found then return jsonb_build_object('status', 'no_existe'); end if;
  select * into t from mide_tests where id = inv.test_id;
  select name into org_name from mide_orgs where id = inv.org_id;
  if inv.status in ('completada', 'cerrada') or t.archived then
    return jsonb_build_object('status', case when t.archived then 'cerrada' else inv.status end, 'org', org_name);
  end if;
  if inv.expires_at is not null and inv.expires_at < now() then
    return jsonb_build_object('status', 'vencida', 'org', org_name);
  end if;
  return jsonb_build_object(
    'status', inv.status,
    'org', org_name,
    'multi', inv.multi,
    'person_name', inv.person_name,
    'evaluated_name', inv.evaluated_name,
    'relation', inv.relation,
    'started_at', inv.started_at,
    'now', now(),
    'test', jsonb_build_object(
      'title', t.title, 'kind', t.kind, 'description', t.description,
      'settings', jsonb_build_object(
        'intro', t.settings -> 'intro',
        'timeLimitMin', t.settings -> 'timeLimitMin',
        'scaleLabels', t.settings -> 'scaleLabels',
        'anonymous', t.settings -> 'anonymous',
        'shuffle', t.settings -> 'shuffle',
        'askEmail', t.settings -> 'askEmail',
        'showScore', t.settings -> 'showScore'),
      'questions', mide_public_questions(t.questions)));
end $$;

create or replace function public.mide_start(p_token text)
returns timestamptz language plpgsql security definer set search_path = public, extensions as $$
declare inv mide_invitations;
begin
  select * into inv from mide_invitations where token = p_token for update;
  if not found then raise exception 'no_existe'; end if;
  if inv.multi then return now(); end if;
  if inv.status not in ('pendiente', 'en_curso') then raise exception 'ya_respondida'; end if;
  update mide_invitations set started_at = coalesce(started_at, now()), status = 'en_curso'
    where id = inv.id returning started_at into inv.started_at;
  return inv.started_at;
end $$;

create or replace function public.mide_submit(
  p_token text, p_answers jsonb, p_name text default null, p_email text default null, p_started timestamptz default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  inv mide_invitations; t mide_tests; sc jsonb; started timestamptz; dur integer;
  anon boolean; who text; mail text; missing integer; lim numeric;
begin
  select * into inv from mide_invitations where token = p_token for update;
  if not found then raise exception 'no_existe'; end if;
  select * into t from mide_tests where id = inv.test_id;
  if t.archived or inv.status = 'cerrada' then raise exception 'cerrada'; end if;
  if inv.status = 'completada' then raise exception 'ya_respondida'; end if;
  if inv.expires_at is not null and inv.expires_at < now() then raise exception 'vencida'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 200000 then
    raise exception 'respuestas_invalidas';
  end if;

  -- Preguntas obligatorias sin responder.
  select count(*) into missing from jsonb_array_elements(t.questions) q
   where coalesce((q ->> 'required')::boolean, true)
     and (p_answers -> (q ->> 'id') is null
          or jsonb_typeof(p_answers -> (q ->> 'id')) = 'null'
          or p_answers ->> (q ->> 'id') = ''
          or p_answers -> (q ->> 'id') = '[]'::jsonb);
  if missing > 0 then raise exception 'faltan_respuestas'; end if;

  anon := coalesce((t.settings ->> 'anonymous')::boolean, false);
  if inv.multi then
    if (select count(*) from mide_responses where invitation_id = inv.id) >= 5000 then raise exception 'limite'; end if;
    started := case when p_started between now() - interval '1 day' and now() then p_started else now() end;
    who := left(trim(coalesce(p_name, '')), 120);
    mail := nullif(left(trim(coalesce(p_email, '')), 200), '');
    if not anon and who = '' then raise exception 'falta_nombre'; end if;
  else
    started := coalesce(inv.started_at, now());
    who := inv.person_name;
    mail := coalesce(nullif(left(trim(coalesce(p_email, '')), 200), ''), inv.person_email);
  end if;
  if anon then who := ''; mail := null; end if;

  dur := extract(epoch from now() - started)::integer;
  lim := nullif(t.settings ->> 'timeLimitMin', '')::numeric;
  sc := mide_score(t.questions, p_answers, t.settings);

  insert into mide_responses (org_id, test_id, invitation_id, respondent_name, respondent_email,
      grp, evaluated_name, relation, answers, score, started_at, duration_sec, late)
    values (inv.org_id, inv.test_id, inv.id, who, mail, inv.grp, inv.evaluated_name, inv.relation,
      p_answers, sc, started, dur, lim is not null and dur > lim * 60 + 120);

  if not inv.multi then
    update mide_invitations set status = 'completada', completed_at = now(),
      started_at = coalesce(started_at, started) where id = inv.id;
    if inv.application_id is not null then perform mide_after_eval(inv.application_id, t.title); end if;
  end if;

  return jsonb_build_object('ok', true,
    'score', case when coalesce((t.settings ->> 'showScore')::boolean, false) then sc -> 'overall' else null end);
end $$;

-- Recalificar: si corriges una respuesta correcta después de que ya respondieron.
create or replace function public.mide_rescore(p_test uuid)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare t mide_tests; n integer;
begin
  select * into t from mide_tests where id = p_test;
  if not found or not mide_can_edit(t.org_id) then raise exception 'sin_permiso'; end if;
  update mide_responses set score = mide_score(t.questions, answers, t.settings) where test_id = p_test;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- Permisos de ejecución ----------

revoke all on function public.mide_score(jsonb, jsonb, jsonb) from public;
grant execute on function public.mide_score(jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.mide_open(text) to anon, authenticated;
grant execute on function public.mide_start(text) to anon, authenticated;
grant execute on function public.mide_submit(text, jsonb, text, text, timestamptz) to anon, authenticated;
revoke all on function public.mide_create_org(text, text) from public, anon;
revoke all on function public.mide_join_org(text, text) from public, anon;
revoke all on function public.mide_new_invite_code(uuid) from public, anon;
grant execute on function public.mide_create_org(text, text) to authenticated;
grant execute on function public.mide_join_org(text, text) to authenticated;
grant execute on function public.mide_new_invite_code(uuid) to authenticated;
revoke all on function public.mide_rescore(uuid) from public, anon;
grant execute on function public.mide_rescore(uuid) to authenticated;

-- ---------- Avisos en vivo (la app se entera cuando alguien termina) ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and tablename = 'mide_responses') then
    alter publication supabase_realtime add table public.mide_responses;
  end if;
end $$;

-- =====================================================================
-- RECLUTAMIENTO: vacantes, candidatos, postulaciones y baterías
-- =====================================================================

-- Dirección pública del portal de empleos de cada empresa (#/empleos/<slug>).
alter table public.mide_orgs add column if not exists slug text;
create or replace function public.mide_slugify(t text) returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(translate(coalesce(t, ''),
    'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')), '[^a-z0-9]+', '-', 'g'))
$$;
update public.mide_orgs set slug = left(mide_slugify(name), 40) || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4)
  where slug is null;
alter table public.mide_orgs alter column slug set default substr(encode(gen_random_bytes(6), 'hex'), 1, 10);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'mide_orgs_slug_key') then
    alter table public.mide_orgs add constraint mide_orgs_slug_key unique (slug);
  end if;
end $$;

-- El código de invitación solo lo lee un administrador (con mide_invite_code).
revoke select on public.mide_orgs from anon, authenticated;
grant select (id, name, slug, contact_email, created_at, approved) on public.mide_orgs to authenticated;

create or replace function public.mide_invite_code(p_org uuid)
returns text language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not mide_is_admin(p_org) then raise exception 'solo_admin'; end if;
  return (select invite_code from mide_orgs where id = p_org);
end $$;
revoke all on function public.mide_invite_code(uuid) from public, anon;
grant execute on function public.mide_invite_code(uuid) to authenticated;

create table if not exists public.mide_vacancies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  area text not null default '',
  location text not null default '',
  modality text not null default '',          -- presencial, híbrido, remoto
  contract text not null default '',          -- tiempo completo, medio tiempo…
  salary text not null default '',            -- texto libre ("$600 a $800" o "a convenir")
  description text not null default '',
  functions text not null default '',
  education text not null default '',         -- requisitos académicos
  education_level text not null default '',   -- nivel mínimo (bachiller, tecnólogo, tercer nivel, cuarto nivel)
  experience_years integer not null default 0 check (experience_years between 0 and 50),
  competencies text[] not null default '{}',
  skills text[] not null default '{}',
  extra text not null default '',
  battery uuid[] not null default '{}',       -- pruebas que se asignan solas al postular
  eval_days integer not null default 7 check (eval_days between 1 and 60),
  status text not null default 'borrador' check (status in ('borrador', 'publicada', 'cerrada')),
  closes_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mide_vac_org_idx on public.mide_vacancies (org_id);
-- Pesos del ranking de ajuste al perfil (experiencia, estudios, conocimientos, pruebas).
alter table public.mide_vacancies add column if not exists weights jsonb not null default '{}'::jsonb;

-- Expediente del candidato (uno por empresa y correo). profile: ver src/lib/profile.ts
create table if not exists public.mide_candidates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  email text not null,
  full_name text not null,
  phone text not null default '',
  profile jsonb not null default '{}'::jsonb,
  cv_path text,
  consent_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, email)
);
create index if not exists mide_cand_org_idx on public.mide_candidates (org_id);

create table if not exists public.mide_applications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  vacancy_id uuid not null references public.mide_vacancies on delete cascade,
  candidate_id uuid not null references public.mide_candidates on delete cascade,
  portal_token text not null unique default encode(gen_random_bytes(16), 'hex'),
  status text not null default 'postulado' check (status in
    ('postulado', 'en_evaluacion', 'evaluado', 'entrevista', 'finalista', 'contratado', 'descartado')),
  profile jsonb not null default '{}'::jsonb,  -- copia de lo que envió en esta postulación
  cv_path text,
  notes text not null default '',
  rating integer check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vacancy_id, candidate_id)
);
create index if not exists mide_app_org_idx on public.mide_applications (org_id);
create index if not exists mide_app_vac_idx on public.mide_applications (vacancy_id);
create index if not exists mide_app_cand_idx on public.mide_applications (candidate_id);

-- Historial (registro de actividad) de cada postulación.
create table if not exists public.mide_app_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.mide_orgs on delete cascade,
  application_id uuid not null references public.mide_applications on delete cascade,
  kind text not null,
  detail text not null default '',
  actor uuid,
  created_at timestamptz not null default now()
);
create index if not exists mide_ev_app_idx on public.mide_app_events (application_id);

-- Las pruebas de una postulación son envíos normales unidos a ella.
alter table public.mide_invitations add column if not exists application_id uuid
  references public.mide_applications on delete cascade;
create index if not exists mide_inv_app_idx on public.mide_invitations (application_id);

alter table public.mide_vacancies enable row level security;
alter table public.mide_candidates enable row level security;
alter table public.mide_applications enable row level security;
alter table public.mide_app_events enable row level security;

drop policy if exists mide_vac_all on public.mide_vacancies;
drop policy if exists mide_vac_select on public.mide_vacancies;
create policy mide_vac_select on public.mide_vacancies for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_vac_edit on public.mide_vacancies;
create policy mide_vac_edit on public.mide_vacancies for all to authenticated
  using (mide_can_edit(org_id)) with check (mide_can_edit(org_id));
drop policy if exists mide_cand_all on public.mide_candidates;
drop policy if exists mide_cand_select on public.mide_candidates;
create policy mide_cand_select on public.mide_candidates for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_cand_edit on public.mide_candidates;
create policy mide_cand_edit on public.mide_candidates for all to authenticated
  using (mide_can_edit(org_id)) with check (mide_can_edit(org_id));
drop policy if exists mide_app_select on public.mide_applications;
create policy mide_app_select on public.mide_applications for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_app_update on public.mide_applications;
create policy mide_app_update on public.mide_applications for update to authenticated
  using (mide_is_member(org_id)) with check (mide_is_member(org_id));
drop policy if exists mide_app_delete on public.mide_applications;
create policy mide_app_delete on public.mide_applications for delete to authenticated using (mide_can_edit(org_id));

-- El jefe puede calificar (estrellas) y anotar, pero no cambiar el estado.
create or replace function public.mide_app_guard() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.status is distinct from old.status and auth.uid() is not null and not mide_can_edit(new.org_id) then
    raise exception 'sin_permiso';
  end if;
  return new;
end $$;
drop trigger if exists mide_app_guard on public.mide_applications;
create trigger mide_app_guard before update on public.mide_applications for each row execute function public.mide_app_guard();
-- El equipo solo cambia estado, notas y calificación (no el expediente enviado).
revoke update on public.mide_applications from anon, authenticated;
grant update (status, notes, rating, updated_at) on public.mide_applications to authenticated;
drop policy if exists mide_ev_select on public.mide_app_events;
create policy mide_ev_select on public.mide_app_events for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_ev_insert on public.mide_app_events;
create policy mide_ev_insert on public.mide_app_events for insert to authenticated
  with check (mide_is_member(org_id) and actor = auth.uid() and kind = 'nota');

-- Historial automático: postulación y cambios de estado.
create or replace function public.mide_app_log() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if tg_op = 'INSERT' then
    insert into mide_app_events (org_id, application_id, kind, detail, actor)
      values (new.org_id, new.id, 'postulo', '', auth.uid());
  elsif new.status is distinct from old.status then
    insert into mide_app_events (org_id, application_id, kind, detail, actor)
      values (new.org_id, new.id, 'estado', old.status || '→' || new.status, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists mide_app_log on public.mide_applications;
create trigger mide_app_log after insert or update on public.mide_applications
  for each row execute function mide_app_log();

-- Al terminar una prueba de una postulación: registrar y, si ya no falta ninguna, pasar a "evaluado".
create or replace function public.mide_after_eval(p_app uuid, p_title text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare a mide_applications;
begin
  select * into a from mide_applications where id = p_app;
  if not found then return; end if;
  insert into mide_app_events (org_id, application_id, kind, detail) values (a.org_id, a.id, 'prueba', p_title);
  if a.status in ('postulado', 'en_evaluacion') and not exists (
      select 1 from mide_invitations where application_id = a.id and status in ('pendiente', 'en_curso')) then
    update mide_applications set status = 'evaluado', updated_at = now() where id = a.id;
  end if;
end $$;
revoke all on function public.mide_after_eval(uuid, text) from public, anon, authenticated;

-- ---------- Portal de empleos (público) ----------

create or replace function public.mide_vacancy_public(v mide_vacancies) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'id', v.id, 'title', v.title, 'area', v.area, 'location', v.location, 'modality', v.modality,
    'contract', v.contract, 'salary', v.salary, 'description', v.description, 'functions', v.functions,
    'education', v.education, 'education_level', v.education_level, 'experience_years', v.experience_years,
    'competencies', v.competencies, 'skills', v.skills, 'extra', v.extra, 'closes_at', v.closes_at,
    'created_at', v.created_at,
    'evaluations', (select count(*) from mide_tests t where t.id = any (v.battery) and not t.archived))
$$;
revoke all on function public.mide_vacancy_public(mide_vacancies) from public, anon, authenticated;

create or replace function public.mide_jobs(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare o mide_orgs;
begin
  select * into o from mide_orgs where slug = lower(trim(p_slug));
  if not found then return jsonb_build_object('status', 'no_existe'); end if;
  return jsonb_build_object('status', 'ok', 'org', o.name, 'slug', o.slug, 'jobs', coalesce((
    select jsonb_agg(mide_vacancy_public(v) order by v.created_at desc) from mide_vacancies v
     where v.org_id = o.id and v.status = 'publicada' and (v.closes_at is null or v.closes_at > now())), '[]'::jsonb));
end $$;

create or replace function public.mide_job(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare v mide_vacancies; o mide_orgs;
begin
  select * into v from mide_vacancies where id = p_id;
  if not found or v.status <> 'publicada' then return jsonb_build_object('status', 'no_existe'); end if;
  select * into o from mide_orgs where id = v.org_id;
  if v.closes_at is not null and v.closes_at < now() then
    return jsonb_build_object('status', 'cerrada', 'org', o.name, 'slug', o.slug);
  end if;
  return jsonb_build_object('status', 'ok', 'org', o.name, 'slug', o.slug, 'org_id', o.id, 'contact', o.contact_email, 'job', mide_vacancy_public(v));
end $$;

-- Postularme: guarda el expediente, crea la postulación y asigna la batería de pruebas.
create or replace function public.mide_apply(p_vacancy uuid, p_profile jsonb, p_cv_path text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v mide_vacancies; mail text; who text; phone text; cand uuid; app mide_applications;
  tid uuid; n integer := 0; cv text; fresh boolean := false;
begin
  select * into v from mide_vacancies where id = p_vacancy;
  if not found or v.status <> 'publicada' or (v.closes_at is not null and v.closes_at < now()) then
    raise exception 'vacante_cerrada';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' or length(p_profile::text) > 100000 then
    raise exception 'datos_invalidos';
  end if;
  if coalesce((p_profile ->> 'consent')::boolean, false) is not true then raise exception 'falta_consentimiento'; end if;
  mail := lower(trim(coalesce(p_profile ->> 'email', '')));
  who := left(trim(coalesce(p_profile ->> 'full_name', '')), 160);
  phone := left(trim(coalesce(p_profile ->> 'phone', '')), 40);
  if mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  if length(who) < 3 then raise exception 'falta_nombre'; end if;
  p_profile := p_profile || jsonb_build_object('email', mail, 'full_name', who, 'phone', phone);
  -- El CV solo puede estar en la carpeta de esta empresa.
  cv := case when p_cv_path like v.org_id::text || '/%' and p_cv_path !~ '\.\.' then p_cv_path end;

  insert into mide_candidates (org_id, email, full_name, phone, profile, cv_path, consent_at, consent_version)
    values (v.org_id, mail, who, phone, p_profile, cv, now(), p_profile ->> 'consent_version')
    on conflict (org_id, email) do update set
      full_name = excluded.full_name, phone = excluded.phone, profile = excluded.profile,
      cv_path = coalesce(excluded.cv_path, mide_candidates.cv_path),
      consent_at = excluded.consent_at, consent_version = excluded.consent_version, updated_at = now()
    returning id into cand;

  insert into mide_applications (org_id, vacancy_id, candidate_id, profile, cv_path)
    values (v.org_id, v.id, cand, p_profile, cv)
    on conflict (vacancy_id, candidate_id) do nothing
    returning * into app;
  if app.id is null then
    -- Ya había postulado a esta vacante: no se repiten las pruebas.
    select * into app from mide_applications where vacancy_id = v.id and candidate_id = cand;
  else
    fresh := true;
    foreach tid in array v.battery loop
      if exists (select 1 from mide_tests where id = tid and org_id = v.org_id and not archived) then
        insert into mide_invitations (org_id, test_id, person_name, person_email, person_phone, grp, application_id, expires_at)
          values (v.org_id, tid, who, mail, nullif(phone, ''), v.title, app.id, now() + make_interval(days => v.eval_days));
        n := n + 1;
      end if;
    end loop;
    if n > 0 then update mide_applications set status = 'en_evaluacion' where id = app.id; end if;
  end if;
  return jsonb_build_object('portal', app.portal_token, 'new', fresh, 'evaluations', n);
end $$;

-- Portal del candidato: estado y pruebas pendientes, con su link secreto.
create or replace function public.mide_portal(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare a mide_applications; v mide_vacancies; o mide_orgs;
begin
  select * into a from mide_applications where portal_token = p_token;
  if not found then return jsonb_build_object('status', 'no_existe'); end if;
  select * into v from mide_vacancies where id = a.vacancy_id;
  select * into o from mide_orgs where id = a.org_id;
  return jsonb_build_object(
    'status', 'ok', 'org', o.name, 'slug', o.slug, 'org_id', o.id, 'contact', o.contact_email,
    'vacancy', jsonb_build_object('id', v.id, 'title', v.title),
    -- El candidato ve un estado general (no los internos del equipo).
    'stage', case a.status
      when 'postulado' then 'recibida' when 'en_evaluacion' then 'evaluaciones'
      when 'contratado' then 'seleccionado' when 'descartado' then 'finalizado' else 'revision' end,
    'applied_at', a.created_at,
    'profile', a.profile,
    'has_cv', a.cv_path is not null,
    'tests', coalesce((
      select jsonb_agg(jsonb_build_object('token', i.token, 'title', t.title, 'status',
               case when i.expires_at < now() and i.status in ('pendiente', 'en_curso') then 'vencida' else i.status end,
               'expires_at', i.expires_at, 'minutes', t.settings -> 'timeLimitMin', 'questions', jsonb_array_length(t.questions))
             order by i.created_at)
        from mide_invitations i join mide_tests t on t.id = i.test_id where i.application_id = a.id), '[]'::jsonb));
end $$;

-- El candidato actualiza su CV desde el portal.
create or replace function public.mide_portal_update(p_token text, p_profile jsonb, p_cv_path text default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare a mide_applications; cv text; who text;
begin
  select * into a from mide_applications where portal_token = p_token for update;
  if not found then raise exception 'no_existe'; end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' or length(p_profile::text) > 100000 then
    raise exception 'datos_invalidos';
  end if;
  who := left(trim(coalesce(p_profile ->> 'full_name', '')), 160);
  if length(who) < 3 then raise exception 'falta_nombre'; end if;
  cv := case when p_cv_path like a.org_id::text || '/%' and p_cv_path !~ '\.\.' then p_cv_path end;
  -- El correo no se cambia desde aquí (identifica al candidato).
  p_profile := p_profile || jsonb_build_object('email', a.profile ->> 'email', 'consent', true,
                                               'consent_version', a.profile ->> 'consent_version');
  update mide_applications set profile = p_profile, cv_path = coalesce(cv, cv_path), updated_at = now() where id = a.id;
  update mide_candidates set full_name = who, phone = left(trim(coalesce(p_profile ->> 'phone', '')), 40),
    profile = p_profile, cv_path = coalesce(cv, cv_path), updated_at = now() where id = a.candidate_id;
  insert into mide_app_events (org_id, application_id, kind) values (a.org_id, a.id, 'actualizo_cv');
end $$;

-- Derecho de eliminación (LOPDP): el candidato borra sus datos de esta empresa.
create or replace function public.mide_portal_delete(p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare a mide_applications;
begin
  select * into a from mide_applications where portal_token = p_token;
  if not found then raise exception 'no_existe'; end if;
  delete from mide_candidates where id = a.candidate_id;  -- borra en cascada postulaciones, pruebas y respuestas
end $$;

grant execute on function public.mide_jobs(text) to anon, authenticated;
grant execute on function public.mide_job(uuid) to anon, authenticated;
grant execute on function public.mide_apply(uuid, jsonb, text) to anon, authenticated;
grant execute on function public.mide_portal(text) to anon, authenticated;
grant execute on function public.mide_portal_update(text, jsonb, text) to anon, authenticated;
grant execute on function public.mide_portal_delete(text) to anon, authenticated;

-- Al crear una empresa, su dirección del portal sale del nombre.
create or replace function public.mide_create_org(p_name text, p_display text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  -- La primera empresa de todas: quien la crea es el dueño de TALENT ASSESS.
  if not exists (select 1 from mide_owners) then insert into mide_owners (user_id) values (auth.uid()); end if;
  insert into mide_orgs (name, slug, approved)
    values (trim(p_name), left(coalesce(nullif(mide_slugify(p_name), ''), 'empresa'), 40) || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4),
            exists (select 1 from mide_owners where user_id = auth.uid()))
    returning id into new_id;
  insert into mide_members (org_id, user_id, role, display_name, email)
    values (new_id, auth.uid(), 'admin', trim(coalesce(p_display, '')), auth.jwt() ->> 'email');
  return new_id;
end $$;

-- ---------- Archivos de CV (Supabase Storage) ----------
-- Carpeta = id de la empresa. Cualquiera puede subir un CV a una empresa con vacantes
-- publicadas (PDF o Word, máx. 5 MB); solo el equipo de esa empresa puede verlos.
create or replace function public.mide_accepts_cv(folder text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_vacancies where org_id::text = folder and status = 'publicada')
$$;
grant execute on function public.mide_accepts_cv(text) to anon, authenticated;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('mide-cv', 'mide-cv', false, 5242880, array['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
      on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists mide_cv_upload on storage.objects';
    execute $p$create policy mide_cv_upload on storage.objects for insert to anon, authenticated
      with check (bucket_id = 'mide-cv' and public.mide_accepts_cv((storage.foldername(name))[1]))$p$;
    execute 'drop policy if exists mide_cv_read on storage.objects';
    execute $p$create policy mide_cv_read on storage.objects for select to authenticated
      using (bucket_id = 'mide-cv' and exists (select 1 from public.mide_members m
        where m.user_id = auth.uid() and m.approved and exists (select 1 from public.mide_orgs g where g.id = m.org_id and g.approved) and m.org_id::text = (storage.foldername(name))[1]))$p$;
    execute 'drop policy if exists mide_cv_delete on storage.objects';
    execute $p$create policy mide_cv_delete on storage.objects for delete to authenticated
      using (bucket_id = 'mide-cv' and exists (select 1 from public.mide_members m
        where m.user_id = auth.uid() and m.approved and exists (select 1 from public.mide_orgs g where g.id = m.org_id and g.approved) and m.org_id::text = (storage.foldername(name))[1]))$p$;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and tablename = 'mide_applications') then
    alter publication supabase_realtime add table public.mide_applications;
  end if;
end $$;

-- =====================================================================
-- NÓMINA (rol de pagos, Ecuador). Datos muy sensibles: solo el
-- administrador o quien él autorice (mide_members.payroll).
-- =====================================================================

alter table public.mide_members add column if not exists payroll boolean not null default false;

-- ¿Tiene acceso a nómina? (el administrador siempre).
create or replace function public.mide_can_payroll(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid() and approved and (role = 'admin' or payroll)) and exists (select 1 from mide_orgs g where g.id = o and g.approved)
$$;

-- El acceso propio tal como está guardado (para que nadie se lo dé a sí mismo).
create or replace function public.mide_payroll_flag(o uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select payroll from mide_members where org_id = o and user_id = auth.uid()), false)
$$;

drop policy if exists mide_members_update on public.mide_members;
create policy mide_members_update on public.mide_members for update to authenticated
  using (mide_is_admin(org_id) or user_id = auth.uid())
  with check (mide_is_admin(org_id) or (user_id = auth.uid() and role = mide_role(org_id) and payroll = mide_payroll_flag(org_id)));
grant update (display_name, role, payroll, approved) on public.mide_members to authenticated;

-- Empleados.
create table if not exists public.mide_employees (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  id_number text not null default '',
  position text not null default '',
  area text not null default '',
  email text not null default '',
  start_date date not null default current_date,
  end_date date,
  salary numeric(12, 2) not null default 0 check (salary >= 0 and salary <= 1000000),
  region text not null default 'sierra' check (region in ('sierra', 'costa')),
  -- true: se paga cada mes en el rol; false: se acumula y se paga en la fecha de ley.
  d13_monthly boolean not null default false,
  d14_monthly boolean not null default false,
  reserve_monthly boolean not null default false,
  candidate_id uuid references public.mide_candidates on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mide_emp_org_idx on public.mide_employees (org_id);

-- Roles de pago por mes: lo que se escribió (inputs) y el cálculo guardado (lines).
create table if not exists public.mide_payroll_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.mide_orgs on delete cascade,
  period date not null check (extract(day from period) = 1),
  status text not null default 'borrador' check (status in ('borrador', 'cerrado')),
  inputs jsonb not null default '{}'::jsonb,
  lines jsonb not null default '[]'::jsonb,
  totals jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, period)
);

alter table public.mide_employees enable row level security;
alter table public.mide_payroll_runs enable row level security;
revoke all on public.mide_employees, public.mide_payroll_runs from anon;

drop policy if exists mide_emp_all on public.mide_employees;
create policy mide_emp_all on public.mide_employees for all to authenticated
  using (mide_can_payroll(org_id)) with check (mide_can_payroll(org_id));
drop policy if exists mide_run_all on public.mide_payroll_runs;
create policy mide_run_all on public.mide_payroll_runs for all to authenticated
  using (mide_can_payroll(org_id)) with check (mide_can_payroll(org_id));

-- Un rol cerrado ya no se cambia (solo se puede reabrir).
create or replace function public.mide_run_guard() returns trigger
language plpgsql set search_path = public, extensions as $$
begin
  if tg_op = 'UPDATE' and old.status = 'cerrado' and new.status = 'cerrado' then
    raise exception 'rol_cerrado';
  end if;
  if tg_op = 'DELETE' and old.status = 'cerrado' then raise exception 'rol_cerrado'; end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return coalesce(new, old);
end $$;
drop trigger if exists mide_run_guard on public.mide_payroll_runs;
create trigger mide_run_guard before update or delete on public.mide_payroll_runs for each row execute function public.mide_run_guard();


-- ---------- Aprobaciones ----------
-- Quien entra con el código queda pendiente (mide_members.approved) hasta que el administrador lo apruebe.
-- Quien crea una empresa nueva espera a que el dueño de TALENT ASSESS la apruebe (mide_orgs.approved).

create or replace function public.mide_is_owner() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from mide_owners where user_id = auth.uid())
$$;
revoke all on function public.mide_is_owner() from public, anon;
grant execute on function public.mide_is_owner() to authenticated;

create or replace function public.mide_pending_orgs()
returns table (id uuid, name text, created_at timestamptz, admin_name text, admin_email text)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not mide_is_owner() then raise exception 'solo_dueno'; end if;
  return query
    select o.id, o.name, o.created_at, m.display_name, m.email
    from mide_orgs o left join mide_members m on m.org_id = o.id and m.role = 'admin'
    where not o.approved order by o.created_at;
end $$;
revoke all on function public.mide_pending_orgs() from public, anon;
grant execute on function public.mide_pending_orgs() to authenticated;

-- Aprobar (true) o rechazar (false: se borra la empresa y su solicitud).
create or replace function public.mide_review_org(p_org uuid, p_ok boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not mide_is_owner() then raise exception 'solo_dueno'; end if;
  if p_ok then update mide_orgs set approved = true where id = p_org;
  else delete from mide_orgs where id = p_org and not approved;
  end if;
end $$;
revoke all on function public.mide_review_org(uuid, boolean) from public, anon;
grant execute on function public.mide_review_org(uuid, boolean) to authenticated;
