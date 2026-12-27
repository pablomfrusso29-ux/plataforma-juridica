-- Novedades de la Biblioteca: leyes y fallos nuevos que el panel de
-- administración encuentra en los sitios oficiales, para que un editor decida
-- qué se agrega.
--
-- Las busca y las resuelve la función del servidor buscar-novedades (sin IA).
-- La app solo las lee.

create table public.novedades (
  id bigint generated always as identity primary key,
  -- Identifica la novedad en su fuente, para no repetirla: «saij:LPV0002136».
  clave text not null unique,
  fuente text not null,
  clase text not null check (clase in ('ley_tdf', 'estado_tdf', 'ley_nacional', 'cambio_nacional', 'opc', 'fallo')),
  titulo text not null,
  detalle text,
  -- Publicación de la norma o fecha del fallo.
  fecha date,
  url text not null check (url ~* '^https://'),
  -- Norma de la Biblioteca a la que afecta o, una vez agregada, la que se creó.
  norma_id text references public.biblioteca_normas (id) on delete set null,
  datos jsonb not null default '{}',
  -- base: ya se conocía cuando se empezó a seguir la fuente, no se muestra.
  -- por_cargar: aceptada, falta cargar o actualizar el texto.
  estado text not null default 'nueva' check (estado in ('base', 'nueva', 'por_cargar', 'agregada', 'descartada')),
  -- Qué se hizo al agregarla, para mostrarlo.
  resultado text,
  detectada_el timestamptz not null default now(),
  revisada_por uuid references auth.users (id) on delete set null,
  revisada_el timestamptz,
  constraint novedad_resuelta_con_firma check (estado in ('base', 'nueva') or revisada_el is not null)
);

create index novedades_estado_idx on public.novedades (estado, fecha desc);
create index novedades_norma_idx on public.novedades (norma_id);
create index novedades_revisada_por_idx on public.novedades (revisada_por);

-- Una fila por fuente: cuándo se revisó por última vez, también a mano.
create table public.novedades_fuentes (
  fuente text primary key,
  revisada_el timestamptz,
  resultado text,
  error text,
  -- Hasta dónde se leyó (fecha del archivo, último número de ley, página).
  marca jsonb not null default '{}'
);

alter table public.novedades enable row level security;
alter table public.novedades_fuentes enable row level security;

-- Editor de la Biblioteca o administrador de la app: los dos datos están en
-- app_metadata, que solo escribe el servidor.
create function public.ve_novedades()
returns boolean language sql stable set search_path = '' as $$
  select public.es_editor_biblioteca()
    or coalesce((select auth.jwt()) -> 'app_metadata' -> 'administrador' = 'true'::jsonb, false)
$$;
revoke all on function public.ve_novedades() from public, anon;
grant execute on function public.ve_novedades() to authenticated;

create policy "novedades: ver" on public.novedades for select to authenticated using ((select public.ve_novedades()));
create policy "fuentes de novedades: ver" on public.novedades_fuentes for select to authenticated using ((select public.ve_novedades()));

revoke all on public.novedades, public.novedades_fuentes from anon, authenticated;
grant select on public.novedades, public.novedades_fuentes to authenticated;
grant select, insert, update, delete on public.novedades, public.novedades_fuentes to service_role;
grant select on public.biblioteca_normas, public.normas_catalogo, public.fallos to service_role;

-- Resuelve una novedad en un solo paso: si algo falla, no queda a medias.
--   agregar:   la suma a la Biblioteca. En las leyes provinciales, p_articulos
--              trae el texto ya leído; si viene nulo, p_motivo dice por qué.
--   descartar: no interesa. volver: la deja otra vez como nueva.
--   cargada:   el texto que faltaba ya se cargó.
create function public.resolver_novedad(
  p_id bigint, p_accion text, p_usuario uuid, p_articulos jsonb default null, p_motivo text default null
) returns public.novedades
language plpgsql security definer set search_path = '' as $$
declare
  n public.novedades;
  f jsonb;
  v_estado text := 'agregada';
  v_resultado text;
  v_norma text;
  v_tipo text;
  -- Aviso que se suma a la ficha de lo que quedó desactualizado; se guarda en
  -- datos para sacarlo cuando el texto ya esté al día.
  v_aviso text;
