-- Lo que dicen los papeles de la consulta: cada dato con quién lo dice, en qué
-- hoja está y la frase copiada, y los que se contradicen entre sí. Lo escribe
-- solo el análisis; ver el tipo Papeles en supabase/functions/_shared/papeles.ts.
--
-- Las opciones de cada pregunta van en problemas.clases_preguntas, y lo que el
-- abogado resuelve en la revisión, en problemas.decisiones: ya tienen permiso.
-- Depende de 20261222000000_consultas.sql.

alter table public.consultas
  add column datos_papeles jsonb not null default '{}' check (jsonb_typeof(datos_papeles) = 'object');
