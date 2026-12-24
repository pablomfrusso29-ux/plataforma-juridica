-- Quién puede ver, dentro de la app, la copia del PDF de los fallos propios.
--
-- Juris no deja mostrar sus documentos dentro de otras páginas. La copia del
-- depósito privado «fallos» permite leer el fallo al lado del análisis, en la
-- página citada, pero muestra el documento completo: mientras no esté resuelto
-- el permiso para un servicio pago, la ve solo quien figura acá. Los demás
-- siguen abriendo el enlace oficial. La lista la carga solo el servidor.

create table public.fallos_lectores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.fallos_lectores enable row level security;

create policy "lectores de fallos: ver el propio" on public.fallos_lectores
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.fallos_lectores from anon, authenticated;
grant select on public.fallos_lectores to authenticated;
grant select, insert, delete on public.fallos_lectores to service_role;

-- La tabla ya deja ver solo la fila propia, así que alcanza con que exista.
create policy "fallos: ver la copia si es lector" on storage.objects
  for select to authenticated using (
    bucket_id = 'fallos'
    and exists (select 1 from public.fallos_lectores l where l.user_id = (select auth.uid()))
  );
