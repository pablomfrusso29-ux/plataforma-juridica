-- Datos del abogado que se completan solos en los escritos, y plantillas sin IA
-- guardadas junto con los proyectos del análisis.

-- Los edita cada uno en Cuenta (política «perfil propio: editar»).
alter table public.perfiles
  add column if not exists domicilio_constituido text,
  add column if not exists domicilio_electronico text;

-- Hasta ahora los proyectos los insertaba solo el servidor. El abogado puede
-- crear uno desde una plantilla: siempre terminado, con su texto y sin modelo
-- de IA (la columna `modelo` no se le habilita).
grant insert (problema_id, tipo, titulo, lado, paso, estado, texto) on public.problema_escritos to authenticated;
create policy "plantillas: solo escritos terminados" on public.problema_escritos
  as restrictive for insert to authenticated
  with check (user_id = (select auth.uid()) and estado = 'listo' and texto is not null);
