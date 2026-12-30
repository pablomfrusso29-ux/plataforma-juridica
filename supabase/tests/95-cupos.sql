-- Prueba de cupos de IA. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('e0000000-0000-0000-0000-00000000000e'), ('f0000000-0000-0000-0000-00000000000f') on conflict do nothing;

set role service_role;
insert into uso_ia (user_id, tipo) select 'e0000000-0000-0000-0000-00000000000e', 'analisis' from generate_series(1, 3);
insert into uso_ia (user_id, tipo) values ('e0000000-0000-0000-0000-00000000000e', 'fuentes');
insert into uso_ia (user_id, tipo, cantidad) values ('e0000000-0000-0000-0000-00000000000e', 'audio', 45.5);
-- Uso del mes pasado: no cuenta.
insert into uso_ia (user_id, tipo, created_at) values ('e0000000-0000-0000-0000-00000000000e', 'cedula', now() - interval '40 days');
select grupo, usado, limite, queda from cupo_de('e0000000-0000-0000-0000-00000000000e') order by grupo;
-- esperado: analisis 4/5 queda 1; audio 45.5/60 queda 14.5; cedula 0/10 queda 10

insert into planes_usuario (user_id, plan) values ('e0000000-0000-0000-0000-00000000000e', 'pago');
select count(*) = 3 and bool_and(limite is not null) as "el plan pago también tiene tope" from cupo_de('e0000000-0000-0000-0000-00000000000e');

set role authenticated;
set request.jwt.claim.sub = 'f0000000-0000-0000-0000-00000000000f';
select count(*) = 0 as "F no ve el uso de E" from uso_ia;
select queda = 5 as "F tiene 5 análisis" from mi_cupo() where grupo = 'analisis';
-- deben fallar:
insert into uso_ia (user_id, tipo) values ('f0000000-0000-0000-0000-00000000000f', 'cedula');
insert into planes_usuario (user_id, plan) values ('f0000000-0000-0000-0000-00000000000f', 'pago');
select * from cupo_de('e0000000-0000-0000-0000-00000000000e');
reset role;
