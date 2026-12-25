-- Alerta de caducidad de instancia por inactividad (Ley 147 de Tierra del
-- Fuego, arts. 326 a 334). La app calcula la fecha (src/lib/plazos/caducidad.ts);
-- acá se guarda lo que solo sabe el abogado: qué proceso es, quién lo tiene que
-- impulsar, qué movimientos lo impulsaron y cuándo estuvo suspendido.

alter table public.expedientes
  -- Clase de proceso: de ella dependen el plazo y las excepciones.
  add column tipo_proceso text
    constraint expedientes_tipo_proceso_valido check (tipo_proceso in (
      'ordinario', 'sumario', 'sumarisimo', 'ejecutivo', 'ejecucion_especial', 'ejecucion_fiscal',
      'ejecucion_sentencia', 'laboral', 'voluntario', 'contencioso', 'contencioso_sumario', 'amparo')),
  -- Qué se está tramitando ahora; el recurso y los incidentes tienen plazo propio.
  add column instancia text not null default 'primera'
    constraint expedientes_instancia_valida check (instancia in ('primera', 'recurso', 'incidente', 'incidente_caducidad')),
  -- Quién inició esa instancia y tiene que impulsarla. Nulo: surge del rol del cliente.
  add column promovio text
    constraint expedientes_promovio_valido check (promovio in ('cliente', 'contraria'));

-- Nulo: el abogado todavía no dijo si el movimiento impulsa el proceso.
alter table public.movimientos add column impulsa boolean;

-- Tiempo que no se cuenta (arts. 327.2, 329.3, 329.4 y 329.6).
create table public.expediente_pausas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  motivo text not null check (motivo in ('suspension', 'tribunal', 'sentencia', 'mediacion')),
  desde date not null,
  -- Día en que se reanudó; nulo si sigue en pausa.
  hasta date,
  created_at timestamptz not null default now(),
  constraint pausa_en_orden check (hasta is null or hasta >= desde)
);

create index expediente_pausas_expediente_idx on public.expediente_pausas (expediente_id);

alter table public.expediente_pausas enable row level security;

create policy "pausas del estudio" on public.expediente_pausas for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_expediente(expediente_id));

revoke all on public.expediente_pausas from anon;
grant select, insert, update, delete on public.expediente_pausas to authenticated;
