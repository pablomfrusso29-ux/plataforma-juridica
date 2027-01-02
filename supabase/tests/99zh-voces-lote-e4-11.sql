-- Carga del lote E4-11, Tributario, Penal y Procesal penal.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e4_11 as select * from voz_versiones where voz_id between 1296 and 1310 or voz_id between 1367 and 1397;
do $$ begin
  assert (select count(*) from lote_e4_11 where inclusion is not null and estado = 'propuesto') = 46, 'las 46 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voz_versiones where voz_id = 1385) = 'Delitos relacionados con estupefacientes', 'nombre propuesto';
  assert (select nombre from voces where id = 1385) = 'Estupefacientes', 'la app sigue con el nombre actual';
  assert (select count(*) from voz_terminos t join lote_e4_11 v on v.id = t.version_id where v.voz_id = 1385 and t.termino = 'estupefacientes' and t.ambiguo and t.clase = 'variante') = 1, 'el nombre anterior queda como ambiguo';
  assert (select definicion from voz_versiones where voz_id = 1303) !~* '(cinco|diez|tres) años', 'la prescripción no fija un plazo';
  assert (select count(*) from voz_materias m join lote_e4_11 v on v.id = m.version_id where m.principal and (v.voz_id, m.materia_id) in ((1367, 17), (1395, 17), (1396, 37), (1386, 36), (1387, 36), (1388, 36), (1389, 36), (1390, 36), (1391, 36), (1392, 36))) = 10, 'las diez materias principales';
  assert (select count(*) from voz_terminos t join lote_e4_11 v on v.id = t.version_id where t.clase = 'sinonimo' and t.termino in ('omisión del debate', 'acuerdo pleno')) = 0, 'sin equivalencia entre los dos regímenes';
  assert (select count(*) from voz_relaciones r join lote_e4_11 v on v.id = r.version_id where r.tipo = 'TG') = 0, 'las jerarquías son con candidatas y no se cargan';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-11: términos%') = 46, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
