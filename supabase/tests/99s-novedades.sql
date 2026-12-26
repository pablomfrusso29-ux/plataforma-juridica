-- Prueba de 20270205000000_novedades.sql. Se corre después de esa migración.
begin;

insert into public.biblioteca_normas (id, tipo, titulo, orden, url) values
  ('ley-tdf-9001', 'Ley', 'Ley provincial N.º 9001 — De prueba', 1, 'https://ejemplo.gob.ar/9001'),
  ('ley-nac-9002', 'Ley', 'Ley 9.002 — De prueba', 2, 'https://ejemplo.gob.ar/9002');
insert into public.normas_catalogo (saij_id, numero, tipo, titulo, estado, url, norma_id) values
  ('LPV9999001', 9001, 'Ley', 'De prueba', 'Vigente, de alcance general', 'https://ejemplo.gob.ar/9001', 'ley-tdf-9001');
insert into public.novedades (clave, fuente, clase, titulo, fecha, url, norma_id, datos) values
  ('p1', 'saij', 'ley_tdf', 'Ley provincial 9003 — Modificación de la Ley 9001', '2026-12-01', 'https://ejemplo.gob.ar/9003', null,
   '{"afecta":["ley-tdf-9001"],"fila":{"saij_id":"LPV9999003","numero":9003,"tipo":"Ley","territorial":false,"titulo":"Modificación de la Ley 9001","temas":null,"estado":"Vigente, de alcance general","sancion":"2026-11-20","publicacion":"2026-12-01"}}'),
  ('p2', 'saij', 'estado_tdf', 'Ley provincial 9001', null, 'https://ejemplo.gob.ar/9001', 'ley-tdf-9001', '{"saij_id":"LPV9999001","estado":"Derogada"}'),
  ('p3', 'infoleg_cambios', 'cambio_nacional', 'Ley 9.002', '2026-12-02', 'https://ejemplo.gob.ar/x', 'ley-nac-9002', '{"por":"Decreto 1/2026"}'),
  ('p4', 'infoleg_leyes', 'ley_nacional', 'Ley 9.004 — PRUEBA', '2026-12-03', 'https://ejemplo.gob.ar/9004', null, '{"numero":9004}'),
  ('p5', 'fallos_caba', 'fallo', 'Actora c/ Demandada', '2026-12-04', 'https://ejemplo.gob.ar/f', null, '{}'),
  ('p6', 'saij', 'ley_tdf', 'Ley provincial 9005 — Otra', '2026-12-01', 'https://ejemplo.gob.ar/9005', null,
   '{"afecta":[],"fila":{"saij_id":"LPV9999005","numero":9005,"tipo":"Ley","territorial":false,"titulo":"Otra","temas":null,"estado":"Vigente, de alcance general","sancion":"2026-11-20","publicacion":"2026-12-01"}}');

create function pg_temp.resolver(k text, a text, arts jsonb default null, motivo text default null) returns text language sql as $$
  select estado from public.resolver_novedad((select id from public.novedades where clave = k), a, null, arts, motivo)
$$;

do $$
begin
  if pg_temp.resolver('p1', 'agregar', '[{"clave":"001","numero":"1","ubicacion":null,"texto":"Uno."},{"clave":"002","numero":"2","ubicacion":null,"texto":"Dos."}]') <> 'por_cargar' then
    raise exception 'una ley que cambia otra tiene que dejar pendiente esa actualización';
  end if;
  if (select count(*) from public.biblioteca_articulos where norma_id = 'ley-tdf-9003') <> 2
     or (select norma_id from public.normas_catalogo where saij_id = 'LPV9999003') is distinct from 'ley-tdf-9003' then
    raise exception 'la ley nueva no quedó cargada';
  end if;
  if (select nota from public.biblioteca_normas where id = 'ley-tdf-9001') not like '%9003%' then
    raise exception 'la ley modificada tiene que llevar el aviso';
  end if;
  perform pg_temp.resolver('p2', 'agregar');
  if (select titulo from public.biblioteca_normas where id = 'ley-tdf-9001') not like '%(derogada)'
     or (select estado from public.normas_catalogo where saij_id = 'LPV9999001') <> 'Derogada' then
    raise exception 'la ley derogada tiene que decirlo en el título y en el índice';
  end if;
  if pg_temp.resolver('p3', 'agregar') <> 'por_cargar' then raise exception 'el cambio nacional queda pendiente'; end if;
  if (select nota from public.biblioteca_normas where id = 'ley-nac-9002') not like '%Decreto 1/2026, publicada el 02/12/2026%' then
    raise exception 'el cambio nacional tiene que dejar el aviso';
  end if;
  if pg_temp.resolver('p3', 'cargada') <> 'agregada' then raise exception 'cargada'; end if;
  if (select nota from public.biblioteca_normas where id = 'ley-nac-9002') is not null then raise exception 'al cargar el texto se saca el aviso'; end if;
  if pg_temp.resolver('p4', 'agregar') <> 'agregada' then raise exception 'la ley nacional no quedó agregada'; end if;
  if not exists (select 1 from public.biblioteca_normas where id = 'ley-nac-9004' and jerarquia = 4) then
    raise exception 'la ley nacional no quedó en la Biblioteca';
  end if;
  if pg_temp.resolver('p5', 'descartar') <> 'descartada' or pg_temp.resolver('p5', 'volver') <> 'nueva' then
    raise exception 'descartar y volver';
  end if;
  if pg_temp.resolver('p6', 'agregar', null, 'el artículo 3 aparece dos veces') <> 'por_cargar' then raise exception 'sin texto queda pendiente'; end if;
  if exists (select 1 from public.biblioteca_normas where id = 'ley-tdf-9005') then
    raise exception 'sin texto seguro no se carga la norma';
  end if;
  begin
    perform pg_temp.resolver('p1', 'agregar');
    raise exception 'no avisó';
  exception when others then
    if sqlerrm not like '%ya se resolvió%' then raise; end if;
  end;
end $$;

-- Permisos: las ve el editor o el administrador, y nadie escribe desde la app.
set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claims', '{"app_metadata": {}}', true);
  if (select count(*) from public.novedades) <> 0 then raise exception 'un usuario común no ve novedades'; end if;
  perform set_config('request.jwt.claims', '{"app_metadata": {"rol": "editor"}}', true);
  if (select count(*) from public.novedades) < 6 then raise exception 'el editor las ve'; end if;
  perform set_config('request.jwt.claims', '{"app_metadata": {"administrador": true}}', true);
  if (select count(*) from public.novedades) < 6 then raise exception 'el administrador las ve'; end if;
  begin
    update public.novedades set estado = 'descartada';
    raise exception 'la app no puede escribir novedades';
  exception when insufficient_privilege then null; end;
  begin
    perform public.resolver_novedad(1, 'descartar', null);
    raise exception 'la app no puede resolver sin el servidor';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
