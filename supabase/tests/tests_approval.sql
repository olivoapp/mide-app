-- Empresas nuevas sin código: esperan al dueño de TALENT ASSESS (Ana creó la primera empresa).
\set ON_ERROR_STOP on
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', u, false);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'email', (select email from auth.users where id = nullif(u, '')::uuid))::text, false);
end $$;

do $$ begin assert (select count(*) from mide_owners) = 1, 'un solo dueño'; end $$;

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
select mide_create_org('Empresa Nueva', 'Intruso') as neworg \gset
do $$ begin
  assert (select count(*) from mide_orgs where not approved) = 1, 've su empresa pendiente';
  assert not mide_is_member((select id from mide_orgs where not approved)), 'no es miembro activo';
  assert not mide_can_edit((select id from mide_orgs where not approved)), 'no puede editar';
end $$;
do $$ begin
  insert into mide_tests (org_id, kind, title) values ((select id from mide_orgs where not approved), 'encuesta', 'x');
  raise exception 'no debió dejar';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform mide_invite_code((select id from mide_orgs where not approved)); raise exception 'no debió dejar';
exception when others then if sqlerrm = 'no debió dejar' then raise; end if;
end $$;
do $$ begin
  perform * from mide_pending_orgs(); raise exception 'no debió dejar';
exception when others then if sqlerrm <> 'solo_dueno' then raise; end if;
end $$;
do $$ begin
  perform mide_review_org((select id from mide_orgs where not approved), true); raise exception 'no debió dejar';
exception when others then if sqlerrm <> 'solo_dueno' then raise; end if;
end $$;
reset role;

-- El dueño la ve y la aprueba.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
do $$ begin
  assert mide_is_owner(), 'Ana es dueña';
  assert (select count(*) from mide_pending_orgs()) = 1, 'Ana ve la empresa pendiente';
  assert (select admin_name from mide_pending_orgs()) = 'Intruso', 'con el nombre de quien la creó';
end $$;
select mide_review_org(:'neworg', true);
reset role;

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
select set_config('t.neworg', :'neworg', false);
do $$ begin assert mide_is_admin(current_setting('t.neworg')::uuid), 'aprobada: ya es administrador de su empresa'; end $$;
-- Otra empresa que el dueño rechaza: se borra.
select mide_create_org('Empresa Rechazada', 'Intruso') as rejorg \gset
reset role;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
select mide_review_org(:'rejorg', false);
reset role;
do $$ begin assert (select count(*) from mide_orgs where name = 'Empresa Rechazada') = 0, 'rechazada se borra'; end $$;
\echo 'PRUEBAS DE APROBACIÓN PASARON'
