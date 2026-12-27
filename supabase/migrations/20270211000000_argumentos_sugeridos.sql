-- Título y fundamento propuestos por la IA en la matriz de argumentos.
--
-- La app los completa con lo que el argumento ya tiene (objeción, respuesta y
-- fuentes). «sugeridos» dice cuáles puso la IA y el abogado todavía no revisó:
-- al corregir un texto, la base lo saca sola de la lista.
--
-- Depende de 20270112000000_cotejo_y_argumentos.sql.

alter table public.problema_argumentos
  add column if not exists sugeridos text[] not null default '{}'
    check (sugeridos <@ array['titulo', 'fundamento']);

create or replace function public.revisar_sugeridos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- El servidor cambia el texto y la lista juntos; el abogado, solo el texto.
  if new.sugeridos = old.sugeridos then
    if new.titulo is distinct from old.titulo then
      new.sugeridos := array_remove(new.sugeridos, 'titulo');
    end if;
    if new.fundamento is distinct from old.fundamento then
      new.sugeridos := array_remove(new.sugeridos, 'fundamento');
    end if;
  end if;
  return new;
end;
$$;

create trigger problema_argumentos_revisar_sugeridos
  before update on public.problema_argumentos
  for each row execute function public.revisar_sugeridos();

-- Para «Dejar así»: el abogado los da por buenos sin cambiarlos.
grant update (sugeridos) on public.problema_argumentos to authenticated;
