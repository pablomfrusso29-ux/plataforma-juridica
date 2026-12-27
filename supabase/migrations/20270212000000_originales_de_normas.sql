-- Copia del original de cada norma (la página de argentina.gob.ar o de InfoLEG,
-- con licencia CC BY 4.0), para leerlo al lado del articulado. Esos sitios no se
-- dejan mostrar dentro de otra página.
--
-- La completa la función del servidor norma-original, de a una norma, cuando
-- alguien la abre. La app solo lee. No cambia ningún dato existente.

create table public.normas_originales (
  norma_id text primary key references public.biblioteca_normas (id) on delete cascade,
  url text not null check (url ~ '^https://(www\.argentina|servicios\.infoleg)\.gob\.ar/'),
  -- Solo la norma, sin scripts ni estilos (supabase/functions/norma-original/limpiar.ts).
  html text not null,
  leida_el timestamptz not null default now()
);

alter table public.normas_originales enable row level security;
create policy "originales: ver con sesión" on public.normas_originales for select to authenticated using (true);

revoke all on public.normas_originales from anon, authenticated;
grant select on public.normas_originales to authenticated;
grant select, insert, update, delete on public.normas_originales to service_role;
grant select on public.biblioteca_normas to service_role;
