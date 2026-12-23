-- «Analizar un caso» y Tablero de análisis.
--
-- Amplía el análisis de cada problema jurídico con:
--   - sus voces del tesauro (problema_voces), elegidas solo de la tabla voces;
--   - las fuentes que aplican (problema_fuentes), primero de la Biblioteca y
--     después de sitios oficiales, cada una con «por qué aplica», posición
--     respecto de la pretensión y fuerza (vinculante, orientadora o
--     doctrinaria). El enlace o el registro de la Biblioteca lo pone siempre
--     el servidor: la IA elige entre fragmentos reales y nunca escribe una URL;
--   - contraargumentos, estrategia, riesgos, plazo sugerido (regla del motor de
--     plazos) y escrito sugerido.
-- Además: documentos adjuntos a la consulta (PDF o foto) cuyo texto extrae el
-- servidor, la consulta hecha sobre un caso existente y el informe editable.
--
-- Depende de la tabla voces (id integer), de buscar_biblioteca, que usa la
-- Edge Function, y de mis_colegas() (20261228000000_estudios.sql): como el
-- resto de la consulta, lo ven y lo deciden los miembros del estudio.
-- Lo que calcula la IA lo escribe solo el servidor.

-- ---------------------------------------------------------------------------
-- Problemas: análisis ampliado
-- ---------------------------------------------------------------------------

alter table public.problemas
  -- Etapa del armado del tablero, para mostrar «Buscando fallos…» por sección.
  add column if not exists tablero_estado text
    check (tablero_estado is null or tablero_estado in ('voces', 'biblioteca', 'web', 'armando', 'listo', 'error')),
  add column if not exists tablero_error text,
  add column if not exists tablero_iniciado_at timestamptz,
  add column if not exists tablero_at timestamptz,
  -- [{ "argumento": "...", "respuesta": "..." }]
  add column if not exists contraargumentos jsonb not null default '[]',
  -- ["paso 1", "paso 2", ...]
  add column if not exists estrategia jsonb not null default '[]',
  -- ["riesgo 1", ...]
  add column if not exists riesgos jsonb not null default '[]',
  -- { "regla_id": "civ-traslado", "notificacion": "2026-12-01" | null, "motivo": "..." }
  -- La fecha de vencimiento la calcula la app con el motor de src/lib/plazos.
  add column if not exists plazo_sugerido jsonb,
  -- Id de un escrito precargado (src/lib/escritos/catalogo.ts) o null.
  add column if not exists escrito_sugerido text,
  -- Lo que no se encontró («sin fuente encontrada») y dónde seguir buscando.
  add column if not exists tablero_huecos text;

-- ---------------------------------------------------------------------------
-- Voces de cada problema
-- ---------------------------------------------------------------------------

