-- La vista «Expedientes»: qué hay que hacer en cada uno, a quién se espera y
-- cuántas veces se reiteró. Es lo que solo sabe el abogado; el semáforo no se
-- guarda, lo calcula la app con los movimientos (src/lib/plazos/caducidad.ts).
-- Todas las columnas son opcionales: no cambia nada de lo ya cargado.

alter table public.expedientes
  add column paso text
    constraint expedientes_paso_largo check (char_length(paso) between 1 and 300),
  -- 'hecho': se hizo y falta definir qué sigue.
  add column paso_estado text
    constraint expedientes_paso_estado_valido check (paso_estado in ('analisis', 'hacer', 'cliente', 'tercero', 'juzgado', 'hecho')),
  -- Nombre de quien tiene que responder, si no es el cliente ni el juzgado.
  add column paso_de text
    constraint expedientes_paso_de_largo check (char_length(paso_de) <= 120),
  add column paso_reiteraciones integer not null default 0
    constraint expedientes_paso_reiteraciones_validas check (paso_reiteraciones >= 0),
  add column paso_reiterado_el date,
  -- En Mendoza la primera instancia caduca solo hasta que el juez se pronuncia
  -- sobre la prueba o declara la cuestión de puro derecho (Ley 9001, art. 78.II;
  -- Ley 2144, art. 19 bis).
  add column prueba_admitida_el date;

comment on column public.expedientes.paso is 'Próximo paso, escrito por el abogado.';
comment on column public.expedientes.prueba_admitida_el is
  'Cuándo se admitió la prueba o se declaró de puro derecho. Solo cuenta para la caducidad en Mendoza.';
