-- «Falta este»: el fallo o la norma que el análisis no trajo. El abogado lo
-- busca en la Biblioteca, sube el PDF o, si no lo tiene, lo anota para
-- conseguirlo. Lo que se suma queda como fuente aceptada del problema; lo
-- pendiente vive solo en analisis_faltantes, que la IA no lee: no se puede citar.
--
-- Depende de 20270225000000_fallos_en_una_sola_biblioteca.sql (marcar_fuente_por_voces),
-- 20270301010000_baja_de_cuenta.sql y 20270301020000_dos_pasos.sql.

-- ---------------------------------------------------------------------------
-- 1. El PDF propio, en un depósito que ve solo la cuenta que lo subió
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mis-fuentes', 'mis-fuentes', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

-- Un fallo puede traer nombres y documentos: no se abre ni para los colegas del estudio.
create policy "mis-fuentes: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'mis-fuentes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "mis-fuentes: carpeta propia (subir)" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'mis-fuentes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "mis-fuentes: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'mis-fuentes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Una fuente de «Mis fuentes» lleva su enlace público o su PDF.
alter table public.fuentes
  alter column url drop not null,
  add column archivo text check (archivo is null or archivo like user_id::text || '/%'),
  add constraint fuentes_con_documento check (url is not null or archivo is not null);

-- Lo que la función leer-fuente encontró en cada PDF. El pasaje se guarda acá,
-- ya comprobado contra el texto, para que la app no pueda mandar uno distinto.
create table public.fuente_lecturas (
  archivo text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  pasaje text,
  pagina integer check (pagina is null or pagina > 0),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Lo que faltó en cada análisis. Queda también para usarlo como caso de prueba
-- ---------------------------------------------------------------------------

create table public.analisis_faltantes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  -- Nombre del reclamo, como en problemas.reclamos. Nulo si el problema es uno solo.
  reclamo text,
  clase text not null check (clase in ('Fallos', 'Normativa')),
  posicion text not null check (posicion in ('a_favor', 'en_contra')),
  estado text not null check (estado in ('pendiente', 'sumado')),
  via text check (via in ('biblioteca', 'propia', 'pdf')),
  -- La misma de problema_fuentes: con qué comparar lo que traiga otro análisis.
  clave text,
  problema_fuente_id uuid references public.problema_fuentes (id) on delete set null,
  titulo text not null check (length(btrim(titulo)) between 1 and 500),
  organismo text,
  fecha date,
  -- Expediente del fallo o artículo de la norma.
  identificador text,
  nota text,
  -- Cómo estaba el análisis cuando faltó: materia, jurisdicción, fecha y qué había traído.
  contexto jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sumado_el timestamptz,
  check ((estado = 'sumado') = (clave is not null and via is not null))
);
create index analisis_faltantes_problema_idx on public.analisis_faltantes (problema_id, created_at);
create index analisis_faltantes_fuente_idx on public.analisis_faltantes (problema_fuente_id);

alter table public.fuente_lecturas enable row level security;
alter table public.analisis_faltantes enable row level security;
create policy "faltantes del estudio" on public.analisis_faltantes
  for select to authenticated using (user_id in (select public.mis_colegas()));
create policy "lecturas: solo el servidor" on public.fuente_lecturas for all to authenticated using (false);
create policy "dos pasos" on public.analisis_faltantes as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
create policy "dos pasos" on public.fuente_lecturas as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

-- Se escribe solo con las funciones de abajo.
revoke all on public.analisis_faltantes, public.fuente_lecturas from anon, authenticated;
grant select on public.analisis_faltantes to authenticated;
grant select, insert, update, delete on public.analisis_faltantes, public.fuente_lecturas to service_role;

-- ---------------------------------------------------------------------------
-- 3. Sumar, anotar y quitar
-- ---------------------------------------------------------------------------

/**
 * Suma al problema lo que faltaba o lo anota como pendiente. p_datos:
 *   id            un pendiente que ahora se consiguió (si no, es nuevo)
 *   via           'biblioteca', 'propia', 'pdf' o null (pendiente de conseguir)
 *   clase, posicion, reclamo, nota
 *   fuente_tipo, fuente_id, pagina          de la Biblioteca o de «Mis fuentes»
 *   archivo, regla, con_pasaje              del PDF subido
 *   titulo, organismo, fecha, identificador del PDF o del pendiente
 */
