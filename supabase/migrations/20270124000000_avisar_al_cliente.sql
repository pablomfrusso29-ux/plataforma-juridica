-- «Avisar al cliente»: qué se le avisó en cada caso y por qué medio.
--
-- La app arma el mensaje (src/lib/avisosCliente.ts, sin IA) y lo manda el
-- abogado desde su WhatsApp. Acá queda lo que confirmó que mandó, o que esa vez
-- prefirió no avisar, para no volver a proponerlo.

alter table public.casos
  -- Nulo: todavía no se acordó. Es WhatsApp, salvo en violencia familiar, donde
  -- la app no arma mensajes hasta que el abogado lo elija.
  add column medio_aviso text
    constraint casos_medio_aviso_valido check (medio_aviso in ('whatsapp', 'persona', 'llamada', 'otro')),
  -- El horario para llamar o el otro teléfono.
  add column medio_aviso_detalle text check (length(medio_aviso_detalle) <= 200);

create table public.avisos_cliente (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  caso_id uuid not null references public.casos (id) on delete cascade,
  clase text not null check (clase in ('movimiento', 'delicado', 'sin_novedades', 'respuesta')),
  -- Lo que se avisó: 'm-<movimiento>' o 'p-<escrito>'. Sin clave foránea, para
  -- que el aviso siga anotado si después se borra el movimiento.
  hecho text check (length(hecho) <= 80),
  estado text not null default 'mandado' check (estado in ('mandado', 'omitido')),
  texto text check (length(texto) between 1 and 8000),
  created_at timestamptz not null default now(),
  constraint aviso_mandado_con_texto check (estado = 'omitido' or texto is not null)
);

create index avisos_cliente_caso_idx on public.avisos_cliente (caso_id, created_at desc);
create index avisos_cliente_user_idx on public.avisos_cliente (user_id);

alter table public.avisos_cliente enable row level security;

create policy "avisos del estudio" on public.avisos_cliente for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_caso(caso_id));

-- Un aviso no se corrige: se borra y se manda otro.
revoke all on public.avisos_cliente from anon, authenticated;
grant select, insert, delete on public.avisos_cliente to authenticated;
