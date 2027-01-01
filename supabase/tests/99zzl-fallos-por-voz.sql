-- Prueba de 20270329000000_fallos_por_voz.sql. Se corre después de la migración.
-- Las partes son inventadas. No tiene que dar ningún error.
begin;

insert into auth.users (id) values ('0d000000-0000-0000-0000-0000000000fd'), ('0e000000-0000-0000-0000-0000000000fe') on conflict do nothing;
insert into public.fallos_prueba_lectores values ('0d000000-0000-0000-0000-0000000000fd') on conflict do nothing;
delete from public.fallos_prueba_lectores where user_id = '0e000000-0000-0000-0000-0000000000fe';
insert into public.voces (id, codigo, nombre, materia, activa) values
  (9421, 'PXV-001', 'Voz de familia de prueba', 'Familia', true),
  (9422, 'PXV-002', 'Voz procesal de prueba', 'Procesal civil', true),
  (9423, 'PXV-003', 'Voz tributaria de prueba', 'Tributario', true);
insert into public.clientes (id, user_id, nombre) values ('0d000000-0000-0000-0000-0000000000f1', '0d000000-0000-0000-0000-0000000000fd', 'Cliente inventado');
insert into public.consultas (id, user_id, cliente_id, titulo, relato) values
  ('0d000000-0000-0000-0000-0000000000f3', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f1', 'x', 'x');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos) values
  ('0d000000-0000-0000-0000-0000000000f4', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f3', 'Problema', 'Hechos.');

insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
select 'zv-' || x.id, x.id, x.id, true, 'Tribunal', '2024-01-01', 'Sentencia', 'cita ' || x.id, 'https://ejemplo.test/' || x.id, true, repeat('a', 64), now(), 'Mendoza', true
from (values ('otras'), ('mezcla'), ('ajeno'), ('procesal'), ('sinvoz')) x (id);
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto)
select 'zv-' || x.id, x.p, x.t from (values
  ('otras', 1, 'Primera hoja, sin nada.'), ('otras', 2, 'El desalojo contra la concubina del titular del inmueble.'),
  ('mezcla', 1, 'El desalojo contra la concubina del titular del inmueble.'),
  ('ajeno', 1, 'Nada que ver con lo que se busca.'),
  ('procesal', 1, 'El desalojo contra la concubina del titular del inmueble.'),
  ('sinvoz', 1, 'El desalojo contra la concubina del titular del inmueble.')) x (id, p, t);
insert into public.fallos_prueba_voces values ('zv-otras', 9421, 'Sugerida'), ('zv-mezcla', 9421, 'Sugerida'), ('zv-mezcla', 9423, 'Sugerida'), ('zv-ajeno', 9421, 'Sugerida'), ('zv-procesal', 9422, 'Sugerida');
select public.indexar_fallo_prueba(id) from public.fallos_prueba where id like 'zv-%';

create function pg_temp.hallados(v integer[], quien uuid default '0d000000-0000-0000-0000-0000000000fd', sin text[] default null)
returns text language sql as $$
  select string_agg(fallo_id || ':' || pagina, ',' order by puntaje desc) from public.buscar_fallos_por_voz(quien, '0d000000-0000-0000-0000-0000000000f4', v, 'desalojo concubina titular', sin) $$;

do $$
begin
  if pg_temp.hallados('{9421,9422}') is distinct from 'zv-otras:2,zv-mezcla:1' then
    raise exception 'primero el de la materia, con su página; sin el ajeno, el procesal ni el que no tiene voz: %', pg_temp.hallados('{9421,9422}');
  end if;
  if pg_temp.hallados('{9422}') is not null then raise exception 'una voz procesal no abre la puerta'; end if;
  if pg_temp.hallados('{9421}', sin => '{zv-otras}') is distinct from 'zv-mezcla:1' then raise exception 'repite los que ya estaban'; end if;
  if pg_temp.hallados('{9421}', '0e000000-0000-0000-0000-0000000000fe') is not null then raise exception 'a quien no puede ver la base no le trae nada'; end if;
  if has_function_privilege('authenticated', 'public.buscar_fallos_por_voz(uuid, uuid, integer[], text, text[], integer)', 'execute') then
    raise exception 'la app no puede llamarla directo';
  end if;
end $$;

rollback;
