-- Familia, primera tanda: Ley 13.944 y voces de las normas de alimentos y mediación.
-- Todas las voces entran como «sugerida»: las valida una persona en la app.

begin;

-- Ley 13.944, texto actualizado de argentina.gob.ar (Ministerio de Justicia), leído el 25/12/2026.
insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, promulgacion, publicacion, nota, url, orden)
values ('ley-nac-13944', 'Ley', 'Ley 13.944 — Incumplimiento de los deberes de asistencia familiar', 'Nacional', '15/09/1950', null, '03/11/1950',
  'Texto actualizado del sitio oficial argentina.gob.ar. Es ley penal y rige en todo el país. Los montos de la multa del art. 1 son los que fijó la Ley 24.286 (B.O. 29/12/1993).',
  'https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion', 26)
on conflict (id) do update set tipo = excluded.tipo, titulo = excluded.titulo, ambito = excluded.ambito, sancion = excluded.sancion,
  publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url, orden = excluded.orden;

insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, texto_vigente, derogado, vigente_segun)
values
  ('ley-nac-13944-001', 'ley-nac-13944', 1, '1', 'Padres que no prestan los medios de subsistencia', 'Se impondrá prisión de un mes a dos años o multa de setecientos cincuenta pesos a veinticinco mil pesos a los padres que, aun sin mediar sentencia civil, se substrajeren a prestar los medios indispensables para la subsistencia a su hijo menor de dieciocho años, o de más si estuviere impedido.', false, 'argentina.gob.ar, consultado el 25/12/2026. Montos de la multa sustituidos por el art. 1, punto 11, de la Ley 24.286 (B.O. 29/12/1993).'),
  ('ley-nac-13944-002', 'ley-nac-13944', 2, '2', 'Otros obligados', E'En las mismas penas del artículo anterior incurrirán, en caso de substraerse a prestar los medios indispensables para la subsistencia, aun sin mediar sentencia civil:\na) El hijo, con respecto a los padres impedidos;\nb) El adoptante, con respecto al adoptado menor de dieciocho años, o de más si estuviere impedido; y el adoptado con respecto al adoptante impedido;\nc) El tutor, guardador o curador, con respecto al menor de dieciocho años o de más si estuviere impedido, o al incapaz, que se hallaren bajo su tutela, guarda o curatela;\nd) El cónyuge, con respecto al otro no separado legalmente por su culpa.', false, 'argentina.gob.ar, consultado el 25/12/2026. En el inc. c) el sitio dice «tuto», por «tutor».'),
  ('ley-nac-13944-002-bis', 'ley-nac-13944', 3, '2 bis', 'Insolvencia alimentaria fraudulenta', 'Será reprimido con la pena de uno a seis años de prisión, el que con la finalidad de eludir el cumplimiento de sus obligaciones alimentarias, maliciosamente destruyere, inutilizare, dañare, ocultare, o hiciere desaparecer bienes de su patrimonio o fraudulentamente disminuyere su valor, y de esta manera frustrare, en todo o en parte el cumplimiento de dichas obligaciones.', false, 'argentina.gob.ar, consultado el 25/12/2026. Artículo incorporado por el art. 1 de la Ley 24.029 (B.O. 18/12/1991).'),
  ('ley-nac-13944-003', 'ley-nac-13944', 4, '3', 'Existencia de otros obligados', 'La responsabilidad de cada una de las personas mencionadas en los dos artículos anteriores no quedará excluida por la circunstancia de existir otras también obligadas a prestar los medios indispensables para la subsistencia.', false, 'argentina.gob.ar, consultado el 25/12/2026'),
  ('ley-nac-13944-004', 'ley-nac-13944', 5, '4', 'Acción privada cuando la víctima es el cónyuge', 'Agrégase al artículo 73 del Código Penal el siguiente inciso: “5º: incumplimiento de los deberes de asistencia familiar, cuando la víctima fuere el cónyuge”.', false, 'argentina.gob.ar, consultado el 25/12/2026'),
  ('ley-nac-13944-005', 'ley-nac-13944', 6, '5', 'Incorporación al Código Penal', 'La presente Ley se tendrá por incorporada al Código Penal.', false, 'argentina.gob.ar, consultado el 25/12/2026'),
  ('ley-nac-13944-006', 'ley-nac-13944', 7, '6', null, 'Comuníquese al Poder Ejecutivo.', false, 'argentina.gob.ar, consultado el 25/12/2026')
