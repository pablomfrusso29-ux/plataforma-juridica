-- Permisos de tabla para usuarios con sesión iniciada.
--
-- Los proyectos nuevos de Supabase ya no exponen automáticamente las tablas
-- nuevas a la API, así que se otorgan explícitamente. Qué filas ve cada
-- usuario lo siguen decidiendo las políticas RLS de la migración anterior.
-- Los visitantes sin sesión (rol anon) no reciben ningún permiso.
--
-- Se puede correr más de una vez sin problema.

grant usage on schema public to authenticated;

grant select, update on public.perfiles to authenticated;

grant select, insert, update, delete on
  public.expedientes,
  public.partes,
  public.movimientos,
  public.adjuntos,
  public.notas,
  public.vencimientos
to authenticated;

grant execute on function public.es_mi_expediente(uuid) to authenticated;
grant execute on function public.movimiento_del_expediente(uuid, uuid) to authenticated;

-- Por las dudas, asegura el bucket de adjuntos (no hace nada si ya existe).
insert into storage.buckets (id, name, public)
values ('adjuntos', 'adjuntos', false)
on conflict (id) do nothing;
