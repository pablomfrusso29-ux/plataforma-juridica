-- Enlace de cada expediente a Kayen, el portal del Poder Judicial de Tierra
-- del Fuego. Es solo la dirección: la app no ingresa a Kayen ni guarda claves.
-- Lo protege la seguridad por filas que ya tiene la tabla expedientes.

alter table public.expedientes
  add column enlace_kayen text
  constraint expedientes_enlace_kayen_oficial
    check (enlace_kayen is null or enlace_kayen ~ '^https://kayen\.justierradelfuego\.gov\.ar/[^[:space:]]+$');
