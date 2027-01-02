-- Carga del lote E4-04, recursos, terminación del proceso y Sucesiones.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where (voz_id between 1355 and 1365 or voz_id between 1198 and 1212) and inclusion is not null and estado = 'propuesto') = 26, 'las 26 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voces where id = 1203) = 'Legítima', 'la app sigue con el nombre actual';
  assert (select nombre from voz_versiones where voz_id = 1203) = 'Legítima hereditaria', 'nombre propuesto';
  assert (select array_agg(t.termino order by t.termino) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.ambiguo and (v.voz_id between 1355 and 1365 or v.voz_id between 1198 and 1212)) = array['expediente electrónico','partición'] collate "C", 'términos ambiguos';
  assert not exists (select 1 from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id = 1359 and t.clase = 'sinonimo'), 'ningún recurso extraordinario equivale a otro';
  assert (select definicion from voz_versiones where voz_id = 1202) like '%extrapatrimoniales%', 'testamento con los dos contenidos';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-04: términos%') = 26, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
