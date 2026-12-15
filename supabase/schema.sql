-- =====================================================================
-- Mide · Evaluaciones de personal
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
  role text not null default 'miembro' check (role in ('admin', 'miembro')),
  display_name text not null default '',
  email text,
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists mide_members_user_idx on public.mide_members (user_id);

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
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid())
$$;

create or replace function public.mide_is_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mide_members where org_id = o and user_id = auth.uid() and role = 'admin')
$$;

-- ---------- Reglas de acceso (RLS) ----------

alter table public.mide_orgs enable row level security;
alter table public.mide_members enable row level security;
alter table public.mide_tests enable row level security;
alter table public.mide_invitations enable row level security;
alter table public.mide_responses enable row level security;

drop policy if exists mide_orgs_select on public.mide_orgs;
create policy mide_orgs_select on public.mide_orgs for select to authenticated using (mide_is_member(id));
drop policy if exists mide_orgs_update on public.mide_orgs;
create policy mide_orgs_update on public.mide_orgs for update to authenticated using (mide_is_admin(id)) with check (mide_is_admin(id));

drop policy if exists mide_members_select on public.mide_members;
create policy mide_members_select on public.mide_members for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_members_update on public.mide_members;
create policy mide_members_update on public.mide_members for update to authenticated
  using (mide_is_admin(org_id) or user_id = auth.uid())
  with check (mide_is_admin(org_id) or (user_id = auth.uid() and role = 'miembro' and mide_is_member(org_id)));
-- Solo se cambia el nombre visible y el rol (nunca de empresa ni de usuario).
revoke update on public.mide_members from anon, authenticated;
grant update (display_name, role) on public.mide_members to authenticated;
revoke update on public.mide_orgs from anon, authenticated;
grant update (name) on public.mide_orgs to authenticated;
drop policy if exists mide_members_delete on public.mide_members;
create policy mide_members_delete on public.mide_members for delete to authenticated
  using (mide_is_admin(org_id) or user_id = auth.uid());

drop policy if exists mide_tests_all on public.mide_tests;
create policy mide_tests_all on public.mide_tests for all to authenticated
  using (mide_is_member(org_id)) with check (mide_is_member(org_id));

drop policy if exists mide_inv_select on public.mide_invitations;
create policy mide_inv_select on public.mide_invitations for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_inv_insert on public.mide_invitations;
create policy mide_inv_insert on public.mide_invitations for insert to authenticated
  with check (mide_is_member(org_id) and exists (
    select 1 from mide_tests t where t.id = test_id and t.org_id = mide_invitations.org_id));
drop policy if exists mide_inv_update on public.mide_invitations;
create policy mide_inv_update on public.mide_invitations for update to authenticated
  using (mide_is_member(org_id)) with check (mide_is_member(org_id));
drop policy if exists mide_inv_delete on public.mide_invitations;
create policy mide_inv_delete on public.mide_invitations for delete to authenticated using (mide_is_member(org_id));

-- Las respuestas solo entran por mide_submit (abajo); el equipo las lee y puede borrarlas.
drop policy if exists mide_resp_select on public.mide_responses;
create policy mide_resp_select on public.mide_responses for select to authenticated using (mide_is_member(org_id));
drop policy if exists mide_resp_delete on public.mide_responses;
create policy mide_resp_delete on public.mide_responses for delete to authenticated using (mide_is_member(org_id));

-- ---------- Equipo ----------

create or replace function public.mide_create_org(p_name text, p_display text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into mide_orgs (name) values (trim(p_name)) returning id into new_id;
  insert into mide_members (org_id, user_id, role, display_name, email)
    values (new_id, auth.uid(), 'admin', trim(coalesce(p_display, '')), auth.jwt() ->> 'email');
  return new_id;
end $$;

create or replace function public.mide_join_org(p_code text, p_display text)
returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select id into o from mide_orgs where invite_code = upper(trim(p_code));
  if o is null then raise exception 'codigo_invalido'; end if;
  insert into mide_members (org_id, user_id, role, display_name, email)
    values (o, auth.uid(), 'miembro', trim(coalesce(p_display, '')), auth.jwt() ->> 'email')
    on conflict (org_id, user_id) do nothing;
  return o;
end $$;

create or replace function public.mide_new_invite_code(p_org uuid)
returns text language plpgsql security definer set search_path = public as $$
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
returns jsonb language plpgsql immutable set search_path = public as $$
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
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
returns timestamptz language plpgsql security definer set search_path = public as $$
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
returns jsonb language plpgsql security definer set search_path = public as $$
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
  end if;

  return jsonb_build_object('ok', true,
    'score', case when coalesce((t.settings ->> 'showScore')::boolean, false) then sc -> 'overall' else null end);
end $$;

-- Recalificar: si corriges una respuesta correcta después de que ya respondieron.
create or replace function public.mide_rescore(p_test uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare t mide_tests; n integer;
begin
  select * into t from mide_tests where id = p_test;
  if not found or not mide_is_member(t.org_id) then raise exception 'sin_permiso'; end if;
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
