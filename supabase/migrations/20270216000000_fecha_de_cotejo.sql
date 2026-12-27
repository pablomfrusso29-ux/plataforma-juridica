-- Cuándo se cotejó con el original una fuente de la biblioteca personal, para
-- mostrarlo en la ficha. La fecha la pone la base, como en problema_fuentes.
-- Las que ya estaban cotejadas quedan sin fecha, porque no se guardó.

begin;

alter table public.fuentes add column if not exists verificada_el timestamptz;

create or replace function public.fechar_cotejo_de_fuente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.verificada then
    new.verificada_el := null;
  elsif tg_op = 'INSERT' or not old.verificada then
    new.verificada_el := now();
  else
    new.verificada_el := old.verificada_el;
  end if;
  return new;
end;
$$;

drop trigger if exists fuentes_fechar_cotejo on public.fuentes;
create trigger fuentes_fechar_cotejo
  before insert or update on public.fuentes
  for each row execute function public.fechar_cotejo_de_fuente();

commit;
