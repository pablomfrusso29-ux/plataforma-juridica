-- Lote E5-12, Comercial, societario y concursal. Pablo aprobó técnicamente sus voces. La aprobación
-- técnica no es validación jurídica.
-- Crea 9 voces como PROPUESTO y ajusta 7 actuales. No valida, no publica, no cambia
-- lo que ve la app ni toca fuente_voces. Va después de 20270221100000_voces_lote_e5_11.sql.
-- No ejecutar sin la confirmación expresa de Pablo.

create temp table nuevas (voz_id integer primary key, codigo text, nombre text, materia_id integer, materia text, padre_id integer, definicion text, inclusion text, exclusion text, fundamento text) on commit drop;
-- «fundamento» lleva la norma. La justificación está en el Excel del lote.
insert into nuevas values
  (2292,'COM-026','Abuso de posición dominante',11,'Comercial, sociedades y concursos',1269,'Conducta de quien tiene poder suficiente para no depender de la competencia en un mercado y lo usa para limitarla o para impedir que otros compitan, con posible perjuicio para el interés económico general.','Mercado afectado, cuándo hay posición dominante, conductas abusivas, perjuicio, investigación, sanciones, cese y daños.','Ejercicio abusivo de un derecho en general (1028). Acuerdos entre competidores (candidata C-387). Concentración económica (candidata C-386). Posición más fuerte de un proveedor en un contrato de consumo (1070 y 2263). Abuso de autoridad (2236).','Ley 27.442, defensa de la competencia, arts. 1, 3, 5 y 6; Ley 27.442, defensa de la competencia, arts. 55 y 62; Código Civil y Comercial, art. 11'),
  (2293,'COM-027','Asamblea de accionistas',11,'Comercial, sociedades y concursos',1269,'Reunión de los accionistas de una sociedad anónima, convocada y celebrada según la ley, en la que se deciden los asuntos que la ley y el estatuto le reservan.','Asamblea ordinaria y extraordinaria, asuntos de cada una, convocatoria, pedido de los accionistas, convocatoria judicial, orden del día, quórum, mayorías y acta.','Nulidad de sus decisiones (1276). Reunión de socios en otros tipos de sociedad (1275). Asamblea de propietarios (2204) y de una asociación civil (1012). Asamblea de trabajadores (2287). Derecho de receso (candidata C-358).','Ley 19.550, sociedades, arts. 233 a 235; Ley 19.550, sociedades, arts. 236, 237, 243, 244 y 246'),
  (2294,'COM-028','Directorio de la sociedad anónima',11,'Comercial, sociedades y concursos',1269,'Órgano que administra la sociedad anónima, integrado por uno o más directores. Su presidente representa a la sociedad.','Designación, número, duración, suplentes, garantía, domicilio especial, reuniones, quórum, remuneración, renuncia, remoción, comité ejecutivo y representación.','Daños que causan los directores (1277). Gerencia de la sociedad de responsabilidad limitada (1272). Directorio de un organismo público (2004). Administración de la sociedad por acciones simplificada (1273).','Ley 19.550, sociedades, arts. 255 a 258 y 260; Ley 19.550, sociedades, arts. 266, 268 y 269'),
  (2295,'COM-029','Fiscalización privada de sociedades',11,'Comercial, sociedades y concursos',1269,'Control interno de la administración de una sociedad. Según el caso, lo ejercen los síndicos, un consejo de vigilancia o los propios socios.','Cuándo es obligatoria, cuándo se puede prescindir de ella, designación, requisitos, tareas, informes, pedido de explicaciones y control por los socios.','Control del Estado sobre las sociedades, que es otra función. Síndico de un concurso o de una quiebra (candidata C-383). Auditoría contable externa. Control interno de la Administración (materia Derecho administrativo).','Ley 19.550, sociedades, arts. 55 y 158; Ley 19.550, sociedades, arts. 280, 281, 283, 284 y 294'),
  (2296,'COM-030','Cheque de pago diferido',11,'Comercial, sociedades y concursos',1269,'Cheque que se libra para que se pague en una fecha posterior a la de su emisión, indicada en el propio documento.','Datos obligatorios, plazo máximo, registro, aval, presentación antes y después de la fecha, rechazo, intereses, acciones y efectos del concurso del librador.','Reglas comunes a todos los cheques (1282). Soporte electrónico (2297). Descuento del cheque en un banco (2184). Pagaré (1283). Delitos con cheques, como tema penal.','Ley 24.452, cheques, arts. 54, 55 y 58'),
  (2297,'COM-031','Cheque electrónico',11,'Comercial, sociedades y concursos',1269,'Cheque que se emite, se endosa y se presenta por medios electrónicos, sin papel.','Emisión, firma, endoso, aval, presentación, rechazo, certificado para iniciar el juicio y reglas del Banco Central.','Reglas comunes a todos los cheques (1282). Fecha de pago posterior (2296). Compensación electrónica de un cheque en papel. Transferencia bancaria. Firma digital, como tema general.','Ley 24.452, cheques, arts. 2, 54 y 61; Ley 24.452, cheques, art. 66'),
  (2298,'COM-032','Cesación de pagos',11,'Comercial, sociedades y concursos',1269,'Estado del deudor que no puede cumplir en forma regular sus obligaciones, sin importar la causa ni el tipo de deuda.','Concepto, hechos que la muestran, prueba, reconocimiento del deudor, fecha de inicio, efectos de esa fecha y excepciones que la ley admite.','Proceso de concurso (1285) y de quiebra (1288). Pedido de quiebra (1289). Falta de pago de una sola deuda (1049). Período de sospecha (candidata C-378). Actos que pierden efecto frente a los acreedores (1290). Insolvencia fraudulenta, como tema penal.','Ley 24.522, concursos y quiebras, arts. 1, 66 y 69; Ley 24.522, concursos y quiebras, arts. 78 y 79; Ley 24.522, concursos y quiebras, arts. 115, 116 y 119'),
  (2299,'COM-033','Patente de invención',11,'Comercial, sociedades y concursos',1269,'Derecho exclusivo y temporal que el Estado reconoce sobre una invención nueva, que tenga actividad inventiva y que se pueda aplicar en la industria.','Qué se puede patentar y qué no, solicitud, oposición, duración, alcance, licencias, obligación de explotar, invenciones hechas en el trabajo, nulidad, caducidad y acciones.','Marca (1294). Modelo de utilidad, en lo que tiene de propio. Obra científica, literaria o artística y programa de computación (materia Propiedad intelectual). Secreto comercial. Impuesto sobre los vehículos, al que se llama «patente» (materia Derecho tributario).','Ley 24.481, patentes, arts. 1, 4, 6 a 8 y 11; Ley 24.481, patentes, arts. 10, 12, 35, 36 y 42; Ley 24.481, patentes, art. 62; Constitución Nacional, art. 17'),
  (2300,'COM-034','Fondo de comercio',11,'Comercial, sociedades y concursos',1269,'Conjunto organizado de bienes y derechos con que se explota un establecimiento comercial o industrial.','Elementos que lo forman, nombre, clientela, derecho al local, mercaderías, marcas y patentes, valor llave, cambio de titular e indicios de que es el mismo establecimiento.','Operación por la que se transmite y protección de los acreedores (1280). Sociedad que lo explota (1270). Venta de acciones o cuotas (1271 y 1272). Nombre comercial (candidata C-388). Habilitación comercial (2029).','Ley 11.867, transferencia de fondo de comercio, art. 1; Ley 11.867, transferencia de fondo de comercio, art. 11');
