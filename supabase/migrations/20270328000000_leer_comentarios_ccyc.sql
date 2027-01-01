-- El servidor lee los comentarios del Código y quién puede verlos. En este
-- proyecto las tablas nuevas no le dan ese permiso solas. Cargarlos lo hace postgres.
grant select on public.ccyc_comentarios, public.ccyc_comentarios_lectores to service_role;
