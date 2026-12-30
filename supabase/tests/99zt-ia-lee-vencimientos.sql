-- La función del servidor lee los vencimientos
-- (20270305000000_la_ia_lee_los_vencimientos.sql). No usa datos.
\set ON_ERROR_STOP 0
begin;
set local role service_role;
\echo '-- ok: lee lo que necesita'
select titulo, fecha, norma, origen, plazo_dias from vencimientos where caso_id is null and not cumplido order by fecha;
rollback;
begin;
set local role service_role;
\echo '-- debe fallar: no lee otras columnas'
select user_id from vencimientos;
rollback;
begin;
set local role service_role;
\echo '-- debe fallar: no los cambia'
update vencimientos set cumplido = true;
rollback;
