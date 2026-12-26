-- Carga del lote E4-02, Familia.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where voz_id between 1168 and 1196 and inclusion is not null and estado = 'propuesto') = 29, 'las 29 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voces where id = 1190) = 'Medidas de protección', 'la app sigue con el nombre actual';
  assert (select array_agg(v.voz_id order by v.voz_id) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.ambiguo and t.termino = 'tenencia') = array[1182], '«tenencia» es ambiguo';
  assert not exists (select 1 from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1168 and 1196 and t.clase is null), 'términos clasificados';
  assert (select m.materia_id from voz_materias m join voz_versiones v on v.id = m.version_id where v.voz_id = 1189 and m.principal) = 34, 'violencia de género en derechos humanos';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1173 and r.tipo = 'TG'), 'la liquidación no depende de la comunidad';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-02: términos%') = 29, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
