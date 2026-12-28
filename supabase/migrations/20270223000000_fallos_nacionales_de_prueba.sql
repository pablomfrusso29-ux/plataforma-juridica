-- La prueba de fallos suma los de la Corte Suprema y la Cámara Nacional en lo
-- Contencioso Administrativo Federal, tomados de los boletines de la Cámara
-- (pedido de Pablo del 28/12/2026). Los textos se cargan aparte, desde el servidor.

alter table public.fallos_prueba
  drop constraint fallos_prueba_jurisdiccion_check,
  add constraint fallos_prueba_jurisdiccion_check check (jurisdiccion in ('Córdoba', 'Mendoza', 'Buenos Aires', 'Nación')),
  -- Lo que resolvió según la fuente, cuando no publica un resumen.
  -- «resultado», en cambio, es lo que leyó la app.
  add column resultado_oficial text,
  add constraint fallos_prueba_resumen_o_resultado check (resumen_oficial is null or resultado_oficial is null);

create or replace function public.indexar_fallo_prueba(p_id text)
returns void
language sql
set search_path = ''
as $$
  update public.fallos_prueba f set
    -- Los que no se buscan por persona tampoco se encuentran por el apellido en el texto.
    busqueda = ts_delete(
      setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.tema, f.voces_oficiales))), 'A')
        || setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.resultado, f.resumen_oficial, f.resultado_oficial))), 'B')
        || to_tsvector('spanish', public.f_unaccent(t.texto)),
      case when f.por_nombre then '{}' else tsvector_to_array(to_tsvector('spanish', public.f_unaccent(f.partes))) end),
    busqueda_nombres = strip(to_tsvector('simple', public.clave_de_nombre(public.con_mayuscula(t.texto))))
  from (select string_agg(texto, ' ' order by pagina) as texto from public.fallos_prueba_paginas where fallo_id = p_id) t
  where f.id = p_id
$$;

/** Las voces que tienen fallos en la prueba, en un lugar o en todos, de la más usada a la menos. */
drop function public.voces_fallos_prueba();
create function public.voces_fallos_prueba(lugar text default null)
returns table (id integer, codigo text, nombre text, cantidad bigint)
language sql
stable
set search_path = ''
as $$
  select v.id, v.codigo, v.nombre, count(*)
  from public.fallos_prueba_voces x
  join public.fallos_prueba f on f.id = x.fallo_id
  join public.voces v on v.id = x.voz_id
  where lugar is null or f.jurisdiccion = lugar
  group by v.id, v.codigo, v.nombre order by count(*) desc, v.nombre
$$;
revoke execute on function public.voces_fallos_prueba(text) from public, anon;
grant execute on function public.voces_fallos_prueba(text) to authenticated, service_role;
