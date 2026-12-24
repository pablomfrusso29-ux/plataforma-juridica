-- Etapas según el tipo de caso.
--
-- El caso puede tener un tipo (sumario, juicio, reclamo de pago…) y, dentro de
-- ese tipo, el paso en el que está. Es una guía del abogado: no fija plazos ni
-- sale de una norma, y se puede avanzar, volver o saltear pasos.
--
-- `etapa` sigue siendo la etapa general (consulta, negociación, trámite,
-- cerrado): la app la acompaña con el paso elegido, así que las listas y el
-- cierre del caso no cambian. Los casos ya cargados quedan sin tipo, como están.

alter table public.casos
  add column tipo text,
  -- El paso actual. Su lista está en la app (src/lib/etapas.ts), para poder corregirla sin tocar la base.
  add column paso text,
  -- Los pasos ya recorridos: los anteriores que no figuran se muestran como salteados.
  add column pasos_hechos text[] not null default '{}',
  add constraint caso_tipo_valido
    check (tipo in ('consulta', 'reclamo_pago', 'sumario', 'mixto', 'juicio')),
  -- Con tipo hay paso, y sin tipo no.
  add constraint caso_tipo_con_paso check ((tipo is null) = (paso is null)),
  add constraint caso_paso_escrito check (length(trim(paso)) > 0);
