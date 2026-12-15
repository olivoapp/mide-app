-- Pruebas de reclutamiento (después de tests.sql).
\set ON_ERROR_STOP on
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', u, false);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'email', (select email from auth.users where id = nullif(u, '')::uuid))::text, false);
end $$;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
select id as org, slug from mide_orgs where name = 'Empresa Demo' \gset
do $$ begin assert (select slug ~ '^empresa-demo-[0-9a-f]{4}$' from mide_orgs where name = 'Empresa Demo'), 'slug'; end $$;
insert into mide_tests (org_id, kind, title, questions) values (:'org', 'seleccion', 'Personalidad',
  '[{"id":"p1","type":"likert","text":"Soy ordenado","dimension":"Orden"}]') returning id as t1 \gset
insert into mide_tests (org_id, kind, title, questions) values (:'org', 'conocimiento', 'Excel',
  '[{"id":"x","type":"single","text":"SUMA","options":[{"id":"a","text":"=SUMA()","correct":true},{"id":"b","text":"=S()"}]}]') returning id as t2 \gset
insert into mide_vacancies (org_id, title, battery, experience_years) values (:'org', 'Asistente contable', array[:'t1', :'t2']::uuid[], 2)
  returning id as vac \gset
update mide_orgs set contact_email = 'rrhh@demo.ec' where id = :'org';
reset role;
select set_config('t.vac', :'vac', false), set_config('t.slug', :'slug', false), set_config('t.org', :'org', false);

-- Borrador: no aparece ni acepta postulaciones.
select pg_temp.as_user('');
set role anon;
do $$ begin
  assert jsonb_array_length(mide_jobs(current_setting('t.slug'))->'jobs') = 0, 'borrador oculto';
  assert mide_job(current_setting('t.vac')::uuid)->>'status' = 'no_existe', 'borrador no existe';
  begin perform mide_apply(current_setting('t.vac')::uuid, '{"consent":true,"email":"a@b.ec","full_name":"Ana Pérez"}');
    raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'vacante_cerrada', sqlerrm; end;
end $$;
reset role;
update mide_vacancies set status = 'publicada' where id = :'vac';

set role anon;
do $$
declare r jsonb; p jsonb; tok text; v uuid := current_setting('t.vac')::uuid;
begin
  assert (mide_jobs(current_setting('t.slug'))->'jobs'->0->>'evaluations')::int = 2, 'portal muestra la vacante';
  assert mide_job(v)::text not like '%battery%', 'no expone la batería';
  assert mide_job(v)->>'contact' = 'rrhh@demo.ec', 'correo de contacto';
  begin perform mide_apply(v, '{"email":"a@b.ec","full_name":"Ana Pérez"}'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'falta_consentimiento', sqlerrm; end;
  begin perform mide_apply(v, '{"consent":true,"email":"malo","full_name":"Ana Pérez"}'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'correo_invalido', sqlerrm; end;

  r := mide_apply(v, '{"consent":true,"consent_version":"2026-12","email":" Ana@B.ec ","full_name":"Ana Pérez","phone":"0991234567"}',
                  current_setting('t.org') || '/cv1.pdf');
  assert (r->>'new')::boolean and (r->>'evaluations')::int = 2, 'postula y asigna 2 pruebas ' || r::text;
  tok := r->>'portal';
  -- Volver a postular no repite pruebas.
  r := mide_apply(v, '{"consent":true,"email":"ana@b.ec","full_name":"Ana Pérez"}', 'otra-empresa/cv.pdf');
  assert r->>'portal' = tok and not (r->>'new')::boolean and (r->>'evaluations')::int = 0, 'repetida ' || r::text;

  p := mide_portal(tok);
  assert p->>'stage' = 'evaluaciones' and jsonb_array_length(p->'tests') = 2 and (p->>'has_cv')::boolean, 'portal ' || p::text;
  assert p::text not like '%correct%', 'portal no revela respuestas';
  perform mide_start(p->'tests'->0->>'token');
  perform mide_submit(p->'tests'->0->>'token', '{"p1":5}');
  assert mide_portal(tok)->>'stage' = 'evaluaciones', 'falta una';
  perform mide_submit(p->'tests'->1->>'token', '{"x":"a"}');
  assert mide_portal(tok)->>'stage' = 'revision', 'evaluado → en revisión';

  -- Actualiza CV desde el portal; el correo no cambia.
  perform mide_portal_update(tok, '{"full_name":"Ana María Pérez","email":"otro@x.ec","skills":["Excel"]}');
  p := mide_portal(tok);
  assert p->'profile'->>'full_name' = 'Ana María Pérez' and p->'profile'->>'email' = 'ana@b.ec', 'actualiza ' || p::text;
  perform set_config('t.portal', tok, false);
end $$;
reset role;

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin
  assert (select count(*) from mide_candidates) = 1, 'equipo ve al candidato';
  assert (select cv_path from mide_candidates) = current_setting('t.org') || '/cv1.pdf', 'cv de otra empresa ignorado';
  assert (select status from mide_applications) = 'evaluado', 'evaluado';
  assert (select count(*) from mide_responses r join mide_invitations i on i.id = r.invitation_id where i.application_id is not null) = 2, 'respuestas unidas';
  assert (select string_agg(kind, ',' order by id) from mide_app_events) like 'postulo,estado,prueba,prueba,estado,actualizo_cv', (select string_agg(kind, ',' order by id) from mide_app_events);
  update mide_applications set status = 'entrevista', notes = 'Buena' ;
  assert (select status from mide_applications) = 'entrevista', 'cambia estado';
  -- No puede reescribir el expediente enviado.
  begin update mide_applications set profile = '{}'; raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
end $$;
reset role;

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
do $$ begin
  assert (select count(*) from mide_candidates) + (select count(*) from mide_applications) + (select count(*) from mide_vacancies) = 0, 'intruso no ve';
end $$;
reset role;

-- Archivos de CV: subir solo a empresas con vacantes publicadas; leer solo el equipo.
set role anon;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('mide-cv', current_setting('t.org') || '/x.pdf');
  begin
    insert into storage.objects (bucket_id, name) values ('mide-cv', gen_random_uuid()::text || '/x.pdf');
    raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
  assert (select count(*) from storage.objects) = 0, 'anon no lee';
end $$;
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin assert (select count(*) from storage.objects) = 1, 'equipo lee'; end $$;
reset role;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
do $$ begin assert (select count(*) from storage.objects) = 0, 'intruso no lee'; end $$;
reset role;
select pg_temp.as_user('');

-- Derecho de eliminación.
set role anon;
do $$ begin
  perform mide_portal_delete(current_setting('t.portal'));
  assert mide_portal(current_setting('t.portal'))->>'status' = 'no_existe', 'borrado';
end $$;
reset role;
do $$ begin
  assert (select count(*) from mide_candidates) = 0 and (select count(*) from mide_invitations where application_id is not null) = 0, 'cascada';
end $$;
\echo 'PRUEBAS DE RECLUTAMIENTO PASARON'
