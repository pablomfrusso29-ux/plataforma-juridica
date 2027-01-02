-- Carga del lote E4-06, Obligaciones.
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select count(*) from voz_versiones where voz_id between 1036 and 1064 and inclusion is not null and estado = 'propuesto') = 29, 'las 29 del lote, como propuestas';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select nombre from voces where id = 1053) = 'Compensación', 'la app sigue con el nombre actual';
  assert (select nombre from voz_versiones where voz_id = 1053) = 'Compensación de obligaciones', 'nombre propuesto';
  assert (select definicion from voz_versiones where voz_id = 1042) like '%no se presume%', 'solidaridad no presumida';
  assert (select definicion from voz_versiones where voz_id = 1051) not like '%depósito%', 'consignar no es solo depositar dinero';
  assert (select definicion from voz_versiones where voz_id = 1048) not like '%prohíbe%', 'la prohibición va en los criterios';
  assert exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1062 and r.voz_id = 1063 and r.tipo = 'TR' or v.voz_id = 1063 and r.voz_id = 1062 and r.tipo = 'TR'), 'pago indebido: asociación';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 1063 and r.tipo = 'TG'), 'pago indebido: sin jerarquía';
  assert not exists (select 1 from voz_terminos where vinculo in ('opuesto','relacionado') and clase <> 'remision'), 'una remisión no es variante';
  assert (select count(*) from voz_terminos t join voz_versiones v on v.id = t.version_id where v.voz_id between 1036 and 1064 and t.ambiguo) = 12, 'términos ambiguos';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-06: términos%') = 29, 'lo anterior quedó guardado';
end $$;
rollback;
\echo todo bien
