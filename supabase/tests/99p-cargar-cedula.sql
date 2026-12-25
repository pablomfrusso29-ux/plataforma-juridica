-- Prueba de «Guardar la cédula»: cliente, caso, expediente, movimiento y
-- vencimiento de una vez. Correr después de aplicar todas las migraciones.
-- Partes inventadas. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f4000000-0000-0000-0000-00000000000a'), ('f4000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f4000000-0000-0000-0000-00000000000a';

select cargar_cedula('2026-12-18', 'Cédula: traslado de la demanda',
  p_expediente_nuevo => '{"caratula":"Actora c/ Demandada s/ despido","numero":"123/2026","tipo":"judicial","rol_cliente":"demandada"}',
  p_caso_nuevo => '{"titulo":"Despido","contraparte":"Actora"}',
  p_cliente_nuevo => '{"nombre":"Demandada","tipo":"empresa"}',
  p_vencimiento => '{"titulo":"Contestar","fecha":"2027-02-10","plazo_dias":10,"tipo_dias":"habiles_judiciales","norma":"Norma"}') as r \gset
select :'r'::jsonb ->> 'expediente_id' as e, :'r'::jsonb ->> 'caso_id' as k, :'r'::jsonb ->> 'cliente_id' as c \gset
select count(*) = 1 as "todo vinculado"
from vencimientos v join movimientos m on m.id = v.movimiento_id join expedientes e on e.id = v.expediente_id
  join casos k on k.id = v.caso_id join clientes c on c.id = k.cliente_id
where e.id = :'e' and m.tipo = 'cedula' and v.origen = 'calculado' and k.etapa = 'tramite' and c.tipo = 'empresa';

\echo '-- debe fallar: la misma cédula dos veces'
select cargar_cedula('2026-12-18', 'Cédula: traslado de la demanda', p_expediente => :'e');
select cargar_cedula('2026-12-21', 'Cédula: otra', p_expediente => :'e') ->> 'caso_id' = :'k' as "en el que ya está, sin plazo";

insert into casos (id, cliente_id, titulo) values ('f4000000-0000-0000-0000-0000000000d1', :'c', 'En consulta');
select cargar_cedula('2026-12-18', 'Cédula', p_expediente_nuevo => '{"caratula":"X","tipo":"administrativo"}',
  p_caso => 'f4000000-0000-0000-0000-0000000000d1') ->> 'cliente_id' = :'c' as "nuevo en un caso que ya está";
select etapa = 'tramite' as "el caso pasa a trámite" from casos where id = 'f4000000-0000-0000-0000-0000000000d1';

\echo '-- debe fallar: vencimiento sin norma; no queda nada a medias'
select cargar_cedula('2026-12-18', 'Cédula', p_expediente_nuevo => '{"caratula":"Y","tipo":"judicial"}',
  p_caso_nuevo => '{"titulo":"Y"}', p_cliente_nuevo => '{"nombre":"A medias"}',
  p_vencimiento => '{"titulo":"Z","fecha":"2027-02-10","plazo_dias":10,"tipo_dias":"habiles_judiciales"}');
select count(*) = 0 as "no quedó el cliente a medias" from clientes where nombre = 'A medias';

set request.jwt.claim.sub = 'f4000000-0000-0000-0000-00000000000b';
\echo '-- debe fallar: expediente, caso o cliente de otro abogado'
select cargar_cedula('2026-12-22', 'Ajena', p_expediente => :'e');
select cargar_cedula('2026-12-22', 'Ajena', p_expediente_nuevo => '{"caratula":"X","tipo":"judicial"}', p_caso => :'k');
select cargar_cedula('2026-12-22', 'Ajena', p_expediente_nuevo => '{"caratula":"X","tipo":"judicial"}',
  p_caso_nuevo => '{"titulo":"X"}', p_cliente => :'c');
reset role;
set role anon;
\echo '-- debe fallar: sin sesión'
select cargar_cedula('2026-12-22', 'Anónima', p_expediente => :'e');
reset role;
