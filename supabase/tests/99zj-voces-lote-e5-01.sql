-- Carga del lote E5-01, organización, acto y procedimiento administrativo.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e5_01 as select * from voz_versiones where voz_id between 2002 and 2018;
do $$ begin
  assert (select count(*) from lote_e5_01 where inclusion is not null and estado = 'propuesto') = 17, 'las 17 nuevas, como propuestas';
  assert (select count(*) from voz_versiones where estado <> 'propuesto') = 0, 'ninguna voz avanzó';
  assert (select count(*) from voces where id between 2002 and 2018 and activa) = 0, 'la app no ve las nuevas';
  assert (select count(*) from voces where activa) = 461, 'la app sigue con las 461';
  assert (select count(*) from fuente_voces where voz_id between 2002 and 2018) = 0, 'ninguna asociación con fuentes';
  assert (select count(*) from lote_e5_01 v where (select count(*) from voz_materias m where m.version_id = v.id and m.principal) <> 1) = 0, 'una materia principal por voz';
  assert (select nombre from voz_versiones where voz_id = 2006) = 'Expediente administrativo', 'el expediente es una voz propia';
  assert (select count(*) from voz_relaciones r join voz_versiones v on v.id = r.version_id where r.tipo = 'TG' and v.voz_id in (1410, 1411, 1412, 2016) and r.voz_id = 2002) = 4, 'las cuatro clases de recurso administrativo';
end $$;
rollback;
\echo todo bien
