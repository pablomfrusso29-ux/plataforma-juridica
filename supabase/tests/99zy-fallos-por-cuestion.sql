-- Prueba de 20270311000000_fallos_por_cuestion.sql y 20270312000000_fallos_sin_voces.sql. Se corre después de las dos.
-- Las partes son inventadas. No tiene que dar ningún error.
begin;

insert into auth.users (id) values ('0d000000-0000-0000-0000-0000000000fd'), ('0e000000-0000-0000-0000-0000000000fe') on conflict do nothing;
insert into public.fallos_prueba_lectores values ('0d000000-0000-0000-0000-0000000000fd') on conflict do nothing;
delete from public.fallos_prueba_lectores where user_id = '0e000000-0000-0000-0000-0000000000fe';
insert into public.voces (id, codigo, nombre, materia, activa) values
  (9411, 'PXC-001', 'Voz laboral de prueba', 'Derecho del trabajo', true),
  (9412, 'PXC-002', 'Voz comercial de prueba', 'Comercial, sociedades y concursos', true);
insert into public.clientes (id, user_id, nombre) values ('0d000000-0000-0000-0000-0000000000f1', '0d000000-0000-0000-0000-0000000000fd', 'Cliente inventado');
insert into public.consultas (id, user_id, cliente_id, titulo, relato) values
  ('0d000000-0000-0000-0000-0000000000f3', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f1', 'x', 'x');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos) values
  ('0d000000-0000-0000-0000-0000000000f4', '0d000000-0000-0000-0000-0000000000fd', '0d000000-0000-0000-0000-0000000000f3', 'Problema', 'Hechos.');

insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, resumen_oficial, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
select 'zq-' || x.id, x.c, x.c, true, 'Tribunal de ' || x.j, '2024-01-01', 'Sentencia', 'cita ' || x.id, 'https://ejemplo.test/' || x.id, true, x.r, repeat('a', 64), now(), x.j, true
from (values
  ('tdf', 'Actor Uno c/ Demandada', 'Tierra del Fuego', null),
  ('banco', 'Ahorrista c/ Banco', 'Tierra del Fuego', null),
  ('suelto', 'Contratista c/ Municipio', 'Tierra del Fuego', null),
  ('nac', 'Actor Dos c/ Demandada', 'Nación', null),
  ('mza', 'Actor Tres c/ Demandada', 'Mendoza', 'El contrato a plazo fijo exige forma escrita.'),
  ('cba', 'Actor Cuatro c/ Demandada', 'Córdoba', 'Se rechaza el recurso.'),
  ('pba', 'Actor Cinco c/ Demandada', 'Buenos Aires', null)) x (id, c, j, r);
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto) select id, 1, 'Primera hoja, sin nada que sirva.' from public.fallos_prueba where id like 'zq-%';
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto) values
  ('zq-tdf', 2, 'En el contrato de trabajo, los contratos a plazo fijo necesitan forma escrita.'),
  ('zq-banco', 2, 'El depósito a plazo fijo que constituyó el ahorrista en el banco.'),
  ('zq-suelto', 2, 'Vencido el plazo de la obra, el precio fijo del contrato de trabajo no se ajusta.'),
  ('zq-nac', 2, 'La relación nacida de un contrato a plazo fijo. Contrato de trabajo.'),
  ('zq-mza', 2, 'Contrato de trabajo. Se menciona el plazo fijo.'),
  ('zq-mza', 3, 'Contrato de trabajo a plazo fijo: sin forma escrita ni causa objetiva vale por tiempo indeterminado.'),
  ('zq-cba', 2, 'Contrato de trabajo. Se menciona al pasar un contrato a plazo fijo.'),
  ('zq-pba', 2, 'Contrato de trabajo. También se nombra un plazo fijo.');
insert into public.fallos_prueba_voces values ('zq-mza', 9411, 'Exacta'), ('zq-cba', 9412, 'Exacta');
select public.indexar_fallo_prueba(id) from public.fallos_prueba where id like 'zq-%';

