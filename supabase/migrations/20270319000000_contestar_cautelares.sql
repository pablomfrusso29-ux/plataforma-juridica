-- «Contestar la cautelar con IA»: qué se contesta, el análisis y el escrito. Una
-- fila por expediente. La escribe la función contestar-cautelar; el abogado solo
-- toca «cambios» y el escrito que guardó, así lo que propuso la IA queda como estaba.
-- Los papeles son los de la consulta del caso (consulta_documentos).
-- Depende de 20270116000000_lectura_de_documentos.sql y de 20270301020000_dos_pasos.sql.

create table public.cautelares (
  expediente_id uuid primary key references public.expedientes (id) on delete cascade,
  consulta_id uuid not null references public.consultas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'leyendo' check (estado in ('leyendo', 'leido', 'analizando', 'analizado', 'redactando', 'listo', 'error')),
  error text,
  iniciado_at timestamptz not null default now(),
  modelo text,
  -- Ver los tipos LecturaDeCautelar, MapaDeCautelar, CambiosDeCautelar y EscritoDeCautelar en supabase/functions/_shared/cautelar.ts.
  lectura jsonb check (jsonb_typeof(lectura) = 'object'),
  -- Qué partes de los papeles largos se leyeron, y cuándo se notificó el traslado.
  partes jsonb check (jsonb_typeof(partes) = 'array'),
  notificado date,
  mapa jsonb check (jsonb_typeof(mapa) = 'object'),
  -- Las normas con las que se armó: el análisis guarda sus números.
  fuentes jsonb check (jsonb_typeof(fuentes) = 'array'),
  cambios jsonb not null default '{}' check (jsonb_typeof(cambios) = 'object'),
  escrito jsonb check (jsonb_typeof(escrito) = 'object'),
  -- El que se guardó con los demás del expediente.
  escrito_id uuid references public.escritos (id) on delete set null,
  check (estado not in ('leido', 'analizando') or lectura is not null),
  check (estado not in ('analizado', 'redactando') or mapa is not null),
  check (estado <> 'listo' or escrito is not null)
);

create index cautelares_consulta_idx on public.cautelares (consulta_id);
create index cautelares_user_idx on public.cautelares (user_id);
create index cautelares_escrito_idx on public.cautelares (escrito_id);

alter table public.cautelares enable row level security;

create policy "cautelares del estudio" on public.cautelares
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_expediente(expediente_id));

revoke all on public.cautelares from anon, authenticated;
grant select on public.cautelares to authenticated;
grant update (cambios, escrito_id) on public.cautelares to authenticated;
grant select, insert, update, delete on public.cautelares to service_role;

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.cautelares as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
