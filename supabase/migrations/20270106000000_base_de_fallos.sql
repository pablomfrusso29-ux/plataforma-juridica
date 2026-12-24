-- Base propia de fallos (decisión de Pablo del 24/12/2026): el tablero cita
-- fallos de esta base en lugar de buscarlos en la web.
--
-- Por cada fallo se guarda su ficha con el enlace oficial, el texto de cada
-- página y los pasajes ya controlados. Los fallos los carga solo el servidor
-- (rol de servicio). Mientras no esté resuelto el permiso para mostrarlos en
-- un servicio pago, «publicado» queda en false y los usuarios no los listan.
--
-- La tabla anterior (fallos_tdf) está vacía y queda sin uso.

create table public.fallos (
  -- Sitio y número del documento: «juris-80079», «csjn-6001141».
  id text primary key check (id ~ '^(juris|csjn)-[0-9]+$'),
  url text not null unique check (
    url ~ '^https://juris\.justierradelfuego\.gov\.ar/fallo/[0-9]+$'
    or url ~ '^https://sjconsulta\.csjn\.gov\.ar/'
  ),
  tribunal text not null,
  fecha date not null,
  caratula text not null,
  expediente text,
  -- Colección Fallos de la Corte, tomo:página.
  coleccion text check (coleccion ~ '^[0-9]+:[0-9]+$'),
  tema text,
  paginas integer not null check (paginas > 0),
  -- digital: texto original del PDF. ocr: leído de una imagen, puede tener errores.
  texto_calidad text not null check (texto_calidad in ('digital', 'ocr')),
  -- Copia del PDF en el depósito privado «fallos».
  pdf_ruta text,
  pdf_sha256 text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
  -- Cuándo se comprobó que el PDF es el fallo de la ficha. Sin esto no se cita.
  controlado_el timestamptz,
  publicado boolean not null default false,
  created_at timestamptz not null default now()
);

create index fallos_fecha_idx on public.fallos (fecha desc);

create table public.fallo_paginas (
  fallo_id text not null references public.fallos (id) on delete cascade,
  pagina integer not null check (pagina > 0),
  texto text not null,
  busqueda tsvector generated always as (
    to_tsvector('spanish'::regconfig, translate(lower(texto), 'áéíóúü', 'aeiouu'))
  ) stored,
  primary key (fallo_id, pagina)
);

create index fallo_paginas_busqueda_idx on public.fallo_paginas using gin (busqueda);

create table public.fallo_pasajes (
  id bigint generated always as identity primary key,
  fallo_id text not null,
  pagina integer not null,
  -- Copia literal del fallo.
  pasaje text not null check (length(btrim(pasaje)) between 12 and 1500),
  -- Qué decide, en una frase propia.
  regla text not null,
  -- A quién le sirve; null si no favorece claramente a ninguno.
  lado text check (lado in ('particular', 'administracion')),
  voz_ids integer[] not null default '{}',
  estado text not null default 'borrador' check (estado in ('borrador', 'verificado', 'descartado')),
  -- copia_literal: el servidor lo encontró en el texto de la página.
  -- contra_imagen: una persona lo comparó con el PDF (fallos escaneados).
  control text check (control in ('copia_literal', 'contra_imagen')),
  modelo text,
  verificado_por uuid references auth.users (id) on delete set null,
  verificado_el timestamptz,
  created_at timestamptz not null default now(),
  foreign key (fallo_id, pagina) references public.fallo_paginas (fallo_id, pagina) on delete cascade,
  check (estado <> 'verificado' or (control is not null and verificado_el is not null))
);

create index fallo_pasajes_fallo_idx on public.fallo_pasajes (fallo_id, pagina);
create index fallo_pasajes_voces_idx on public.fallo_pasajes using gin (voz_ids);