on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe,
  texto_vigente = excluded.texto_vigente, derogado = excluded.derogado, vigente_segun = excluded.vigente_segun;

-- Voces por artículo. Los artículos de forma quedan sin voz.
insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado)
select x.tipo, x.prefijo || a, v.id, 'ia', 'sugerida'
from (values
  -- Ley 13.944
  ('articulo', 'ley-nac-13944-', '001 002 002-bis 003 004', 'FAM-020 PEN-018'),
  -- Ley 531, Registro de Deudores Alimentarios Morosos
  ('articulo', 'ley-tdf-531-', '001 002 003 004 005 006 007 008 009 010 011 012', 'FAM-020'),
  ('articulo', 'ley-tdf-531-', '001 003 004 005', 'FAM-018'),
  ('articulo', 'ley-tdf-531-', '005', 'PCI-012'),
  ('articulo', 'ley-tdf-531-', '011', 'FAM-013'),
  -- Ley 804, mediación: cuerpo y reglamento de procedimiento (Anexo III)
  ('articulo', 'ley-tdf-804-', '001 002 003 004 006 007 008 009 010 012 013 015 017 018 019 020 021 022 x3-001 x3-002 x3-003 x3-004 x3-005 x3-006 x3-007 x3-008 x3-009 x3-010 x3-011', 'PCI-007'),
  ('articulo', 'ley-tdf-804-', '004 010 018', 'FAM-029'),
  ('articulo', 'ley-tdf-804-', '018', 'FAM-018 FAM-015 PCI-028'),
  ('articulo', 'ley-tdf-804-', '007 008 x3-008 x3-009', 'PCI-037'),
  ('articulo', 'ley-tdf-804-', '019 x3-006 x3-007', 'PCI-009'),
  ('articulo', 'ley-tdf-804-', '022 x3-003', 'PCI-012'),
  ('articulo', 'ley-tdf-804-', '004 x3-004', 'PCI-006'),
  ('articulo', 'ley-tdf-804-', '017 x3-010', 'PCI-042'),
  -- Ley 147, juicio de alimentos y litisexpensas
  ('articulo', 'ley-tdf-147-', '586 587 588 589 590 591 592 593 594 595 596 597 598 599', 'FAM-018 FAM-028'),
  ('articulo', 'ley-tdf-147-', '586', 'PCI-015 PCI-021'),
  ('articulo', 'ley-tdf-147-', '587', 'PCI-020 PCI-012'),
  ('articulo', 'ley-tdf-147-', '588 592', 'PCI-040'),
  ('articulo', 'ley-tdf-147-', '591', 'PCI-016 PCI-021'),
  ('articulo', 'ley-tdf-147-', '592', 'OBL-010 PCI-007'),
  ('articulo', 'ley-tdf-147-', '595', 'PCI-046'),
  ('articulo', 'ley-tdf-147-', '596', 'FAM-020 PCI-029 PCI-037'),
  -- Código Civil y Comercial
  ('ccyc', '', '537 538 539 541 542 543 545 546 547 548 549 550 551 552 553 554 658 659 660 661 662 663 664 665 666 667 668 670', 'FAM-018'),
  ('ccyc', '', '543 716', 'FAM-028'),
  ('ccyc', '', '547', 'PCI-046'),
  ('ccyc', '', '551 552 553 670', 'FAM-020'),
  ('ccyc', '', '658 659 661', 'FAM-014'),
  ('ccyc', '', '663', 'FAM-019'),
  ('ccyc', '', '664', 'FAM-009'),
  ('ccyc', '', '716', 'PCI-001 FAM-024')
) x(tipo, prefijo, articulos, codigos)
cross join unnest(string_to_array(x.articulos, ' ')) a
cross join unnest(string_to_array(x.codigos, ' ')) c
join public.voces v on v.codigo = c
on conflict do nothing;

commit;
