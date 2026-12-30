-- Avisos del control de seguridad de Supabase: estas dos funciones son de
-- disparadores y nadie tiene que poder llamarlas por la API. Los disparadores
-- siguen andando igual. Las demás que marca el control las usa la app y
-- controlan adentro quién llama.
revoke execute on function public.crear_perfil(), public.mover_con_expediente() from public, anon, authenticated;
