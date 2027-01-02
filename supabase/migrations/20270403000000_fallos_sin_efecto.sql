-- Un fallo que otro tribunal anuló no se puede citar como si valiera. Hasta acá
-- el aviso estaba solo en el tema, que es texto libre: la búsqueda lo traía igual.
--
-- Con la marca, el fallo sigue en la Biblioteca (se puede buscar y leer, con el
-- aviso arriba), pero no entra en los análisis ni en los bloques de los escritos.
-- Solo va en los que perdieron todo valor: uno revocado en parte no se marca.

alter table public.fallos_prueba
  -- Qué pasó, en una oración y con sus datos: quién, cuándo y en qué expediente.
  add column sin_efecto text check (btrim(sin_efecto) <> ''),
  -- El fallo que lo dejó sin efecto, si está en la Biblioteca.
  add column sin_efecto_por text references public.fallos_prueba (id) on delete set null,
  add constraint fallos_prueba_sin_efecto_por_otro check (sin_efecto_por is null or (sin_efecto is not null and sin_efecto_por <> id));

create index fallos_prueba_sin_efecto_por on public.fallos_prueba (sin_efecto_por) where sin_efecto_por is not null;

-- Lo que lee el análisis, también de los fallos que el problema ya tenía.
create or replace view public.fallos_todos with (security_invoker = true) as
  select id, tribunal, fecha, caratula, url, texto_calidad, paginas, null::text as jurisdiccion, true as con_paginas, null::text as resumen
  from public.fallos where controlado_el is not null
  union all
  select b.id, b.tribunal, b.fecha, b.caratula, b.url, b.texto_calidad,
    (select max(p.pagina) from public.fallos_prueba_paginas p where p.fallo_id = b.id),
    b.jurisdiccion, b.con_paginas, coalesce(b.resumen_oficial, b.resultado_oficial)
  from public.fallos_prueba b
  where b.sin_efecto is null and not exists (select 1 from public.fallos f where f.id = b.id);

-- Las fuentes por voces y «Falta este» ya preguntan acá.
create or replace function public.fuera_de_los_analisis(p_tipo text, p_fuente_id text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(bool_or(x.interno or x.url ~* '^https?://([^/?#:]+\.)?tcptdf((-my)?\.sharepoint\.com|\.gob\.ar)([/?#:]|$)'), false)
  from (
    select r.enlace_interno as interno, public.primer_enlace(r.url) as url from public.biblioteca_referencias r
    where p_tipo = 'referencia' and r.id::text = p_fuente_id
    union all
    select false, public.primer_enlace(n.url) from public.biblioteca_normas n where p_tipo = 'norma' and n.id = p_fuente_id
    union all
    select false, coalesce(a.url, public.primer_enlace(n.url))
    from public.biblioteca_articulos a join public.biblioteca_normas n on n.id = a.norma_id
    where p_tipo = 'articulo' and a.id = p_fuente_id
    union all
    select true, null from public.fallos_prueba b where p_tipo = 'fallo' and b.id = p_fuente_id and b.sin_efecto is not null
  ) x;
$$;

-- En estas tres cambia un renglón: se toca solo ese, sobre la versión vigente, y
-- si no está una única vez la migración se corta.
do $$
declare
  c record;
  def text;
begin
  for c in
    select * from (values
      ('public.buscar_fallos_por_cuestion'::regproc,
        'from public.fallos_prueba f where f.busqueda @@ con_palabras',
        'from public.fallos_prueba f where f.busqueda @@ con_palabras and f.sin_efecto is null'),
      ('public.buscar_fallos_por_voz'::regproc,
        'from con_voz c join public.fallos_prueba f on f.id = c.id',
        'from con_voz c join public.fallos_prueba f on f.id = c.id and f.sin_efecto is null'),
      ('public.marcar_fuente_por_voces'::regproc,
        $v$raise exception 'Esa fuente no está en la Biblioteca.' using errcode = 'P0002';$v$,
        $n$if p_tipo = 'fallo' and exists (select 1 from public.fallos_prueba b where b.id = p_fuente_id and b.sin_efecto is not null and public.leo_los_fallos()) then
      raise exception 'Ese fallo quedó sin efecto: no se puede sumar al análisis.' using errcode = '22023';
    end if;
    raise exception 'Esa fuente no está en la Biblioteca.' using errcode = 'P0002';$n$)
    ) as x (funcion, viejo, nuevo)
  loop
    def := pg_get_functiondef(c.funcion);
    if (length(def) - length(replace(def, c.viejo, ''))) <> length(c.viejo) then
      raise exception 'Cambió %: revisá la migración.', c.funcion;
    end if;
    execute replace(def, c.viejo, c.nuevo);
  end loop;
end $$;

-- El primero: el Superior Tribunal declaró la nulidad y mandó dictar sentencia nueva.
update public.fallos_prueba set
  sin_efecto = 'Anulado por el Superior Tribunal de Justicia de Tierra del Fuego el 18/12/2024 (expte. 3166/23).',
  sin_efecto_por = 'juris-110538'
where id = 'juris-106971' and exists (select 1 from public.fallos_prueba x where x.id = 'juris-110538');