create temp table ajustes (voz_id integer, campo text, antes text, despues text, primary key (voz_id, campo)) on commit drop;
insert into ajustes values
  (1028,'exclusion','Abuso de posición dominante (candidata C-146). Cláusula abusiva (1070). Práctica abusiva en el consumo (1135).','Abuso de posición dominante (2292). Cláusula abusiva (1070). Práctica abusiva en el consumo (1135).'),
  (1275,'exclusion','Asamblea (candidata C-364). Directorio (candidata C-365). Fiscalización como función de control, que no siempre corresponde a un órgano (candidata C-366). Impugnación de decisiones (1276). Responsabilidad (1277). Intervención judicial (candidata C-360).','Asamblea (2293). Directorio (2294). Fiscalización como función de control, que no siempre corresponde a un órgano (2295). Impugnación de decisiones (1276). Responsabilidad (1277). Intervención judicial (candidata C-360).'),
  (1280,'exclusion','El fondo de comercio como conjunto de bienes, es decir, el objeto que se transfiere (candidata C-392). Venta de acciones o de cuotas, en que cambia el socio y no el dueño del establecimiento (1271 y 1272). Transferencia del contrato de trabajo. Habilitación comercial (2029). Compraventa en general (1080).','El fondo de comercio como conjunto de bienes, es decir, el objeto que se transfiere (2300). Venta de acciones o de cuotas, en que cambia el socio y no el dueño del establecimiento (1271 y 1272). Transferencia del contrato de trabajo. Habilitación comercial (2029). Compraventa en general (1080).'),
  (1282,'exclusion','Cheque de pago diferido (candidata C-372) y cheque electrónico (candidata C-373). Responden a criterios distintos: uno mira cuándo se paga y el otro, su soporte. No se excluyen: un cheque puede ser las dos cosas. Cuenta corriente bancaria (2171). Juicio ejecutivo (1346). Delitos con cheques, como tema penal.','Cheque de pago diferido (2296) y cheque electrónico (2297). Responden a criterios distintos: uno mira cuándo se paga y el otro, su soporte. No se excluyen: un cheque puede ser las dos cosas. Cuenta corriente bancaria (2171). Juicio ejecutivo (1346). Delitos con cheques, como tema penal.'),
  (1288,'exclusion','Concurso preventivo (1285). Pedido de quiebra (1289). Extensión a otras personas (candidata C-379). Inhabilitación (candidata C-382). Continuación de la empresa (candidata C-384). Delitos relacionados, como tema penal.','Concurso preventivo (1285). Cesación de pagos, como estado del deudor (2298). Pedido de quiebra (1289). Extensión a otras personas (candidata C-379). Inhabilitación (candidata C-382). Continuación de la empresa (candidata C-384). Delitos relacionados, como tema penal.'),
  (1293,'exclusion','Acuerdos entre competidores (candidata C-387). Posición dominante (candidata C-146). Concentración económica (candidata C-386). Competencia desleal (candidata C-390). Derechos del consumidor (materia Derecho del consumidor). Reglas de competencia de los jueces (1312).','Acuerdos entre competidores (candidata C-387). Posición dominante (2292). Concentración económica (candidata C-386). Competencia desleal (candidata C-390). Derechos del consumidor (materia Derecho del consumidor). Reglas de competencia de los jueces (1312).'),
  (1294,'exclusion','Nombre comercial y otras designaciones (candidata C-388). Patentes (candidata C-389). Marcas y señales de ganado (materia Derecho agrario). Franquicia (1098). Competencia desleal (candidata C-390).','Nombre comercial y otras designaciones (candidata C-388). Patentes (2299). Marcas y señales de ganado (materia Derecho agrario). Franquicia (1098). Competencia desleal (candidata C-390).');
