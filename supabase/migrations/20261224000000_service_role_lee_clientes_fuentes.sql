-- La función analizar-consulta corre con la clave de servicio y lee el tipo
-- de cliente (persona o empresa) y la biblioteca del abogado. Sin estos
-- permisos el análisis falla con «permission denied for table clientes».
-- (Ya aplicada en producción el 20/12/2026.)
--
-- Revisado: las funciones del servidor solo leen o escriben consultas,
-- problemas y entrevistas (que ya tienen sus permisos), y leen clientes y
-- fuentes. Los disparadores que anotan el tiempo corren con permisos del
-- dueño, así que no necesitan más.

grant select on public.clientes to service_role;
grant select on public.fuentes to service_role;
