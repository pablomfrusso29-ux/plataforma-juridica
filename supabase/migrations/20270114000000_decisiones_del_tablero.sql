-- «Qué hacer» con lo urgente primero: qué opción eligió el abogado en los pasos
-- que son una decisión (por ejemplo, apelar o pagar). Se guarda el texto del
-- paso con el de la opción; si al analizar de nuevo cambian, no se muestran.
alter table public.problemas
  add column if not exists decisiones jsonb not null default '{}'
  check (jsonb_typeof(decisiones) = 'object');

-- La fila sigue protegida por la política «problemas propios».
grant update (decisiones) on public.problemas to authenticated;