create table if not exists public.problema_voces (
  problema_id uuid not null references public.problemas (id) on delete cascade,
  voz_id integer not null references public.voces (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  origen text not null default 'ia' check (origen in ('ia', 'manual')),
  created_at timestamptz not null default now(),
  primary key (problema_id, voz_id)
);

create index if not exists problema_voces_voz_idx on public.problema_voces (voz_id);

-- ---------------------------------------------------------------------------
-- Fuentes de cada problema
-- ---------------------------------------------------------------------------

create table if not exists public.problema_fuentes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  clase text not null check (clase in ('Normativa', 'Precedentes', 'Fallos', 'Doctrina')),
  -- biblioteca: registro de la Biblioteca compartida; ccyc: artículo del CCyC;
  -- propia: biblioteca personal (tabla fuentes); web: resultado de búsqueda.
  origen text not null check (origen in ('biblioteca', 'ccyc', 'propia', 'web')),
  -- Tipo e id del registro, como en buscar_biblioteca ('norma', 'articulo',
  -- 'reglamentacion', 'referencia', 'ccyc'). Nulos para resultados web.
  fuente_tipo text,
  fuente_id text,
  -- Norma de la que cuelga (artículo, reglamentación o referencia), para abrir
  -- su ficha en biblioteca/norma/[norma_id].
  norma_id text,
  -- Identifica la fuente dentro del problema para no duplicarla al reanalizar.
  clave text not null,
  titulo text not null,
  cita text not null,
  organo text,
  fecha date,
  url text check (url is null or url ~* '^https?://'),
  enlace_publico boolean not null default false,
  -- Regla del sumario validado, o fragmento citado del resultado web.
  regla text,
  -- Texto vigente del artículo (Normativa y CCyC).
  texto text,
  -- Artículo del CCyC comentado, para «Ver comentario».
  ccyc_articulo integer,
  jerarquia integer,
  -- Pasaje copiado literalmente del documento (texto vigente, sumario o
  -- fragmento web) que respalda «por qué aplica». El servidor verifica que
  -- esté en el texto real; si no, queda nulo. Se marca en el visor.
  pasaje text,
  -- Página del documento donde leerlo (del enlace #page=N), si se conoce.
  pagina integer check (pagina is null or pagina > 0),
  por_que text not null,
  posicion text not null check (posicion in ('a_favor', 'en_contra', 'neutra')),
  fuerza text not null check (fuerza in ('vinculante', 'orientadora', 'doctrinaria')),
  orden integer not null default 0,
  -- Decisión del abogado; se conserva al reanalizar.
  decision text check (decision is null or decision in ('aceptada', 'descartada')),
  created_at timestamptz not null default now(),
  -- Ninguna cita sin enlace real o sin registro en la Biblioteca.
  check (url is not null or fuente_id is not null),
  unique (problema_id, clave)
);

create index if not exists problema_fuentes_problema_idx on public.problema_fuentes (problema_id, clase, orden);

-- ---------------------------------------------------------------------------
-- Consultas: sobre un caso existente, informe editable
-- ---------------------------------------------------------------------------

alter table public.consultas
  -- Si la consulta se abrió con «Analizar un caso» desde un caso, aceptar un
  -- problema lo vincula a ese caso en lugar de crear uno nuevo.
  add column if not exists caso_id uuid references public.casos (id) on delete set null,
  add column if not exists informe text,
  add column if not exists informe_at timestamptz;

-- ---------------------------------------------------------------------------
-- Documentos adjuntos a la consulta (PDF o foto)
-- ---------------------------------------------------------------------------

create table if not exists public.consulta_documentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  consulta_id uuid not null references public.consultas (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  mime text not null,
  -- Ruta en el bucket "documentos": <user_id>/<consulta_id>/<archivo>
  storage_path text not null unique,
  -- Texto extraído en el servidor (lo escribe solo el servidor).
  texto text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'listo', 'error')),
  error text,
  created_at timestamptz not null default now()
);

create index if not exists consulta_documentos_consulta_idx on public.consulta_documentos (consulta_id, created_at);

-- ---------------------------------------------------------------------------
-- Integridad
-- ---------------------------------------------------------------------------

create or replace function public.es_mi_problema(p_problema_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.problemas p
    where p.id = p_problema_id and p.user_id in (select public.mis_colegas())
  );
$$;

grant execute on function public.es_mi_problema(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Seguridad por filas
-- ---------------------------------------------------------------------------

alter table public.problema_voces enable row level security;
alter table public.problema_fuentes enable row level security;
alter table public.consulta_documentos enable row level security;

create policy "voces de problemas propios" on public.problema_voces
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

create policy "fuentes de problemas propios" on public.problema_fuentes
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

create policy "documentos de consultas propias" on public.consulta_documentos
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_consulta(consulta_id)
    and storage_path like (select auth.uid())::text || '/' || consulta_id::text || '/%'
  );

-- El caso sobre el que se analiza tiene que ser propio.
drop policy if exists "consultas propias" on public.consultas;
create policy "consultas propias" on public.consultas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id in (select public.mis_colegas())
    and public.es_mi_cliente(cliente_id)
    and (caso_id is null or public.es_mi_caso(caso_id))
  );

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

-- Voces: las elige el servidor; el abogado puede agregar o quitar.
grant select, delete on public.problema_voces to authenticated;
grant insert (problema_id, voz_id, origen) on public.problema_voces to authenticated;

-- Fuentes: las arma el servidor; el abogado solo decide.
grant select on public.problema_fuentes to authenticated;
grant update (decision) on public.problema_fuentes to authenticated;

-- Documentos: la app sube y borra; el texto lo escribe el servidor.
grant select, delete on public.consulta_documentos to authenticated;
grant insert (consulta_id, nombre, mime, storage_path) on public.consulta_documentos to authenticated;

grant insert (caso_id) on public.consultas to authenticated;
grant update (caso_id, informe, informe_at) on public.consultas to authenticated;

grant select, insert, update, delete on public.problema_voces, public.problema_fuentes, public.consulta_documentos
  to service_role;
grant select on public.voces to service_role;

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para documentos (PDF e imágenes, hasta 20 MB)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array['application/pdf', 'image/*'])
on conflict (id) do nothing;

create policy "documentos: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));

create policy "documentos: carpeta propia (subir)" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "documentos: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));
