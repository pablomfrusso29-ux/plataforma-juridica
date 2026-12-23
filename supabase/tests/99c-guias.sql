-- Prueba de las guías por materia y de la carga de las Leyes 141 y 133.
-- Correr después de aplicar todas las migraciones hasta
-- 20270104000000_guias_y_enlace_por_articulo.sql, supabase/datos/leyes_141_133.sql
-- y supabase/datos/guias.sql (dos veces cada carga: tienen que poder repetirse).
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

reset role;
\echo '-- 166 y 88 artículos, todos con enlace a su página'
select norma_id, count(*), min(orden), max(orden), count(url) filter (where url like '%#page=%') as con_pagina
  from biblioteca_articulos where norma_id in ('ley-tdf-141', 'ley-tdf-133') group by 1 order by 1;
\echo '-- 5 modificaciones, sin duplicar'
select count(*) from biblioteca_modificaciones where articulo_id like 'ley-tdf-141-%' or articulo_id like 'ley-tdf-133-%';
\echo '-- artículos de la guía que no están en la Biblioteca (solo los de la Constitución, que ya está en la base real)'
select x from guias_materia g, unnest(g.articulos) x where not exists (select 1 from biblioteca_articulos a where a.id = x) order by 1;

set role service_role;
\echo '-- ok: el servidor lee guías, artículos, referencias y CCyC'
select materia, estado from guias_materia;
select count(*) > 0 as lee_articulos from biblioteca_articulos;
select count(*) >= 0 as lee_ref from biblioteca_referencias;
select count(*) >= 0 as lee_ccyc from ccyc_articulos;

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: un usuario con sesión lee la guía'
select count(*) from guias_materia;
\echo '-- debe fallar: un usuario común no cambia la guía'
update guias_materia set contenido = 'otra cosa';
\echo '-- debe fallar: un usuario común no crea guías'
insert into guias_materia (materia, titulo, alias, contenido) values ('x', 'X', '{x}', 'x');

reset role;
set role anon;
\echo '-- debe fallar: sin sesión no se lee'
select count(*) from guias_materia;
reset role;
