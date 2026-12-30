-- Prueba de 20270228000000_provincia_de_cada_caso.sql. Se corre después de esa migración.
begin;

create function pg_temp.igual(que text, dio text, esperado text) returns void language plpgsql as $$
begin
  if dio is distinct from esperado then raise exception '%: dio %, se esperaba %', que, dio, esperado; end if;
end $$;

-- Cuentas: la provincia elegida al crearla, sin elegir y con un valor desconocido.
insert into auth.users (id, raw_user_meta_data) values
  ('0d000000-0000-0000-0000-000000000001', '{"nombre":"Letrada de prueba","jurisdiccion":"mendoza"}'),
  ('0d000000-0000-0000-0000-000000000002', '{"nombre":"Letrado de prueba"}'),
  ('0d000000-0000-0000-0000-000000000003', '{"nombre":"Otro","jurisdiccion":"atlantida"}');
select pg_temp.igual('perfiles', (select string_agg(jurisdiccion, ' ' order by id) from public.perfiles where id::text like '0d000000%'), 'mendoza tdf tdf');

insert into public.clientes (id, user_id, nombre) values ('0d000000-0000-0000-0000-0000000000c1', '0d000000-0000-0000-0000-000000000001', 'Cliente inventado');
insert into public.casos (id, user_id, cliente_id, titulo) values ('0d000000-0000-0000-0000-0000000000c2', '0d000000-0000-0000-0000-000000000001', '0d000000-0000-0000-0000-0000000000c1', 'Caso inventado');

set local role authenticated;
set local request.jwt.claim.sub = '0d000000-0000-0000-0000-000000000001';

-- Nace con la del perfil, y se puede cambiar por una conocida.
insert into public.consultas (cliente_id, titulo, relato) values ('0d000000-0000-0000-0000-0000000000c1', 'Consulta', 'Relato.');
select pg_temp.igual('la del perfil', (select jurisdiccion from public.consultas), 'mendoza');
update public.consultas set jurisdiccion = 'caba';
do $$ begin
  begin
    update public.consultas set jurisdiccion = 'atlantida';
    raise exception 'aceptó una jurisdicción desconocida';
  exception when check_violation then null; end;
  begin
    perform public.jurisdiccion_de_la_consulta((select id from public.consultas));
    raise exception 'jurisdiccion_de_la_consulta no se llama desde la app';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
insert into public.problemas (id, user_id, consulta_id, titulo, hechos)
  select '0d000000-0000-0000-0000-0000000000c4', user_id, id, 'Problema', 'Hechos.' from public.consultas where user_id = '0d000000-0000-0000-0000-000000000001';
select pg_temp.igual('la de la consulta', public.jurisdiccion_del_problema('0d000000-0000-0000-0000-0000000000c4'), 'caba');
-- En la Ciudad, el código procesal nacional no es ajeno.
select pg_temp.igual('ajenos en CABA', public.ambitos_ajenos('0d000000-0000-0000-0000-0000000000c4')::text, '{"Tierra del Fuego",Mendoza,Córdoba,"Provincia de Buenos Aires"}');

-- Con expediente, manda la suya.
update public.problemas set caso_id = '0d000000-0000-0000-0000-0000000000c2' where id = '0d000000-0000-0000-0000-0000000000c4';
insert into public.expedientes (user_id, caso_id, caratula, jurisdiccion) values
  ('0d000000-0000-0000-0000-000000000001', '0d000000-0000-0000-0000-0000000000c2', 'Actora c/ Demandada', 'cordoba');
select pg_temp.igual('la del expediente', public.jurisdiccion_del_problema('0d000000-0000-0000-0000-0000000000c4'), 'cordoba');
select pg_temp.igual('ajenos en Córdoba', public.ambitos_ajenos('0d000000-0000-0000-0000-0000000000c4')::text, '{"Tierra del Fuego",Mendoza,"Provincia de Buenos Aires","Ciudad de Buenos Aires","Justicia nacional y federal"}');

set local role authenticated;
-- Una consulta sobre un caso con expediente nace con la del expediente.
insert into public.consultas (cliente_id, caso_id, titulo) values ('0d000000-0000-0000-0000-0000000000c1', '0d000000-0000-0000-0000-0000000000c2', 'Desde el caso');
select pg_temp.igual('desde el caso', (select jurisdiccion from public.consultas where titulo = 'Desde el caso'), 'cordoba');

-- Cédula: el expediente nuevo lleva la del cálculo o la del perfil.
select public.cargar_cedula(p_fecha => '2026-12-01', p_titulo => 'Traslado', p_caso => '0d000000-0000-0000-0000-0000000000c2',
  p_expediente_nuevo => '{"caratula":"Con jurisdicción","tipo":"judicial","jurisdiccion":"pba"}');
select public.cargar_cedula(p_fecha => '2026-12-01', p_titulo => 'Traslado', p_caso => '0d000000-0000-0000-0000-0000000000c2',
  p_expediente_nuevo => '{"caratula":"Sin jurisdicción","tipo":"judicial"}');
select pg_temp.igual('cédula', (select string_agg(jurisdiccion, ' ' order by caratula) from public.expedientes where caratula like '%jurisdicción'), 'pba mendoza');
rollback;
