-- Prueba de escritos. Correr después de 80-estudios.sql, que deja creados los
-- usuarios A, B y D y el «Caso de A». Acá A arma un estudio nuevo con B; D
-- queda afuera.
\set ON_ERROR_STOP 0
set role authenticated;

set request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select crear_estudio('Estudio de prueba de escritos');
select crear_invitacion('abogado') as cod \gset
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
select unirse_al_estudio(:'cod');

set request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select id as caso_a from casos where titulo = 'Caso de A' limit 1 \gset
insert into escritos (caso_id, modelo, titulo, sumilla, cuerpo)
values (:'caso_a', 'reposicion', 'Reposición', 'INTERPONE RECURSO DE REPOSICIÓN.', 'Texto') returning id as esc_a \gset

-- Colegas del estudio: ven y editan.
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
select count(*) = 1 as "B ve el escrito de A" from escritos where id = :'esc_a';
update escritos set cuerpo = 'Corregido por B' where id = :'esc_a' returning 'B edita' as ok;

-- Ajeno: no ve ni puede cargar en el caso de A.
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
select count(*) = 0 as "D no ve el escrito" from escritos where id = :'esc_a';
-- debe fallar:
insert into escritos (caso_id, modelo, titulo) values (:'caso_a', 'reposicion', 'Intruso');
update escritos set cuerpo = 'x' where id = :'esc_a' returning 'NO DEBERÍA' as mal;
reset role;
