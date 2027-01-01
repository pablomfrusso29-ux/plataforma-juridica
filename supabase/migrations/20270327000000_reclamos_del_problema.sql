-- La estrategia de cada reclamo, cuando un problema reúne varios (por ejemplo,
-- alimentos y el uso de la vivienda).
--
--   - reclamos: { lista: [{ nombre, conviene, plazo }], junto, aparte, orden }.
--     Null si hay un solo reclamo o si el análisis es anterior. De qué reclamos
--     es cada paso va en estrategia[].reclamos.
--
-- La escribe solo el servidor, como el resto del análisis.

alter table public.problemas
  add column reclamos jsonb check (reclamos is null or jsonb_typeof(reclamos) = 'object');
