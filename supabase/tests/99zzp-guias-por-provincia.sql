-- Guías por provincia. Correr con las migraciones hasta 20270402000000_guias_por_provincia.sql
-- y supabase/datos/guias.sql cargado dos veces.
\set ON_ERROR_STOP 0
reset role;
\echo '-- CABA 6, Mendoza 6, Buenos Aires 6, Córdoba 6, Nación 7 (en borrador), Tierra del Fuego 7'
select jurisdiccion, count(*) from guias_materia group by 1 order by 1;
\echo '-- debe fallar: la misma materia dos veces en una provincia'
insert into guias_materia (materia, jurisdiccion, titulo, alias, contenido) values ('danos', 'mendoza', 'X', '{x}', 'x');
\echo '-- debe fallar: una provincia que no existe'
insert into guias_materia (materia, jurisdiccion, titulo, alias, contenido) values ('danos', 'marte', 'X', '{x}', 'x');
