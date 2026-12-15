-- Nómina: solo el administrador o quien él autorice.
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', u, false);
  perform set_config('request.jwt.claims', json_build_object('sub', u)::text, false);
end $$;
select id as org from mide_orgs where name = 'Empresa Demo' \gset
select set_config('t.org', :'org', false);

-- El reclutador no ve ni crea, y no puede darse acceso solo.
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin
  assert (select role from mide_members where user_id = auth.uid() and org_id = current_setting('t.org')::uuid) = 'reclutador', 'es reclutador';
  begin insert into mide_employees (org_id, full_name, salary) values (current_setting('t.org')::uuid, 'X', 500); raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
  begin update mide_members set payroll = true where user_id = auth.uid(); raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
end $$;
reset role;

-- El administrador crea un empleado y le da acceso al 2.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
insert into mide_employees (org_id, full_name, salary, start_date) values (:'org', 'Luis Mora', 800, '2024-03-01');
update mide_members set payroll = true where user_id = '22222222-2222-2222-2222-222222222222';
reset role;

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ declare r uuid; begin
  assert (select count(*) from mide_employees) = 1, 'con acceso ve';
  insert into mide_payroll_runs (org_id, period, status) values (current_setting('t.org')::uuid, '2026-12-01', 'cerrado') returning id into r;
  begin update mide_payroll_runs set totals = '{"x":1}' where id = r; raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'rol_cerrado', sqlerrm; end;
  begin delete from mide_payroll_runs where id = r; raise exception 'no debió dejar';
  exception when others then assert sqlerrm = 'rol_cerrado', sqlerrm; end;
  update mide_payroll_runs set status = 'borrador' where id = r;  -- reabrir
  update mide_payroll_runs set totals = '{"x":1}' where id = r;
  begin insert into mide_payroll_runs (org_id, period) values (current_setting('t.org')::uuid, '2026-12-15'); raise exception 'no debió dejar';
  exception when others then assert sqlerrm <> 'no debió dejar', sqlerrm; end;
  -- No puede quitarse ni cambiar el acceso de otros.
  update mide_members set payroll = false where user_id = '11111111-1111-1111-1111-111111111111';
end $$;
reset role;

-- Se le quita el acceso: ya no ve.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
set role authenticated;
update mide_members set payroll = false where user_id = '22222222-2222-2222-2222-222222222222';
reset role;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
set role authenticated;
do $$ begin
  assert (select count(*) from mide_employees) + (select count(*) from mide_payroll_runs) = 0, 'sin acceso no ve';
end $$;
reset role;

-- Otra empresa y anónimos: nada.
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
set role authenticated;
do $$ begin assert (select count(*) from mide_employees) = 0, 'intruso no ve'; end $$;
reset role;
select pg_temp.as_user('');
set role anon;
do $$ begin
  begin perform count(*) from mide_employees; raise exception 'no debió dejar';
  exception when others then assert sqlerrm like '%permission denied%', sqlerrm; end;
end $$;
reset role;
\echo 'PRUEBAS DE NÓMINA PASARON'
