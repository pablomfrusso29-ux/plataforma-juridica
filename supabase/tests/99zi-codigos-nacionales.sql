-- Prueba de 20270215000000_codigos_nacionales.sql. Se corre después de esa migración.
begin;

insert into auth.users (id) values ('0c000000-0000-0000-0000-00000000000c') on conflict do nothing;
insert into public.voces (id, codigo, nombre, materia, activa) values (9301, 'PXJ-001', 'Voz de jurisdicción', 'Administrativo', true);
insert into public.biblioteca_normas (id, tipo, titulo, ambito, orden, url) values
  ('prueba-tdf', 'Ley', 'Ley provincial N.º 9991 — De prueba', 'Tierra del Fuego', 1, 'https://ejemplo.gob.ar/1'),
  ('prueba-mza', 'Ley', 'Ley N.º 9992 de Mendoza — De prueba', 'Mendoza', 2, 'https://ejemplo.gob.ar/2'),
  ('prueba-cba', 'Ley', 'Ley N.º 9993 de Córdoba — De prueba', 'Córdoba', 3, 'https://ejemplo.gob.ar/3'),
  ('prueba-fed', 'Código', 'Código Procesal de prueba — Ley 9.995', 'Justicia nacional y federal', 5, 'https://ejemplo.gob.ar/5'),
  ('prueba-nac', 'Ley', 'Ley nacional N.º 9994 — De prueba', 'Nacional', 4, 'https://ejemplo.gob.ar/4');
insert into public.biblioteca_articulos (id, norma_id, orden, numero, texto_vigente)
  select id || '-001', id, 1, '1', 'Texto.' from public.biblioteca_normas where id like 'prueba-%';
insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen)
  select 'articulo', id, 9301, 'ia' from public.biblioteca_articulos where norma_id like 'prueba-%';
insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values ('norma', 'prueba-mza', 9301, 'ia');

insert into public.clientes (id, user_id, nombre) values ('0c000000-0000-0000-0000-0000000000c1', '0c000000-0000-0000-0000-00000000000c', 'Cliente inventado');
insert into public.casos (id, user_id, cliente_id, titulo) values ('0c000000-0000-0000-0000-0000000000c2', '0c000000-0000-0000-0000-00000000000c', '0c000000-0000-0000-0000-0000000000c1', 'Caso inventado');
insert into public.consultas (id, user_id, cliente_id, titulo, relato) values
  ('0c000000-0000-0000-0000-0000000000c3', '0c000000-0000-0000-0000-00000000000c', '0c000000-0000-0000-0000-0000000000c1', 'x', 'x');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos) values
  ('0c000000-0000-0000-0000-0000000000c4', '0c000000-0000-0000-0000-00000000000c', '0c000000-0000-0000-0000-0000000000c3', 'Problema', 'Hechos.');

create function pg_temp.fuentes() returns text language sql as $$
  select string_agg(replace(fuente_id, 'prueba-', ''), ' ' order by fuente_id collate "C")
    from public.fuentes_por_voces('0c000000-0000-0000-0000-0000000000c4', '{9301}') $$;

set local role authenticated;
set local request.jwt.claim.sub = '0c000000-0000-0000-0000-00000000000c';
do $$ begin
  if pg_temp.fuentes() is distinct from 'nac-001 tdf-001' then raise exception 'sin expediente: %', pg_temp.fuentes(); end if;
end $$;

reset role;
update public.consultas set caso_id = '0c000000-0000-0000-0000-0000000000c2' where id = '0c000000-0000-0000-0000-0000000000c3';
insert into public.expedientes (user_id, caso_id, caratula, jurisdiccion) values
  ('0c000000-0000-0000-0000-00000000000c', '0c000000-0000-0000-0000-0000000000c2', 'Actora c/ Demandada', 'mendoza');
set local role authenticated;
do $$ begin
  if pg_temp.fuentes() is distinct from 'mza mza-001 nac-001' then raise exception 'caso de Mendoza: %', pg_temp.fuentes(); end if;
  if exists (select 1 from public.buscar_biblioteca('Código Procesal de prueba') where norma_id = 'prueba-fed') then
    raise exception 'el código procesal nacional apareció en una búsqueda de Tierra del Fuego';
  end if;
  if not exists (select 1 from public.buscar_biblioteca('Código Procesal de prueba', jurisdiccion => 'nacion') where norma_id = 'prueba-fed') then
    raise exception 'falta el código procesal nacional en la jurisdicción nacional';
  end if;
end $$;

reset role;
update public.expedientes set jurisdiccion = 'nacion' where caso_id = '0c000000-0000-0000-0000-0000000000c2';
set local role authenticated;
do $$ begin
  if pg_temp.fuentes() is distinct from 'fed-001 nac-001' then raise exception 'caso de la justicia nacional: %', pg_temp.fuentes(); end if;
end $$;
rollback;