-- Para comparar pasajes: espacios, mayúsculas y comillas no cuentan.
create function public.plegar_pasaje(t text)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(t), '«»“”‘’', '""""'''''), '\s+', ' ', 'g'))
$$;

-- Un pasaje no se puede dar por verificado si no está copiado del fallo.
create function public.controlar_pasaje()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.estado <> 'verificado' then
    return new;
  end if;
  if new.control = 'contra_imagen' then
    if new.verificado_por is null then
      raise exception 'El control contra el PDF tiene que decir quién lo hizo';
    end if;
  elsif not exists (
    select 1 from public.fallo_paginas p
    where p.fallo_id = new.fallo_id and p.pagina = new.pagina
      and position(public.plegar_pasaje(new.pasaje) in public.plegar_pasaje(p.texto)) > 0
  ) then
    raise exception 'El pasaje no está copiado literalmente de la página % del fallo %', new.pagina, new.fallo_id;
  end if;
  return new;
end $$;

create trigger controlar_pasaje before insert or update on public.fallo_pasajes
  for each row execute function public.controlar_pasaje();

alter table public.fuente_voces drop constraint if exists fuente_voces_fuente_tipo_check;
alter table public.fuente_voces add constraint fuente_voces_fuente_tipo_check
  check (fuente_tipo in ('norma', 'articulo', 'referencia', 'sumario', 'ccyc', 'fallo'));

-- Fallos sobre un problema, por palabras y por voz. Devuelve una fila por
-- página, con hasta 2 por fallo, y «limite» cuenta filas. Si el fallo tiene
-- pasajes verificados vienen esos; si no, sus páginas más parecidas a la
-- búsqueda, con el texto entero para que quien cita copie de ahí y controle la
-- copia. Si no devuelve nada, la base no tiene fallos sobre el tema.
--
-- No hace falta que estén todas las palabras. Cada una pesa más cuanto menos
-- común es en la base, y «parecido» es qué parte de ese peso junta la página.
-- Piso: 0,35 si el fallo comparte alguna voz pedida; 0,55 si no comparte.
create function public.buscar_fallos(q text, voces integer[] default null, limite integer default 12)
returns table (
  fallo_id text, tribunal text, fecha date, caratula text, cita text, url text, pagina integer,
  texto text, pasaje text, regla text, lado text, verificado boolean, texto_calidad text, puntaje real
)
language sql stable set search_path = '' as $$
  with total as (select count(*)::numeric as n from public.fallo_paginas),
  palabras as (
    select l as palabra, quote_literal(l)::tsquery as tq
    from unnest(tsvector_to_array(
      to_tsvector('spanish'::regconfig, translate(lower(coalesce(q, '')), 'áéíóúü', 'aeiouu'))
    )) l
  ),
  aciertos as (
    select w.palabra, p.fallo_id, p.pagina
    from palabras w join public.fallo_paginas p on p.busqueda @@ w.tq
  ),
  pesos as (
    -- Una palabra que no está en ningún fallo también cuenta: baja el parecido.
    select w.palabra, ln(1 + t.n / (1 + (select count(*) from aciertos a where a.palabra = w.palabra)))::real as peso
    from palabras w cross join total t
  ),
  por_pagina as (
    select a.fallo_id, a.pagina,
      (sum(x.peso) / (select sum(peso) from pesos))::real as parecido
    from aciertos a join pesos x using (palabra)
    group by a.fallo_id, a.pagina
  ),
  con_voz as (
    select fv.fuente_id as id,
      (sum(case when fv.estado = 'validada' then 1 else 0.6 end) / cardinality(voces))::real as parte
    from public.fuente_voces fv
    where fv.fuente_tipo = 'fallo' and fv.estado <> 'descartada'
      and fv.voz_id = any (voces)
    group by fv.fuente_id
  ),
  puestas as (
    select pp.*, (pp.parecido + 0.5 * coalesce(v.parte, 0))::real as total,
      row_number() over (partition by pp.fallo_id order by pp.parecido desc, pp.pagina) as puesto
    from por_pagina pp
    left join con_voz v on v.id = pp.fallo_id
    where pp.parecido >= case when v.id is null then 0.55 else 0.35 end
  ),
  elegidos as (
    select f.*, max(p.total) as total
    from puestas p join public.fallos f on f.id = p.fallo_id
    where f.controlado_el is not null
    group by f.id
  ),
  filas as (
    select e.id, s.pagina, s.pasaje, s.regla, s.lado, true as verificado, e.total,
      row_number() over (partition by e.id order by coalesce(p.parecido, 0) desc, s.pagina, s.id) as puesto
    from elegidos e
    join public.fallo_pasajes s on s.fallo_id = e.id and s.estado = 'verificado'
    left join por_pagina p on p.fallo_id = e.id and p.pagina = s.pagina
    union all
    select e.id, p.pagina, null, null, null, false, p.total, p.puesto
    from elegidos e join puestas p on p.fallo_id = e.id
    where not exists (select 1 from public.fallo_pasajes s where s.fallo_id = e.id and s.estado = 'verificado')
  )
  select e.id, e.tribunal, e.fecha, e.caratula,
    e.tribunal || ', «' || e.caratula || '»'
      || coalesce(', expte. ' || e.expediente, '')
      || ', ' || to_char(e.fecha, 'DD/MM/YYYY')
      || coalesce(', Fallos: ' || e.coleccion, ''),
    e.url, r.pagina, t.texto, r.pasaje, r.regla, r.lado, r.verificado, e.texto_calidad, r.total
  from filas r
  join elegidos e on e.id = r.id
  join public.fallo_paginas t on t.fallo_id = r.id and t.pagina = r.pagina
  where r.puesto <= 2
  order by e.total desc, e.fecha desc, e.id, r.puesto
  limit greatest(1, least(coalesce(limite, 12), 40))
$$;

alter table public.fallos enable row level security;
alter table public.fallo_paginas enable row level security;
alter table public.fallo_pasajes enable row level security;

create policy "fallos publicados: ver" on public.fallos
  for select to authenticated using (publicado);
create policy "pasajes verificados de fallos publicados: ver" on public.fallo_pasajes
  for select to authenticated using (
    estado = 'verificado'
    and exists (select 1 from public.fallos f where f.id = fallo_id and f.publicado)
  );
-- fallo_paginas no tiene política: el texto completo lo lee solo el servidor.

revoke all on public.fallos, public.fallo_paginas, public.fallo_pasajes from anon, authenticated;
grant select on public.fallos, public.fallo_pasajes to authenticated;
grant select, insert, update, delete on public.fallos, public.fallo_paginas, public.fallo_pasajes to service_role;
grant select, insert, update, delete on public.fuente_voces to service_role;
grant select on public.voces to service_role;

revoke all on function public.buscar_fallos(text, integer[], integer) from public, anon, authenticated;
grant execute on function public.buscar_fallos(text, integer[], integer) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fallos', 'fallos', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;
