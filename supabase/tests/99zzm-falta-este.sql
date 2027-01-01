-- Prueba de 20270330120000_falta_este.sql. Se corre después de la migración.
-- Las partes son inventadas. No tiene que dar ningún error.
begin;

insert into auth.users (id) values ('0f000000-0000-0000-0000-0000000000a1'), ('0f000000-0000-0000-0000-0000000000b2'), ('0f000000-0000-0000-0000-0000000000c3') on conflict do nothing;
insert into public.fallos_prueba_lectores values ('0f000000-0000-0000-0000-0000000000a1') on conflict do nothing;
insert into public.estudios (id, nombre) values ('0f000000-0000-0000-0000-0000000000e1', 'Estudio inventado');
insert into public.estudio_miembros (estudio_id, user_id, rol) values
  ('0f000000-0000-0000-0000-0000000000e1', '0f000000-0000-0000-0000-0000000000a1', 'titular'),
  ('0f000000-0000-0000-0000-0000000000e1', '0f000000-0000-0000-0000-0000000000c3', 'abogado');
insert into public.clientes (id, user_id, nombre) values ('0f000000-0000-0000-0000-0000000000f1', '0f000000-0000-0000-0000-0000000000a1', 'Cliente inventado');
insert into public.casos (id, user_id, cliente_id, titulo) values ('0f000000-0000-0000-0000-0000000000f2', '0f000000-0000-0000-0000-0000000000a1', '0f000000-0000-0000-0000-0000000000f1', 'Caso');
insert into public.consultas (id, user_id, cliente_id, titulo, relato, caso_id) values
  ('0f000000-0000-0000-0000-0000000000f3', '0f000000-0000-0000-0000-0000000000a1', '0f000000-0000-0000-0000-0000000000f1', 'x', 'x', '0f000000-0000-0000-0000-0000000000f2');
insert into public.problemas (id, user_id, consulta_id, titulo, hechos, materia) values
  ('0f000000-0000-0000-0000-0000000000f4', '0f000000-0000-0000-0000-0000000000a1', '0f000000-0000-0000-0000-0000000000f3', 'Problema', 'Hechos.', 'Familia');
insert into public.problema_fuentes (user_id, problema_id, clase, origen, clave, titulo, cita, url, por_que, posicion, fuerza) values
  ('0f000000-0000-0000-0000-0000000000a1', '0f000000-0000-0000-0000-0000000000f4', 'Fallos', 'web', 'url:x', 'Trajo', 'Trajo', 'https://ejemplo.test/x', 'x', 'a_favor', 'orientadora');
insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, pdf_sha256, controlado_el, jurisdiccion, con_paginas)
values ('fe-1', 'Actora c/ Demandada', 'x', true, 'Tribunal', '2024-01-01', 'Sentencia', 'cita fe-1', 'https://ejemplo.test/fe-1', true, repeat('a', 64), now(), 'Mendoza', true);
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto) values ('fe-1', 1, 'Primera hoja.'), ('fe-1', 2, 'Segunda hoja.'), ('fe-1', 3, 'Se resuelve.');
insert into public.ccyc_articulos (articulo, texto, fuente_url) values (544, 'Alimentos provisorios.', 'https://ejemplo.test/ccyc') on conflict do nothing;

-- El PDF de una cuenta no lo ve nadie más, ni un colega del estudio.
insert into storage.objects (bucket_id, name) values
  ('mis-fuentes', '0f000000-0000-0000-0000-0000000000a1/1.pdf'), ('mis-fuentes', '0f000000-0000-0000-0000-0000000000b2/2.pdf');
insert into public.fuente_lecturas (archivo, user_id, pasaje, pagina) values ('0f000000-0000-0000-0000-0000000000a1/1.pdf', '0f000000-0000-0000-0000-0000000000a1', 'pasaje comprobado', 4);

create function pg_temp.sumar(d jsonb) returns uuid language sql as $$ select public.sumar_faltante('0f000000-0000-0000-0000-0000000000f4', '{"clase":"Fallos","posicion":"a_favor"}'::jsonb || d) $$;
create function pg_temp.falla(d jsonb) returns boolean language plpgsql as $$ begin perform pg_temp.sumar(d); return false; exception when others then return true; end $$;
create function pg_temp.soy(x text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '0f000000-0000-0000-0000-0000000000' || x, true) $$;
grant select on storage.objects to authenticated;
set local role authenticated;

do $$
declare
  a uuid; b uuid; c uuid; r record; n integer;
