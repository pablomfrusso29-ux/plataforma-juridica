-- «Falta saber» en tres grupos: lo que sabe el cliente, lo que sale de un papel
-- y lo que controla el abogado.
--
--   - clases_preguntas: [{ pregunta, quien, clave }]. quien es cliente, papel o
--     abogado; clave, si la respuesta puede cambiar la estrategia. La escribe el
--     análisis; la app solo la une cuando el abogado junta dos problemas.
--
-- Las preguntas siguen en problemas.preguntas: la que no tiene clase se muestra
-- como hasta ahora.
-- Depende de 20270115000000_respuestas_falta_saber.sql.

alter table public.problemas
  add column clases_preguntas jsonb not null default '[]' check (jsonb_typeof(clases_preguntas) = 'array');

grant update (clases_preguntas) on public.problemas to authenticated;
