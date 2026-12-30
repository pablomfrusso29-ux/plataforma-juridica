-- Topes de IA por mes y por caso (20270301000000_topes_ia.sql).
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('a1000000-0000-0000-0000-0000000000a1'), ('a2000000-0000-0000-0000-0000000000a2');
insert into clientes (id, user_id, nombre) values
  ('a1000000-0000-0000-0000-0000000000a1', 'a1000000-0000-0000-0000-0000000000a1', 'Actora de prueba');
insert into consultas (id, user_id, cliente_id, titulo) values ('c1000000-0000-0000-0000-0000000000c1', 'a1000000-0000-0000-0000-0000000000a1', 'a1000000-0000-0000-0000-0000000000a1', 'Consulta de la actora');
update limites_ia set limite = 4 where plan = 'pago' and grupo in ('analisis', 'caso');
insert into planes_usuario (user_id, plan) values ('a1000000-0000-0000-0000-0000000000a1', 'pago');
set role service_role;
select bool_and(limite is not null) as "el plan pago tiene tope" from cupo_de('a1000000-0000-0000-0000-0000000000a1');
select bool_and(pedir_ia('a1000000-0000-0000-0000-0000000000a1', 'analizar', 'analisis', 'c1000000-0000-0000-0000-0000000000c1') is null) as "entran 4" from generate_series(1, 4);
select pedir_ia('a1000000-0000-0000-0000-0000000000a1', 'resumir', null, 'c1000000-0000-0000-0000-0000000000c1') like 'Este caso%' as "el quinto del caso no, ni sin cupo";
select pedir_ia('a1000000-0000-0000-0000-0000000000a1', 'analizar', 'analisis') is null as "otro caso sí";
insert into uso_ia (user_id, tipo) select 'a1000000-0000-0000-0000-0000000000a1', 'analisis' from generate_series(1, 4);
select pedir_ia('a1000000-0000-0000-0000-0000000000a1', 'analizar', 'analisis') like 'Llegaste al tope mensual del plan pago (4 análisis%' as "tope del mes";
select pedir_ia('a2000000-0000-0000-0000-0000000000a2', 'analizar', 'analisis', 'c1000000-0000-0000-0000-0000000000c1') is null as "caso ajeno: no le gasta el tope";
select count(*) = 4 as "siguen 4 en el caso" from pedidos_ia where consulta_id = 'c1000000-0000-0000-0000-0000000000c1';
select count(pedir_ia('a2000000-0000-0000-0000-0000000000a2', 'analizar', 'analisis')) = 1 as "frena los que fallan (5 veces el tope)" from generate_series(1, 25);
reset role;
set role authenticated;
set request.jwt.claim.sub = 'a1000000-0000-0000-0000-0000000000a1';
select mi_plan() = 'pago' as "ve su plan";
-- deben fallar:
select pedir_ia('a2000000-0000-0000-0000-0000000000a2', 'x');
update limites_ia set limite = 999;
insert into pedidos_ia (user_id, accion) values ('a1000000-0000-0000-0000-0000000000a1', 'x');
reset role;
update limites_ia set limite = 60 where plan = 'pago' and grupo in ('analisis', 'caso');
