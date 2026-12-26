-- Lote E4-02, Familia, aprobado por Pablo como auditoría técnica el 26/12/2026.
-- Carga las 29 voces como PROPUESTO: no valida, no publica, no cambia lo que ve
-- la app ni toca fuente_voces. Las relaciones con voces candidatas se cargan
-- cuando esas voces existan. «tenencia» queda marcado como término ambiguo.

create temp table lote (voz_id integer primary key, nombre text, definicion text, inclusion text, exclusion text, fundamento text) on commit drop;
-- «fundamento» lleva la fuente. La justificación está en el Excel del lote.
insert into lote values
  (1168,'Matrimonio','Unión jurídica de dos personas, celebrada según las formas legales, y sus efectos personales.','Consentimiento, impedimentos, celebración, prueba, derechos y deberes, y causas de disolución en general.','Divorcio (1169). Efectos patrimoniales (1172). Unión convivencial (1175). Cónyuge supérstite (1212).','Código Civil y Comercial, arts. 402, 403, 406, 431 y 435'),
  (1169,'Divorcio','Disolución del matrimonio declarada por el juez, a pedido de uno o de ambos cónyuges.','Legitimación, propuesta reguladora de cada cónyuge, trámite, y medidas durante el proceso.','Convenio (1170). Compensación (1171). Vivienda (1174). Bienes (1173). Alimentos (1185).','Código Civil y Comercial, arts. 435 a 438, 721 y 722'),
  (1170,'Convenio regulador','Acuerdo de los cónyuges sobre los efectos del divorcio, sujeto a homologación judicial.','Contenido, garantías, homologación y revisión.','Propuesta reguladora, que cada cónyuge puede presentar por su cuenta y no exige acuerdo (1169). Convención anterior al matrimonio (candidata C-51). Pacto de convivencia (candidata C-52). Plan de parentalidad (1184).','Código Civil y Comercial, arts. 438 a 440'),
  (1171,'Compensación económica','Prestación a favor del cónyuge o conviviente a quien la ruptura le produce un desequilibrio manifiesto que empeora su situación económica y que tiene por causa adecuada el vínculo o la convivencia y su ruptura.','Requisitos, formas de pago, cálculo y caducidad.','Alimentos (1185). Reparación de daños (1104). Liquidación de la comunidad (1173).','Código Civil y Comercial, arts. 441, 442, 524, 525 y 719'),
  (1172,'Régimen patrimonial del matrimonio','Conjunto de reglas sobre los bienes y las deudas de los cónyuges, entre sí y frente a terceros.','Elección del régimen, reglas comunes a todos los regímenes, asentimiento y responsabilidad por deudas.','Lo propio de la comunidad (candidata C-49) o de la separación de bienes (candidata C-50). Bienes de los convivientes (1175).','Código Civil y Comercial, arts. 446, 454, 456, 463 y 505'),
  (1173,'Liquidación de la comunidad','Operaciones que siguen a la extinción de la comunidad para fijar qué se debe y qué integra la masa común: cuentas de recompensas, cargas y saldos.','Recompensas, cargas de la comunidad, obligaciones personales y saldos entre los cónyuges.','Extinción, que es el hecho que pone fin al régimen (candidata C-49). Indivisión postcomunitaria, que es el estado de los bienes entre la extinción y la partición. Partición, que divide la masa (candidata C-71). Partición de la herencia (1210).','Código Civil y Comercial, arts. 475, 480, 481, 488 a 490 y 495; Ley prov. 804, art. 18'),
  (1174,'Atribución de la vivienda familiar','Decisión o acuerdo que asigna el uso de la vivienda familiar tras la ruptura del matrimonio o de la convivencia.','Pautas, plazo, renta por el uso, límites a la venta y cese.','Afectación de la vivienda (1015). Asentimiento para disponerla (1172). Exclusión por violencia (1190). Derecho del supérstite (1212).','Código Civil y Comercial, arts. 443, 444 y 526'),
  (1175,'Unión convivencial','Unión afectiva singular, pública, notoria, estable y permanente de dos personas que conviven y comparten un proyecto de vida.','Requisitos, registro, asistencia, relaciones económicas, cese y efectos.','Lo propio del pacto (candidata C-52), la compensación (1171) y la vivienda (1174).','Código Civil y Comercial, arts. 509 a 511, 513, 518, 519, 523 y 528'),
  (1176,'Filiación','Vínculo jurídico entre una persona y sus progenitores, por naturaleza, por técnicas de reproducción humana asistida o por adopción.','Fuentes, igualdad de efectos, determinación, certificados y posesión de estado.','Acciones judiciales (1177 y 1178). Trámite y tipos de adopción (1180). Responsabilidad parental (1181).','Código Civil y Comercial, arts. 558, 559, 565, 570, 571 y 584'),
  (1177,'Acción de reclamación de filiación','Acción judicial para que se declare un vínculo filial que no está establecido.','Legitimación, prueba, posesión de estado, alimentos durante el juicio y daño por falta de reconocimiento.','Acto de reconocer al hijo (candidata C-54). Acción para dejar sin efecto el vínculo (1178). Estudio genético (1179).','Código Civil y Comercial, arts. 576, 578, 579, 582, 584, 586 y 587'),
  (1178,'Impugnación de filiación','Acción judicial para dejar sin efecto un vínculo filial ya establecido.','Impugnación de la maternidad, de la filiación presumida y del reconocimiento. Legitimación, caducidad y negación.','Reclamación de otro vínculo (1177). Nulidad de la adopción (1180).','Código Civil y Comercial, arts. 576 a 578, 588 a 591 y 593'),
  (1179,'Prueba genética','Estudio de material genético que se usa para probar la existencia o inexistencia de un vínculo biológico.','Negativa a someterse, estudios sobre parientes y prueba posterior a la muerte.','Reglas generales de la prueba (1332) y de la pericia (1335). Posesión de estado (1176).','Código Civil y Comercial, arts. 579 y 580'),
  (1180,'Adopción','Institución por la que una sentencia judicial emplaza a una persona en el estado de hijo de quien la adopta. Puede ser plena, simple o de integración.','Finalidad de protección, principios, requisitos, juicio, efectos de cada tipo sobre los vínculos con la familia de origen, adopción excepcional de personas mayores de edad y nulidad.','Declaración judicial de la situación de adoptabilidad (candidata C-56). Guarda previa (candidata C-57). Reglas propias de la adopción de integración (candidata C-58). Licencias laborales por adopción (1225 y 1423).','Código Civil y Comercial, arts. 594, 595, 597, 619 a 621 y 630'),
  (1181,'Responsabilidad parental','Conjunto de deberes y derechos de los progenitores sobre la persona y los bienes del hijo menor de edad.','Titularidad, ejercicio, deberes, representación del hijo y administración de sus bienes.','Vida cotidiana del hijo (1182). Comunicación (1183). Alimentos (1185). Privación (candidata C-60). Daños causados por los hijos (1113).','Código Civil y Comercial, arts. 638 a 641, 643, 646 y 677'),
  (1182,'Cuidado personal','Deberes y facultades de los progenitores sobre la vida cotidiana del hijo.','Modalidades compartida y unipersonal, criterios para decidir, información y colaboración.','Ejercicio de la responsabilidad parental (1181). Comunicación (1183). Guarda a un pariente (candidata C-59).','Código Civil y Comercial, arts. 640, 648 a 651 y 653'),
  (1183,'Régimen de comunicación','Modalidades concretas para ejercer el derecho de comunicación, acordadas por los interesados o fijadas por el juez.','Días, horarios, lugares, medios, supervisión, cambios y medidas ante el incumplimiento.','El derecho mismo, quiénes lo tienen y cuándo puede limitarse (candidata C-70). Cuidado personal (1182). Prohibición de contacto por violencia (1190).','Código Civil y Comercial, arts. 555 a 557 y 652; Ley prov. 804, art. 18'),
  (1184,'Plan de parentalidad','Propuesta o acuerdo de los progenitores que organiza el cuidado del hijo.','Lugar y tiempo con cada uno, responsabilidades, vacaciones, comunicación, homologación y cambios.','Decisión judicial sobre el cuidado (1182). Acuerdo sobre todos los efectos del divorcio (1170).','Código Civil y Comercial, arts. 655 y 656'),
  (1185,'Alimentos','Obligación legal de dar a otra persona lo necesario para su subsistencia, por un vínculo familiar.','Reglas comunes: contenido, monto, legitimación, juicio, retroactividad, modificación y cese.','Alimentos a hijos menores de edad (candidata C-69) y mayores (1186). Entre cónyuges (candidata C-63) y parientes (candidata C-64). Incumplimiento (1187). Delito (1384).','Código Civil y Comercial, arts. 432, 434, 537, 543, 544, 658, 659 y 669; Ley prov. 147, arts. 586 a 599'),
  (1186,'Alimentos a hijos mayores','Obligación de los progenitores de sostener al hijo después de los dieciocho años, en los casos y hasta las edades que fija la ley.','Regla hasta los veintiún años y extensión hasta los veinticinco por estudio. Legitimación, prueba y cese.','Alimentos a hijos menores de edad (candidata C-69). Alimentos entre parientes (candidata C-64).','Código Civil y Comercial, arts. 658, 662 y 663'),
  (1187,'Incumplimiento alimentario','Falta de pago total o parcial de los alimentos debidos, y sus consecuencias civiles.','Intereses, retención, embargo, medidas razonables y responsabilidad de quien no retiene.','Registro de deudores (candidata C-65). Delito de incumplimiento de los deberes de asistencia (1384).','Código Civil y Comercial, arts. 550 a 553; Ley prov. 147, arts. 593 y 596'),
  (1188,'Violencia familiar','Acción, omisión o abuso que daña la integridad o la libertad de una persona en el ámbito de las relaciones familiares.','Denuncia, legitimación, informe, audiencia, sanciones y control posterior.','Violencia fuera de las relaciones familiares (1189). Contenido y duración de las medidas (1190). Delitos (1374 y 1377).','Ley prov. 1022, arts. 1 a 9 y 14; Ley 24.417, arts. 1 y 4, como régimen nacional'),
  (1189,'Violencia de género','Violencia ejercida contra una persona por motivos de género y basada en una relación desigual de poder.','Concepto general. Régimen específico de la Ley 26.485, que protege a las mujeres: tipos, modalidades, ámbitos, derechos y procedimiento.','Violencia familiar sin ese motivo (1188). Acoso laboral (1244). Contenido de las medidas (1190). La voz es más amplia que la Ley 26.485: asociar una norma o un fallo no extiende ese régimen a quienes la ley no nombra.','Ley 26.485, arts. 1 a 6 y 26; Ley prov. 1013, arts. 1 y 2; Ley prov. 1388, arts. 1 a 3'),
  (1190,'Medidas de protección contra la violencia','Órdenes judiciales urgentes para hacer cesar la violencia familiar o de género y resguardar a la víctima.','Exclusión del hogar, prohibición de acercamiento, cese de contacto, reintegro, duración, control e incumplimiento.','Medidas de protección de derechos de la niñez (candidata C-66). Medidas cautelares en general (1339).','Ley prov. 1022, arts. 8 a 11; Ley 26.485, art. 26; Ley prov. 1013, arts. 1 y 2; Ley 24.417, art. 4'),
  (1191,'Interés superior del niño','Principio que obliga a dar consideración primordial a los derechos de la niña, el niño o el adolescente en toda decisión que los afecte.','Contenido, pautas para determinarlo y prioridad ante otros intereses.','Derecho a ser oído (1192). Sistema de protección (candidata C-66). Decisiones de cuidado, sin discusión del principio (1182).','Convención sobre los Derechos del Niño, art. 3; Ley 26.061, art. 3; Ley prov. 521, art. 5; Código Civil y Comercial, arts. 595 y 639'),
  (1192,'Derecho a ser oído de niñas, niños y adolescentes','Derecho a expresar su opinión en los asuntos que les conciernen y a que se la tenga en cuenta según su edad y madurez.','Audiencia, participación personal, forma de escucharlos y valor de su opinión.','Defensa en el procedimiento administrativo (1408). Abogado del niño (candidata C-67). Capacidad (1003).','Convención sobre los Derechos del Niño, art. 12; Ley 26.061, arts. 24 y 27; Código Civil y Comercial, arts. 26 y 707'),
  (1193,'Restitución internacional de niñas, niños y adolescentes','Procedimiento para lograr el regreso de una persona menor de edad trasladada o retenida ilícitamente en otro país.','Localización, pedido, excepciones, cooperación entre autoridades y regreso seguro.','Decisión de fondo sobre el cuidado (1182). Responsabilidad parental con elementos extranjeros (1181). Delitos.','Código Civil y Comercial, art. 2642; Convención sobre los Derechos del Niño, art. 11'),
  (1194,'Tutela','Institución que protege a la persona y los bienes de un niño, niña o adolescente cuando nadie ejerce la responsabilidad parental.','Designación por los padres o por el juez, ejercicio, responsabilidad, cuentas y cese.','Curatela y apoyos (1004 y 1005). Guarda a un pariente (candidata C-59). Responsabilidad parental (1181).','Código Civil y Comercial, arts. 104 a 107'),
  (1195,'Proceso de familia','Proceso judicial que resuelve conflictos familiares y sigue principios propios.','Inmediación, oficiosidad, acceso limitado al expediente, prueba, competencia y medidas durante el juicio.','Reglas propias del juicio de alimentos (1185). Mediación (1196). Medidas contra la violencia (1190).','Código Civil y Comercial, arts. 705 a 710, 716, 718 y 719'),
  (1196,'Mediación familiar','Procedimiento en el que un tercero neutral ayuda a las partes a resolver un conflicto familiar por acuerdo.','Temas admitidos, asistencia letrada, intervención por personas menores de edad, acuerdo y homologación.','Reglas comunes de la mediación previa al juicio (1318). Hechos de violencia, en los que la ley provincial la prohíbe (1188).','Ley prov. 804, arts. 1, 4, 10 y 18; Ley prov. 1022, art. 14');

