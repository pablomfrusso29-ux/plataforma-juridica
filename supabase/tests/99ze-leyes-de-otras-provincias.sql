-- Prueba de 20270210000000_leyes_de_otras_provincias.sql. Se corre después de esa migración.
begin;

insert into public.biblioteca_normas (id, tipo, titulo, ambito, orden, url) values
  ('prueba-tdf', 'Ley', 'Ley provincial N.º 9991 — De prueba', 'Tierra del Fuego', 1, 'https://ejemplo.gob.ar/1'),
  ('prueba-mza', 'Ley', 'Ley N.º 9992 de Mendoza — De prueba', 'Mendoza', 2, 'https://ejemplo.gob.ar/2'),
  ('prueba-cba', 'Ley', 'Ley N.º 9993 de Córdoba — De prueba', 'Córdoba', 3, 'https://ejemplo.gob.ar/3'),
  ('prueba-nac', 'Ley', 'Ley nacional N.º 9994 — De prueba', 'Nacional', 4, 'https://ejemplo.gob.ar/4'),
  ('prueba-sin', 'Ley', 'Ley N.º 9995 — De prueba', null, 5, 'https://ejemplo.gob.ar/5');
insert into public.biblioteca_articulos (id, norma_id, orden, numero, texto_vigente)
  select id || '-001', id, 1, '1', 'Texto con la palabra ornitorrinco.' from public.biblioteca_normas where id like 'prueba-%';

create function pg_temp.normas(j text) returns text language sql as $$
  select string_agg(replace(norma_id, 'prueba-', ''), ' ' order by norma_id)
    from public.buscar_biblioteca('ornitorrinco', jurisdiccion => j) $$;

set local role authenticated;
do $$
begin
  -- La llamada de siempre, con cuatro parámetros por nombre.
  if (select string_agg(norma_id, ' ' order by norma_id) from public.buscar_biblioteca(q => 'ornitorrinco', clases => null, voces => null, limite => 20))
     is distinct from 'prueba-nac prueba-sin prueba-tdf' then
    raise exception 'sin jurisdicción tiene que buscar en Tierra del Fuego y en lo nacional';
  end if;
  if pg_temp.normas('mendoza') is distinct from 'mza nac sin' then raise exception 'mendoza: %', pg_temp.normas('mendoza'); end if;
  if pg_temp.normas('nacion') is distinct from 'nac sin' then raise exception 'nacion: %', pg_temp.normas('nacion'); end if;
  if pg_temp.normas('todas') is distinct from 'cba mza nac sin tdf' then raise exception 'todas: %', pg_temp.normas('todas'); end if;
end $$;
rollback;
