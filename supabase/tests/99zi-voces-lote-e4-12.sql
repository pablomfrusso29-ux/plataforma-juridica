-- Carga del lote E4-12, Comercial.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e4_12 as select * from voz_versiones where voz_id between 1270 and 1294;
do $$ begin
  assert (select count(*) from lote_e4_12 where inclusion is not null and estado = 'propuesto') = 25, 'las 25 del lote, como propuestas';
  assert (select count(*) from voz_versiones where estado <> 'propuesto') = 0, 'ninguna voz avanzó';
  assert (select nombre from voz_versiones where voz_id = 1274) = 'Sociedades de la Sección IV de la Ley General de Sociedades', 'nombre propuesto';
  assert (select nombre from voces where id = 1274) = 'Sociedad no constituida regularmente', 'la app sigue con el nombre actual';
  assert (select count(*) from lote_e4_12 v join voces z on z.id = v.voz_id where v.nombre <> z.nombre) = 7, 'los siete nombres';
  assert (select count(*) from voz_terminos t join lote_e4_12 v on v.id = t.version_id where v.voz_id = 1280 and t.termino = 'fondo de comercio' and t.ambiguo and t.clase = 'variante') = 1, 'el nombre anterior queda como ambiguo';
  assert (select count(*) from voz_materias m join lote_e4_12 v on v.id = m.version_id where m.principal and (m.materia_id = 47 and v.voz_id between 1270 and 1279 or m.materia_id = 28 and v.voz_id between 1285 and 1292 or m.materia_id = 40 and v.voz_id = 1294)) = 19, 'las 19 materias principales';
  assert (select count(*) from voz_materias m join lote_e4_12 v on v.id = m.version_id where not m.principal and m.materia_id = 11) = 19, 'Derecho comercial sigue relacionada en las 19';
  assert (select count(*) from voz_relaciones r join lote_e4_12 v on v.id = r.version_id where r.tipo = 'TG' and (v.voz_id, r.voz_id) in ((1271, 1270), (1272, 1270), (1273, 1270), (1274, 1270), (1282, 1281), (1283, 1281), (1284, 1281))) = 7, 'las siete jerarquías entre voces existentes';
  assert (select count(*) from voz_relaciones r join lote_e4_12 v on v.id = r.version_id where v.voz_id = 1283 and r.voz_id = 1346 and r.tipo = 'TG') = 0, 'el pagaré no es una clase de juicio';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-12: términos%') = 25, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
