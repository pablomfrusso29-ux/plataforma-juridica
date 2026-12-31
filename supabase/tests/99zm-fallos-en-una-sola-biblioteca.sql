-- Prueba de 20270225000000_fallos_en_una_sola_biblioteca.sql. Se corre después de esa migración.
-- Las partes son inventadas. No tiene que dar ningún error.
begin;

insert into auth.users (id) values ('0d000000-0000-0000-0000-00000000000d'), ('0e000000-0000-0000-0000-00000000000e') on conflict do nothing;
insert into public.fallos_prueba_lectores values ('0d000000-0000-0000-0000-00000000000d') on conflict do nothing;
-- Hoy los ven todas las cuentas (20270302000000): acá se le saca el permiso a una para probar que el control sigue.
delete from public.fallos_prueba_lectores where user_id = '0e000000-0000-0000-0000-00000000000e';
insert into public.voces (id, codigo, nombre, materia, activa) values (9401, 'PXL-001', 'Voz de lectores', 'Administrativo', true);
insert into public.clientes (id, user_id, nombre) values
  ('0d000000-0000-0000-0000-0000000000c1', '0d000000-0000-0000-0000-00000000000d', 'Cliente inventado'),
  ('0e000000-0000-0000-0000-0000000000c1', '0e000000-0000-0000-0000-00000000000e', 'Otro cliente inventado');
insert into public.consultas (id, user_id, cliente_id, titulo, relato) values
  ('0d000000-0000-0000-0000-0000000000c3', '0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c1', 'x', 'x'),
  ('0e000000-0000-0000-0000-0000000000c3', '0e000000-0000-0000-0000-00000000000e', '0e000000-0000-0000-0000-0000000000c1', 'x', 'x');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos) values
  ('0d000000-0000-0000-0000-0000000000c4', '0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c3', 'Problema', 'Hechos.'),
  ('0e000000-0000-0000-0000-0000000000c4', '0e000000-0000-0000-0000-00000000000e', '0e000000-0000-0000-0000-0000000000c3', 'Problema', 'Hechos.');

insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, resumen_oficial, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
select 'zz-' || x.id, x.c, x.c, true, 'Tribunal de ' || x.j, '2024-01-01', 'Sentencia', 'cita ' || x.id, 'https://ejemplo.test/' || x.id, true, x.r, repeat('a', 64), now(), x.j, x.p
from (values
  ('tdf', 'Actor Uno c/ Demandada', 'Tierra del Fuego', null, true),
  ('nac', 'Actor Dos c/ Demandada', 'Nación', 'Cesantía de un agente sin sumario previo.', true),
  ('mza', 'Actor Tres c/ Demandada', 'Mendoza', null, false),
  ('pba', 'Actor Cuatro c/ Demandada', 'Buenos Aires', null, false),
  ('caba', 'Actor Cinco c/ Demandada', 'Ciudad de Buenos Aires', null, true),
  ('otro', 'Actor Seis c/ Demandada', 'Córdoba', null, true)) x (id, c, j, r, p);
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto)
  select id, 1, 'Primera hoja, sin nada que sirva.' from public.fallos_prueba where id like 'zz-%'
  union all
  select id, 2, case when id = 'zz-otro' then 'Trata de un contrato de locación.' else 'La cesantía se dispuso sin sumario previo y por inasistencias.' end
    from public.fallos_prueba where id like 'zz-%';
insert into public.fallos_prueba_voces select id, 9401, 'Sugerida' from public.fallos_prueba where id in ('zz-mza', 'zz-nac');
select public.indexar_fallo_prueba(id) from public.fallos_prueba where id like 'zz-%';

create function pg_temp.trae(usuario uuid, problema uuid) returns text language sql as $$
  select string_agg(fallo_id || ':' || grupo || ':' || pagina, ' ' order by fallo_id)
    from public.buscar_fallos_de_la_base(usuario, problema, 'cesantía sin sumario por inasistencias') where fallo_id like 'zz-%' $$;

