-- Verificación en dos pasos obligatoria.
--
-- Además de que cada abogado vea solo lo suyo, la base no entrega ni acepta
-- datos si la sesión no pasó el segundo paso (código de la app
-- autenticadora). En el token de Supabase eso es el nivel "aal2".
--
-- Se hace con políticas RESTRICTIVAS: se suman con "y" a las que ya existen,
-- así que ninguna política vieja o nueva puede saltearlas.
--
-- Cubre todas las tablas del esquema public que existan al aplicar esta
-- migración (incluida "entrevistas" si ya está) y los archivos de Storage.
-- Toda tabla nueva tiene que llevar también su política "dos pasos".
--
-- Antes de aplicarla, activar en el panel: Authentication → Multi-Factor →
-- TOTP (app autenticadora), alta y verificación habilitadas. Si no, nadie
-- podrá completar el segundo paso y la app no mostrará datos.
--
-- Se puede correr más de una vez sin problema.

do $$
declare
  t record;
begin
  for t in
    select c.relname as tabla
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  loop
    execute format('drop policy if exists "dos pasos" on public.%I', t.tabla);
    execute format(
      'create policy "dos pasos" on public.%I as restrictive for all to authenticated '
      || 'using ((select auth.jwt() ->> ''aal'') = ''aal2'') '
      || 'with check ((select auth.jwt() ->> ''aal'') = ''aal2'')',
      t.tabla
    );
  end loop;
end;
$$;

drop policy if exists "dos pasos" on storage.objects;
create policy "dos pasos" on storage.objects
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');
