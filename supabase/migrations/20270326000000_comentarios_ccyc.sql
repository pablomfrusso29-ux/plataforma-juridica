-- El texto del Código Civil y Comercial comentado (Infojus, 2.ª ed., 2022), para
-- que el análisis lea el comentario y cite su pasaje. Lo arma
-- scripts/comentarios-ccyc.py desde los PDF de public/codigo-comentado.
--
-- La edición se puede reproducir «citando la fuente», con «distribución
-- gratuita» y «prohibida su venta». Hasta aclarar qué alcance tiene eso en una app
-- paga, solo lo usan las cuentas anotadas en ccyc_comentarios_lectores.
create table public.ccyc_comentarios (
  id integer generated always as identity primary key,
  tomo smallint not null check (tomo between 1 and 5),
  -- Algunos comentarios son conjuntos: {658,659,660}. También hay «700 bis».
  articulos text[] not null unique check (cardinality(articulos) > 0),
  autor text not null,
  actualizado text,
  -- [{ "pdf": 531, "pagina": 508, "texto": "…" }]: la página del PDF y la impresa.
  paginas jsonb not null check (jsonb_typeof(paginas) = 'array')
);
create index ccyc_comentarios_articulos on public.ccyc_comentarios using gin (articulos);

create table public.ccyc_comentarios_lectores (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Sin políticas: los lee solo el servidor.
alter table public.ccyc_comentarios enable row level security;
alter table public.ccyc_comentarios_lectores enable row level security;
revoke all on public.ccyc_comentarios, public.ccyc_comentarios_lectores from anon, authenticated;
