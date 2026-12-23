-- Escritos redactados desde el Tablero de análisis.
--
-- Cada paso de la estrategia que termina en un escrito lleva su botón
-- («Redactar recurso», «Redactar carta documento»…). Al tocarlo, la Edge
-- Function analizar-consulta (acción «redactar») escribe un proyecto con los
-- hechos del problema y las fuentes del tablero, y lo guarda acá. El abogado
-- lo edita, lo exporta o lo borra; lo que escribe la IA lo inserta solo el
-- servidor.
--
-- Depende de 20270102000000_tablero_analisis.sql (problemas del tablero) y de
-- mis_colegas() (20261228000000_estudios.sql).

-- De qué lado está el cliente: el particular o la administración. Lo propone
-- el tablero y el abogado lo puede cambiar al redactar.
alter table public.problemas
  add column if not exists lado text check (lado is null or lado in ('particular', 'administracion'));

create table if not exists public.problema_escritos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  -- Id de src/lib/redaccion.ts (recurso-jerarquico, carta-documento…).
  tipo text not null check (tipo ~ '^[a-z-]+$'),
  titulo text not null,
  lado text not null check (lado in ('particular', 'administracion')),
  -- Paso de la estrategia que lo originó e indicaciones del abogado.
  paso text,
  indicaciones text,
  estado text not null default 'generando' check (estado in ('generando', 'listo', 'error')),
  error text,
  texto text,
  -- Datos que faltan, para completar a mano («[completar: …]»).
  faltantes jsonb not null default '[]',
  -- Fuentes del tablero que cita el proyecto (problema_fuentes.id).
  fuentes_ids uuid[] not null default '{}',
  modelo text,
  iniciado_at timestamptz not null default now(),
  redactado_at timestamptz,
  editado_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists problema_escritos_problema_idx on public.problema_escritos (problema_id, created_at desc);

alter table public.problema_escritos enable row level security;

create policy "escritos de problemas propios" on public.problema_escritos
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

-- La IA escribe el proyecto (servidor); el abogado lo lee, lo corrige y lo borra.
grant select, delete on public.problema_escritos to authenticated;
grant update (titulo, texto, editado_at) on public.problema_escritos to authenticated;
grant select, insert, update, delete on public.problema_escritos to service_role;
