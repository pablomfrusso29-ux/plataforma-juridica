-- Carga del lote E4-03, Procesal civil, primera parte.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where voz_id between 1312 and 1354 and inclusion is not null and estado = 'propuesto') = 43, 'las 43 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voces where id = 1319) = 'Conciliación', 'la app sigue con el nombre actual';
  assert (select nombre from voz_versiones where voz_id = 1319) = 'Conciliación judicial', 'nombre propuesto';
  assert (select array_agg(t.termino order by t.termino) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.ambiguo and v.voz_id between 1312 and 1354) = array['conciliación','cómputo de plazos'] collate "C", 'términos ambiguos';
  assert not exists (select 1 from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1312 and 1354 and t.clase is null), 'términos clasificados';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1347 and r.tipo = 'TG'), 'las excepciones no dependen del juicio ejecutivo';
  assert exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1347 and r.tipo = 'TR' and r.voz_id = 1346), 'se asocian';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-03: términos%') = 43, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
