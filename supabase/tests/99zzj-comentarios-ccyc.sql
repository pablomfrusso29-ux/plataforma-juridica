-- Prueba de los comentarios del Código. Correr después de aplicar todas las migraciones.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
set role service_role;
insert into ccyc_comentarios (tomo, articulos, autor, paginas) values (2, '{658,659,660}', 'Autora de prueba', '[{"pdf":531,"pagina":508,"texto":"Texto de prueba"}]');
select count(*) = 1 as "lo encuentra por un artículo" from ccyc_comentarios where articulos && '{659}';
reset role;
set role authenticated;
\echo '-- debe fallar: el texto no sale del servidor'
select * from ccyc_comentarios;
\echo '-- debe fallar: nadie se anota solo'
insert into ccyc_comentarios_lectores (user_id) values (gen_random_uuid());
reset role;