do $$ begin
  if exists (select 1 from lote l join public.voz_versiones v on v.voz_id = l.voz_id where v.estado <> 'propuesto' or v.numero <> 1) then
    raise exception 'Alguna voz del lote ya avanzó: no se pisa.'; end if;
end $$;

-- Lo anterior queda en el historial. El contenido lo guarda «version_fija».
insert into public.historial_registros (tabla, registro_id, detalle, desde, hacia, por_ia, fundamento)
select 'voz_versiones', v.id, jsonb_build_object('voz_id', v.voz_id,
    'terminos', (select coalesce(jsonb_agg(to_jsonb(t) - 'version_id' order by t.termino), '[]') from public.voz_terminos t where t.version_id = v.id),
    'materias', (select coalesce(jsonb_agg(to_jsonb(m) - 'version_id' order by m.materia_id), '[]') from public.voz_materias m where m.version_id = v.id),
    'relaciones', (select coalesce(jsonb_agg(to_jsonb(r) - 'version_id' order by r.tipo, r.voz_id), '[]') from public.voz_relaciones r where r.version_id = v.id)),
  'propuesto', 'propuesto', true, 'Lote E4-02: términos, materias y relaciones anteriores.'
from public.voz_versiones v join lote l on l.voz_id = v.voz_id order by v.voz_id;

