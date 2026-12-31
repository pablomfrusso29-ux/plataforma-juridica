-- Prueba de «Importar causas»: cargar, no repetir, deshacer y la seguridad.
-- Correr después de aplicar todas las migraciones. Partes inventadas.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
\set a 'f5000000-0000-0000-0000-00000000000a'
\set b 'f5000000-0000-0000-0000-00000000000b'
\set i1 'f5000000-0000-0000-0000-0000000000a1'
\set i2 'f5000000-0000-0000-0000-0000000000a2'
reset role;
insert into auth.users (id) values (:'a'), (:'b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = :'a';
insert into clientes (id, nombre) values ('f5000000-0000-0000-0000-0000000000c1', 'Cliente que ya estaba');

select importar_causas(:'i1', 'causas.xlsx',
  '[{"clave":"k1","id":"f5000000-0000-0000-0000-0000000000c1"},{"clave":"k2","id":null,"nombre":"Empresa Ejemplo S.A.","tipo":"empresa"}]',
  '[{"cliente":"k1","titulo":"Uno c/ Dos s/ daños","etapa":"tramite","fecha_inicio":"2026-03-10","nota":"Monto: 100",
     "expediente":{"caratula":"Uno c/ Dos s/ daños","numero":"1/2026","tipo":"judicial","jurisdiccion":"tdf","rol_cliente":"actora","tipo_proceso":"ordinario","estado":"activo","paso":"Ofrecer prueba"},
     "movimiento":{"fecha":"2026-11-02","titulo":"Último impulso","impulsa":true},
     "vencimiento":{"titulo":"Contestar (importado, sin controlar)","fecha":"2027-02-05"}},
    {"cliente":"k2","titulo":"Empresa c/ Tres s/ ejecutivo","etapa":"tramite","fecha_inicio":null,
     "expediente":{"caratula":"Empresa c/ Tres s/ ejecutivo","tipo":"judicial","jurisdiccion":"tdf","estado":"activo"},"movimiento":null,"vencimiento":null,"nota":null},
    {"cliente":"k2","titulo":"Asesoramiento","etapa":"consulta","fecha_inicio":null,"expediente":null,"movimiento":null,"vencimiento":null,"nota":null}]');
select clientes = 1 and casos = 3 as "anota cuánto cargó" from importaciones where id = :'i1';
select count(*) = 1 as "todo vinculado" from expedientes e join casos k on k.id = e.caso_id join movimientos m on m.expediente_id = e.id
  join vencimientos v on v.expediente_id = e.id join notas n on n.caso_id = k.id
  where k.cliente_id = 'f5000000-0000-0000-0000-0000000000c1' and m.impulsa and v.origen = 'manual' and e.paso_estado = 'analisis';
select fecha_inicio is null as "la fecha que falta queda vacía" from expedientes where caratula = 'Empresa c/ Tres s/ ejecutivo';
select importar_causas(:'i1', 'causas.xlsx', '[]', '[{}]');
select count(*) = 3 as "el mismo pedido no carga dos veces" from casos where importacion_id = :'i1';

\echo '-- debe fallar: una causa mal no deja nada a medias'
select importar_causas(:'i2', 'mal.xlsx', '[{"clave":"z","id":null,"nombre":"A medias","tipo":"persona"}]', '[{"cliente":"z","titulo":"","etapa":"tramite"}]');
select count(*) = 0 as "no quedó nada a medias" from clientes where nombre = 'A medias';
\echo '-- debe fallar: el control interno no se llama desde la app'
select con_trabajo('public.casos', '{}', now());
\echo '-- debe fallar: marcar deshecha sin deshacer'
update importaciones set deshecha_el = now() where id = :'i1';

select count(*) = 0 as "todo queda a nombre de quien importa" from casos where importacion_id = :'i1' and user_id <> :'a';

set request.jwt.claim.sub = :'b';
select count(*) = 0 as "otro abogado no la ve" from importaciones;
\echo '-- debe fallar: deshacer la de otro; cargar en el cliente de otro'
select deshacer_importacion(:'i1');
select importar_causas(:'i2', 'x.xlsx', '[{"clave":"k1","id":"f5000000-0000-0000-0000-0000000000c1"}]', '[{"cliente":"k1","titulo":"Ajeno","etapa":"tramite"}]');

-- Lo que ya se trabajó no se borra: ni con algo nuevo ni con algo cambiado.
set request.jwt.claim.sub = :'a';
insert into movimientos (expediente_id, titulo) select id, 'Escrito nuevo' from expedientes where numero = '1/2026';
select deshacer_importacion(:'i1') = 1 as "queda el que se trabajó";
select count(*) = 1 as "y nada más" from casos where user_id = :'a';
select count(*) = 1 as "el cliente nuevo se fue y el que ya estaba sigue" from clientes where user_id = :'a';
select quedaron = 1 and deshecha_el is not null as "queda anotado" from importaciones where id = :'i1';
\echo '-- debe fallar: deshacer dos veces'
select deshacer_importacion(:'i1');

select importar_causas(:'i2', 'otra.csv', '[{"clave":"k","id":null,"nombre":"Nuevo","tipo":"persona"}]',
  '[{"cliente":"k","titulo":"Vence","etapa":"tramite","vencimiento":{"titulo":"V","fecha":"2027-02-05"}},{"cliente":"k","titulo":"Limpio","etapa":"tramite"}]');
update vencimientos set cumplido = true where titulo = 'V';
select deshacer_importacion(:'i2') = 1 as "un vencimiento marcado también es trabajo";
select count(*) = 1 as "su cliente queda" from clientes where nombre = 'Nuevo';

-- Con la verificación en dos pasos pendiente no se importa ni se deshace.
reset role;
insert into auth.mfa_factors (user_id, status) values (:'b', 'verified');
set role authenticated;
set request.jwt.claim.sub = :'b';
\echo '-- debe fallar: faltan los dos pasos'
select importar_causas('f5000000-0000-0000-0000-0000000000a3', 'x', '[]', '[{}]');
select deshacer_importacion('f5000000-0000-0000-0000-0000000000a3');

reset role;
set role anon;
\echo '-- debe fallar: sin sesión'
select importar_causas(:'i2', 'x', '[]', '[{}]');
select deshacer_importacion(:'i2');
reset role;
delete from auth.users where id in (:'a', :'b');
select count(*) = 0 as "al borrar la cuenta se va todo" from importaciones;
