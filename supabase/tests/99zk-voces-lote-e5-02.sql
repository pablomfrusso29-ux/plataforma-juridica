-- Carga del lote E5-02, contratación, empleo, bienes, municipios y control.
\set ON_ERROR_STOP 1
begin;
create temp view lote_e5_02 as select * from voz_versiones where voz_id between 2019 and 2051;
do $$ begin
  assert (select count(*) from lote_e5_02 where inclusion is not null and estado = 'propuesto') = 33, 'las 33 nuevas, como propuestas';
  assert (select count(*) from voz_versiones where estado <> 'propuesto') = 0, 'ninguna voz avanzó';
  assert (select count(*) from voces where id between 2019 and 2051 and activa) = 0, 'la app no ve las nuevas';
  assert (select count(*) from voces where activa) = 461, 'la app sigue con las 461';
  assert (select count(*) from fuente_voces where voz_id between 2019 and 2051) = 0, 'ninguna asociación con fuentes';
  assert (select count(*) from lote_e5_02 v where (select count(*) from voz_materias m where m.version_id = v.id and m.principal) <> 1) = 0, 'una materia principal por voz';
  assert (select count(*) from historial_registros where fundamento like 'Lote E5-02%') = 49, 'lo anterior de las 49 ajustadas queda en el historial';
  assert (select nombre from voz_versiones where voz_id = 2051) = 'Concurso como procedimiento de contratación', 'el concurso es una voz propia';
  assert (select count(*) from voz_relaciones r join voz_versiones v on v.id = r.version_id where r.tipo = 'TG' and r.clase = 'todo_parte' and v.voz_id in (1418, 1419, 2051) and r.voz_id = 1417) = 3, 'los tres procedimientos de contratación';
  assert (select r.clase from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id = 2020 and r.voz_id = 1400 and r.tipo = 'TG') = 'genero_especie', 'la adjudicación es un acto administrativo';
  assert (select array_agg(v.voz_id) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.termino = 'preadjudicación') = array[1417], 'la preadjudicación no es la adjudicación';
  assert (select array_agg(v.voz_id order by v.voz_id) from voz_terminos t join voz_versiones v on v.id = t.version_id where t.termino = 'permiso y concesión de uso de bienes públicos' and t.ambiguo) = array[1429, 2035], 'el nombre anterior no lleva solo a Dominio público';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id
                     join voz_versiones e on e.nombre = 'Estabilidad en el empleo público'
                     where (v.voz_id = e.voz_id and r.voz_id = 1425) or (v.voz_id = 1425 and r.voz_id = e.voz_id)), 'una oposición no es una relación';
  assert not exists (select 1 from (select lower(t.termino) from voz_terminos t join voz_versiones v on v.id = t.version_id
                     where lower(t.termino) in (select lower(n.termino) from voz_terminos n join lote_e5_02 l on l.id = n.version_id)
                     group by 1 having count(*) > 1 and bool_or(not t.ambiguo)) x), 'un término repetido es ambiguo en todas';
end $$;
rollback;
\echo todo bien
