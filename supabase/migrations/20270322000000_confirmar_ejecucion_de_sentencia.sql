-- Algunos tribunales caratulan «ejecutivo» lo que es una ejecución de sentencia,
-- donde no corre la caducidad (Ley 147 de Tierra del Fuego, art. 329.1; en las
-- demás jurisdicciones, src/lib/plazos/caducidad-provincias.ts). Lo confirma el
-- abogado. Va aparte de tipo_proceso para poder deshacerlo sin perder el tipo.

alter table public.expedientes add column ejecucion_sentencia boolean not null default false;

comment on column public.expedientes.ejecucion_sentencia is
  'El abogado confirmó que se ejecuta una sentencia, diga lo que diga la carátula. Para la caducidad vale más que tipo_proceso.';
