-- Páginas leídas con partes ilegibles, para avisarlo junto con las que no se
-- pudieron leer. Sale sola del texto guardado de cada página, también en los
-- documentos ya leídos.
create function public.paginas_ilegibles(p_paginas text[]) returns int[]
language sql immutable parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(n::int order by n), '{}')
  from unnest(p_paginas) with ordinality as x (texto, n)
  where texto ilike '%[ilegible]%'
$$;

alter table public.consulta_documentos
  add column ilegibles int[] not null generated always as (public.paginas_ilegibles(paginas)) stored;
