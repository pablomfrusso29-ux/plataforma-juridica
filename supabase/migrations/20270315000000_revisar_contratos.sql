-- Lo que mandó el cliente (audio, fotos, PDF, mensaje) y la revisión de su
-- contrato: una fila por consulta. La escribe la función revisar-contrato; el
-- abogado solo cambia «cambios», así lo que propuso la IA queda como estaba.
-- Depende de 20270102000000_tablero_analisis.sql y de 20270301020000_dos_pasos.sql.

create table public.contratos (
  consulta_id uuid primary key references public.consultas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'leyendo' check (estado in ('leyendo', 'leido', 'revisando', 'listo', 'error')),
  error text,
  iniciado_at timestamptz not null default now(),
  hecho_at timestamptz,
  modelo text,
  -- Ver los tipos Lectura, DatosDelContrato y Revision en supabase/functions/_shared/contrato.ts.
  lectura jsonb check (jsonb_typeof(lectura) = 'object'),
  -- Lo que confirmó el abogado. Sin esto todavía no es la revisión de un contrato.
  datos jsonb check (jsonb_typeof(datos) = 'object'),
  revision jsonb check (jsonb_typeof(revision) = 'object'),
  -- { "C3": { decision, texto } }
  cambios jsonb not null default '{}' check (jsonb_typeof(cambios) = 'object'),
  check (estado <> 'listo' or (datos is not null and revision is not null)),
  check (estado <> 'leido' or lectura is not null)
);

create index contratos_user_idx on public.contratos (user_id);

alter table public.contratos enable row level security;

create policy "contratos del estudio" on public.contratos
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_consulta(consulta_id));

revoke all on public.contratos from anon, authenticated;
-- Se borra cuando el abogado dice que es otra cosa: sigue como un caso, con todo lo cargado.
grant select, delete on public.contratos to authenticated;
grant update (cambios) on public.contratos to authenticated;
grant select, insert, update, delete on public.contratos to service_role;

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.contratos as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
