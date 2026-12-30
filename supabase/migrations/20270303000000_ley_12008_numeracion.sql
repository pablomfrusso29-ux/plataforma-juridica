-- Ley 12.008 de Buenos Aires (Código Contencioso Administrativo): SAIJ publica
-- los artículos 17 a 76 con el texto corrido un número. El epígrafe es el
-- correcto, pero debajo figura el texto del artículo siguiente: el plazo de 90
-- días para demandar es el artículo 18 y aparece como 17. El propio texto lo
-- dice («ex artículo 18 renumerado por Ley 13.101»).
--
-- Se cotejó el 30/12/2026 con el texto actualizado oficial, que conserva la
-- numeración: https://normas.gba.gob.ar/documentos/bqjMwcn6.html
--
-- Cada texto vuelve al número que le corresponde. Quedan aparte:
--   17     derogado por la Ley 13.101.
--   42     y 75: SAIJ no trae el texto; se avisa y se enlaza el oficial.
--   74     va el texto de la Ley 13.325; SAIJ traía además el anterior.
--   76 bis fila nueva (SAIJ lo numeraba 76).
--
-- Para deshacer: volver a cargar las filas de respaldo.ley_pba_12008, borrar
-- 'ley-pba-12008-076-bis' y restar 1 al orden de los artículos 77 a 86.

begin;

create schema if not exists respaldo;
revoke all on schema respaldo from public, anon, authenticated;

create table if not exists respaldo.ley_pba_12008 as
  select id, norma_id, orden, numero, epigrafe, ubicacion, texto_vigente, texto_original, derogado, vigente_segun, url
  from public.biblioteca_articulos where norma_id = 'ley-pba-12008';
alter table respaldo.ley_pba_12008 enable row level security;

do $$
declare
  oficial constant text := 'https://normas.gba.gob.ar/documentos/bqjMwcn6.html';
  cotejo constant text := 'Texto actualizado en normas.gba.gob.ar, consultado el 30/12/2026';
  capitulo constant text := 'TITULO II DE LOS PROCESOS ADMINISTRATIVOS ESPECIALES · ';
  movidos integer;
begin
  -- Sin la ley cargada, o ya corregida, no hay nada que hacer.
  if not exists (select 1 from public.biblioteca_articulos where id = 'ley-pba-12008-017' and texto_vigente like '(ex artículo 18 %') then
    return;
  end if;

  create temp table mudanza on commit drop as
    select substring(texto_vigente from '^\(ex artículo (\d+(?: bis)?) renumerado por Ley 13\.101\)') as numero,
           regexp_replace(texto_vigente, '^\(ex artículo [^)]*\)\.\s*', '') as texto,
           vigente_segun, ubicacion
    from public.biblioteca_articulos
    where norma_id = 'ley-pba-12008' and texto_vigente like '(ex artículo %';
  -- El 42 no trae texto y el 74 es la versión anterior a la Ley 13.325.
  delete from mudanza where numero in ('42', '74');

  update public.biblioteca_articulos set orden = orden + 1 where norma_id = 'ley-pba-12008' and orden >= 78;
  insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, ubicacion, texto_vigente, vigente_segun, url)
    select 'ley-pba-12008-076-bis', norma_id, 78, '76 bis', null, ubicacion, texto_vigente, vigente_segun, url
    from public.biblioteca_articulos where id = 'ley-pba-12008-076';

  update public.biblioteca_articulos a
  set texto_vigente = m.texto, vigente_segun = m.vigente_segun || '. Numeración cotejada con normas.gba.gob.ar el 30/12/2026'
  from mudanza m where a.norma_id = 'ley-pba-12008' and a.numero = m.numero;
  get diagnostics movidos = row_count;
  if movidos <> 57 then
    raise exception 'Ley 12.008: se esperaba mover 57 artículos y fueron %', movidos;
  end if;

  update public.biblioteca_articulos
  set texto_vigente = 'Derogado por la Ley 13.101.', derogado = true, vigente_segun = cotejo, url = oficial
  where id = 'ley-pba-12008-017';

  update public.biblioteca_articulos
  set epigrafe = 'Hechos nuevos',
      texto_vigente = 'La copia de SAIJ que usa la Biblioteca no trae el texto de este artículo: solo anota «vetado por Decreto 1937/99». El texto actualizado oficial lo publica como vigente y sin esa nota. Leelo ahí antes de citarlo.',
      vigente_segun = cotejo, url = oficial
  where id = 'ley-pba-12008-042';

  update public.biblioteca_articulos set epigrafe = 'Reposición. Casos particulares' where id = 'ley-pba-12008-054';

  update public.biblioteca_articulos
  set texto_vigente = btrim(regexp_replace(texto_vigente, '^es artículo 75 [^\n]*\n', ''), E'" \n'),
      vigente_segun = vigente_segun || '. Numeración cotejada con normas.gba.gob.ar el 30/12/2026'
  where id = 'ley-pba-12008-074';

  update public.biblioteca_articulos
  set texto_vigente = 'La copia de SAIJ que usa la Biblioteca no trae el texto de este artículo. Leelo en el texto actualizado oficial antes de citarlo.',
      vigente_segun = cotejo, url = oficial
  where id = 'ley-pba-12008-075';

  update public.biblioteca_articulos
  set epigrafe = 'Supuestos y procedimientos', ubicacion = capitulo || 'CAPITULO IV AMPARO POR MORA'
  where id = 'ley-pba-12008-076';

  update public.biblioteca_normas
  set nota = 'Fuente: SAIJ, en argentina.gob.ar (CC BY 4.0). SAIJ publica los artículos 17 a 76 corridos un número: acá siguen la numeración del texto oficial (normas.gba.gob.ar), cotejada el 30/12/2026. Cotejar con el Boletín Oficial antes de citar.'
  where id = 'ley-pba-12008';
end;
$$;

commit;
