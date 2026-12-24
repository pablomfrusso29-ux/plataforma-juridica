-- Prueba de 20270107000000_normas_tdf.sql. Se corre después de esa migración.
begin;

insert into public.biblioteca_normas (id, tipo, titulo, orden, url) values
  ('prueba-ley', 'Ley', 'Ley provincial N.º 9991 — Aprobación del pacto de prueba', 9991, 'https://ejemplo.gob.ar/9991');
insert into public.biblioteca_articulos (id, norma_id, orden, numero, texto_vigente) values
  ('prueba-ley-001', 'prueba-ley', 1, '1', 'Texto con la palabra ornitorrinco.');
insert into public.normas_catalogo (saij_id, numero, tipo, titulo, estado, url, norma_id) values
  ('PRUEBA1', 9991, 'Ley', 'Vigente de prueba', 'Vigente, de alcance general', 'https://ejemplo.gob.ar/1', 'prueba-ley'),
  ('PRUEBA2', 9991, 'Ley', 'Territorial del mismo número', 'Derogada', 'https://ejemplo.gob.ar/2', null);

set local role authenticated;
do $$
begin
  if (select count(*) from public.normas_catalogo where numero = 9991) <> 2 then
    raise exception 'el catálogo tiene que admitir números repetidos y leerse con sesión';
  end if;
  if (select fuente_id from public.buscar_biblioteca('ornitorrinco')) is distinct from 'prueba-ley-001' then
    raise exception 'la búsqueda no encontró el artículo';
  end if;
  if (select jerarquia from public.buscar_biblioteca('ornitorrinco')) <> 4 then
    raise exception 'una ley que nombra un pacto tiene jerarquía de ley';
  end if;
end $$;

-- debe fallar: la app no escribe en el catálogo
insert into public.normas_catalogo (saij_id, tipo, titulo, estado, url) values ('X', 'Ley', 'x', 'x', 'https://x');
rollback;
