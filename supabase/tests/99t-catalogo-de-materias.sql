-- El catálogo de materias: agrupadores que solo ordenan y relaciones con
-- identificador que no clasifican nada.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.falla(p_sql text, p_texto text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if sqlerrm like '%' || p_texto || '%' then return; end if;
    raise exception 'Falló por otra cosa: %', sqlerrm;
  end;
  raise exception 'Debía fallar: %', p_sql;
end $$;

do $$ begin
  assert (select count(*) from materias where tipo = 'materia') = 49, 'materias';
  assert (select count(*) from materias where tipo = 'agrupador') = 4, 'agrupadores';
  assert (select count(*) from materia_versiones where estado = 'propuesto') = 49, 'una versión propuesta por materia';
  assert not exists (select 1 from materia_versiones where definicion is null or inclusion is null or exclusion is null), 'definición y límites';
  assert not exists (select 1 from materia_versiones v join materias m on m.id = v.materia_id where m.tipo = 'agrupador'), 'el agrupador no lleva versiones';
  assert (select count(*) from materia_relaciones) = 99, 'relaciones';
  assert (select count(*) from historial_registros where tabla = 'materia_versiones' and fundamento = 'Cambio de contenido.') = 17, 'lo anterior queda en el historial';
  assert not exists (select 1 from voces v join materias m on m.id = v.materia_id where m.id > 17), 'ninguna voz cambió de materia';
  -- Los ajustes finales de la etapa 3.
  assert (select superior_id from materia_versiones where materia_id = 51) = 11, 'mercado de capitales, en comercial';
  assert (select superior_id is null from materia_versiones where materia_id = 52), 'cooperativo y mutual, autónomo';
  assert (select superior_id is null from materia_versiones where materia_id = 53), 'espacial, autónomo';
  -- El número que sigue no pisa a ninguno.
  assert (select last_value from materias_id_seq) >= 53, 'próximo número';
end $$;

select pg_temp.falla('update materia_versiones set superior_id = 18 where materia_id = 1', 'agrupador');
select pg_temp.falla('update voces set materia_id = 18 where id = 1409', 'agrupador');
select pg_temp.falla('insert into voz_materias (version_id, materia_id) select min(id), 18 from voz_versiones', 'agrupador');
select pg_temp.falla('insert into materia_relaciones (materia_a, materia_b, motivo) values (1, 18, ''x'')', 'agrupador');
select pg_temp.falla('update materias set agrupador_id = 2 where id = 1', 'una materia');
select pg_temp.falla('delete from materia_relaciones where id = 1', 'no se modifica ni se borra');

-- Una relación entre materias no asocia fuentes ni voces.
do $$ declare antes bigint := (select count(*) from fuente_voces) + (select count(*) from voz_materias); begin
  insert into materia_relaciones (materia_a, materia_b, motivo)
    select a.id, b.id, 'Prueba' from materias a join materias b on b.id > a.id
    where a.tipo = 'materia' and b.tipo = 'materia' and not exists (select 1 from materia_relaciones r where r.materia_a = a.id and r.materia_b = b.id) limit 1;
  assert antes = (select count(*) from fuente_voces) + (select count(*) from voz_materias), 'la relación no clasifica';
end $$;

-- Un abogado lee el catálogo y no lo cambia.
select set_config('request.jwt.claims', '{"app_metadata": {}}', true);
set local role authenticated;
do $$ begin assert (select count(*) from materia_relaciones) = 100, 'se lee'; end $$;
select pg_temp.falla('insert into materia_relaciones (materia_a, materia_b, motivo) values (1, 9, ''x'')', 'permission denied');
reset role;
rollback;
\echo 'Catálogo de materias: todo bien.'
