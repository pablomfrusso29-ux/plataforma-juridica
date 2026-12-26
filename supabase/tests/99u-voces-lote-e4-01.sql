-- Tipos de relación, clases de término y carga del lote E4-01.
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

do $$ declare v bigint := (select id from voz_versiones where voz_id = 1401); begin
  assert (select count(*) from voz_versiones v2 where v2.inclusion is not null) >= 49, 'las 49 del lote';
  assert not exists (select 1 from voz_versiones where estado <> 'propuesto'), 'nada validado ni publicado';
  assert (select count(*) from voces where activa) = 461, 'la app ve lo mismo';
  assert (select not activa from voces where id = 2001), 'la voz nueva no se ve';
  assert (select nombre from voces where id = 1433) = 'Juicio de responsabilidad patrimonial de funcionarios', 'la app sigue con el nombre actual';
  assert (select nombre from voz_versiones where voz_id = 1433) = 'Juicio de responsabilidad patrimonial', '1433 es el juicio';
  assert not exists (select 1 from fuente_voces where voz_id = 2001), 'la 2001 nace sin fuentes';
  assert (select clase from voz_relaciones where version_id = v and tipo = 'TG' and voz_id = 1400) = 'todo_parte', 'los elementos son parte del acto';
  assert not exists (select 1 from voz_terminos t join voz_versiones x on x.id = t.version_id where x.inclusion is not null and t.clase is null), 'términos clasificados';
  assert (select count(*) from historial_registros where fundamento like 'Lote E4-01: términos%') = 48, 'lo anterior quedó guardado';
  perform pg_temp.falla(format('insert into voz_relaciones values (%s, ''TG'', 1407, null)', v), 'voz_relaciones_clase');
  perform pg_temp.falla(format('insert into voz_relaciones values (%s, ''TR'', 1407, ''todo_parte'')', v), 'voz_relaciones_clase');
  perform pg_temp.falla(format('insert into voz_terminos values (%s, ''x'', true, ''sinonimo'')', v), 'voz_terminos_ambiguo');
  perform recalcular_visibles(2001, null);
  assert (select not activa from voces where id = 2001), 'recalcular no la muestra';
end $$;
rollback;
\echo todo bien
