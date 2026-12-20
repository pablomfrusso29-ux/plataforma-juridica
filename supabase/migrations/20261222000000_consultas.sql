-- Consulta antes del caso.
--
--   cliente ──< consulta ──< problema propuesto ──> caso
--
-- La consulta junta lo que cuenta el cliente (audios de WhatsApp, grabación
-- de la entrevista o lo que escribe el abogado). El servidor la analiza con
-- IA y propone uno o varios problemas jurídicos, cada uno con su camino
-- sugerido (intimación, negociación contractual, conciliación, acción
-- judicial, contestación de demanda, trámite administrativo). Para cada
-- problema puede buscar normas y fallos en fuentes públicas: solo se guardan
-- citas con su enlace real. El abogado acepta o descarta cada problema; al
-- aceptarlo nace el caso, con su etapa y su primera tarea.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

alter type public.etapa_caso add value if not exists 'intimacion' before 'negociacion';

create type public.camino_juridico as enum (
  'intimacion',
  'negociacion_contractual',
  'conciliacion',
  'accion_judicial',
  'contestacion_demanda',
  'tramite_administrativo',
  'otro'
);

-- ---------------------------------------------------------------------------
-- Consultas
-- ---------------------------------------------------------------------------

create table public.consultas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  fecha date not null default current_date,
  -- Lo que cuenta el cliente, escrito por el abogado (opcional si hay audios).
  relato text,

  -- Análisis con IA (lo completa solo el servidor).
  analisis_estado text check (analisis_estado is null or analisis_estado in ('generando', 'listo', 'error')),
  analisis_error text,
  analisis_resumen text,
  analisis_modelo text,
  analisis_iniciado_at timestamptz,
  analizado_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index consultas_cliente_idx on public.consultas (cliente_id, fecha desc);

create trigger consultas_updated_at
  before update on public.consultas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Problemas jurídicos propuestos
-- ---------------------------------------------------------------------------

create table public.problemas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  consulta_id uuid not null references public.consultas (id) on delete cascade,
  orden integer not null default 0,
  titulo text not null check (length(trim(titulo)) > 0),
  hechos text,
  pretension text,
  camino public.camino_juridico not null default 'otro',
  por_que_camino text,
  urgencia text not null default 'media' check (urgencia in ('alta', 'media', 'baja')),
  plazos text,
  documentos text,
  preguntas text,
  materia text,
  contraparte text,
  estado text not null default 'propuesto' check (estado in ('propuesto', 'aceptado', 'descartado')),
  caso_id uuid references public.casos (id) on delete set null,

  -- Normas y fallos encontrados (los completa solo el servidor). Cada uno:
  -- { tipo, cita, url, titulo_pagina, extracto, sumario, uso, voces[] }.
  -- La url sale siempre de un resultado real de búsqueda o de la biblioteca.
  fuentes jsonb not null default '[]',
  fuentes_huecos text,
  fuentes_estado text check (fuentes_estado is null or fuentes_estado in ('buscando', 'listas', 'error')),
  fuentes_error text,
  fuentes_iniciado_at timestamptz,
  fuentes_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index problemas_consulta_idx on public.problemas (consulta_id, orden);

create trigger problemas_updated_at
  before update on public.problemas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tareas del caso (próximos pasos)
-- ---------------------------------------------------------------------------

