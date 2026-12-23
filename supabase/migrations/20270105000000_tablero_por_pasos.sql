-- Tablero de análisis en pasos cortos.
--
-- Supabase corta cada corrida de una función a los 150 segundos. El armado
-- del tablero no entra en una sola, así que se parte en pasos: cada uno guarda
-- lo que encontró y el siguiente arranca desde ahí. Si uno se corta, se
-- retoma ese paso, sin repetir los anteriores.

-- Etapa nueva: las fuentes ya están y falta la estrategia.
alter table public.problemas drop constraint if exists problemas_tablero_estado_check;
alter table public.problemas add constraint problemas_tablero_estado_check
  check (tablero_estado is null or tablero_estado in
    ('voces', 'biblioteca', 'web', 'armando', 'estrategia', 'listo', 'error'));

-- Trabajo a medio hacer de cada tablero. Lo usa solo el servidor y se borra
-- cuando el tablero queda listo.
create table if not exists public.tablero_borradores (
  problema_id uuid primary key references public.problemas (id) on delete cascade,
  -- Próximo paso por hacer.
  paso text not null default 'voces' check (paso in ('voces', 'web', 'fuentes', 'estrategia')),
  -- Veces que se intentó ese paso.
  intento integer not null default 0,
  -- Cuándo lo tomó una corrida; nulo si está libre.
  tomado_at timestamptz,
  -- Fuentes candidatas, informe de la búsqueda y huecos.
  datos jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.tablero_borradores enable row level security;
revoke all on public.tablero_borradores from anon, authenticated;
grant select, insert, update, delete on public.tablero_borradores to service_role;
