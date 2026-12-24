-- Prueba de las fichas de fallos. Correr después de 99e. Los fallos son
-- inventados. Las consultas tienen que dar «t»; las marcadas «debe fallar»
-- tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
set role service_role;
insert into fallo_fichas (fallo_id, resultado, resultado_texto, resultado_pagina, por_que, hechos, doctrina) values
 ('juris-1', 'particular', 'Se anuló la cesantía.', 3, 'Faltó el sumario previo.',
  '[{"hecho": "Era de planta permanente.", "pagina": 2, "pasaje": "un agente de planta permanente exige sumario previo"}]',
  '[{"regla": "Hace falta sumario.", "lado": "particular", "decisiva": true, "pagina": 2, "pasaje": "exige sumario previo, aun ante inasistencias reiteradas", "origen": "mayoria", "de_quien": ""}]');
select estado = 'no_revisada' as "nace sin revisar" from fallo_fichas where fallo_id = 'juris-1';
-- debe fallar: el pasaje no está en esa página
update fallo_fichas set doctrina = '[{"regla": "x", "pagina": 3, "pasaje": "exige sumario previo, aun ante inasistencias"}]' where fallo_id = 'juris-1';
-- debe fallar: un hecho sin pasaje
update fallo_fichas set hechos = '[{"hecho": "x", "pagina": 2}]' where fallo_id = 'juris-1';
-- debe fallar: revisada sin fecha
update fallo_fichas set estado = 'revisada' where fallo_id = 'juris-1';
-- debe fallar: la página del resultado no existe
update fallo_fichas set resultado_pagina = 9 where fallo_id = 'juris-1';
-- debe fallar: el tope no puede pasar de US$15
insert into fallo_ordenes (accion, tope_usd) values ('extraer', 16);
reset role;
set role authenticated;
-- debe fallar: los usuarios no leen fichas ni órdenes
select * from fallo_fichas;
select * from fallo_ordenes;
select * from fallo_lecturas;
reset role;
