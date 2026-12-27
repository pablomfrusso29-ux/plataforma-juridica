-- Portales judiciales de otras jurisdicciones: a qué jurisdicción pertenece cada
-- expediente, su enlace al portal oficial, y los avisos por correo del PJN y de
-- la MEV que el abogado reenvía. La app no ingresa a los portales ni guarda claves.

alter table public.expedientes
  add constraint expedientes_jurisdiccion_valida
    check (jurisdiccion in ('tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza', 'otra')),
  -- Los de Tierra del Fuego siguen en enlace_kayen. Los dominios son los de
  -- src/lib/portales/portales.ts.
  add column enlace_portal text
    constraint expedientes_enlace_portal_oficial check (
      enlace_portal is null or length(enlace_portal) <= 1000 and case jurisdiccion
        when 'nacion' then enlace_portal ~ '^https://([a-z0-9-]+\.)*pjn\.gov\.ar/[^[:space:]]+$'
        when 'caba' then enlace_portal ~ '^https://([a-z0-9-]+\.)*juscaba\.gob\.ar/[^[:space:]]+$'
        when 'pba' then enlace_portal ~ '^https://([a-z0-9-]+\.)*scba\.gov\.ar/[^[:space:]]+$'
        when 'cordoba' then enlace_portal ~ '^https://([a-z0-9-]+\.)*justiciacordoba\.gob\.ar/[^[:space:]]+$'
        when 'mendoza' then enlace_portal ~ '^https://([a-z0-9-]+\.)*jus\.mendoza\.gov\.ar/[^[:space:]]+$'
        else false
      end
    );

-- --- Avisos por correo ---------------------------------------------------------

-- La dirección de cada abogado es <clave>@<dominio de avisos>. La clave es al
-- azar, para que nadie la adivine.
create table public.buzones_avisos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  clave text not null unique check (clave ~ '^[a-f0-9]{20}$'),
  created_at timestamptz not null default now()
);

-- Avisos sin resolver. Al anotarlos o descartarlos se borran: lo que importa
-- queda en el movimiento del expediente.
create table public.avisos_portal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 'verificacion': el código que manda Gmail para autorizar el reenvío.
  portal text not null check (portal in ('nacion', 'pba', 'verificacion')),
  -- Huella del correo, para no guardarlo dos veces.
  mensaje text not null,
  asunto text not null check (length(asunto) <= 300),
  texto text not null check (length(texto) <= 20000),
  recibido_el timestamptz not null default now(),
  unique (user_id, mensaje)
);

create index avisos_portal_user_idx on public.avisos_portal (user_id, recibido_el desc);

alter table public.buzones_avisos enable row level security;
alter table public.avisos_portal enable row level security;

-- Cada uno ve lo suyo, no lo de su estudio: es correo de su casilla.
create policy "mi buzón" on public.buzones_avisos for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mis avisos: ver" on public.avisos_portal for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mis avisos: borrar" on public.avisos_portal for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.buzones_avisos, public.avisos_portal from anon, authenticated;
grant select on public.buzones_avisos to authenticated;
grant select, delete on public.avisos_portal to authenticated;
grant select on public.buzones_avisos to service_role;
grant select, insert, update on public.avisos_portal to service_role;

/** Crea la dirección de quien llama, o la cambia si se filtró. */
create function public.nuevo_buzon_avisos()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clave text := left(replace(gen_random_uuid()::text, '-', ''), 12)
    || right(replace(gen_random_uuid()::text, '-', ''), 8);
begin
  if auth.uid() is null then
    raise exception 'Falta la sesión.';
  end if;
  insert into public.buzones_avisos (user_id, clave) values (auth.uid(), v_clave)
  on conflict (user_id) do update set clave = excluded.clave, created_at = now();
  return v_clave;
end $$;

revoke all on function public.nuevo_buzon_avisos() from public, anon;
grant execute on function public.nuevo_buzon_avisos() to authenticated;