begin
  select * into n from public.novedades where id = p_id for update;
  if not found then raise exception 'La novedad no existe'; end if;

  if p_accion = 'volver' then
    if n.estado <> 'descartada' then raise exception 'Solo se puede recuperar una novedad descartada'; end if;
    update public.novedades set estado = 'nueva', revisada_por = null, revisada_el = null where id = p_id returning * into n;
    return n;
  elsif p_accion = 'descartar' then
    if n.estado <> 'nueva' then raise exception 'Esta novedad ya se resolvió'; end if;
    v_estado := 'descartada';
  elsif p_accion = 'cargada' then
    if n.estado <> 'por_cargar' then raise exception 'Esta novedad no estaba pendiente de cargar'; end if;
    v_resultado := 'El texto ya está cargado.';
    if n.datos ->> 'aviso' is not null then
      update public.biblioteca_normas
         set nota = nullif(btrim(replace(nota, n.datos ->> 'aviso', '')), '')
       where id = n.norma_id and n.clase = 'cambio_nacional'
          or id in (select jsonb_array_elements_text(coalesce(n.datos -> 'afecta', '[]')));
    end if;
  elsif p_accion <> 'agregar' then
    raise exception 'Acción desconocida: %', p_accion;
  elsif n.estado <> 'nueva' then
    raise exception 'Esta novedad ya se resolvió';

  elsif n.clase = 'ley_tdf' then
    f := n.datos -> 'fila';
    if p_articulos is not null and f ->> 'estado' like 'Vigente%' then
      v_norma := case when (f ->> 'territorial')::boolean then 'ley-tdf-t-' else 'ley-tdf-' end || coalesce(f ->> 'numero', f ->> 'saij_id');
      if exists (select 1 from public.biblioteca_normas b where b.id = v_norma) then
        v_norma := v_norma || '-' || ltrim(substr(f ->> 'saij_id', 4), '0');
      end if;
      insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, publicacion, nota, url, orden)
      values (
        v_norma, case when f ->> 'tipo' = 'Ley' then 'Ley' else 'Código' end,
        format('Ley %s N.º %s — %s', case when (f ->> 'territorial')::boolean then 'territorial' else 'provincial' end, f ->> 'numero', f ->> 'titulo'),
        'Tierra del Fuego', to_char((f ->> 'sancion')::date, 'DD/MM/YYYY'), to_char((f ->> 'publicacion')::date, 'DD/MM/YYYY'),
        'Fuente: SAIJ, en argentina.gob.ar (CC BY 4.0). Cotejar con el Boletín Oficial antes de citar.' || coalesce(' ' || p_motivo, ''),
        n.url, 100
      );
      insert into public.biblioteca_articulos (id, norma_id, orden, numero, ubicacion, texto_vigente, derogado, vigente_segun)
      select v_norma || '-' || (a.x ->> 'clave'), v_norma, a.i, a.x ->> 'numero', a.x ->> 'ubicacion', a.x ->> 'texto', false,
        'SAIJ en argentina.gob.ar, consultado el ' || to_char(now() at time zone 'America/Argentina/Ushuaia', 'DD/MM/YYYY')
      from jsonb_array_elements(p_articulos) with ordinality a (x, i);
      v_resultado := format('Se cargó con sus %s artículos.', jsonb_array_length(p_articulos));
    elsif f ->> 'estado' like 'Vigente%' then
      v_estado := 'por_cargar';
      v_resultado := 'Quedó en el índice con su enlace oficial. Falta cargar el texto' || coalesce(': ' || p_motivo, '') || '.';
    else
      v_resultado := 'Quedó en el índice con su enlace oficial. SAIJ no la informa como de alcance general, así que no va a la Biblioteca.';
    end if;
    insert into public.normas_catalogo (saij_id, numero, tipo, territorial, titulo, temas, estado, sancion, publicacion, url, norma_id)
    values (
      f ->> 'saij_id', (f ->> 'numero')::integer, f ->> 'tipo', (f ->> 'territorial')::boolean, f ->> 'titulo', f ->> 'temas',
      f ->> 'estado', (f ->> 'sancion')::date, (f ->> 'publicacion')::date, n.url, v_norma
    ) on conflict (saij_id) do update set estado = excluded.estado, norma_id = coalesce(public.normas_catalogo.norma_id, excluded.norma_id);
    -- Aviso en las leyes que esta dice modificar.
    v_aviso := format('Atención: la Ley provincial %s puede haberla cambiado y el texto cargado puede no estar al día.', f ->> 'numero');
    update public.biblioteca_normas b set nota = concat_ws(' ', b.nota, v_aviso)
     where b.id in (select jsonb_array_elements_text(n.datos -> 'afecta'));
    if found then
      v_estado := 'por_cargar';
      v_resultado := v_resultado || ' Falta actualizar el texto de la ley que cambia; mientras tanto, su ficha lleva un aviso.';
    else
      v_aviso := null;
    end if;

  elsif n.clase = 'estado_tdf' then
    update public.normas_catalogo set estado = n.datos ->> 'estado' where saij_id = n.datos ->> 'saij_id';
    v_resultado := 'Se actualizó el estado en el índice.';
    if n.datos ->> 'estado' like 'Vigente%' then
      if n.norma_id is null then
        v_estado := 'por_cargar';
        v_resultado := v_resultado || ' Falta cargar el texto.';
      end if;
    elsif n.norma_id is not null then
      -- En el título, porque es lo que muestran la búsqueda, la ficha y el tablero.
      v_tipo := case n.datos ->> 'estado' when 'Derogada' then 'derogada' when 'Vetada' then 'vetada' else 'sin vigencia general' end;
      update public.biblioteca_normas
         set titulo = titulo || ' (' || v_tipo || ')',
             nota = concat_ws(' ', nota, format('Atención: SAIJ la informa como «%s».', n.datos ->> 'estado'))
       where id = n.norma_id and titulo not like '%(' || v_tipo || ')';
      v_resultado := v_resultado || format(' En la Biblioteca figura como «%s».', v_tipo);
    end if;

  elsif n.clase = 'cambio_nacional' then
    v_estado := 'por_cargar';
    v_resultado := 'Falta revisar el texto cargado';
    if n.norma_id is not null then
      v_aviso := format('Atención: %s, publicada el %s, modifica o complementa esta norma. El texto cargado puede no estar al día.',
        n.datos ->> 'por', to_char(n.fecha, 'DD/MM/YYYY'));
      update public.biblioteca_normas set nota = concat_ws(' ', nota, v_aviso) where id = n.norma_id;
      v_resultado := v_resultado || '. Mientras tanto, su ficha lleva un aviso';
    end if;
    v_resultado := v_resultado || '.';

  elsif n.clase in ('ley_nacional', 'opc') then
    v_norma := case
      when n.clase = 'ley_nacional' then 'ley-nac-' || (n.datos ->> 'numero')
      when n.datos ->> 'numero' is not null then 'res-tdf-opc-' || replace(n.datos ->> 'numero', '/', '-')
      else 'opc-' || n.id
    end;
    insert into public.biblioteca_normas (id, tipo, titulo, ambito, publicacion, nota, url, orden)
    values (
      v_norma, case n.clase when 'ley_nacional' then 'Ley' else 'Resolución' end, n.titulo,
      case n.clase when 'ley_nacional' then 'Nacional' else 'Tierra del Fuego' end, to_char(n.fecha, 'DD/MM/YYYY'),
      concat_ws(' ', n.detalle, 'El texto no está cargado: se lee en la página oficial.'), n.url, 2000
    ) on conflict (id) do nothing;
    v_resultado := 'Quedó en la Biblioteca con su resumen oficial y el enlace. El texto completo se lee en la página oficial.';

  else
    v_estado := 'por_cargar';
    v_resultado := 'Quedó anotado para cargar en la base de fallos.';
  end if;

  update public.novedades
     set datos = case when v_aviso is null then datos else datos || jsonb_build_object('aviso', v_aviso) end,
         estado = v_estado, resultado = v_resultado, norma_id = coalesce(v_norma, norma_id), revisada_por = p_usuario, revisada_el = now()
   where id = p_id returning * into n;
  return n;
end $$;

revoke all on function public.resolver_novedad(bigint, text, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.resolver_novedad(bigint, text, uuid, jsonb, text) to service_role;
