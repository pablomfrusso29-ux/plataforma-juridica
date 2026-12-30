-- Los fallos y las copias de los PDF los ven todas las cuentas (pedido de Pablo,
-- 30/12/2026). Se anota a las que ya existen y a cada una que se cree.
--
-- El permiso sigue en las mismas tablas, así que se puede volver a restringir:
--   drop trigger lectores_al_crear_perfil on public.perfiles;
--   y borrar de fallos_lectores y fallos_prueba_lectores a quien corresponda.

create or replace function public.anotar_lector_de_fallos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.fallos_prueba_lectores (user_id) values (new.id) on conflict do nothing;
  insert into public.fallos_lectores (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.anotar_lector_de_fallos() from public, anon, authenticated;

create trigger lectores_al_crear_perfil
  after insert on public.perfiles
  for each row execute function public.anotar_lector_de_fallos();

insert into public.fallos_prueba_lectores (user_id) select id from public.perfiles on conflict do nothing;
insert into public.fallos_lectores (user_id) select id from public.perfiles on conflict do nothing;
