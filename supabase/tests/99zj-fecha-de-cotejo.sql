-- Prueba de la fecha de cotejo de las fuentes guardadas. Correr después de
-- aplicar 20270216000000_fecha_de_cotejo.sql.
\set ON_ERROR_STOP 0

insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into fuentes (tipo, titulo, url) values ('norma', 'Ley de prueba', 'https://example.org/ley-de-prueba');
\echo '-- sin cotejar no hay fecha (t)'
select verificada_el is null from fuentes where url = 'https://example.org/ley-de-prueba';

\echo '-- al cotejarla la fecha la pone la base, aunque se mande otra (t)'
update fuentes set verificada = true, verificada_el = '2000-01-01' where url = 'https://example.org/ley-de-prueba';
select verificada_el > now() - interval '1 minute' from fuentes where url = 'https://example.org/ley-de-prueba';

\echo '-- otro cambio no la mueve ni la borra (t)'
update fuentes set titulo = 'Ley de prueba, corregida', verificada_el = null where url = 'https://example.org/ley-de-prueba';
select verificada_el > now() - interval '1 minute' from fuentes where url = 'https://example.org/ley-de-prueba';

\echo '-- al desmarcarla se borra (t)'
update fuentes set verificada = false where url = 'https://example.org/ley-de-prueba';
select verificada_el is null from fuentes where url = 'https://example.org/ley-de-prueba';

delete from fuentes where url = 'https://example.org/ley-de-prueba';
reset role;