begin
  perform pg_temp.soy('b2');
  if not pg_temp.falla('{"titulo":"x"}') then raise exception 'otra cuenta no puede anotar en este caso'; end if;
  perform pg_temp.soy('c3');
  select count(*) into n from storage.objects where bucket_id = 'mis-fuentes';
  if n <> 0 then raise exception 'un colega no ve los PDF de otro'; end if;
  perform pg_temp.soy('a1');
  select count(*) into n from storage.objects where bucket_id = 'mis-fuentes';
  if n <> 1 then raise exception 'cada cuenta ve solo los suyos: %', n; end if;

  -- Pendiente: se anota y no entra a las fuentes.
  a := pg_temp.sumar('{"titulo":"Inventada c/ Inventado","reclamo":"Alimentos","nota":"lo vi en una charla"}');
  select count(*) into n from public.problema_fuentes where problema_id = '0f000000-0000-0000-0000-0000000000f4';
  if n <> 1 then raise exception 'un pendiente no es una fuente'; end if;
  select * into r from public.analisis_faltantes where id = a;
  if r.estado <> 'pendiente' or r.contexto -> 'trajo' <> '["url:x"]' or r.contexto ->> 'materia' <> 'Familia' then raise exception 'pendiente mal anotado: %', r; end if;
  if not pg_temp.falla('{"titulo":"  "}') then raise exception 'sin nombre no se anota'; end if;

  -- De la Biblioteca: con la página que se encontró.
  b := pg_temp.sumar('{"via":"biblioteca","fuente_tipo":"fallo","fuente_id":"fe-1","pagina":2,"nota":"Mismos hechos."}');
  select * into r from public.problema_fuentes where clave = 'fallo:fe-1';
  if r.texto <> 'Segunda hoja.' or r.pagina <> 2 or r.decision <> 'aceptada' or r.por_que not like 'Mismos hechos.%«Falta este».' then raise exception 'fallo de la Biblioteca: %', r; end if;
  if not pg_temp.falla('{"via":"biblioteca","fuente_tipo":"fallo","fuente_id":"fe-1"}') then raise exception 'no se suma dos veces'; end if;
  perform public.quitar_faltante(b);
  if exists (select 1 from public.problema_fuentes where clave = 'fallo:fe-1') or exists (select 1 from public.analisis_faltantes where id = b) then raise exception 'quitar lo saca'; end if;
  perform pg_temp.sumar('{"via":"biblioteca","fuente_tipo":"fallo","fuente_id":"fe-1"}');
  if (select texto from public.problema_fuentes where clave = 'fallo:fe-1') <> 'Se resuelve.' then raise exception 'sin página ni resumen, la última'; end if;
  perform pg_temp.sumar('{"clase":"Normativa","via":"biblioteca","fuente_tipo":"ccyc","fuente_id":"544"}');
  if (select count(*) from public.analisis_faltantes where clave = 'ccyc:544' and clase = 'Normativa') <> 1 then raise exception 'norma'; end if;

  -- Con el PDF: solo el propio, subido y con los datos de la cita. Resuelve el pendiente.
  if not pg_temp.falla('{"via":"pdf","titulo":"x","organismo":"x","fecha":"2024-01-01"}')
    or not pg_temp.falla('{"via":"pdf","archivo":"0f000000-0000-0000-0000-0000000000a1/no-esta.pdf","titulo":"x","organismo":"x","fecha":"2024-01-01"}')
    or not pg_temp.falla('{"via":"pdf","archivo":"0f000000-0000-0000-0000-0000000000b2/2.pdf","titulo":"x","organismo":"x","fecha":"2024-01-01"}')
    or not pg_temp.falla('{"via":"pdf","archivo":"0f000000-0000-0000-0000-0000000000a1/1.pdf","titulo":"x"}') then
    raise exception 'sin PDF propio o sin los datos no se cita';
  end if;
  c := pg_temp.sumar(jsonb_build_object('id', a, 'via', 'pdf', 'archivo', '0f000000-0000-0000-0000-0000000000a1/1.pdf', 'titulo', 'Inventada c/ Inventado',
    'organismo', 'Cámara inventada', 'fecha', '2024-05-02', 'identificador', '12/2024', 'regla', 'Fijó alimentos.', 'con_pasaje', true));
  if c <> a then raise exception 'es el mismo pendiente'; end if;
  select * into r from public.problema_fuentes where origen = 'propia';
  if r.cita <> 'Cámara inventada, «Inventada c/ Inventado», expte. 12/2024, 02/05/2024' or r.pasaje <> 'pasaje comprobado' or r.pagina <> 4 or r.enlace_publico then
    raise exception 'cita del PDF: %', r;
  end if;
  select * into r from public.analisis_faltantes where id = a;
  if r.estado <> 'sumado' or r.reclamo <> 'Alimentos' or r.nota is null then raise exception 'el pendiente conserva lo anotado: %', r; end if;
  if (select count(*) from public.caso_fuentes where caso_id = '0f000000-0000-0000-0000-0000000000f2') <> 1 then raise exception 'queda en el caso'; end if;
  if not pg_temp.falla(jsonb_build_object('id', a, 'titulo', 'x')) then raise exception 'un pendiente se resuelve una vez'; end if;

  -- Borrado el PDF, no se puede citar. El registro de lo que faltó queda.
  delete from public.fuentes where archivo like '%/1.pdf';
  if exists (select 1 from public.problema_fuentes where origen = 'propia') then raise exception 'sin PDF no se cita'; end if;
  if not exists (select 1 from public.analisis_faltantes where id = a and clave like 'propia:%') then raise exception 'queda como caso de prueba'; end if;
  if has_table_privilege('authenticated', 'public.fuente_lecturas', 'select') or has_table_privilege('authenticated', 'public.analisis_faltantes', 'insert') then
    raise exception 'se escribe solo con las funciones';
  end if;
  begin
    insert into public.fuentes (tipo, titulo) values ('fallo', 'x');
    raise exception 'sin_control';
  exception when check_violation then null; end;
end $$;

reset role;
do $$
begin
  if (select count(*) from public.problemas_con_trabajo('0f000000-0000-0000-0000-0000000000f3')) <> 1 then raise exception 'reanalizar no lo borra'; end if;
  if not exists (select 1 from public.preparar_baja('0f000000-0000-0000-0000-0000000000b2') where deposito = 'mis-fuentes') then raise exception 'la baja borra los PDF'; end if;
end $$;
rollback;
