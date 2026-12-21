-- Prueba de estudios con varios abogados. Correr después de aplicar todas las
-- migraciones (hasta 20261228000000_estudios.sql) sobre una base nueva.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

reset role;
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-00000000000a'),  -- titular
  ('b0000000-0000-0000-0000-00000000000b'),  -- abogada invitada
  ('c0000000-0000-0000-0000-00000000000c'),  -- secretaría invitada
  ('d0000000-0000-0000-0000-00000000000d')   -- abogado de otro estudio
on conflict do nothing;
insert into perfiles (id, nombre) values
  ('a0000000-0000-0000-0000-00000000000a', 'Titular'),
  ('b0000000-0000-0000-0000-00000000000b', 'Abogada'),
  ('c0000000-0000-0000-0000-00000000000c', 'Secretaría'),
  ('d0000000-0000-0000-0000-00000000000d', 'Ajeno')
on conflict do nothing;
-- En Supabase el rol authenticated ya tiene estos permisos sobre storage.objects.
grant select, insert, delete on storage.objects to authenticated;

set role authenticated;

-- Antes de armar el estudio, B carga un cliente propio.
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
insert into clientes (tipo, nombre) values ('persona', 'Cliente previo de B') returning id as cli_b \gset

set request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
insert into clientes (tipo, nombre) values ('persona', 'Cliente de A') returning id as cli_a \gset
insert into casos (cliente_id, titulo) values (:'cli_a', 'Caso de A') returning id as caso_a \gset
insert into acuerdos_honorarios (cliente_id, modalidad, monto) values (:'cli_a', 'consulta', 1000) returning id as acu_a \gset
\echo '-- sin estudio: A ve solo lo suyo (1 cliente)'
select count(*) as clientes_que_ve_a from clientes;

\echo '-- ok: A crea el estudio y dos invitaciones'
select crear_estudio('Estudio de prueba') is not null as creado;
select crear_invitacion('abogado') as cod_abog \gset
select crear_invitacion('secretaria') as cod_secr \gset
\echo '-- debe fallar: invitar como titular'
select crear_invitacion('titular');

set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
\echo '-- debe fallar: B (sin estudio) no puede invitar'
select crear_invitacion('abogado');
\echo '-- ok: B se une con el código'
select unirse_al_estudio(lower(:'cod_abog')) is not null as unida;
\echo '-- debe fallar: el código ya se usó'
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
select unirse_al_estudio(:'cod_abog');

set request.jwt.claim.sub = 'c0000000-0000-0000-0000-00000000000c';
select unirse_al_estudio(:'cod_secr') is not null as unida_secr;

set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
\echo '-- B ve los clientes de A y los suyos (2), el caso de A (1) y el acuerdo de A (1)'
select (select count(*) from clientes) clientes, (select count(*) from casos) casos, (select count(*) from acuerdos_honorarios) acuerdos;
\echo '-- ok: B agrega un vencimiento y una tarea al caso de A'
insert into vencimientos (caso_id, titulo, fecha) values (:'caso_a', 'Contestar traslado', current_date + 5);
insert into tareas (caso_id, titulo) values (:'caso_a', 'Pedir documentación');
\echo '-- B ve los perfiles del estudio (3) y los miembros (3)'
select (select count(*) from perfiles) perfiles, (select count(*) from estudio_miembros) miembros;
\echo '-- B no ve las invitaciones (no es titular): 0'
select count(*) as invitaciones from estudio_invitaciones;

set request.jwt.claim.sub = 'c0000000-0000-0000-0000-00000000000c';
\echo '-- la secretaría ve clientes (2) y el vencimiento (1), pero no el acuerdo de A (0)'
select (select count(*) from clientes) clientes, (select count(*) from vencimientos) venc, (select count(*) from acuerdos_honorarios) acuerdos;
\echo '-- la secretaría no cambia el acuerdo de A (0 filas)'
update acuerdos_honorarios set monto = 1 where id = :'acu_a';
\echo '-- debe fallar: la secretaría quita a alguien'
select quitar_del_estudio('b0000000-0000-0000-0000-00000000000b');

set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
\echo '-- el de otro estudio no ve nada del estudio (0 clientes, 0 miembros, 1 perfil propio)'
select (select count(*) from clientes) clientes, (select count(*) from estudio_miembros) miembros, (select count(*) from perfiles) perfiles;
\echo '-- debe fallar: el ajeno agrega un caso al cliente de A'
insert into casos (cliente_id, titulo) values (:'cli_a', 'intruso');
\echo '-- debe fallar: el ajeno llama a colegas_de'
select * from colegas_de('a0000000-0000-0000-0000-00000000000a');

\echo '-- archivos: B ve la carpeta de A, el ajeno no'
reset role;
insert into storage.objects (bucket_id, name) values ('entrevistas', 'a0000000-0000-0000-0000-00000000000a/x/audio.m4a');
set role authenticated;
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
select count(*) as b_ve_audio from storage.objects;
set request.jwt.claim.sub = 'd0000000-0000-0000-0000-00000000000d';
select count(*) as ajeno_ve_audio from storage.objects;
\echo '-- debe fallar: B sube a la carpeta de A'
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
insert into storage.objects (bucket_id, name) values ('entrevistas', 'a0000000-0000-0000-0000-00000000000a/x/otro.m4a');

\echo '-- ok: el titular quita a B; B vuelve a ver solo lo suyo (1 cliente)'
set request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select quitar_del_estudio('b0000000-0000-0000-0000-00000000000b');
set request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
select count(*) as clientes_de_b from clientes;

\echo '-- ok: se va el titular; la secretaría queda como titular'
set request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select salir_del_estudio();
set request.jwt.claim.sub = 'c0000000-0000-0000-0000-00000000000c';
select mi_rol() as rol_secretaria_ahora;
reset role;
