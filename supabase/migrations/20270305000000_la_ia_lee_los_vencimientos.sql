-- El análisis y los escritos leen el vencimiento que la app ya calculó, con
-- feria y feriados. Sin este permiso la función no lo ve y la IA cuenta los
-- días por su lado. Solo lectura, y solo las columnas que usa.
grant select (caso_id, titulo, fecha, norma, origen, plazo_dias, cumplido) on public.vencimientos to service_role;
