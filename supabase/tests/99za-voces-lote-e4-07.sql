-- Carga del lote E4-07, Contratos.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where voz_id between 1066 and 1102 and inclusion is not null and estado = 'propuesto') = 37, 'las 37 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voz_versiones where voz_id = 1088) = 'Contrato de transporte', 'nombre propuesto';
  assert (select nombre from voces where id = 1088) <> 'Contrato de transporte', 'la app sigue con el nombre actual';
  assert (select definicion from voz_versiones where voz_id = 1087) like '%independiente de su eficacia%', 'servicios, según el artículo 1252';
  assert (select definicion from voz_versiones where voz_id = 1086) like '%eficaz, reproducible o susceptible de entrega%', 'obra, según el artículo 1252';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1099 and r.tipo = 'TG'), 'la agrupación provisoria no es una clase de contrato';
  assert exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where r.tipo = 'TR' and (v.voz_id, r.voz_id) in ((1099, 1066), (1066, 1099))), 'agencia, concesión y distribución: asociación';
  assert exists (select 1 from voz_materias m join voz_versiones v on v.id = m.version_id where v.voz_id = 1095 and m.materia_id = 3 and not m.principal), 'Contratos sigue como materia relacionada';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1066 and 1102 and t.ambiguo) = 18, 'términos ambiguos';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-07: términos%') = 37, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
