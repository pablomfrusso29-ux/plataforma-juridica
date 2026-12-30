-- El uso de la IA guarda a qué caso pertenece (20270307000000_uso_ia_por_caso.sql).
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('b1000000-0000-0000-0000-0000000000b1');
insert into clientes (id, user_id, nombre) values ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-0000000000b1', 'Demandada de prueba');
insert into consultas (id, user_id, cliente_id, titulo) values ('b2000000-0000-0000-0000-0000000000b2', 'b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-0000000000b1', 'Consulta de la demandada');
insert into problemas (id, user_id, consulta_id, titulo) values ('b3000000-0000-0000-0000-0000000000b3', 'b1000000-0000-0000-0000-0000000000b1', 'b2000000-0000-0000-0000-0000000000b2', 'Problema de prueba');
set role service_role;
insert into uso_ia (user_id, tipo, problema_id) values ('b1000000-0000-0000-0000-0000000000b1', 'fuentes', 'b3000000-0000-0000-0000-0000000000b3');
insert into uso_ia (user_id, tipo, consulta_id) values ('b1000000-0000-0000-0000-0000000000b1', 'analisis', 'b2000000-0000-0000-0000-0000000000b2');
insert into uso_ia (user_id, tipo) values ('b1000000-0000-0000-0000-0000000000b1', 'cedula');
select count(*) = 2 as "el problema completa su consulta" from uso_ia where consulta_id = 'b2000000-0000-0000-0000-0000000000b2';
select count(*) = 1 as "la cédula va sin caso" from uso_ia where user_id = 'b1000000-0000-0000-0000-0000000000b1' and consulta_id is null;
reset role;
delete from consultas where id = 'b2000000-0000-0000-0000-0000000000b2';
select count(*) = 3 and count(consulta_id) = 0 and count(problema_id) = 0 as "se borra el caso y el uso queda" from uso_ia where user_id = 'b1000000-0000-0000-0000-0000000000b1';
