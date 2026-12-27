-- Carga del lote E4-10, Seguridad social, Consumo y Constitucional.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e4_10 as select * from voz_versiones where voz_id between 1255 and 1268 or voz_id between 1132 and 1146 or voz_id between 1447 and 1461;
do $$ begin
  assert (select count(*) from lote_e4_10 where inclusion is not null and estado = 'propuesto') = 44, 'las 44 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voz_versiones where voz_id = 1257) = 'Pensión por fallecimiento', 'nombre propuesto';
  assert (select nombre from voces where id = 1257) = 'Pensión', 'la app sigue con el nombre actual';
  assert (select definicion from voz_versiones where voz_id = 1145) not like '%buena fe%', 'la buena fe no es parte del concepto';
  assert (select count(*) from voz_materias m join lote_e4_10 v on v.id = m.version_id where m.principal and (v.voz_id, m.materia_id) in ((1143, 13), (1266, 34), (1458, 34), (1460, 17), (1461, 31))) = 5, 'materias principales';
  assert (select count(*) from voz_materias m join lote_e4_10 v on v.id = m.version_id where not m.principal and (v.voz_id, m.materia_id) in ((1143, 5), (1143, 16), (1143, 17), (1143, 25), (1460, 25))) = 5, 'materias relacionadas';
  assert (select count(*) from voz_relaciones r join lote_e4_10 v on v.id = r.version_id where r.tipo = 'TG' and (v.voz_id, r.voz_id) in ((1133, 1066), (1139, 1133), (1448, 1447), (1449, 1447))) = 4, 'las cuatro jerarquías entre voces existentes';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.termino = 'derecho de propiedad' and t.ambiguo and v.voz_id in (1151, 1454)) = 2, 'ambiguo en las dos voces';
  assert (select count(*) from voz_terminos t join lote_e4_10 v on v.id = t.version_id where t.clase = 'sinonimo' and t.termino in ('jubilación por invalidez', 'pensión derivada', 'derecho ambiental')) = 0, 'sin equivalencia automática';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-10: términos%') = 44, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
