-- Lectura completa de documentos y respuestas de «Falta saber» sacadas de un documento.
--
--   - consulta_documentos: se lee por tandas de páginas, en varias corridas.
--     paginas guarda el texto de cada una; por_leer, las que no tienen texto
--     propio (escaneadas) y esperan a la IA; sin_leer, las que no se pudieron
--     leer, para avisarlo siempre. texto queda recién con el documento entero.
--   - problema_cargas: además de un texto o un audio, un documento de la consulta.
--   - problema_respuestas.duda: lo que la respuesta no aclara. El análisis la
--     recibe para no dar por hecho lo que nadie dijo.
--
-- Depende de 20270115000000_respuestas_falta_saber.sql.

alter table public.consulta_documentos
  add column paginas text[] not null default '{}',
  add column paginas_total int check (paginas_total > 0),
  add column por_leer int[] not null default '{}',
  add column sin_leer int[] not null default '{}',
  -- Tandas seguidas sin avanzar: pasado el límite, lo que falta queda en sin_leer.
  add column intentos int not null default 0;

alter table public.problema_cargas
  add column documento_id uuid references public.consulta_documentos (id) on delete cascade,
  drop constraint problema_cargas_check,
  drop constraint problema_cargas_origen_check,
  add constraint problema_cargas_origen_check check (origen in ('cliente', 'documento', 'organismo', 'otra_persona')),
  add constraint problema_cargas_material_check check (num_nonnulls(texto, entrevista_id, documento_id) = 1),
  add constraint problema_cargas_documento_check check ((origen = 'documento') = (documento_id is not null));

create index problema_cargas_documento_idx on public.problema_cargas (documento_id);

grant insert (documento_id) on public.problema_cargas to authenticated;

-- El documento tiene que ser de la misma consulta que el problema.
drop policy "cargas del estudio" on public.problema_cargas;
create policy "cargas del estudio" on public.problema_cargas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id in (select public.mis_colegas())
    and public.es_mi_problema(problema_id)
    and (entrevista_id is null or exists (select 1 from public.entrevistas e where e.id = entrevista_id))
    and (
      documento_id is null
      or exists (
        select 1
        from public.consulta_documentos d
        join public.problemas p on p.consulta_id = d.consulta_id
        where d.id = documento_id and p.id = problema_id
      )
    )
  );

alter table public.problema_respuestas add column duda text check (length(duda) between 1 and 500);
grant insert (duda), update (duda) on public.problema_respuestas to authenticated;

create or replace function public.respuesta_cambiada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.respuesta, new.origen, new.sin_dato, new.duda) is distinct from (old.respuesta, old.origen, old.sin_dato, old.duda) then
    new.usada_el := null;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;

create or replace function public.guardar_respuestas(p_problema_id uuid, p_respuestas jsonb, p_carga_id uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_carga_id is not null then
    update public.problema_cargas set estado = 'revisada'
    where id = p_carga_id and problema_id = p_problema_id and estado in ('lista', 'error');
    if not found then
      raise exception 'Estas respuestas ya se revisaron.';
    end if;
  end if;
  insert into public.problema_respuestas as r (problema_id, pregunta, respuesta, origen, sin_dato, pasaje, ubicacion, duda)
  select p_problema_id, x.pregunta, btrim(coalesce(x.respuesta, '')), x.origen, coalesce(x.sin_dato, false), x.pasaje, x.ubicacion,
         nullif(btrim(x.duda), '')
  from jsonb_to_recordset(p_respuestas)
    as x (pregunta text, respuesta text, origen text, sin_dato boolean, pasaje text, ubicacion text, duda text)
  on conflict (problema_id, pregunta) do update
    set respuesta = excluded.respuesta, origen = excluded.origen, sin_dato = excluded.sin_dato,
        pasaje = excluded.pasaje, ubicacion = excluded.ubicacion, duda = excluded.duda;
end;
$$;
