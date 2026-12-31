-- Desde qué día se contó un vencimiento calculado. Con esto la app muestra la
-- cuenta día por día al abrirlo y la rehace si se corrige la notificación.
-- Los que ya están quedan sin la fecha: se completa al corregirlos.
alter table public.vencimientos add column cuenta_desde date;

comment on column public.vencimientos.cuenta_desde is
  'Notificación o acto desde el que corre el plazo. Null en los cargados a mano y en los anteriores a esta columna.';
