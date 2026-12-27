-- Carga del lote E4-09, Derecho del trabajo.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e4_09 as select * from voz_versiones where voz_id between 1214 and 1253;
do $$ begin
  assert (select count(*) from lote_e4_09 where inclusion is not null and estado = 'propuesto') = 40, 'las 40 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voz_versiones where voz_id = 1225) = 'Licencias laborales', 'nombre propuesto';
  assert (select nombre from voces where id = 1225) <> 'Licencias laborales', 'la app sigue con el nombre actual';
  assert (select definicion from voz_versiones where voz_id = 1251) like 'Procedimiento%', 'la conciliación es el procedimiento y no el acuerdo';
  assert (select definicion from voz_versiones where voz_id = 1253) not like '%dos años%', 'la prescripción no tiene un plazo único';
  assert (select definicion from voz_versiones where voz_id = 1243) not like '%excluy%', 'la opción no es parte del concepto';
  assert (select count(*) from voz_terminos t join lote_e4_09 v on v.id = t.version_id where t.termino = 'renuncia' and t.ambiguo and v.voz_id = 1237) = 1, 'renuncia es ambigua en 1237';
  assert (select bool_and(t.ambiguo) from voz_terminos t join voz_versiones v on v.id = t.version_id where lower(t.termino) in ('renuncia', 'conciliación', 'prescripción', 'fraude', 'solidaridad', 'convenio', 'licencia por enfermedad') and v.inclusion is not null), 'ambigua en todas las voces';
  assert (select count(*) from voz_relaciones r join lote_e4_09 v on v.id = r.version_id where r.tipo = 'TG' and (v.voz_id, r.voz_id) in ((1235, 1229), (1245, 1214))) = 2, 'las dos jerarquías entre voces existentes';
  assert (select count(*) from voz_materias m join lote_e4_09 v on v.id = m.version_id where m.principal and m.materia_id = 41 and v.voz_id in (1251, 1252)) = 2, 'materias principales nuevas';
  assert (select count(*) from voz_materias m join lote_e4_09 v on v.id = m.version_id where not m.principal and m.materia_id = 9 and v.voz_id in (1251, 1252)) = 2, 'la materia anterior sigue como relacionada';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-09: términos%') = 40, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
