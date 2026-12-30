-- La fecha límite del paso que cumple un escrito, tal como la calculó la app.
--
-- La IA no calcula plazos: con esta lista sabe si el plazo ya venció y no
-- afirma que el escrito se presenta en término cuando no consta.
--   [{ "fecha": "2026-12-24", "origen": "10 días, según la notificación…" }]
--
-- Lo escribe solo el servidor (analizar-consulta), como `argumentos`: los
-- permisos de la tabla son por columna y esta no se habilita desde la app.
--
-- Depende de 20270103000000_redaccion_escritos.sql.

alter table public.problema_escritos
  add column if not exists fechas_limite jsonb not null default '[]'
    check (jsonb_typeof(fechas_limite) = 'array');
