-- Pruebas de schema.sql. Cada "assert" falla con error si algo está mal.
\set ON_ERROR_STOP on
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'ana@empresa.ec'),
                              ('22222222-2222-2222-2222-222222222222', 'luis@empresa.ec'),
                              ('33333333-3333-3333-3333-333333333333', 'intruso@otra.ec');

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', u, false);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'email', (select email from auth.users where id = nullif(u, '')::uuid))::text, false);
end $$;

-- ===== Calificación =====
do $$
declare q jsonb := '[
  {"id":"a","type":"single","text":"2+2","options":[{"id":"x","text":"3"},{"id":"y","text":"4","correct":true}]},
  {"id":"b","type":"multi","text":"pares","points":2,"options":[{"id":"1","text":"2","correct":true},{"id":"2","text":"3"},{"id":"3","text":"4","correct":true}]},
  {"id":"c","type":"single","text":"opinión","options":[{"id":"s","text":"sí"},{"id":"n","text":"no"}]},
  {"id":"d","type":"likert","text":"ordenado","dimension":"Orden"},
  {"id":"e","type":"likert","text":"desordenado","dimension":"Orden","reverse":true},
  {"id":"f","type":"text","text":"comenta","required":false}]';
  r jsonb;
begin
  r := mide_score(q, '{"a":"y","b":["3","1"],"c":"s","d":5,"e":1,"f":"hola"}', '{"passScore":70}');
  assert (r->>'points')::numeric = 3 and (r->>'maxPoints')::numeric = 3, 'puntos completos ' || r;
  assert (r->>'percent')::numeric = 100 and (r->>'passed')::boolean, 'aprobado ' || r;
  assert (r->'dimensions'->'Orden'->>'avg')::numeric = 5 and (r->'dimensions'->'Orden'->>'pct')::numeric = 100, 'likert inverso ' || r;

  r := mide_score(q, '{"a":"x","b":["1"]}', '{"passScore":70}');
  assert (r->>'points')::numeric = 0 and (r->>'percent')::numeric = 0 and not (r->>'passed')::boolean, 'multi incompleta = 0 ' || r;

  r := mide_score(q, '{"a":"y","b":["1","2","3"]}', '{}');
  assert (r->>'points')::numeric = 1 and (r->>'percent')::numeric = 33.3 and r->'passed' = 'null', 'multi con extra = 0, sin nota mínima ' || r;

  -- Solo likert: overall = promedio de dimensiones.
  r := mide_score('[{"id":"p","type":"likert","dimension":"A"},{"id":"q","type":"likert","dimension":"B"}]', '{"p":3,"q":5}', '{}');
  assert r->'percent' = 'null' and (r->>'overall')::numeric = 75, 'overall likert ' || r;
  -- Valores fuera de escala se ignoran.
  r := mide_score('[{"id":"p","type":"likert"}]', '{"p":9}', '{}');
  assert r->'overall' = 'null', 'likert fuera de rango ' || r;
end $$;

-- Preguntas públicas no revelan respuestas.
do $$ declare p jsonb; begin
  p := mide_public_questions('[{"id":"a","type":"single","points":2,"dimension":"X","reverse":true,"options":[{"id":"x","text":"1","correct":true},{"id":"y","text":"2"}]},{"id":"b","type":"text"}]');
  assert p::text not like '%correct%' and p::text not like '%dimension%' and p::text not like '%reverse%', 'sin respuestas ' || p;
  assert p->0->'options'->0->>'id' = 'x' and p->1->>'id' = 'b', 'mantiene orden ' || p;
end $$;

