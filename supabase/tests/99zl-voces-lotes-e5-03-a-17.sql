-- Cargas de los lotes E5-03 a E5-17, todas aplicadas en orden sobre una copia.
\set ON_ERROR_STOP 1
begin;
create temp view nuevas_e5 as select * from voz_versiones where voz_id between 2002 and 2405;
do $$ begin
  assert (select count(*) from nuevas_e5 where inclusion is not null and exclusion is not null and definicion is not null and fundamento is not null and estado = 'propuesto') = 404, 'las 404 de la etapa 5, como propuestas';
  assert (select count(*) from voz_versiones where estado <> 'propuesto') = 0, 'ninguna voz avanzó';
  assert (select count(*) from voces where activa) = 461 and (select count(*) from voces where id > 2000 and activa) = 0, 'la app no ve las nuevas';
  assert (select count(*) from fuente_voces where voz_id > 2001) = 0, 'ninguna asociación con fuentes';
  assert (select count(*) from nuevas_e5 v where (select count(*) from voz_materias m where m.version_id = v.id and m.principal) <> 1) = 0, 'una materia principal por voz';
  assert (select count(distinct codigo) from voces where id between 2002 and 2405) = 404, 'un código por voz';
  assert (select count(*) from voz_versiones where concat_ws(' ', definicion, inclusion, exclusion) ~ 'C-[0-9]') = 0, 'no queda ninguna remisión a una candidata';
  assert (select count(*) from voz_relaciones r join voz_versiones v on v.id = r.version_id where v.voz_id > 2001 and r.voz_id in (1001,1035,1065,1103,1131,1147,1167,1197,1213,1254,1269,1295,1311,1366,1398,1434,1446)) = 0, 'las materias heredadas no llevan relaciones';
  assert not exists (select 1 from voz_relaciones r join voz_versiones v on v.id = r.version_id join voz_versiones o on o.voz_id = r.voz_id
                     join voz_relaciones s on s.version_id = o.id and s.voz_id = v.voz_id), 'cada relación se guarda una sola vez';
  assert not exists (select 1 from voz_terminos t join voz_versiones v on v.id = t.version_id where t.clase <> 'remision'
                     group by lower(t.termino) having count(*) > 1 and bool_or(not t.ambiguo)), 'un término repetido es ambiguo en todas';
  assert (select array_agg(nombre order by voz_id) from voz_versiones where voz_id in (1010, 1099, 1279, 1312, 1375))
         = array['Presunción de fallecimiento','Contrato de distribución','Disolución de sociedades','Competencia judicial','Homicidio culposo'], 'las cinco que cambian de nombre';
  assert (select codigo from voces where id = 1166) = 'REA-019' and (select codigo from voces where id = 2185) = 'REA-042', 'el código de Tierras fiscales no se repite';
end $$;
rollback;
\echo todo bien