create function pg_temp.hallados(e text[], quien uuid default '0d000000-0000-0000-0000-0000000000fd', cuantos integer default 6)
returns table (id text, grupo text, pagina integer) language sql as $$
  select fallo_id, grupo, pagina from public.buscar_fallos_por_cuestion(quien, '0d000000-0000-0000-0000-0000000000f4', e,
    'forma escrita causa objetiva', '{contrato de trabajo}', '{9411}', cuantos) where fallo_id like 'zq-%' $$;

do $$
declare x text;
begin
  select string_agg(id || ':' || grupo, ',' order by id) into x from pg_temp.hallados('{contrato a plazo fijo,plazo fijo}');
  if x is distinct from 'zq-cba:otra,zq-mza:otra,zq-nac:nacion,zq-pba:otra,zq-tdf:local' then
    raise exception 'tienen que venir los cinco del tema, sin el del banco ni el de las palabras sueltas: %', x;
  end if;
  if (select h.id from pg_temp.hallados('{contrato a plazo fijo,plazo fijo}') h where h.grupo = 'otra' limit 1) <> 'zq-mza' then
    raise exception 'primero el que trata el tema, no el que lo nombra al pasar';
  end if;
  if (select h.pagina from pg_temp.hallados('{contrato a plazo fijo,plazo fijo}') h where h.id = 'zq-mza') <> 3 then
    raise exception 'tiene que traer la página que trata el tema';
  end if;
  if (select count(*) from pg_temp.hallados('{contrato a plazo fijo,plazo fijo}', cuantos => 1) h where h.grupo = 'otra') <> 1 then
    raise exception 'no respeta cuántos por grupo';
  end if;
  -- Con pocos aciertos valen las palabras juntas en una página, aunque no estén en ese orden.
  if not exists (select 1 from pg_temp.hallados('{indeterminado sin causa objetiva}') h where h.id = 'zq-mza') then
    raise exception 'si la expresión no está escrita así, alcanza con sus palabras en la misma página';
  end if;
  if exists (select 1 from pg_temp.hallados('{contrato a plazo fijo}', '0e000000-0000-0000-0000-0000000000fe')) then
    raise exception 'quien no puede leer los fallos no recibe ninguno';
  end if;
  if exists (select 1 from pg_temp.hallados('{}')) or exists (select 1 from pg_temp.hallados('{de la}')) or exists (select 1 from pg_temp.hallados(array['"( & |'])) then
    raise exception 'sin una expresión que se pueda buscar no trae nada, y no da error';
  end if;
  if has_function_privilege('authenticated', 'public.buscar_fallos_por_cuestion(uuid,uuid,text[],text,text[],integer[],integer)', 'execute') then
    raise exception 'solo la usa el servidor';
  end if;
end $$;

-- Un fallo sin voces que desarrolla el tema va antes que otro con voces que lo nombra una vez.
insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, resumen_oficial, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
select 'zq-' || x.id, x.c, x.c, true, 'Cámara de Mendoza', '2024-01-01', 'Sentencia', 'cita ' || x.id, 'https://ejemplo.test/' || x.id, true, 'El preaviso del contrato.', repeat('a', 64), now(), 'Mendoza', true
from (values ('sinvoz', 'Actor Seis c/ Demandada'), ('convoz', 'Actor Siete c/ Demandada')) x (id, c);
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto) values
  ('zq-sinvoz', 1, 'Contrato de trabajo. ' || repeat('El período preavisado corrió completo. ', 12)),
  ('zq-convoz', 1, 'Contrato de trabajo. Se menciona un período preavisado.');
insert into public.fallos_prueba_voces values ('zq-convoz', 9411, 'Exacta');
select public.indexar_fallo_prueba(id) from public.fallos_prueba where id in ('zq-sinvoz', 'zq-convoz');
do $$
begin
  if (select h.id from pg_temp.hallados('{período preavisado}') h limit 1) is distinct from 'zq-sinvoz' then
    raise exception 'el que desarrolla el tema va primero aunque no tenga voces cargadas';
  end if;
end $$;

rollback;