-- ===== Equipo y permisos =====
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
select mide_create_org('Empresa Demo', 'Ana') as org \gset
select mide_invite_code(:'org') as code \gset
reset role;

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin assert (select count(*) from mide_orgs) = 0, 'Luis no ve la empresa antes de unirse'; end $$;
select mide_join_org(lower(:'code'), 'Luis');
do $$ begin assert (select count(*) from mide_orgs) = 1, 'Luis ve la empresa'; end $$;
-- Queda pendiente: ve el nombre de la empresa, pero no es miembro ni se puede aprobar solo.
do $$ begin assert not mide_is_member((select id from mide_orgs limit 1)), 'pendiente no es miembro'; end $$;
do $$ begin assert (select count(*) from mide_members) = 1, 'pendiente solo ve su propia fila'; end $$;
do $$ begin
  update mide_members set approved = true where user_id = auth.uid();
  if exists (select 1 from mide_members where user_id = auth.uid() and approved) then raise exception 'se aprobó solo'; end if;
exception when insufficient_privilege then null;
end $$;
reset role;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
do $$ begin assert (select count(*) from mide_members where not approved) = 1, 'Ana ve la solicitud'; end $$;
update mide_members set approved = true where user_id = '22222222-2222-2222-2222-222222222222';
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin assert mide_is_member((select id from mide_orgs limit 1)), 'aprobado ya es miembro'; end $$;
-- Un miembro no puede hacerse admin.
do $$ begin
  update mide_members set role = 'admin' where user_id = auth.uid();
  raise exception 'no debió dejar';
exception when insufficient_privilege or check_violation then null;
  when others then if sqlerrm = 'no debió dejar' then raise; end if;
end $$;
-- Ni pasarse a otra empresa cambiando org_id.
do $$ begin
  update mide_members set org_id = gen_random_uuid() where user_id = auth.uid();
  raise exception 'no debió dejar';
exception when others then if sqlerrm = 'no debió dejar' then raise; end if;
end $$;
do $$ begin
  begin perform mide_new_invite_code((select id from mide_orgs limit 1)); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'solo_admin', sqlerrm; end;
end $$;

insert into mide_tests (org_id, kind, title, questions, settings) values (:'org', 'conocimiento', 'Prueba',
  '[{"id":"a","type":"single","text":"2+2","options":[{"id":"x","text":"3"},{"id":"y","text":"4","correct":true}]},
    {"id":"f","type":"text","text":"comenta","required":false}]', '{"passScore":60,"showScore":true}')
  returning id as test \gset
insert into mide_invitations (org_id, test_id, person_name, grp) values (:'org', :'test', 'Pedro', 'Cajero') returning token as tok \gset
insert into mide_invitations (org_id, test_id, multi) values (:'org', :'test', true) returning token as open_tok \gset
reset role;

-- El intruso no ve nada ni puede crear envíos en otra empresa.
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
do $$ begin
  assert (select count(*) from mide_tests) = 0 and (select count(*) from mide_invitations) = 0, 'intruso no ve';
end $$;
do $$ begin
  insert into mide_invitations (org_id, test_id) select org_id, id from mide_tests;  -- no ve, no inserta
  begin
    insert into mide_invitations (org_id, test_id)
      values ((select org_id from mide_members limit 1), gen_random_uuid());
    raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
end $$;
reset role;