create temp table tocadas (voz_id integer primary key) on commit drop;
insert into tocadas values
  (1028), (1275), (1280), (1282), (1288), (1293), (1294);

do $$ begin
  if (select count(*) from public.voces where id between 2291 and 2300) <> 1 then
    raise exception 'Falta cargar antes el lote E5-11, o este ya está cargado.'; end if;
  if (select count(*) from tocadas t join public.voz_versiones v using (voz_id) where v.estado = 'propuesto' and v.numero = 1) <> (select count(*) from tocadas)
     or exists (select 1 from tocadas t join public.voz_versiones v using (voz_id) where v.numero > 1) then
    raise exception 'Alguna voz a ajustar ya avanzó: no se pisa.'; end if;
  if exists (select 1 from ajustes a join public.voz_versiones v using (voz_id)
             where to_jsonb(v) ->> a.campo is distinct from a.antes) then
    raise exception 'El texto de alguna voz no es el esperado: hay que cargar antes el lote E5-11.'; end if;
end $$;

-- Lo anterior queda en el historial. El contenido lo guarda «version_fija».
insert into public.historial_registros (tabla, registro_id, detalle, desde, hacia, por_ia, fundamento)
select 'voz_versiones', v.id, jsonb_build_object('voz_id', v.voz_id,
    'terminos', (select coalesce(jsonb_agg(to_jsonb(t) - 'version_id' order by t.termino), '[]') from public.voz_terminos t where t.version_id = v.id),
    'materias', (select coalesce(jsonb_agg(to_jsonb(m) - 'version_id' order by m.materia_id), '[]') from public.voz_materias m where m.version_id = v.id),
    'relaciones', (select coalesce(jsonb_agg(to_jsonb(r) - 'version_id' order by r.tipo, r.voz_id), '[]') from public.voz_relaciones r where r.version_id = v.id)),
  'propuesto', 'propuesto', true, 'Lote E5-12: términos, materias y relaciones anteriores.'
