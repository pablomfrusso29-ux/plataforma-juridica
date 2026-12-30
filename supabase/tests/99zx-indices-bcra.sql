-- Índices del Banco Central (20270310000000_indices_bcra.sql). Valores inventados.
\set ON_ERROR_STOP 0
\set A '''c2000000-0000-4000-8000-0000000000a1'''
reset role;
begin;
insert into auth.users (id) values (:A);
set local role service_role;
insert into indices_diarios values ('cer', '2026-01-01', 10), ('cer', '2026-01-02', 11), ('pasiva55', '2026-01-01', 20);
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
select count(*) = 3 as "da el del día o el último anterior" from indices_en(array['2026-01-02', '2026-01-02', '2025-12-31', '2026-01-01']::date[]) where serie = 'cer' and fecha <= pedida or (serie = 'pasiva55' and pedida = '2026-01-02' and fecha = '2026-01-01');
savepoint s;
insert into indices_diarios values ('cer', '2026-01-03', 12); -- debe fallar: solo escribe el servidor
rollback to s;
select * from indices_revision; -- debe fallar
rollback to s;
reset role;
insert into auth.mfa_factors (user_id, status) values (:A, 'verified');
set local role authenticated;
select count(*) = 0 as "sin el código no se ve" from indices_en(array['2026-01-02']::date[]);
set local role anon;
select * from indices_en(array['2026-01-02']::date[]); -- debe fallar
rollback;
