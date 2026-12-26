-- Carga del lote E4-05, Parte general civil.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where voz_id between 1002 and 1034 and inclusion is not null and estado = 'propuesto') = 33, 'las 33 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voces where id = 1021) = 'Fraude', 'la app sigue con el nombre actual';
  assert (select nombre from voz_versiones where voz_id = 1021) = 'Fraude a los acreedores', 'nombre propuesto';
  assert (select array_agg(t.termino order by t.termino) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1002 and 1034 and t.vinculo = 'opuesto') = array['ejercicio regular de un derecho','incapaz de ejercicio','mala fe'] collate "C", 'opuestos';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1002 and 1034 and t.vinculo = 'relacionado') = 25, 'relacionados';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1002 and 1034 and t.vinculo = 'historico' and t.clase = 'variante') = 5, 'históricos';
  assert not exists (select 1 from voz_terminos where vinculo in ('opuesto','relacionado') and clase <> 'remision'), 'una remisión no es variante';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1002 and 1034 and t.ambiguo) = 16, 'términos ambiguos';
  assert (select definicion from voz_versiones where voz_id = 1030) not like '%deudor%', 'prescripción sin sujeto fijo';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-05: términos%') = 33, 'lo anterior quedó guardado';
  begin
    update voz_terminos set clase = 'variante' where termino = 'mala fe';
    raise exception 'tenía que rechazarlo';
  exception when check_violation then null; end;
end $$;
rollback;
\echo todo bien
