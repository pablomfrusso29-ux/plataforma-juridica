-- La ficha fija de cada fallo (decisión de Pablo del 24/12/2026): la IA lee una
-- sola vez el fallo completo y guarda qué pasó, quién ganó y por qué. Todos los
-- análisis parten de lo mismo. Nace como «no_revisada» y la revisa un abogado.

create table public.fallo_fichas (
  fallo_id text primary key references public.fallos (id) on delete cascade,
  -- Quién ganó al final, no a quién ayuda la doctrina.
  resultado text not null check (resultado in ('particular', 'administracion', 'parcial', 'otro')),
  resultado_texto text not null,
  resultado_pagina integer,
  por_que text not null,
  instancia_revisada text,
  -- [{ hecho, pagina, pasaje }]: lo que permite distinguirlo de otro caso.
  hechos jsonb not null default '[]' check (jsonb_typeof(hechos) = 'array'),
  -- [{ regla, lado, decisiva, pagina, pasaje, origen, de_quien }]. origen: mayoria,
  -- voto_concurrente (lo sostienen algunos jueces, no la mayoría), disidencia,
  -- cita_de_otro_fallo o alegato_de_parte. Un alegato no se cita nunca.
  doctrina jsonb not null default '[]' check (jsonb_typeof(doctrina) = 'array'),
  -- [{ cita, tribunal, uso, pagina }]. uso: sigue, distingue, se_aparta o menciona.
  precedentes jsonb not null default '[]' check (jsonb_typeof(precedentes) = 'array'),
  -- [{ campo, problema, correccion, aplicada }]: lo que objetó el segundo control.
  dudas jsonb not null default '[]' check (jsonb_typeof(dudas) = 'array'),
  modelo text,
  estado text not null default 'no_revisada' check (estado in ('no_revisada', 'revisada')),
  revisada_por uuid references auth.users (id) on delete set null,
  revisada_el timestamptz,
  created_at timestamptz not null default now(),
  foreign key (fallo_id, resultado_pagina) references public.fallo_paginas (fallo_id, pagina),
  check (estado <> 'revisada' or revisada_el is not null)
);

-- Un pasaje que no esté copiado de la página que dice no entra en la ficha.
create function public.controlar_ficha()
returns trigger language plpgsql set search_path = '' as $$
declare
  item jsonb;
begin
  for item in select jsonb_array_elements(new.hechos || new.doctrina) loop
    if length(btrim(coalesce(item ->> 'pasaje', ''))) < 12 or not exists (
      select 1 from public.fallo_paginas p
      where p.fallo_id = new.fallo_id and p.pagina = (item ->> 'pagina')::integer
        and position(public.plegar_pasaje(item ->> 'pasaje') in public.plegar_pasaje(p.texto)) > 0
    ) then
      raise exception 'El pasaje no está copiado literalmente de la página % del fallo %', item ->> 'pagina', new.fallo_id;
    end if;
  end loop;
  return new;
end $$;

create trigger controlar_ficha before insert or update on public.fallo_fichas
  for each row execute function public.controlar_ficha();

-- Órdenes de lectura con IA. La función «leer-fallos» no hace nada sin una orden
-- pendiente y vigente: su id funciona como clave de un solo uso.
create table public.fallo_ordenes (
  id uuid primary key default gen_random_uuid(),
  accion text not null check (accion in ('extraer', 'controlar', 'recoger')),
  fallos text[] not null default '{}',
  lote text,
  tope_usd numeric not null default 15 check (tope_usd > 0 and tope_usd <= 15),
  vence_el timestamptz not null default now() + interval '15 minutes',
  tomada_el timestamptz,
  resultado jsonb,
  created_at timestamptz not null default now()
);

-- Lo que contestó la IA, tal cual, con su costo.
create table public.fallo_lecturas (
  id bigint generated always as identity primary key,
  lote text not null,
  fallo_id text not null references public.fallos (id) on delete cascade,
  paso text not null check (paso in ('extraer', 'controlar')),
  estado text not null default 'enviada' check (estado in ('enviada', 'lista', 'error')),
  contenido jsonb,
  error text,
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  -- Al enviar, el máximo posible; al recoger, lo que costó.
  costo_usd numeric not null,
  created_at timestamptz not null default now(),
  unique (lote, fallo_id)
);

create index fallo_lecturas_fallo_idx on public.fallo_lecturas (fallo_id, paso);

alter table public.fallo_fichas enable row level security;
alter table public.fallo_ordenes enable row level security;
alter table public.fallo_lecturas enable row level security;

revoke all on public.fallo_fichas, public.fallo_ordenes, public.fallo_lecturas from anon, authenticated;
grant select, insert, update, delete on public.fallo_fichas, public.fallo_ordenes, public.fallo_lecturas to service_role;
