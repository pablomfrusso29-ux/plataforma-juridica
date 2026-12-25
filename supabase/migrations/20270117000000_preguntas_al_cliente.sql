-- «Preguntarle al cliente»: el mensaje de WhatsApp con las preguntas de «Falta
-- saber» que puede contestar él.
--
--   - preguntas_cliente: [{ pregunta, texto | null }]. Cómo preguntarle cada una
--     en lenguaje común; null si no le toca al cliente. Lo escribe el servidor.
--   - mensaje_cliente: el último que se armó. El reparto lo lee, porque el
--     cliente suele contestar por número.
--   - mensaje_cliente_at: desde cuándo se espera la respuesta; null si ya llegó.
--
-- Depende de 20270115000000_respuestas_falta_saber.sql.

alter table public.problemas
  add column preguntas_cliente jsonb not null default '[]' check (jsonb_typeof(preguntas_cliente) = 'array'),
  add column mensaje_cliente text check (length(mensaje_cliente) between 1 and 8000),
  add column mensaje_cliente_at timestamptz;

grant update (mensaje_cliente, mensaje_cliente_at) on public.problemas to authenticated;
