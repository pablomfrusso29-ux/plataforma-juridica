-- Prueba de 20270403000000_fallos_sin_efecto.sql. Se corre después de la migración.
-- Las partes son inventadas. No tiene que dar ningún error.
begin;

insert into auth.users (id) values ('0d000000-0000-0000-0000-0000000000fd') on conflict do nothing;
insert into public.fallos_prueba_lectores values ('0d000000-0000-0000-0000-0000000000fd') on conflict do nothing;
insert into public.voces (id, codigo, nombre, materia, activa) values (9431, 'PXE-001', 'Voz laboral de prueba', 'Laboral', true);
insert into public.clientes (id, user_id, nombre) values ('0d000000-0000-0000-0000-0000000000f1', '0d000000-0000-0000-0000-0000000000fd', 'Cliente inventado');
insert into public.consultas (id, user_id, cliente_id, titulo, relato) values
  ('0d000000-0000-0000-0000-0000000000f3', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f1', 'x', 'x');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos) values
  ('0d000000-0000-0000-0000-0000000000f4', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f3', 'Problema', 'Hechos.');
insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
select 'se-' || x, x, x, true, 'Tribunal', '2024-01-01', 'Sentencia', 'cita ' || x, 'https://ejemplo.test/' || x, true, repeat('a', 64), now(), 'Tierra del Fuego', true
from unnest(array['vale', 'anulado']) x;
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto)
select 'se-' || x, 1, 'El despido zigurático del trabajador de prueba.' from unnest(array['vale', 'anulado']) x;
insert into public.fallos_prueba_voces select 'se-' || x, 9431, 'Sugerida' from unnest(array['vale', 'anulado']) x;
select public.indexar_fallo_prueba(id) from public.fallos_prueba where id like 'se-%';

create function pg_temp.hallados() returns text[] language sql as $$
  select array[
    (select string_agg(fallo_id, ',' order by fallo_id) from public.buscar_fallos_por_cuestion('0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f4', array['despido zigurático'])),
    (select string_agg(fallo_id, ',' order by fallo_id) from public.buscar_fallos_por_voz('0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f4', '{9431}', 'despido zigurático')),
    (select string_agg(id, ',' order by id) from public.fallos_todos where id like 'se-%')] $$;

do $$
begin
  if pg_temp.hallados() <> array_fill('se-anulado,se-vale'::text, array[3]) then raise exception 'sin la marca salen los dos: %', pg_temp.hallados(); end if;
  update public.fallos_prueba set sin_efecto = 'Anulado por el tribunal superior el 1/2/2025.', sin_efecto_por = 'se-vale' where id = 'se-anulado';
  if pg_temp.hallados() <> array_fill('se-vale'::text, array[3]) then raise exception 'el anulado no entra en los análisis: %', pg_temp.hallados(); end if;
  if not public.fuera_de_los_analisis('fallo', 'se-anulado') or public.fuera_de_los_analisis('fallo', 'se-vale') then raise exception 'fuera_de_los_analisis'; end if;
  begin
    update public.fallos_prueba set sin_efecto_por = 'se-anulado' where id = 'se-vale';
    raise exception 'dejó apuntar a otro fallo sin decir qué pasó';
  exception when check_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub', '0d000000-0000-0000-0000-0000000000fd', true), set_config('request.jwt.claims', '{"sub":"0d000000-0000-0000-0000-0000000000fd","aal":"aal2"}', true);
do $$
begin
  perform public.marcar_fuente_por_voces('0d000000-0000-0000-0000-0000000000f4', 'fallo', 'se-anulado', 'a_favor');
  raise exception 'dejó sumar un fallo anulado';
exception when invalid_parameter_value then
  if sqlerrm not like '%sin efecto%' then raise; end if;
end $$;

rollback;
