-- Los fallos los ve toda cuenta nueva (20270302000000_fallos_para_todas_las_cuentas.sql).
\set ON_ERROR_STOP 0
reset role;
reset request.jwt.claims;
insert into auth.users (id) values ('f7000000-0000-0000-0000-0000000000f7');
select count(*) = 0 as "ninguna cuenta con perfil quedó afuera" from perfiles p
  where p.id::text like 'f7%' and (not exists (select 1 from fallos_prueba_lectores l where l.user_id = p.id) or not exists (select 1 from fallos_lectores l where l.user_id = p.id));
insert into fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, pdf_sha256, controlado_el, jurisdiccion) values
  ('todas-1', 'ACTOR SIETE C/ DEMANDADA', 'ACTOR SIETE C/ DEMANDADA', true, 'Tribunal', '2024-01-01', 'Sentencia', 'c', 'https://ejemplo.test/7', true, repeat('e', 64), now(), 'Mendoza') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-0000000000f7';
select leo_los_fallos() as "una cuenta nueva puede leerlos";
select count(*) = 1 as "y los ve" from fallos_prueba where id = 'todas-1';
insert into fallos_prueba_lectores values ('f7000000-0000-0000-0000-0000000000f7'); -- debe fallar
select anotar_lector_de_fallos(); -- debe fallar
reset role;
set role anon;
select count(*) from fallos_prueba; -- debe fallar: sin cuenta no se ven
reset role;
delete from fallos_prueba where id = 'todas-1';
delete from auth.users where id = 'f7000000-0000-0000-0000-0000000000f7';
select count(*) = 0 as "al borrar la cuenta se va el permiso" from fallos_prueba_lectores where user_id = 'f7000000-0000-0000-0000-0000000000f7';
