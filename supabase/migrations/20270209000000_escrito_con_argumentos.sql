-- Escritos armados con los argumentos del abogado.
--
-- Al pedir la redacción se eligen los argumentos, su orden y qué objeciones se
-- contestan. Queda guardado con el escrito, junto con los párrafos que salieron
-- de cada argumento, para mostrar de dónde viene cada parte:
--   { otras_fuentes: boolean,
--     lista: [{ id, titulo, contesta, parrafos: [{ papel, texto }] }] }
-- Null: el escrito se pidió sin argumentos.
--
-- Lo escribe solo el servidor (analizar-consulta): los permisos de la tabla son
-- por columna y esta no se habilita para insertar ni modificar desde la app.
--
-- Depende de 20270103000000_redaccion_escritos.sql.

alter table public.problema_escritos
  add column if not exists argumentos jsonb
    check (argumentos is null or jsonb_typeof(argumentos -> 'lista') is not distinct from 'array');
