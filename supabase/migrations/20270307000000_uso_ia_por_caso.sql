-- A qué caso pertenece cada uso de la IA, para saber cuánto cuesta cada uno.
--
-- Hasta ahora uso_ia guardaba el usuario y la hora, y el costo de un caso había
-- que adivinarlo por el horario. Lo anterior queda sin caso. Las cédulas se leen
-- antes de elegir el expediente, así que tampoco lo llevan.
-- Si se borra el caso, el uso queda: cuenta para el cupo del mes.

alter table public.uso_ia
  add column consulta_id uuid references public.consultas (id) on delete set null,
  add column problema_id uuid references public.problemas (id) on delete set null;

create index uso_ia_consulta_idx on public.uso_ia (consulta_id, created_at);
create index uso_ia_problema_idx on public.uso_ia (problema_id);

-- El servidor manda el problema o la consulta, lo que tenga a mano; la consulta
-- del problema se completa sola.
create or replace function public.completar_caso_del_uso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.consulta_id is null and new.problema_id is not null then
    select p.consulta_id into new.consulta_id from public.problemas p where p.id = new.problema_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.completar_caso_del_uso() from public, anon, authenticated;

create trigger uso_ia_completar_caso before insert on public.uso_ia
  for each row execute function public.completar_caso_del_uso();
