-- Carga del lote E4-08, Daños y Derechos reales.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e4_08 as select * from voz_versiones where (voz_id between 1104 and 1130 and voz_id <> 1115) or voz_id between 1148 and 1165;
do $$ begin
  assert (select count(*) from lote_e4_08 where inclusion is not null and estado = 'propuesto') = 44, 'las 44 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voz_versiones where voz_id = 1163) = 'Límites al dominio', 'nombre propuesto';
  assert (select nombre from voces where id = 1163) <> 'Límites al dominio', 'la app sigue con el nombre actual';
  assert exists (select 1 from voz_terminos t join lote_e4_08 v on v.id = t.version_id where v.voz_id = 1163 and t.termino = 'restricciones al dominio' and t.clase = 'variante'), 'el nombre anterior sirve para buscar';
  assert (select definicion from voz_versiones where voz_id = 1104) like '%preventiva y una resarcitoria%', 'las dos funciones';
  assert (select definicion from voz_versiones where voz_id = 1157) like '%una persona determinada%', 'servidumbre personal';
  assert not exists (select 1 from voz_relaciones r join lote_e4_08 v on v.id = r.version_id where v.voz_id = 1126 and r.tipo = 'TG'), 'el caso fortuito no es una clase de eximente';
  assert exists (select 1 from voz_relaciones r join lote_e4_08 v on v.id = r.version_id where r.tipo = 'TR' and (v.voz_id, r.voz_id) in ((1125, 1126), (1126, 1125))), 'caso fortuito y eximentes: asociación';
  assert (select count(*) from voz_materias m join lote_e4_08 v on v.id = m.version_id where m.principal and (v.voz_id, m.materia_id) in ((1124, 5), (1128, 25), (1164, 38))) = 3, 'materias principales nuevas';
  assert (select count(*) from voz_materias m join lote_e4_08 v on v.id = m.version_id where not m.principal and (v.voz_id, m.materia_id) in ((1124, 4), (1128, 4), (1164, 6))) = 3, 'la materia anterior sigue como relacionada';
  assert (select count(*) from voz_terminos t join lote_e4_08 v on v.id = t.version_id where t.ambiguo and t.termino <> 'derecho de propiedad') = 2, 'términos ambiguos (el de 1151 lo marca el lote E4-10)';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-08: términos%') = 44, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
