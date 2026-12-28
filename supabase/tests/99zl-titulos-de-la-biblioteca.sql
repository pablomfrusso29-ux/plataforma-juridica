-- Prueba de 20270223000000_titulos_de_la_biblioteca.sql. Se corre después de esa migración.
begin;

insert into public.biblioteca_normas (id, tipo, titulo, ambito, orden) values
  ('prueba-orn', 'Ley', 'Ley N.º 9991 — Régimen del ornitorrinco', 'Tierra del Fuego', 1),
  ('prueba-otra', 'Ley', 'Ley N.º 9992 — De prueba', 'Tierra del Fuego', 2);
insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, texto_vigente) values
  ('prueba-orn-000', 'prueba-orn', 0, 'preámbulo', null, 'Nada.'),
  ('prueba-orn-001', 'prueba-orn', 1, '1', null, 'Nada.'),
  ('prueba-otra-001', 'prueba-otra', 1, '1', 'Ornitorincos', 'Nada.');

create function pg_temp.hallados() returns text language sql as $$
  select string_agg(fuente_id, ' ' order by fuente_id) from public.buscar_biblioteca('ornitorrinco') where tipo = 'articulo' and fuente_id like 'prueba-%' $$;
create function pg_temp.distintos() returns bigint language sql as $$
  select count(*) from public.biblioteca_fuentes f left join public.biblioteca_titulos t on t.articulo_id = f.fuente_id
   where f.tipo = 'articulo' and lower(public.f_unaccent(f.titulo)) is distinct from t.titulo $$;

do $$
begin
  if pg_temp.distintos() <> 0 then raise exception 'los títulos guardados no son los de la vista'; end if;
  -- El tercero solo se parece: el texto no lo encuentra, el título sí.
  if pg_temp.hallados() is distinct from 'prueba-orn-000 prueba-orn-001 prueba-otra-001' then raise exception 'hallados: %', pg_temp.hallados(); end if;

  update public.biblioteca_articulos set epigrafe = 'Otra cosa' where id = 'prueba-otra-001';
  update public.biblioteca_normas set titulo = 'Ley N.º 9991 — De prueba' where id = 'prueba-orn';
  if pg_temp.distintos() <> 0 then raise exception 'al cambiar un título, el guardado no cambió'; end if;
  if pg_temp.hallados() is not null then raise exception 'sigue encontrando el título viejo: %', pg_temp.hallados(); end if;

  delete from public.biblioteca_articulos where id = 'prueba-otra-001';
  if exists (select 1 from public.biblioteca_titulos where articulo_id = 'prueba-otra-001') then raise exception 'quedó el título de un artículo borrado'; end if;

  -- El umbral de la búsqueda tiene que ser el mismo que el del puntaje.
  if not exists (select 1 from pg_proc where oid = 'public.buscar_biblioteca'::regproc and 'pg_trgm.word_similarity_threshold=0.5' = any (proconfig)) then
    raise exception 'falta el umbral de parecido en buscar_biblioteca';
  end if;
end $$;

set local role authenticated;
do $$
begin
  perform 1 from public.biblioteca_titulos limit 1;
  begin
    delete from public.biblioteca_titulos;
    raise exception 'un usuario no puede borrar títulos';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
