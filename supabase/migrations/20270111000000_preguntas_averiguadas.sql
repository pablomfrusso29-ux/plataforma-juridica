-- «Falta saber» como lista para tildar: las preguntas del análisis que el
-- abogado ya averiguó. Se guarda el texto de cada una; si al analizar de nuevo
-- cambian las preguntas, las que ya no figuran no se muestran.
alter table public.problemas
  add column if not exists preguntas_averiguadas text[] not null default '{}';

-- La fila sigue protegida por la política «problemas propios».
grant update (preguntas_averiguadas) on public.problemas to authenticated;
