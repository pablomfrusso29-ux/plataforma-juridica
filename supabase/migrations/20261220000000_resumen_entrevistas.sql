-- Resumen automático de la entrevista, hecho con IA desde el servidor
-- (función transcribir-entrevista) a partir de la transcripción.
-- Se puede correr más de una vez sin problema.

alter table public.entrevistas
  add column if not exists resumen text,
  -- null: todavía no se pidió; 'generando', 'listo' o 'error'.
  add column if not exists resumen_estado text,
  add column if not exists resumen_error text,
  add column if not exists resumen_modelo text,
  add column if not exists resumen_iniciado_at timestamptz,
  add column if not exists resumido_at timestamptz;

alter table public.entrevistas drop constraint if exists entrevistas_resumen_estado_check;
alter table public.entrevistas
  add constraint entrevistas_resumen_estado_check
  check (resumen_estado is null or resumen_estado in ('generando', 'listo', 'error'));

-- El abogado puede corregir el resumen; el estado lo maneja solo el servidor.
grant update (resumen) on public.entrevistas to authenticated;