create table public.tareas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  caso_id uuid not null references public.casos (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  fecha date,
  hecha boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tareas_caso_idx on public.tareas (caso_id, hecha, created_at);

create trigger tareas_updated_at
  before update on public.tareas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Casos y entrevistas
-- ---------------------------------------------------------------------------

-- La consulta de la que nació el caso.
alter table public.casos add column consulta_id uuid references public.consultas (id) on delete set null;

-- Una entrevista o audio es de una consulta o de un caso.
alter table public.entrevistas add column consulta_id uuid references public.consultas (id) on delete cascade;
alter table public.entrevistas alter column caso_id drop not null;
alter table public.entrevistas
  add constraint entrevista_de_consulta_o_caso check (caso_id is not null or consulta_id is not null);
create index entrevistas_consulta_idx on public.entrevistas (consulta_id, fecha_entrevista desc);

-- ---------------------------------------------------------------------------
-- Integridad
-- ---------------------------------------------------------------------------

create or replace function public.es_mi_consulta(p_consulta_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.consultas c
    where c.id = p_consulta_id and c.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Aceptar un problema: crea el caso, su primera tarea y marca el problema.
-- Corre con los permisos de quien llama (RLS incluida).
-- ---------------------------------------------------------------------------

create or replace function public.aceptar_problema(p_problema_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.problemas;
  c public.consultas;
  v_caso uuid;
  v_etapa public.etapa_caso;
  v_tarea text;
begin
  select * into p from public.problemas where id = p_problema_id for update;
  if not found then
    raise exception 'El problema no existe.';
  end if;
  if p.estado = 'aceptado' and p.caso_id is not null then
    return p.caso_id;
  end if;
  select * into c from public.consultas where id = p.consulta_id;

  v_etapa := case p.camino
    when 'intimacion' then 'intimacion'
    when 'negociacion_contractual' then 'negociacion'
    when 'conciliacion' then 'mediacion'
    when 'accion_judicial' then 'tramite'
    when 'contestacion_demanda' then 'tramite'
    when 'tramite_administrativo' then 'tramite'
    else 'consulta'
  end::public.etapa_caso;

  v_tarea := case p.camino
    when 'intimacion' then 'Redactar la carta documento (intimación fehaciente)'
    when 'negociacion_contractual' then 'Preparar la propuesta de modificación del contrato'
    when 'conciliacion' then 'Presentar el pedido de conciliación'
    when 'accion_judicial' then 'Preparar la demanda'
    when 'contestacion_demanda' then 'Contestar la demanda (cargar el vencimiento)'
    when 'tramite_administrativo' then 'Preparar la presentación administrativa'
    else 'Definir los próximos pasos'
  end;

  insert into public.casos (cliente_id, consulta_id, titulo, materia, contraparte, descripcion, etapa, fecha_inicio)
  values (c.cliente_id, c.id, p.titulo, p.materia, p.contraparte, p.hechos, v_etapa, c.fecha)
  returning id into v_caso;

  insert into public.tareas (caso_id, titulo) values (v_caso, v_tarea);

  update public.problemas set estado = 'aceptado', caso_id = v_caso where id = p.id;
  return v_caso;
end;
$$;

-- ---------------------------------------------------------------------------
-- Seguridad por filas
-- ---------------------------------------------------------------------------

alter table public.consultas enable row level security;
alter table public.problemas enable row level security;
alter table public.tareas enable row level security;

create policy "consultas propias" on public.consultas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_cliente(cliente_id));

create policy "problemas propios" on public.problemas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_consulta(consulta_id)
    and (caso_id is null or public.es_mi_caso(caso_id))
  );

create policy "tareas propias" on public.tareas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_caso(caso_id));

drop policy "entrevistas propias" on public.entrevistas;
create policy "entrevistas propias" on public.entrevistas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (caso_id is null or public.es_mi_caso(caso_id))
    and (consulta_id is null or public.es_mi_consulta(consulta_id))
    and (expediente_id is null or public.expediente_del_caso(expediente_id, caso_id))
    and storage_path like (select auth.uid())::text || '/%'
  );

-- La consulta de origen de un caso tiene que ser propia.
drop policy "casos propios" on public.casos;
create policy "casos propios" on public.casos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_cliente(cliente_id)
    and (consulta_id is null or public.es_mi_consulta(consulta_id))
  );

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

-- Consultas: el análisis lo escribe solo el servidor.
grant select, delete on public.consultas to authenticated;
grant insert (cliente_id, titulo, fecha, relato) on public.consultas to authenticated;
grant update (titulo, fecha, relato) on public.consultas to authenticated;

-- Problemas: el abogado puede corregir el texto, aceptarlo o descartarlo;
-- las fuentes las escribe solo el servidor.
grant select, delete on public.problemas to authenticated;
grant insert (
  consulta_id, orden, titulo, hechos, pretension, camino, por_que_camino, urgencia,
  plazos, documentos, preguntas, materia, contraparte
) on public.problemas to authenticated;
grant update (
  titulo, hechos, pretension, camino, por_que_camino, urgencia, plazos, documentos,
  preguntas, materia, contraparte, estado, caso_id
) on public.problemas to authenticated;

grant select, insert, update, delete on public.tareas to authenticated;

grant insert (consulta_id) on public.entrevistas to authenticated;

grant select, insert, update, delete on public.consultas, public.problemas to service_role;

grant execute on function public.es_mi_consulta(uuid) to authenticated;
grant execute on function public.aceptar_problema(uuid) to authenticated;