from public.voz_versiones v join tocadas t using (voz_id) order by v.voz_id;

insert into public.voces (id, codigo, nombre, materia, materia_id, padre_id)
select voz_id, codigo, nombre, materia, materia_id, padre_id from nuevas order by voz_id;
select setval('public.voces_id_nuevas', (select max(id) from public.voces));
insert into public.voz_versiones (voz_id, numero, estado, nombre, definicion, inclusion, exclusion, fundamento)
select voz_id, 1, 'propuesto', nombre, definicion, inclusion, exclusion, fundamento from nuevas order by voz_id;
update public.voz_versiones v set nombre = coalesce(a.nombre, v.nombre), definicion = coalesce(a.definicion, v.definicion),
  inclusion = coalesce(a.inclusion, v.inclusion), exclusion = coalesce(a.exclusion, v.exclusion)
from (select voz_id, max(despues) filter (where campo = 'nombre') nombre, max(despues) filter (where campo = 'definicion') definicion,
        max(despues) filter (where campo = 'inclusion') inclusion, max(despues) filter (where campo = 'exclusion') exclusion
      from ajustes group by voz_id) a where a.voz_id = v.voz_id;

-- Términos que pasan a una voz nueva, y términos que nombran dos cosas.
delete from public.voz_terminos t using public.voz_versiones v, (values
  (1275,'asamblea'), (1275,'directorio'), (1280,'fondo de comercio'),
  (1282,'cheque de pago diferido'), (1282,'echeq'), (1288,'cesación de pagos')
) x(voz_id, termino) where v.id = t.version_id and v.voz_id = x.voz_id and t.termino = x.termino;
insert into public.voz_terminos (version_id, termino, clase, ambiguo)
select v.id, x.termino, x.clase, x.ambiguo from (values
  (2292,'posición dominante','variante',false), (2292,'posición de dominio','variante',false), (2292,'abuso de posición de dominio','variante',false),
  (2292,'precios predatorios','variante',false), (2292,'negativa de venta','variante',false), (2292,'monopolio abusivo','variante',false),
  (2293,'asamblea ordinaria','variante',false), (2293,'asamblea extraordinaria','variante',false), (2293,'convocatoria a asamblea de accionistas','variante',false),
  (2293,'convocatoria judicial a asamblea','variante',false), (2293,'asamblea general de accionistas','variante',false), (2293,'asamblea societaria','variante',false),
  (2293,'asamblea','variante',true), (2294,'directorio','variante',false), (2294,'director de sociedad anónima','variante',false),
  (2294,'presidente del directorio','variante',false), (2294,'remoción de directores','variante',false), (2294,'renuncia del director','variante',false),
  (2294,'reunión de directorio','variante',false), (2294,'comité ejecutivo de la sociedad','variante',false), (2295,'síndico societario','variante',false),
  (2295,'sindicatura societaria','variante',false), (2295,'consejo de vigilancia','variante',false), (2295,'comisión fiscalizadora','variante',false),
  (2295,'derecho de información del socio','variante',false), (2296,'cheque diferido','variante',false), (2296,'cheque a fecha','variante',false),
  (2296,'registro del cheque de pago diferido','variante',false), (2296,'aval del cheque de pago diferido','variante',false), (2296,'cheque presentado antes de la fecha de pago','variante',false),
  (2297,'echeq','variante',false), (2297,'e-cheq','variante',false), (2297,'cheque digital','variante',false),
  (2297,'endoso electrónico del cheque','variante',false), (2297,'certificado para acciones civiles de un cheque electrónico','variante',false), (2298,'estado de cesación de pagos','variante',false),
  (2298,'insolvencia del deudor','variante',false), (2298,'impotencia patrimonial','variante',false), (2298,'fecha de inicio de la cesación de pagos','variante',false),
  (2298,'presupuesto del concurso','variante',false), (2299,'patentes de invención','variante',false), (2299,'invención patentable','variante',false),
  (2299,'licencia de patente','variante',false), (2299,'licencia obligatoria de patente','variante',false), (2299,'invención del trabajador','variante',false),
  (2299,'nulidad de patente','variante',false), (2299,'propiedad industrial','variante',true), (2300,'establecimiento comercial','variante',false),
  (2300,'hacienda comercial','variante',false), (2300,'valor llave','variante',false), (2300,'llave de negocio','variante',false),
  (2300,'elementos del fondo de comercio','variante',false), (2300,'titular del fondo de comercio','variante',false)
) x(voz_id, termino, clase, ambiguo) join public.voz_versiones v on v.voz_id = x.voz_id;
insert into public.voz_materias (version_id, materia_id, principal)
select v.id, x.materia_id, x.principal from (values
  (2292,11,true), (2292,5,false), (2293,47,true), (2293,11,false), (2294,47,true), (2294,11,false), (2295,47,true), (2295,11,false), (2296,11,true), (2296,29,false),
  (2297,11,true), (2297,29,false), (2297,30,false), (2298,28,true), (2298,11,false), (2299,40,true), (2299,11,false), (2300,11,true)
) x(voz_id, materia_id, principal) join public.voz_versiones v on v.voz_id = x.voz_id;
insert into public.voz_relaciones (version_id, tipo, voz_id, clase)
select v.id, x.tipo, x.otra, x.clase from (values
  (2292,'TR',1028,null), (2292,'TR',1293,null), (2293,'TG',1275,'genero_especie'), (2294,'TG',1275,'genero_especie'), (2296,'TG',1282,'genero_especie'), (2297,'TG',1282,'genero_especie'),
  (2293,'TR',1276,null), (2294,'TR',1277,null), (2298,'TR',1285,null), (2298,'TR',1289,null), (2298,'TR',1288,null), (2296,'TR',2297,null),
  (2295,'TR',1275,null), (2300,'TR',1280,null), (2293,'TR',1271,null), (2294,'TR',1271,null), (2293,'TR',2294,null), (2293,'TR',2295,null),
  (2294,'TR',2295,null), (2298,'TR',1290,null), (2299,'TR',1214,null), (2300,'TR',1294,null), (2300,'TR',2299,null)
) x(voz_id, tipo, otra, clase) join public.voz_versiones v on v.voz_id = x.voz_id;
