-- Prueba de «Llegó una cédula»: notificación, varios vencimientos y tareas de
-- una vez. Correr después de aplicar todas las migraciones. Partes inventadas.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f5000000-0000-0000-0000-00000000000a'), ('f5000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000a';

select agendar_cedula('2026-12-14', 'Una resolución que rechaza o sanciona', 'Notificación en papel.',
  p_expediente_nuevo => '{"caratula":"Sumario de ejemplo","numero":"1/2026","tipo":"administrativo","organismo":"Ministerio"}',
  p_caso_nuevo => '{"titulo":"Sumario"}', p_cliente_nuevo => '{"nombre":"Empleada de ejemplo","tipo":"persona"}',
  p_vencimientos => '[{"titulo":"Reconsideración","fecha":"2026-12-30","plazo_dias":10,"tipo_dias":"habiles_administrativos","norma":"Norma"},
    {"titulo":"Tope","fecha":"2027-04-30","plazo_dias":90,"tipo_dias":"habiles_administrativos","norma":"Norma"},
    {"titulo":"Audiencia","fecha":"2027-02-18","plazo_dias":null,"tipo_dias":null,"norma":null}]',
  p_tareas => '[{"titulo":"Pedir vista","fecha":"2026-12-15"},{"titulo":"Borrador","fecha":"2026-12-23"}]') as r \gset
select :'r'::jsonb ->> 'expediente_id' as e, :'r'::jsonb ->> 'caso_id' as k \gset
select count(*) = 3 and count(*) filter (where v.origen = 'calculado') = 2 as "tres vencimientos, dos calculados"
from vencimientos v join movimientos m on m.id = v.movimiento_id
where v.expediente_id = :'e' and v.caso_id = :'k' and m.tipo = 'cedula' and not v.cumplido;
select count(*) = 2 and min(fecha) = '2026-12-15' as "dos tareas con fecha" from tareas where caso_id = :'k' and not hecha;

select agendar_cedula('2026-12-15', 'Otra cosa', p_expediente => :'e') ->> 'caso_id' = :'k' as "sin plazo ni tareas";
select agendar_cedula('2026-12-17', 'Con fuero', p_expediente_nuevo => '{"caratula":"J","tipo":"judicial"}', p_caso => :'k',
  p_fuero => 'Laboral') ->> 'expediente_id' as j \gset
select agendar_cedula('2026-12-18', 'Con otro fuero', p_expediente => :'j', p_fuero => 'Civil y comercial', p_tipo_proceso => 'ejecutivo') is not null as "segunda";
select fuero = 'Laboral' and tipo_proceso::text = 'ejecutivo' as "completa el fuero y no lo pisa" from expedientes where id = :'j';
\echo '-- debe fallar: la misma notificación dos veces'
select agendar_cedula('2026-12-14', 'Una resolución que rechaza o sanciona', p_expediente => :'e', p_tareas => '[{"titulo":"Repetida"}]');
\echo '-- debe fallar: calculado sin norma; no queda nada a medias'
select agendar_cedula('2026-12-16', 'A medias', p_expediente => :'e',
  p_vencimientos => '[{"titulo":"Z","fecha":"2027-02-10","plazo_dias":10,"tipo_dias":"habiles_judiciales"}]');
\echo '-- debe fallar: tarea sin título; no queda nada a medias'
select agendar_cedula('2026-12-16', 'A medias', p_expediente => :'e', p_tareas => '[{"titulo":" "}]');
select count(*) = 0 as "no quedó nada a medias" from movimientos where expediente_id = :'e' and titulo = 'A medias';
select count(*) = 0 as "no se repitió la tarea" from tareas where caso_id = :'k' and titulo = 'Repetida';

set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000b';
\echo '-- debe fallar: expediente de otro abogado'
select agendar_cedula('2026-12-22', 'Ajena', p_expediente => :'e');
reset role;
set role anon;
\echo '-- debe fallar: sin sesión'
select agendar_cedula('2026-12-22', 'Anónima', p_expediente => :'e');
reset role;
