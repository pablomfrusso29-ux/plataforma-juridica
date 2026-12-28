-- Prueba de la copia de la sentencia. Correr después de aplicar todas las migraciones.
-- Cada consulta tiene que dar «t».
\set ON_ERROR_STOP 0
reset role;
insert into biblioteca_referencias (categoria, titulo, copia_ruta) values ('Jurisprudencia Local', 'Fallo de prueba zk', 'scba-1.pdf');
-- debe fallar: una ruta que no es de un PDF del depósito
update biblioteca_referencias set copia_ruta = '../otro/x.pdf' where titulo = 'Fallo de prueba zk';

set role authenticated;
set request.jwt.claim.sub = 'fb000000-0000-0000-0000-0000000000fb';
select copia_ruta = 'scba-1.pdf' as "la ficha sabe que hay copia" from biblioteca_referencias where titulo = 'Fallo de prueba zk';
-- debe fallar: la app no la cambia
update biblioteca_referencias set copia_ruta = null where titulo = 'Fallo de prueba zk';

reset role;
delete from biblioteca_referencias where titulo = 'Fallo de prueba zk';
