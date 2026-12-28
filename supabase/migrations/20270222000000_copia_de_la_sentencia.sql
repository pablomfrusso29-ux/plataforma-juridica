-- La sentencia completa en la ficha de cada fallo de la Biblioteca.
--
-- Muchas referencias llevan a la página del tribunal que comenta el fallo, o no
-- llevan a ningún lado. «copia_ruta» es el PDF de la sentencia en el depósito
-- privado «fallos». Quién lo ve no cambia: solo quien figura en fallos_lectores
-- (migración 20270109000000); los demás siguen con el enlace oficial.
--
-- No va en la tabla fallos porque de ahí cita el análisis de consultas, que
-- por ahora usa solo fallos de Tierra del Fuego.

alter table public.biblioteca_referencias
  add column if not exists copia_ruta text
  check (copia_ruta ~ '^[a-z]+-[0-9]+\.pdf$');