-- ===== Responder sin cuenta =====
select set_config('t.tok', :'tok', false), set_config('t.open', :'open_tok', false), set_config('t.test', :'test', false);
select pg_temp.as_user('');
set role anon;
do $$
declare o jsonb; r jsonb; tok text := current_setting('t.tok'); open_tok text := current_setting('t.open');
begin
  assert (select count(*) from mide_tests) = 0 and (select count(*) from mide_responses) = 0, 'anon no lee tablas';
  assert mide_open('no-existe')->>'status' = 'no_existe', 'no existe';

  o := mide_open(tok);
  assert o->>'status' = 'pendiente' and o->>'person_name' = 'Pedro' and o->>'org' = 'Empresa Demo', 'open ' || o;
  assert o::text not like '%correct%', 'open no revela respuestas';

  assert mide_start(tok) is not null, 'start';
  assert mide_open(tok)->>'status' = 'en_curso', 'en curso';

  begin perform mide_submit(tok, '{}'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'faltan_respuestas', sqlerrm; end;

  r := mide_submit(tok, '{"a":"y"}');
  assert (r->>'ok')::boolean and (r->>'score')::numeric = 100, 'submit ' || r;
  assert mide_open(tok)->>'status' = 'completada', 'completada';
  begin perform mide_submit(tok, '{"a":"y"}'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'ya_respondida', sqlerrm; end;

  -- Link abierto: pide nombre y acepta varias respuestas.
  begin perform mide_submit(open_tok, '{"a":"x"}'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'falta_nombre', sqlerrm; end;
  perform mide_submit(open_tok, '{"a":"x"}', 'María', 'maria@x.ec', now() - interval '5 minutes');
  perform mide_submit(open_tok, '{"a":"y"}', 'José');
  assert mide_open(open_tok)->>'status' = 'pendiente', 'link abierto sigue abierto';
end $$;
reset role;

-- El equipo ve las respuestas con su puntaje; el intruso no.
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin
  assert (select count(*) from mide_responses) = 3, 'equipo ve 3 respuestas';
  assert (select (score->>'overall')::numeric from mide_responses where respondent_name = 'María') = 0, 'María 0';
  assert (select grp from mide_responses where respondent_name = 'Pedro') = 'Cajero', 'grupo copiado';
  assert (select duration_sec from mide_responses where respondent_name = 'María') between 290 and 310, 'duración';
  -- Responder directo (saltándose mide_submit) no está permitido.
  begin
    insert into mide_responses (org_id, test_id, invitation_id, answers, score)
      select org_id, test_id, invitation_id, '{}', '{"overall":100}' from mide_responses limit 1;
    raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
end $$;
-- Corregir la respuesta correcta y recalificar.
do $$ declare t uuid := current_setting('t.test')::uuid; begin
  update mide_tests set questions = jsonb_set(questions, '{0,options}',
    '[{"id":"x","text":"3","correct":true},{"id":"y","text":"4"}]') where id = t;
  assert mide_rescore(t) = 3, 'recalifica 3';
  assert (select (score->>'overall')::numeric from mide_responses where respondent_name = 'María') = 100, 'María ahora 100';
end $$;
reset role;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
do $$ begin assert (select count(*) from mide_responses) = 0, 'intruso no ve respuestas'; end $$;
do $$ begin
  begin perform mide_rescore(current_setting('t.test')::uuid); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'sin_permiso', sqlerrm; end;
end $$;
reset role;

-- Encuesta anónima: no guarda el nombre.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
insert into mide_tests (org_id, kind, title, questions, settings) values (:'org', 'encuesta', 'Clima',
  '[{"id":"c1","type":"likert","text":"Me siento bien","dimension":"Bienestar"}]', '{"anonymous":true}')
  returning id as enc \gset
insert into mide_invitations (org_id, test_id, multi) values (:'org', :'enc', true) returning token as enc_tok \gset
reset role;
select set_config('t.enc', :'enc_tok', false);
set role anon;
do $$ begin perform mide_submit(current_setting('t.enc'), '{"c1":4}', 'Se me escapó el nombre', 'x@y.z'); end $$;
reset role;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
do $$ begin
  assert (select respondent_name = '' and respondent_email is null and (score->'dimensions'->'Bienestar'->>'pct')::numeric = 75
          from mide_responses where test_id = (select id from mide_tests where title = 'Clima')), 'anónima';
  -- Archivar la prueba cierra sus links.
  update mide_tests set archived = true where title = 'Clima';
end $$;
reset role;
set role anon;
do $$ begin
  assert mide_open(current_setting('t.enc'))->>'status' = 'cerrada', 'archivada = cerrada';
end $$;
reset role;

\echo 'TODAS LAS PRUEBAS PASARON'