set local role service_role;
do $$ declare r text; begin
  r := pg_temp.trae('0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c4');
  if r is distinct from 'zz-caba:otra:2 zz-mza:otra:2 zz-nac:nacion:2 zz-pba:otra:2 zz-tdf:local:2' then raise exception 'jurisdicciones: %', r; end if;
  r := pg_temp.trae('0e000000-0000-0000-0000-00000000000e', '0e000000-0000-0000-0000-0000000000c4');
  if r is not null then raise exception 'otra cuenta no los usa: %', r; end if;
  if (select paginas from public.fallos_todos where id = 'zz-mza') <> 2 then raise exception 'cuenta las páginas'; end if;
end $$;

-- En un caso de Mendoza, el de Mendoza es el local y el de Tierra del Fuego orienta.
reset role;
insert into public.casos (id, user_id, cliente_id, titulo) values ('0d000000-0000-0000-0000-0000000000c2', '0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c1', 'Caso inventado');
update public.consultas set caso_id = '0d000000-0000-0000-0000-0000000000c2' where id = '0d000000-0000-0000-0000-0000000000c3';
insert into public.expedientes (user_id, caso_id, caratula, jurisdiccion) values
  ('0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c2', 'Actora c/ Demandada', 'mendoza');
set local role service_role;
do $$ declare r text; begin
  r := pg_temp.trae('0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c4');
  if r is distinct from 'zz-caba:otra:2 zz-mza:local:2 zz-nac:nacion:2 zz-pba:otra:2 zz-tdf:otra:2' then raise exception 'caso de Mendoza: %', r; end if;
end $$;
reset role;
delete from public.expedientes where caso_id = '0d000000-0000-0000-0000-0000000000c2';

create function pg_temp.por_voces(problema uuid) returns text language sql as $$
  select string_agg(fuente_id, ' ') from public.fuentes_por_voces(problema, '{9401}') where fuente_tipo = 'fallo' $$;

set local role authenticated;
set local request.jwt.claim.sub = '0d000000-0000-0000-0000-00000000000d';
do $$ declare r text; begin
  r := pg_temp.por_voces('0d000000-0000-0000-0000-0000000000c4');
  if r is distinct from 'zz-nac zz-mza' then raise exception 'por voces: %', r; end if;
  perform public.marcar_fuente_por_voces('0d000000-0000-0000-0000-0000000000c4', 'fallo', 'zz-mza', 'a_favor');
  select por_que into r from public.problema_fuentes where fuente_id = 'zz-mza';
  if r not like 'Es un fallo de Mendoza: orienta, no obliga.%' then raise exception 'avisa de dónde es: %', r; end if;
  if (select count(*) from public.buscar_fallos_prueba('actor tres') where id = 'zz-mza') <> 1 then raise exception 'se busca por nombre'; end if;
  begin
    perform public.buscar_fallos_de_la_base('0d000000-0000-0000-0000-00000000000d', '0d000000-0000-0000-0000-0000000000c4', 'x');
    raise exception 'la app no llama a la búsqueda del servidor';
  exception when insufficient_privilege then null; end;
  begin
    perform count(*) from public.fallos_todos_paginas;
    raise exception 'la app no lee la vista del servidor';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claim.sub = '0e000000-0000-0000-0000-00000000000e';
do $$ declare r text; begin
  r := pg_temp.por_voces('0e000000-0000-0000-0000-0000000000c4');
  if r is not null then raise exception 'otra cuenta no los ve por voces: %', r; end if;
  if exists (select 1 from public.buscar_fallos_prueba('actor tres')) or exists (select 1 from public.buscar_fallos_prueba()) then
    raise exception 'otra cuenta no los encuentra'; end if;
  begin
    perform public.marcar_fuente_por_voces('0e000000-0000-0000-0000-0000000000c4', 'fallo', 'zz-mza', 'a_favor');
    raise exception 'otra cuenta no los suma';
  exception when no_data_found then null; end;
end $$;
rollback;
