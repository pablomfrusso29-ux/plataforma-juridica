-- Prueba del modelo de voces. Correr después de 20270125000000_modelo_de_voces.sql.
-- Cada control corta con error si algo no se cumple; al final se deshace todo.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
insert into biblioteca_normas (id, tipo, titulo, orden) values ('pru-9901', 'Ley', 'x', 0), ('pru-9902', 'Ley', 'x', 0);
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values ('norma','pru-9901',1409,'ia'), ('norma','pru-9902',1409,'ia'), ('norma','pru-9901',1408,'ia');

create function pg_temp.falla(q text, parte text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like '%' || parte || '%' then raise exception 'Se esperaba «%» y dio «%»', parte, sqlerrm; end if;
    return;
  end;
  raise exception 'Tenía que fallar: %', q;
end $$;

-- Todo entra como propuesto y se ve igual que antes.
do $$ begin
  assert (select count(*) from materias where voz_anterior_id is not null) = 17, '17 materias de origen';
  assert (select count(*) from voz_versiones where estado = 'propuesto') >= 444, '444 voces propuestas';
  assert (select count(*) from voces where activa) = 461, '461 voces a la vista';
end $$;

-- La IA (sin usuario) propone pero no valida; nada se borra.
select cambiar_estado('voz_versiones', (select id from voz_versiones where voz_id = 1409), 'en_revision', 'Prueba');
update voz_versiones set apto_tecnico = true, inclusion = 'x', exclusion = 'x' where voz_id = 1409;
select pg_temp.falla($q$select cambiar_estado('voz_versiones', (select id from voz_versiones where voz_id = 1409), 'validado', 'x', 'individual')$q$, 'del responsable');
select pg_temp.falla('delete from voces where id = 1409', 'no se modifica ni se borra');
select pg_temp.falla('delete from historial_registros', 'no se modifica ni se borra');
select pg_temp.falla($q$insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values ('articulo','no-existe',1409,'ia')$q$, 'no existe');

-- El responsable valida y publica la materia, la voz y una asociación.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true),
       set_config('request.jwt.claims', '{"app_metadata": {"rol": "editor"}}', true);
update materia_versiones set apto_tecnico = true where materia_id = (select materia_id from voces where id = 1409);
do $$
declare m bigint; v bigint; f bigint; mat integer;
begin
  select materia_id into mat from voces where id = 1409;
  select id into m from materia_versiones where materia_id = mat;
  select id into v from voz_versiones where voz_id = 1409;
  select id into f from fuente_voces where voz_id = 1409 and fuente_id = 'pru-9901' and fuente_tipo = 'norma';
  perform cambiar_estado('voz_versiones', v, 'validado', 'x', 'individual');
  perform pg_temp.falla(format('select cambiar_estado(''voz_versiones'', %s, ''publicado'', ''x'')', v), 'materia principal');
  perform cambiar_estado('materia_versiones', m, 'en_revision', 'x');
  perform cambiar_estado('materia_versiones', m, 'validado', 'x', 'individual');
  perform cambiar_estado('materia_versiones', m, 'publicado', 'x');
  perform cambiar_estado('voz_versiones', v, 'publicado', 'x');
  perform pg_temp.falla(format('update voz_versiones set definicion = ''otra'' where id = %s', v), 'no se modifica');
  update fuente_voces set apto_tecnico = true where id = f;
  perform cambiar_estado('fuente_voces', f, 'en_revision', 'x');
  perform cambiar_estado('fuente_voces', f, 'validado', 'x', 'individual');
  perform cambiar_estado('fuente_voces', f, 'publicado', 'x');
  assert (select voz_version_id from fuente_voces where id = f) = v, 'guarda la versión usada';

  -- Materia cerrada: solo lo publicado. Al reabrirla vuelve lo demás.
  perform cambiar_modo_de_materia(mat, 'solo_publicado', 'x');
  assert (select array_agg(id) from voces where materia_id = mat and activa) = '{1409}', 'solo la voz publicada';
  assert (select count(*) from fuente_voces where voz_id = 1409 and estado <> 'descartada') = 1, 'solo la asociación publicada';
  perform cambiar_modo_de_materia(mat, 'transicion', 'x');
  assert (select count(*) from fuente_voces where voz_id = 1409 and estado = 'sugerida' and fuente_id = 'pru-9902') = 1, 'vuelve la sugerida';

  -- Fusión: no se pierde ni se repite nada.
  perform fusionar_voz(1408, 1409, true, 'x');
  assert (select count(*) from fuente_voces where voz_id = 1409 and fuente_id = 'pru-9901' and fuente_tipo = 'norma') = 1, 'sin repetir';
  assert not (select activa from voces where id = 1408), 'la anterior deja de verse';
  assert (select count(*) from sustituciones where anterior_id = 1408 and nuevo_id = 1409) = 1, 'queda a cuál pasó';
end $$;

-- Un abogado no ve lo que está en trabajo ni cambia estados.
select set_config('request.jwt.claims', '{"app_metadata": {}}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from voz_versiones where estado <> 'publicado') = 0, 'versiones en trabajo ocultas';
  assert (select count(*) from historial_registros) = 0, 'historial oculto';
end $$;
select pg_temp.falla($q$select cambiar_estado('fuente_voces', (select min(id) from fuente_voces where voz_id = 1420 or voz_id = 1409), 'en_revision', 'x')$q$, 'responsable');
reset role;
rollback;
\echo 'Modelo de voces: todo bien.'
