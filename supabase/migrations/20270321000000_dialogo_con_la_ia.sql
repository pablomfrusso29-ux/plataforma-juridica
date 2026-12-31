-- El diálogo con la IA sobre el análisis de un problema o sobre un escrito: una
-- fila por mensaje. La escribe la función dialogar; el abogado solo cambia qué
-- hizo con cada cambio propuesto. Lo que la IA leyó y contestó palabra por palabra
-- se guarda para seguir la charla sin pagar de nuevo la lectura, y no sale del servidor.

create table public.problema_dialogo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  -- Null: la charla es sobre el análisis.
  escrito_id uuid references public.problema_escritos (id) on delete cascade,
  pedido text not null check (length(pedido) between 1 and 5000),
  -- El título del punto que marcó el abogado, si marcó uno.
  punto text check (length(punto) <= 200),
  estado text not null default 'pensando' check (estado in ('pensando', 'listo', 'error')),
  error text,
  respuesta text,
  contradicciones text[] not null default '{}',
  alcance text check (alcance in ('consulta', 'puntual', 'varios', 'rehacer')),
  -- Ver el tipo Cambio en supabase/functions/_shared/dialogo.ts.
  cambios jsonb not null default '[]' check (jsonb_typeof(cambios) = 'array'),
  -- { "0": "aceptado", "1": "descartado" }: el número es el lugar en cambios.
  decisiones jsonb not null default '{}' check (jsonb_typeof(decisiones) = 'object'),
  -- Los datos que contó el abogado y quedaron en problema_respuestas.
  respuestas_ids uuid[] not null default '{}',
  -- Lo que costó, con lo aprovechado ya convertido a entrada común.
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  created_at timestamptz not null default now(),
  hecho_at timestamptz,
  -- Solo del servidor. charla: el id del primer mensaje de la misma lectura.
  charla uuid,
  contexto text,
  texto_inicial text,
  pedido_ia text,
  salida json,
  check (estado <> 'listo' or respuesta is not null)
);

create index problema_dialogo_problema_idx on public.problema_dialogo (problema_id, created_at);
create index problema_dialogo_escrito_idx on public.problema_dialogo (escrito_id);
create index problema_dialogo_user_idx on public.problema_dialogo (user_id);
-- De a un mensaje por vez en cada charla.
create unique index problema_dialogo_uno_por_vez on public.problema_dialogo
  (problema_id, coalesce(escrito_id, '00000000-0000-0000-0000-000000000000'::uuid)) where estado = 'pensando';

alter table public.problema_dialogo enable row level security;

create policy "diálogo del estudio" on public.problema_dialogo
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

revoke all on public.problema_dialogo from anon, authenticated;
grant select (id, user_id, problema_id, escrito_id, pedido, punto, estado, error, respuesta, contradicciones, alcance, cambios, decisiones, respuestas_ids, modelo, tokens_entrada, tokens_salida, created_at, hecho_at)
  on public.problema_dialogo to authenticated;
grant update (decisiones) on public.problema_dialogo to authenticated;
grant select, insert, update, delete on public.problema_dialogo to service_role;

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.problema_dialogo as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
