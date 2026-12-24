-- Respuestas a «Falta saber»: lo que el abogado averiguó, quién lo dijo y qué
-- pasaje lo respalda. «Reanalizar» las toma como datos del caso.
--
--   - problema_respuestas: una por pregunta. Sin pregunta, es un dato que nadie
--     había preguntado. usada_el dice si el último análisis ya la tuvo en cuenta.
--   - problema_cargas: un texto pegado o un audio que el servidor reparte entre
--     las preguntas. Lo que encuentra queda acá hasta que el abogado lo revisa:
--     nada pasa a problema_respuestas sin su confirmación.
--   - problemas.cambios: qué cambió en el último análisis por las respuestas nuevas.
--
-- preguntas_averiguadas sigue: son las que se tildaron sin escribir la respuesta.
--
-- Depende de 20270112000000_cotejo_y_argumentos.sql.

alter table public.problemas
  add column if not exists cambios jsonb not null default '[]'
  check (jsonb_typeof(cambios) = 'array');

create table public.problema_respuestas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  -- El texto de la pregunta, como en preguntas_averiguadas. Null: dato suelto.
  pregunta text check (length(pregunta) between 1 and 2000),
  respuesta text not null default '' check (length(respuesta) <= 5000),
  origen text check (origen in ('cliente', 'documento', 'organismo', 'otra_persona')),
  -- Se intentó averiguar y no se pudo.
  sin_dato boolean not null default false,
  -- Lo que se dijo, copiado del audio o del texto, y dónde está.
  pasaje text check (length(pasaje) <= 2000),
  ubicacion text check (length(ubicacion) <= 200),
  usada_el timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (problema_id, pregunta),
  check (sin_dato or (length(btrim(respuesta)) > 0 and origen is not null))
);

create index problema_respuestas_problema_idx on public.problema_respuestas (problema_id, created_at);

-- Si cambia lo que se respondió, el análisis todavía no la usó.
create or replace function public.respuesta_cambiada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.respuesta, new.origen, new.sin_dato) is distinct from (old.respuesta, old.origen, old.sin_dato) then
    new.usada_el := null;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;

create trigger problema_respuestas_cambiada
  before update on public.problema_respuestas
  for each row execute function public.respuesta_cambiada();

create table public.problema_cargas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  origen text not null check (origen in ('cliente', 'organismo', 'otra_persona')),
  -- Las preguntas tal como las ve el abogado; items las nombra igual.
  preguntas text[] not null check (cardinality(preguntas) <= 100),
  texto text check (length(texto) between 1 and 40000),
  entrevista_id uuid references public.entrevistas (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'repartiendo', 'lista', 'error', 'revisada')),
  error text,
  -- [{ pregunta | null, respuesta, origen, pasaje, ubicacion, duda }]
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  iniciado_at timestamptz,
  created_at timestamptz not null default now(),
  check ((texto is null) <> (entrevista_id is null))
);

create index problema_cargas_problema_idx on public.problema_cargas (problema_id, created_at);
create index problema_cargas_entrevista_idx on public.problema_cargas (entrevista_id);

alter table public.problema_respuestas enable row level security;
alter table public.problema_cargas enable row level security;

create policy "respuestas del estudio" on public.problema_respuestas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

create policy "cargas del estudio" on public.problema_cargas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id in (select public.mis_colegas())
    and public.es_mi_problema(problema_id)
    and (entrevista_id is null or exists (select 1 from public.entrevistas e where e.id = entrevista_id))
  );

revoke all on public.problema_respuestas, public.problema_cargas from anon, authenticated;
grant select, delete on public.problema_respuestas, public.problema_cargas to authenticated;
grant insert (problema_id, pregunta, respuesta, origen, sin_dato, pasaje, ubicacion) on public.problema_respuestas to authenticated;
grant update (respuesta, origen, sin_dato, pasaje, ubicacion) on public.problema_respuestas to authenticated;
grant insert (problema_id, origen, preguntas, texto, entrevista_id) on public.problema_cargas to authenticated;
grant update (estado) on public.problema_cargas to authenticated;
grant select, insert, update, delete on public.problema_respuestas, public.problema_cargas to service_role;

-- Guarda juntas las respuestas confirmadas y, si salieron de una carga, la da
-- por revisada: o queda todo o no queda nada. Corre con los permisos de quien llama.
create or replace function public.guardar_respuestas(p_problema_id uuid, p_respuestas jsonb, p_carga_id uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_carga_id is not null then
    update public.problema_cargas set estado = 'revisada'
    where id = p_carga_id and problema_id = p_problema_id and estado in ('lista', 'error');
    if not found then
      raise exception 'Estas respuestas ya se revisaron.';
    end if;
  end if;
  insert into public.problema_respuestas as r (problema_id, pregunta, respuesta, origen, sin_dato, pasaje, ubicacion)
  select p_problema_id, x.pregunta, btrim(coalesce(x.respuesta, '')), x.origen, coalesce(x.sin_dato, false), x.pasaje, x.ubicacion
  from jsonb_to_recordset(p_respuestas) as x (pregunta text, respuesta text, origen text, sin_dato boolean, pasaje text, ubicacion text)
  on conflict (problema_id, pregunta) do update
    set respuesta = excluded.respuesta, origen = excluded.origen, sin_dato = excluded.sin_dato,
        pasaje = excluded.pasaje, ubicacion = excluded.ubicacion;
end;
$$;

revoke execute on function public.guardar_respuestas(uuid, jsonb, uuid) from public, anon;
grant execute on function public.guardar_respuestas(uuid, jsonb, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reanalizar sin perder trabajo (las llama solo el servidor)
-- ---------------------------------------------------------------------------

-- Los problemas de la consulta que «Reanalizar la consulta» no borra.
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
      or p.preguntas_averiguadas <> '{}'
      or exists (select 1 from public.problema_argumentos a where a.problema_id = p.id)
      or exists (select 1 from public.problema_fuentes f where f.problema_id = p.id and f.cotejada_el is not null)
      or exists (select 1 from public.problema_respuestas r where r.problema_id = p.id)
      or exists (select 1 from public.problema_cargas c where c.problema_id = p.id and c.estado <> 'revisada')
    );
$$;

create or replace function public.limpiar_problemas_propuestos(p_consulta_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.problemas p
  where p.consulta_id = p_consulta_id
    and p.id not in (select public.problemas_con_trabajo(p_consulta_id));
$$;

revoke execute on function public.problemas_con_trabajo(uuid) from public, anon, authenticated;
grant execute on function public.problemas_con_trabajo(uuid) to service_role;
