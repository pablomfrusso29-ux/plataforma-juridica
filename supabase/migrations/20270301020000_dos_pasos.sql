-- Verificación en dos pasos, también en la base.
--
-- Quien vinculó una app autenticadora no ve ni cambia nada hasta poner el
-- código, aunque alguien tenga su contraseña y le hable directo a la base.
-- Mientras no sea obligatoria, quien no la vinculó sigue entrando como hasta
-- ahora: por eso aplicar esta migración no deja a nadie afuera.
--
-- Para hacerla obligatoria (y para volver atrás, con false):
--   update public.ajustes_app set dos_pasos_obligatorio = true;
-- Antes: activar TOTP en el panel (Authentication → Multi-Factor) y tener
-- publicada la app con la pantalla dos-pasos. Si no, nadie puede entrar.
--
-- Toda tabla nueva tiene que llevar su política «dos pasos».

create table public.ajustes_app (
  id boolean primary key default true check (id),
  dos_pasos_obligatorio boolean not null default false
);
insert into public.ajustes_app default values;
alter table public.ajustes_app enable row level security;
revoke all on public.ajustes_app from anon, authenticated;
grant select, update on public.ajustes_app to service_role;
create policy "ajustes: solo el servidor" on public.ajustes_app for all to authenticated using (false);

create or replace function public.dos_pasos_obligatorio()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select a.dos_pasos_obligatorio from public.ajustes_app a), false);
$$;

-- La sesión puso el código, o todavía no hace falta.
create or replace function public.sesion_completa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    or (not public.dos_pasos_obligatorio()
        and not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified'));
$$;

revoke execute on function public.dos_pasos_obligatorio(), public.sesion_completa() from public, anon;
grant execute on function public.dos_pasos_obligatorio(), public.sesion_completa() to authenticated, service_role;

-- Políticas restrictivas: se suman con «y» a las que ya hay.
do $$
declare
  t record;
begin
  for t in
    select c.relname as tabla from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  loop
    execute format('drop policy if exists "dos pasos" on public.%I', t.tabla);
    execute format(
      'create policy "dos pasos" on public.%I as restrictive for all to authenticated '
      || 'using ((select public.sesion_completa())) with check ((select public.sesion_completa()))', t.tabla);
  end loop;
end;
$$;

drop policy if exists "dos pasos" on storage.objects;
create policy "dos pasos" on storage.objects as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

-- Las funciones «security definer» no pasan por esas políticas. Este control
-- corre antes de cada pedido a la API y las cubre a todas, también las nuevas.
create or replace function public.antes_de_cada_pedido()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if current_user <> 'authenticated'
    or coalesce(current_setting('request.path', true), '') like '%rpc/dos_pasos_obligatorio'
  then
    return;
  end if;
  if not public.sesion_completa() then
    raise exception 'Falta la verificación en dos pasos. Cerrá sesión y volvé a ingresar.' using errcode = 'PT403';
  end if;
end;
$$;
grant execute on function public.antes_de_cada_pedido() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.antes_de_cada_pedido';
notify pgrst, 'reload config';