update public.voz_versiones v set nombre = l.nombre, definicion = l.definicion, inclusion = l.inclusion, exclusion = l.exclusion, fundamento = l.fundamento
from lote l where l.voz_id = v.voz_id;
delete from public.voz_terminos t using public.voz_versiones v, lote l where v.id = t.version_id and v.voz_id = l.voz_id;
delete from public.voz_materias t using public.voz_versiones v, lote l where v.id = t.version_id and v.voz_id = l.voz_id;
delete from public.voz_relaciones t using public.voz_versiones v, lote l where v.id = t.version_id and v.voz_id = l.voz_id;

insert into public.voz_terminos (version_id, termino, clase, ambiguo)
select v.id, x.termino, x.clase, x.ambiguo from (values
  (1168,'casamiento','variante',false), (1169,'divorcio incausado','variante',false), (1169,'divorcio vincular','variante',false),
  (1169,'propuesta reguladora del divorcio','variante',false), (1170,'acuerdo de divorcio','variante',false), (1171,'pensión compensatoria','variante',false),
  (1171,'compensación económica por divorcio','variante',false), (1172,'comunidad de ganancias','variante',false), (1172,'separación de bienes','variante',false),
  (1173,'partición de bienes gananciales','variante',false), (1173,'liquidación de la sociedad conyugal','variante',false), (1173,'indivisión postcomunitaria','variante',false),
  (1174,'uso de la vivienda','variante',false), (1174,'atribución del hogar','variante',false), (1175,'concubinato','variante',false),
  (1175,'convivencia','variante',false), (1175,'unión de hecho','variante',false), (1176,'vínculo filial','sinonimo',false),
  (1176,'filiación extramatrimonial','variante',false), (1176,'paternidad','variante',false), (1176,'maternidad','variante',false),
  (1177,'reconocimiento de paternidad','variante',false), (1177,'juicio de filiación','variante',false), (1178,'impugnación de paternidad','variante',false),
  (1178,'impugnación del reconocimiento','variante',false), (1178,'negación de la filiación','variante',false), (1179,'ADN','variante',false),
  (1179,'prueba de ADN','variante',false), (1179,'prueba biológica','variante',false), (1180,'guarda con fines de adopción','variante',false),
  (1181,'patria potestad','variante',false), (1182,'tenencia de hijos','variante',false), (1182,'cuidado compartido','variante',false),
  (1182,'tenencia','variante',true), (1183,'régimen de visitas','variante',false), (1183,'derecho de comunicación','variante',false),
  (1184,'acuerdo de cuidado de los hijos','variante',false), (1185,'obligación alimentaria','sinonimo',false), (1185,'cuota alimentaria','variante',false),
  (1185,'alimentos provisorios','variante',false), (1185,'litisexpensas','variante',false), (1186,'hijo mayor de edad','variante',false),
  (1186,'hijo que estudia','variante',false), (1186,'alimentos por estudio','variante',false), (1187,'deudores alimentarios','variante',false),
  (1187,'ejecución de alimentos','variante',false), (1187,'registro de deudores alimentarios','variante',false), (1187,'alimentos atrasados','variante',false),
  (1188,'violencia doméstica','variante',false), (1188,'violencia intrafamiliar','variante',false), (1189,'violencia contra la mujer','variante',false),
  (1189,'violencia contra las mujeres','variante',false), (1189,'violencia por motivos de género','variante',false), (1190,'medidas de protección','variante',false),
  (1190,'exclusión del hogar','variante',false), (1190,'prohibición de acercamiento','variante',false), (1190,'restricción de contacto','variante',false),
  (1190,'medidas preventivas urgentes','variante',false), (1190,'perimetral','variante',false), (1191,'interés superior de niñas, niños y adolescentes','variante',false),
  (1191,'derechos del niño','variante',false), (1192,'derecho a ser oído','variante',false), (1192,'escucha del niño','variante',false),
  (1192,'participación del niño en el proceso','variante',false), (1193,'restitución internacional de menores','sinonimo',false), (1193,'sustracción internacional','variante',false),
  (1193,'retención ilícita de niños','variante',false), (1194,'tutor','variante',false), (1194,'tutela de menores','variante',false),
  (1195,'juzgado de familia','variante',false), (1195,'juicio de familia','variante',false), (1196,'mediación en asuntos de familia','variante',false)
) x(voz_id, termino, clase, ambiguo) join public.voz_versiones v on v.voz_id = x.voz_id;
insert into public.voz_materias (version_id, materia_id, principal)
select v.id, x.materia_id, x.principal from (values
  (1168,7,true), (1168,33,false), (1169,7,true), (1169,13,false), (1170,7,true), (1171,7,true), (1172,7,true), (1172,2,false), (1173,7,true), (1173,8,false),
  (1174,7,true), (1174,6,false), (1175,7,true), (1176,7,true), (1176,42,false), (1177,7,true), (1177,13,false), (1178,7,true), (1178,13,false), (1179,7,true),
  (1179,13,false), (1180,7,true), (1180,42,false), (1181,7,true), (1181,42,false), (1182,7,true), (1182,42,false), (1183,7,true), (1183,42,false), (1184,7,true),
  (1184,42,false), (1185,7,true), (1185,42,false), (1186,7,true), (1187,7,true), (1187,13,false), (1188,7,true), (1188,14,false), (1188,42,false), (1189,34,true),
  (1189,7,false), (1189,14,false), (1189,9,false), (1190,7,true), (1190,13,false), (1190,34,false), (1191,42,true), (1191,7,false), (1191,34,false), (1191,17,false),
  (1192,42,true), (1192,7,false), (1192,13,false), (1192,34,false), (1193,7,true), (1193,33,false), (1193,42,false), (1194,7,true), (1194,42,false), (1194,1,false),
  (1195,7,true), (1195,13,false), (1195,42,false), (1196,7,true), (1196,13,false)
) x(voz_id, materia_id, principal) join public.voz_versiones v on v.voz_id = x.voz_id;
insert into public.voz_relaciones (version_id, tipo, voz_id, clase)
select v.id, x.tipo, x.otra, x.clase from (values
  (1168,'TR',1169,null), (1168,'TR',1172,null), (1168,'TR',1175,null), (1168,'TR',1212,null), (1169,'TR',1170,null), (1169,'TR',1171,null),
  (1169,'TR',1173,null), (1169,'TR',1174,null), (1170,'TR',1171,null), (1170,'TR',1174,null), (1170,'TR',1182,null), (1170,'TR',1185,null),
  (1171,'TR',1175,null), (1171,'TR',1185,null), (1173,'TR',1210,null), (1174,'TR',1015,null), (1174,'TR',1175,null), (1176,'TR',1177,null),
  (1176,'TR',1178,null), (1176,'TR',1180,null), (1176,'TR',1181,null), (1177,'TR',1178,null), (1177,'TR',1179,null), (1178,'TR',1179,null),
  (1179,'TG',1332,'genero_especie'), (1179,'TR',1335,null), (1180,'TR',1181,null), (1180,'TR',1191,null), (1181,'TR',1006,null), (1181,'TR',1113,null),
  (1181,'TR',1183,null), (1181,'TR',1185,null), (1181,'TR',1194,null), (1182,'TG',1181,'todo_parte'), (1182,'TR',1183,null), (1182,'TR',1184,null),
  (1182,'TR',1191,null), (1183,'TR',1184,null), (1184,'TR',1170,null), (1185,'TR',1187,null), (1186,'TG',1185,'genero_especie'), (1186,'TR',1187,null),
  (1187,'TR',1340,null), (1187,'TR',1348,null), (1187,'TR',1384,null), (1188,'TR',1189,null), (1188,'TR',1190,null), (1189,'TR',1190,null),
  (1189,'TR',1244,null), (1189,'TR',1453,null), (1190,'TR',1339,null), (1191,'TR',1192,null), (1191,'TR',1458,null), (1192,'TR',1195,null),
  (1192,'TR',1006,null), (1193,'TR',1182,null), (1193,'TR',1191,null), (1194,'TR',1006,null), (1195,'TR',1196,null), (1195,'TR',1312,null),
  (1196,'TR',1318,null)
) x(voz_id, tipo, otra, clase) join public.voz_versiones v on v.voz_id = x.voz_id;