create function public.sumar_faltante(p_problema_id uuid, p_datos jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_yo uuid := auth.uid();
  v_dato jsonb := jsonb_strip_nulls(p_datos);
  v_via text := v_dato ->> 'via';
  v_clase text := v_dato ->> 'clase';
  v_posicion text := v_dato ->> 'posicion';
  v_nota text := nullif(btrim(v_dato ->> 'nota'), '');
  v_titulo text := nullif(btrim(v_dato ->> 'titulo'), '');
  v_organismo text := nullif(btrim(v_dato ->> 'organismo'), '');
  v_fecha date := (v_dato ->> 'fecha')::date;
  v_identificador text := nullif(btrim(v_dato ->> 'identificador'), '');
  v_archivo text := v_dato ->> 'archivo';
  v_id uuid := (v_dato ->> 'id')::uuid;
  v_tipo text := v_dato ->> 'fuente_tipo';
  v_fuente_id text := v_dato ->> 'fuente_id';
  v_clave text;
  v_caso uuid;
  v_contexto jsonb;
  f public.fuentes;
  l public.fuente_lecturas;
  pf public.problema_fuentes;
begin
  if v_yo is null or not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  if v_clase is null or v_clase not in ('Fallos', 'Normativa') or v_posicion is null or v_posicion not in ('a_favor', 'en_contra')
    or (v_via is not null and v_via not in ('biblioteca', 'propia', 'pdf')) then
    raise exception 'Faltan datos.' using errcode = '22023';
  end if;
  if v_id is not null and not exists (
    select 1 from public.analisis_faltantes a where a.id = v_id and a.problema_id = p_problema_id and a.estado = 'pendiente'
  ) then
    raise exception 'Ese pendiente ya no está.' using errcode = 'P0002';
  end if;

  select coalesce(p.caso_id, c.caso_id),
    jsonb_build_object('materia', p.materia, 'jurisdiccion', c.jurisdiccion, 'analizado_el', p.tablero_at, 'trajo', coalesce((
      select jsonb_agg(x.clave order by x.orden) from public.problema_fuentes x where x.problema_id = p.id and not x.por_voces), '[]'))
  into v_caso, v_contexto
  from public.problemas p join public.consultas c on c.id = p.consulta_id
  where p.id = p_problema_id;

  if v_via is null then
    if v_titulo is null then
      raise exception 'Anotá al menos cómo se llama.' using errcode = '22023';
    end if;
    if v_id is null then
      insert into public.analisis_faltantes (user_id, problema_id, reclamo, clase, posicion, estado, titulo, organismo, fecha, identificador, nota, contexto)
      values (v_yo, p_problema_id, nullif(btrim(v_dato ->> 'reclamo'), ''), v_clase, v_posicion, 'pendiente', v_titulo, v_organismo, v_fecha, v_identificador, v_nota, v_contexto)
      returning id into v_id;
    end if;
    return v_id;
  end if;

  if v_via = 'pdf' then
    if v_archivo is null or v_archivo not like v_yo::text || '/%'
      or not exists (select 1 from storage.objects o where o.bucket_id = 'mis-fuentes' and o.name = v_archivo) then
      raise exception 'Falta el PDF. Sin el documento no se puede citar.' using errcode = '22023';
    end if;
    if v_titulo is null or (v_clase = 'Fallos' and (v_organismo is null or v_fecha is null)) then
      raise exception 'Completá los datos de la cita.' using errcode = '22023';
    end if;
    insert into public.fuentes (user_id, tipo, titulo, organismo, fecha, identificador, sumario, archivo)
    values (v_yo, case v_clase when 'Fallos' then 'fallo' else 'norma' end::public.tipo_fuente, v_titulo, v_organismo, v_fecha, v_identificador,
      nullif(btrim(v_dato ->> 'regla'), ''), v_archivo)
    returning * into f;
    if coalesce((v_dato ->> 'con_pasaje')::boolean, false) then
      select * into l from public.fuente_lecturas x where x.archivo = v_archivo and x.user_id = v_yo;
    end if;
  elsif v_via = 'propia' then
    select * into f from public.fuentes x where x.id = v_fuente_id::uuid and x.user_id = v_yo;
    if not found then
      raise exception 'Esa fuente no está en «Mis fuentes».' using errcode = 'P0002';
    end if;
  end if;

  if f.id is not null then
    v_tipo := 'propia';
    v_fuente_id := f.id::text;
  end if;
  v_clave := v_tipo || ':' || v_fuente_id;
  if exists (select 1 from public.problema_fuentes x where x.problema_id = p_problema_id and x.clave = v_clave) then
    raise exception 'Ya está en este análisis.' using errcode = '23505';
  end if;

  if v_via = 'biblioteca' then
    perform public.marcar_fuente_por_voces(p_problema_id, v_tipo, v_fuente_id, v_posicion);
    update public.problema_fuentes x set
      por_que = concat_ws(' ', v_nota,
        nullif(btrim(regexp_replace(x.por_que, '(Voces en común: .*|La elegiste entre las normas de la materia\.)$', '')), ''),
        'La sumaste con «Falta este».')
    where x.problema_id = p_problema_id and x.clave = v_clave;
    -- De un fallo con texto completo se guarda la página que se encontró al
    -- buscar o, si no tiene resumen, la última: sin texto, la IA no lo usa.
    if v_tipo = 'fallo' then
      update public.problema_fuentes x set texto = h.texto, pagina = case when b.con_paginas then h.pagina end
      from public.fallos_prueba b, public.fallos_prueba_paginas h
      where x.problema_id = p_problema_id and x.clave = v_clave and x.pasaje is null and public.leo_los_fallos()
        and b.id = v_fuente_id and h.fallo_id = b.id
        and h.pagina = coalesce((v_dato ->> 'pagina')::integer,
          case when x.regla is null then (select max(u.pagina) from public.fallos_prueba_paginas u where u.fallo_id = b.id) end);
    end if;
  else
    insert into public.problema_fuentes (
      user_id, problema_id, clase, origen, fuente_tipo, fuente_id, clave, titulo, cita, organo, fecha, url, enlace_publico,
      regla, texto, pasaje, pagina, por_que, posicion, fuerza, orden, decision, por_voces
    ) values (
      v_yo, p_problema_id, v_clase, 'propia', 'propia', f.id::text, v_clave, f.titulo,
      case v_clase
        when 'Fallos' then concat_ws(', ', f.organismo, '«' || f.titulo || '»', 'expte. ' || f.identificador, to_char(f.fecha, 'DD/MM/YYYY'))
        else concat_ws(', ', f.titulo, 'art. ' || f.identificador)
      end,
      f.organismo, f.fecha, f.url, f.url is not null, f.sumario, f.texto, l.pasaje, l.pagina,
      concat_ws(' ', v_nota, 'La sumaste con «Falta este».'), v_posicion,
      case v_clase when 'Fallos' then 'orientadora' else 'vinculante' end,
      coalesce((select max(x.orden) from public.problema_fuentes x where x.problema_id = p_problema_id), 0) + 1, 'aceptada', true
    );
    if v_caso is not null then
      insert into public.caso_fuentes (user_id, caso_id, fuente_id, nota) values (v_yo, v_caso, f.id, v_nota)
      on conflict (caso_id, fuente_id) do nothing;
    end if;
  end if;

  select * into pf from public.problema_fuentes x where x.problema_id = p_problema_id and x.clave = v_clave;
  if v_id is null then
    insert into public.analisis_faltantes (user_id, problema_id, reclamo, clase, posicion, estado, via, clave, problema_fuente_id,
      titulo, organismo, fecha, identificador, nota, contexto, sumado_el)
    values (v_yo, p_problema_id, nullif(btrim(v_dato ->> 'reclamo'), ''), v_clase, v_posicion, 'sumado', v_via, v_clave, pf.id,
      left(pf.titulo, 500), pf.organo, pf.fecha, coalesce(f.identificador, v_identificador), v_nota, v_contexto, now())
    returning id into v_id;
  else
    -- El contexto queda como cuando faltó.
    update public.analisis_faltantes a set estado = 'sumado', via = v_via, clave = v_clave, problema_fuente_id = pf.id, posicion = v_posicion,
      titulo = left(pf.titulo, 500), organismo = pf.organo, fecha = pf.fecha, identificador = coalesce(f.identificador, v_identificador, a.identificador),
      nota = coalesce(v_nota, a.nota), sumado_el = now()
    where a.id = v_id;
  end if;
  return v_id;
end;
$$;

/** Deshace «Falta este». El PDF sigue en «Mis fuentes». */
create function public.quitar_faltante(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.analisis_faltantes;
begin
  select * into a from public.analisis_faltantes x where x.id = p_id;
  if not found or not public.es_mi_problema(a.problema_id) then
    raise exception 'Ya no está.' using errcode = 'P0002';
  end if;
  delete from public.problema_fuentes f
  where f.id = a.problema_fuente_id and f.por_voces and f.cotejada_el is null
    and not exists (select 1 from public.argumento_fuentes x where x.fuente_id = f.id);
  -- La que ya se trabajó no se borra: queda descartada.
  delete from public.argumento_fuentes where fuente_id = a.problema_fuente_id;
  update public.problema_fuentes set decision = 'descartada' where id = a.problema_fuente_id;
  delete from public.analisis_faltantes where id = p_id;
end;
$$;

revoke execute on function public.sumar_faltante(uuid, jsonb) from public, anon;
revoke execute on function public.quitar_faltante(uuid) from public, anon;
grant execute on function public.sumar_faltante(uuid, jsonb), public.quitar_faltante(uuid) to authenticated;

-- Sin el PDF no se puede citar: si se borra de «Mis fuentes», sale de los análisis.
create function public.sacar_fuente_sin_pdf()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.problema_fuentes where origen = 'propia' and fuente_id = old.id::text;
  delete from public.fuente_lecturas where archivo = old.archivo;
  return old;
end;
$$;
revoke execute on function public.sacar_fuente_sin_pdf() from public, anon, authenticated;
create trigger fuentes_sin_pdf after delete on public.fuentes
  for each row when (old.archivo is not null) execute function public.sacar_fuente_sin_pdf();

-- ---------------------------------------------------------------------------
-- 4. Lo que ya existía y tiene que contar esto
-- ---------------------------------------------------------------------------

-- «Reanalizar la consulta» no borra un problema con algo anotado en «Falta este».
create or replace function public.problemas_con_trabajo(p_consulta_id uuid)
returns setof uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id
  from public.problemas p
  where p.consulta_id = p_consulta_id
    and (
      p.estado <> 'propuesto'
      or p.sin_ia
      or p.preguntas_averiguadas <> '{}'
      or exists (select 1 from public.problema_argumentos a where a.problema_id = p.id)
      or exists (select 1 from public.problema_fuentes f where f.problema_id = p.id and (f.cotejada_el is not null or f.por_voces))
      or exists (select 1 from public.analisis_faltantes f where f.problema_id = p.id)
      or exists (select 1 from public.problema_respuestas r where r.problema_id = p.id)
      or exists (select 1 from public.problema_cargas c where c.problema_id = p.id and c.estado <> 'revisada')
    );
$$;

-- La baja de la cuenta borra también los PDF de «Mis fuentes».
create or replace function public.preparar_baja(p_user_id uuid)
returns table (deposito text, ruta text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  m public.estudio_miembros;
  v_sucesor uuid;
begin
  -- Igual que salir_del_estudio(): el titular le deja el lugar al más antiguo.
  select * into m from public.estudio_miembros where user_id = p_user_id;
  if found then
    delete from public.estudio_miembros where user_id = p_user_id;
    if m.rol = 'titular' then
      select user_id into v_sucesor from public.estudio_miembros
      where estudio_id = m.estudio_id order by (rol = 'abogado') desc, alta limit 1;
      if v_sucesor is null then
        delete from public.estudios where id = m.estudio_id;
      else
        update public.estudio_miembros set rol = 'titular' where user_id = v_sucesor;
      end if;
    end if;
  end if;

  -- Los archivos de su carpeta y los que un colega subió a un expediente o una
  -- consulta suyos, que se borran con ellos.
  return query
    select o.bucket_id, o.name from storage.objects o
      where o.bucket_id in ('adjuntos', 'documentos', 'entrevistas', 'mis-fuentes') and (storage.foldername(o.name))[1] = p_user_id::text
    union
    select 'adjuntos', a.storage_path from public.adjuntos a
      join public.expedientes e on e.id = a.expediente_id where e.user_id = p_user_id
    union
    select 'documentos', d.storage_path from public.consulta_documentos d
      join public.consultas c on c.id = d.consulta_id where c.user_id = p_user_id
    union
    select 'entrevistas', en.storage_path from public.entrevistas en
      where en.consulta_id in (select c.id from public.consultas c where c.user_id = p_user_id)
         or en.caso_id in (select k.id from public.casos k where k.user_id = p_user_id);
end;
$$;
