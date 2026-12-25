-- Generado por scripts/guias-a-sql.py desde supabase/datos/guias: no editar a mano.

begin;

insert into public.guias_materia (materia, titulo, alias, articulos, contenido, estado) values (
  'administrativo',
  'Reclamos y recursos administrativos en Tierra del Fuego',
  array['administrativ', 'empleo publico', 'licitacion', 'contratacion publica', 'defensa del consumidor']::text[],
  array['cp-tdf-016', 'cp-tdf-048', 'cp-tdf-157', 'ley-tdf-141-001', 'ley-tdf-141-049', 'ley-tdf-141-050', 'ley-tdf-141-052', 'ley-tdf-141-053', 'ley-tdf-141-054', 'ley-tdf-141-059', 'ley-tdf-141-060', 'ley-tdf-141-061', 'ley-tdf-141-065', 'ley-tdf-141-099', 'ley-tdf-141-102', 'ley-tdf-141-103', 'ley-tdf-141-106', 'ley-tdf-141-107', 'ley-tdf-141-109', 'ley-tdf-141-110', 'ley-tdf-141-113', 'ley-tdf-141-114', 'ley-tdf-141-127', 'ley-tdf-141-129', 'ley-tdf-141-130', 'ley-tdf-141-131', 'ley-tdf-141-132', 'ley-tdf-141-133', 'ley-tdf-141-134', 'ley-tdf-141-135', 'ley-tdf-141-138', 'ley-tdf-141-140', 'ley-tdf-141-141', 'ley-tdf-141-142', 'ley-tdf-141-143', 'ley-tdf-141-148', 'ley-tdf-141-149', 'ley-tdf-141-151', 'ley-tdf-141-152', 'ley-tdf-141-161', 'ley-tdf-962-012', 'ley-tdf-962-027', 'ley-tdf-962-028', 'ley-tdf-962-038', 'ley-tdf-962-040', 'ley-tdf-962-041', 'ley-tdf-962-045', 'ley-tdf-962-050', 'ley-nac-24240-011', 'ley-nac-24240-012', 'ley-nac-24240-013', 'ley-nac-24240-014', 'ley-nac-24240-015', 'ley-nac-24240-017', 'ley-tdf-1015-001', 'ley-tdf-1015-003', 'ley-tdf-1015-004', 'ley-tdf-1015-005', 'ley-tdf-1015-007', 'ley-tdf-1015-012', 'ley-tdf-1015-024', 'ley-tdf-1015-025', 'ley-tdf-1015-027', 'ley-tdf-1015-028', 'ley-tdf-1015-029', 'ley-tdf-1015-030', 'ley-tdf-1015-031', 'ley-tdf-1015-032', 'ley-tdf-1015-033', 'ley-tdf-1015-034', 'ley-tdf-1015-072', 'dto-tdf-674-11-034-05', 'dto-tdf-674-11-034-17', 'dto-tdf-674-11-034-31', 'dto-tdf-674-11-034-34', 'dto-tdf-674-11-034-39', 'dto-tdf-674-11-034-51', 'dto-tdf-674-11-034-52', 'dto-tdf-674-11-034-56', 'dto-tdf-674-11-034-59', 'dto-tdf-674-11-034-60', 'dto-tdf-674-11-034-61', 'dto-tdf-674-11-034-63', 'dto-tdf-674-11-034-64', 'dto-tdf-674-11-034-104', 'res-tdf-opc-18-21-002', 'res-tdf-opc-18-21-003', 'res-tdf-opc-18-21-004', 'res-tdf-opc-18-21-005', 'res-tdf-opc-18-21-006', 'res-tdf-opc-18-21-008', 'res-tdf-opc-18-21-009', 'res-tdf-opc-18-21-018', 'res-tdf-opc-18-21-019', 'res-tdf-opc-18-21-020', 'res-tdf-opc-18-21-027', 'res-tdf-opc-18-21-031', 'res-tdf-opc-18-21-033', 'res-tdf-opc-18-21-034', 'dto-tdf-565-23-anexo-i', 'dto-tdf-565-23-anexo-ii', 'dto-tdf-565-23-anexo-iii', 'res-tdf-me-1120-24-001', 'res-tdf-me-1120-24-002', 'res-tdf-opc-58-21-anexo-i-punto-i', 'res-tdf-opc-58-21-anexo-i-punto-ii', 'res-tdf-opc-58-21-anexo-i-punto-iii', 'res-tdf-opc-58-21-anexo-i-punto-iii-d', 'res-tdf-opc-58-21-anexo-i-punto-iii-e', 'res-tdf-opc-58-21-anexo-i-punto-iii-f', 'res-tdf-opc-58-21-anexo-i-punto-v', 'com-tdf-opc-1-22-2-apartado-g', 'com-tdf-opc-1-22-2-apartado-h', 'com-tdf-opc-1-22-2-apartado-i', 'com-tdf-opc-1-21-003', 'com-tdf-opc-1-21-004', 'com-tdf-opc-1-21-005', 'com-tdf-opc-1-21-006', 'com-tdf-opc-2-21-unico-marco-normativo', 'com-tdf-opc-2-21-unico-elementos-y-conclusion', 'res-tdf-opc-17-21-anexo-i-cap-ii-proceso-13', 'res-tdf-opc-17-21-anexo-i-cap-ii-proceso-14', 'res-tdf-opc-17-21-anexo-i-cap-ii-proceso-15', 'res-tdf-opc-24-25-001', 'res-tdf-opc-24-25-002', 'res-tdf-opc-202-20-anexo-iv-punto-1', 'res-tdf-opc-202-20-anexo-iv-punto-8', 'res-tdf-opc-202-20-anexo-iv-punto-11', 'ley-tdf-133-001', 'ley-tdf-133-003', 'ley-tdf-133-007', 'ley-tdf-133-008', 'ley-tdf-133-009', 'ley-tdf-133-013', 'ley-tdf-133-016', 'ley-tdf-133-019', 'ley-tdf-133-020', 'ley-tdf-133-021', 'ley-tdf-133-024', 'ley-tdf-133-061', 'ley-tdf-133-082', 'ley-tdf-133-083', 'cct-tdf-general-001', 'cct-tdf-general-002', 'cct-tdf-general-005', 'cct-tdf-general-019', 'cct-tdf-general-020', 'cct-tdf-general-024', 'cct-tdf-general-028', 'cct-tdf-general-066-02', 'cct-tdf-general-066-23-02-01', 'cct-tdf-general-071', 'cct-tdf-general-072', 'ley-nac-22140-016', 'ley-nac-22140-030', 'ley-nac-22140-032', 'ley-nac-22140-033', 'ley-nac-22140-034', 'ley-nac-22140-036', 'ley-nac-22140-038', 'ley-nac-22140-039', 'ley-nac-22140-042', 'dto-nac-1797-80-032', 'dto-nac-1797-80-035', 'dto-nac-1797-80-038', 'dto-nac-1797-80-042']::text[],
  '## Qué preguntar primero

1. ¿El cliente es el particular o la administración?
2. ¿Qué organismo firmó, y qué cargo tenía quien firmó? Define qué recurso va y quién lo resuelve.
3. ¿Hay un acto escrito, un silencio, un hecho o un acto general? Cada uno abre una vía distinta.
4. ¿Qué día se notificó y por qué medio? ¿La notificación traía el texto completo y decía qué recursos había y en qué plazo?
5. ¿Se presentó algo? ¿Cuándo, dónde y con qué cargo de recepción?
6. ¿El acto ya se está ejecutando? ¿Qué daño causa mientras tanto?
7. ¿Hay un régimen especial: empleo público, contrataciones, previsional, tributario o municipal?
8. Si es empleo público: ¿es de planta permanente, y desde cuándo? ¿Trabaja en la Administración Central o en un ente autárquico? ¿Hubo sumario? Si le imputan abandono, ¿lo intimaron por telegrama a volver?
9. Si es una licitación o una compra: ¿está el pliego completo? ¿Qué día se publicó la preadjudicación, y dónde? ¿Se la impugnó? ¿Ya se firmó el contrato o se emitió la orden de compra? ¿De cuánto es la contratación y qué organismo compra? Define qué procedimiento correspondía y quién podía firmar.

## Qué normas mirar primero

1. Constitución provincial: art. 16 inc. 12 (estabilidad), art. 48 (mora) y art. 157 inc. 4 (competencia del Superior Tribunal).
2. Ley provincial 141, de procedimiento administrativo.
3. Ley provincial 133, Código Contencioso Administrativo.
4. El régimen especial. Si existe, va primero y la Ley 141 lo completa (art. 1).
   - Empleo público en la Administración Central: convenio colectivo general, homologado por la Resolución M.T. y E. 425/22. Quedan afuera los entes autárquicos, la policía, el Servicio Penitenciario y la docencia (arts. 1 y 2).
   - De forma supletoria, en beneficio del trabajador o para lo que el convenio no previó (art. 72): Ley nacional 22.140 y su Decreto 1797/80. Están derogados para la Nación, pero siguen en el compendio provincial de normas de personal.
   - Multas y otras sanciones provinciales de Defensa del Consumidor: Ley provincial 962. Fija el procedimiento, el recurso y las multas. La Ley 141 la completa (art. 50). El art. 45 de la Ley nacional 24.240 trae otro recurso y otro plazo, que son los de la autoridad nacional, y deja que cada provincia dicte los suyos. La infracción de fondo sí sale de la Ley 24.240: si es por la garantía de un producto, arts. 11 a 17.
   - Licitaciones y compras de la Provincia: Ley provincial 1015. Alcanza a los tres poderes, los entes autárquicos y las empresas del Estado (art. 1); para obras públicas va solo por analogía (art. 5). No alcanza a los municipios, que tienen sus propias normas. Después van la reglamentación, el pliego y el contrato (art. 7). Hasta que se dicte su reglamento rige el Decreto provincial 674/11 en lo que no se oponga (art. 72). Las condiciones generales están en el Pliego Único (Resolución O.P.C. 18/21). El pliego particular del caso hay que pedirlo: puede fijar otros plazos y otras causales de rechazo.
   - Reglas de la Oficina Provincial de Contrataciones que completan ese régimen: montos y autoridades (Decretos 188/23 y 565/23), valor del módulo (Resolución M.E. 1120/24), publicidad (Resolución O.P.C. 58/21, explicada por la Comunicación General 1/2022), comisiones de preadjudicación (Comunicación General 1/2021), desdoblamiento (Comunicación General 2/2021), Manual de Procedimientos (Resolución O.P.C. 17/21), excepciones al Registro de Proveedores (Resolución O.P.C. 24/25), locación de servicios y redeterminación de precios (Resolución O.P.C. 202/20) y convenio marco (Resolución O.P.C. 55/21).
5. Recién después, el Código Civil y Comercial y los dictámenes nacionales, que orientan pero no obligan en la Provincia.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Recurso de reconsideración | 10 días | Ley 141, art. 127 | `adm-reconsideracion` |
| Recurso jerárquico | 15 días | Ley 141, art. 134 | `adm-jerarquico` |
| Recurso de alzada, contra entes autárquicos o descentralizados | 15 días | Ley 141, arts. 134 y 140 | `adm-alzada` |
| Recurso, si la notificación no indicó los recursos | 90 días | Ley 141, art. 54 | `adm-recurso-sin-indicacion` |
| Apelar una sanción provincial de Defensa del Consumidor | 5 días | Ley 962, arts. 12 inc. c) y 38 | `adm-apelacion-consumo` |
| Impugnar una preadjudicación provincial | 2 días desde que se publica en la web oficial, salvo que el pliego particular diga otra cosa | Pliego Único, art. 31 | sin regla: hay que leer el pliego del caso |
| Que dejen subsanar un defecto formal de la oferta | 2 días como mínimo, salvo que el pliego particular diga otra cosa | Pliego Único, art. 20 | sin regla |
| Que la comisión emita el dictamen de preadjudicación | 3 días hábiles, ampliables por otros 3 con fundamento; hasta 10 si hay fondos nacionales o el caso lo amerita | Comunicación General O.P.C. 1/2021, punto 5 | sin regla |
| Publicación y antelación de una licitación pública o privada | 3 + 5, 4 + 8 o 5 + 10 días corridos, según el monto | Resolución O.P.C. 58/21, Anexo I, punto II | sin regla: depende del monto |
| Difusión de una contratación directa | 3 días por compulsa abreviada; 1 día por adjudicación simple | Resolución O.P.C. 58/21, Anexo I, punto III.e y f | sin regla |
| Apelar un apercibimiento o una suspensión del Registro de Proveedores | 15 días desde que se recibió la notificación, ante el Ministerio de Economía | Decreto 674/11, punto 34.17, según el Decreto 788/13 | sin regla |
| Que resuelvan un pedido de redeterminación de precios | 30 días corridos desde la solicitud | Resolución O.P.C. 202/20, Anexo IV, punto 11 | sin regla |
| Reclamo por hechos, omisiones o actos generales | 30 días desde que se conocieron | Ley 141, art. 149 | `adm-reclamo` |
| Revisión de un acto firme | 30 días | Ley 141, art. 142 | `adm-revision` |
| Silencio, si no hay plazo especial | 45 días | Ley 141, art. 102 | `adm-silencio` |
| Silencio después de un pronto despacho | 15 días más | Ley 141, art. 103 | `adm-silencio-pronto-despacho` |
| Que resuelvan la reconsideración | 30 días | Ley 141, art. 129 | `adm-resolver-reconsideracion` |
| Que resuelvan el jerárquico | 30 días | Ley 141, art. 135 | `adm-resolver-jerarquico` |
| Que resuelvan el reclamo | 30 días | Ley 141, art. 151 | `adm-resolver-reclamo` |
| Demanda contra una decisión expresa | 90 días judiciales | Ley 133, art. 24 | `ca-demanda` |
| Demanda por denegatoria tácita | En cualquier momento, salvo prescripción | Ley 133, art. 24 | sin regla: no vence |
| Acción de lesividad | 90 días judiciales desde el dictado de la declaración | Ley 133, art. 83 | `ca-lesividad` |
| Volver al trabajo después de la intimación por abandono | 5 días continuos de inasistencia; hasta 5 hábiles más, por única vez, si acredita que no puede presentarse | Decreto 1797/80, art. 32 inc. b | sin regla: depende de las fechas de las faltas |
| Aplicar una sanción disciplinaria | 3 años desde la falta; se suspende con el sumario | Ley 22.140, art. 38, y Decreto 1797/80, art. 38 | sin regla |

Los plazos de la Ley 141 son en días hábiles administrativos (art. 59). Pedir vista los suspende (art. 50). Un recurso mal calificado, o presentado por error excusable ante un órgano equivocado, igual los interrumpe (art. 65).

Si la notificación omitió decir que el acto agotaba la vía administrativa, el plazo para demandar empieza recién cuando terminan los 90 días del art. 54 de la Ley 141.

Si el plazo lo fija un pliego o un régimen especial, manda ese: hay que pedir el documento y no suponerlo.

## Trampas propias de la Provincia

- Pronto despacho o amparo por mora: si se presenta el pronto despacho, no se puede ir al amparo hasta que pasen los 15 días (Ley 141, art. 103).
- Los recursos no suspenden el acto, salvo norma expresa (Ley 141, art. 106). Hay que pedir la suspensión aparte (art. 107).
- Cesantías: el juez no puede suspenderlas mientras dura el juicio (Ley 133, art. 21 inc. b).
- Empleo público: se demanda ante el Juzgado del Trabajo, no ante el Superior Tribunal (Ley 133, art. 3).
- Cesantía sin sumario: el convenio la declara nula (art. 24.16). La Ley 22.140 la permite por inasistencias y por abandono (arts. 32 y 34). Cada parte va a invocar la suya: hay que tratar las dos y el art. 72 del convenio.
- Abandono: la Ley 22.140 pide más de 5 faltas continuas (art. 32 inc. b), y el decreto exige intimar por telegrama colacionado después de la segunda. Si no hubo intimación, es un punto fuerte del agente.
- Faltas por enfermedad: el convenio pide avisar al superior y presentar el certificado dentro de las 72 horas ante la Dirección de Medicina del Trabajo (art. 66.23.2.1). Si se presentó en otra oficina o más tarde, la otra parte lo va a usar: hay que preguntar fechas, lugar y sello.
- El recurso judicial de los arts. 40 y 41 de la Ley 22.140 es ante cámaras federales: no sirve para un agente provincial.
- Antes de citar el convenio, confirmar que siga vigente: se pactó por 48 meses desde su publicación (art. 71).
- Sanción provincial de Defensa del Consumidor: no va reconsideración ni jerárquico como camino principal, sino apelación ante el Juzgado Civil y Comercial del distrito. Se presenta fundada ante la misma autoridad en 5 días (Ley 962, art. 38).
- Si esa sanción es una multa, hay que depositar antes el total para que admitan la apelación (Ley 962, art. 38). En el mismo plazo se puede pagar el 50 % y cerrar el expediente (art. 41): el cliente tiene que elegir. La ley provincial no prevé la excepción por perjuicio irreparable que sí tiene la nacional.
- Si la cédula indicó un plazo más largo que el de la ley, hay que presentar dentro del legal. Si el legal ya pasó, presentar enseguida, dentro del que indicó la cédula, y plantear que la notificación no cumplió el art. 53 de la Ley 141. El art. 54 habla de no indicar los recursos, no de indicar mal el plazo: es un argumento, no una regla.
- Multa de Defensa del Consumidor: controlar si se resolvió sobre la prueba ofrecida (Ley 962, art. 28) y si el monto se explica con los criterios del art. 45. Si la sanción es por la garantía, controlar también si la infracción existió: plazo de la garantía, reparaciones con su constancia y si se ofreció el cambio (Ley 24.240, arts. 11, 15 y 17).
- Oferta descartada por un papel que faltaba o estaba vencido: la Ley 1015 no deja excluir por omisiones intrascendentes o subsanables, y manda pedir las aclaraciones y dar la oportunidad de corregir los defectos que no son sustanciales (art. 4). Es la primera norma a invocar. La otra parte va a decir que el defecto era sustancial: hay que leer qué dice el pliego. El Decreto 674/11 (art. 34, puntos 51 y 52) y el Pliego Único (arts. 19 y 20) traen la lista de causales de rechazo y los defectos que no lo son, y mandan resolver la duda a favor de la oferta. Si a otro oferente sí le dejaron corregir, sumar la igualdad (art. 3 inc. b).
- Certificado de cumplimiento fiscal: el Pliego Único lo pide (art. 18.5), pero exime de presentarlo si ya está en el Registro de Proveedores (art. 18, último párrafo) y no lo nombra entre las causales de rechazo (art. 19). Hay que preguntar si la empresa está inscripta en el PROTDF y si el certificado vigente estaba ahí. Confirmar si el pliego particular lo agrega como causal (art. 19.10).
- Oferta más barata: en un servicio estandarizado o de uso común, la más conveniente es en principio la de menor precio (Ley 1015, art. 12). Sirve para pedir la adjudicación, pero no obliga: también pesan la calidad y las demás condiciones.
- Impugnar la preadjudicación no es lo mismo que recurrir la adjudicación. La impugnación tiene un plazo muy corto, que puede correr desde la publicación en internet y no desde un aviso al oferente: el que ofertó se compromete a consultar la web (Pliego Único, art. 6). Las normas no coinciden en cómo se cuenta: el pliego habla de días corridos (arts. 3 y 31); la Ley 1015 (art. 28) y el Decreto 674/11 (art. 34, puntos 60, 61 y 104), de días hábiles, y el decreto cuenta desde que vence el anuncio. Conviene presentar dentro del más corto, y si pasó, sostener el de la ley y el decreto, que están por encima del pliego. Vencidos todos, queda el recurso de la Ley 141 contra el acto que adjudica (Ley 1015, art. 32 inc. e), y hay que anticipar que van a decir que se consintió.
- Qué procedimiento correspondía, en la Administración Central y los entes (Decreto 565/23, Anexo I): contratación directa por compulsa abreviada hasta 1.000 módulos, licitación privada hasta 5.000 y pública por encima. En Salud y los hospitales, 2.500 y 6.750. Con el módulo en $ 31.000 (Resolución M.E. 1120/24), da $ 31.000.000 y $ 155.000.000 en el régimen general, y $ 77.500.000 y $ 209.250.000 en Salud. Antes de usarlo hay que confirmar que no haya un valor posterior. Se aplica el que regía cuando se autorizó el procedimiento o, si no hubo ese acto, cuando se difundió en la web (art. 2). La Caja de Previsión Social y la Obra Social de la Provincia tienen sus propios montos: hay que pedirlos.
- Los montos también se controlan con las ofertas: el procedimiento vale si el total no supera el tope de ese tipo (Decreto 565/23, Anexo I).
- Quién podía firmar: autorizar, adjudicar y pagar le toca a una autoridad distinta según el monto (Decreto 565/23, Anexos II y III). Si adjudicó un funcionario de menor jerarquía, es un vicio de competencia para plantear.
- Publicación y antelación (Resolución O.P.C. 58/21, Anexo I, punto II): 3 días de publicación y 5 de antelación hasta 6 veces el tope de la contratación directa; 4 y 8 hasta 20 veces; 5 y 10 por encima. Son días corridos. El primer día de publicación es el mismo en que sale en la web, y la antelación arranca al día siguiente del último (Comunicación General 1/2022, apartados g y h). La apertura tiene que caer en día hábil.
- Plazos reducidos por urgencia: hace falta fundarla en el expediente y no se puede bajar más del 50 % (Resolución O.P.C. 58/21, Anexo I, punto I.d). Quedan en 2 y 3, 2 y 4, o 3 y 5 días (Comunicación General 1/2022, apartado i). La adjudicación simple no se puede reducir.
- Medios obligatorios: la licitación pública va en el Boletín Oficial, un diario y la web; la privada, en la web y con invitación a 5 proveedores; la compulsa abreviada, en la web y con invitación a 3. El Manual (Resolución O.P.C. 17/21) dice otra cosa sobre las 72 horas de la compulsa y el Boletín Oficial en la privada: la propia Oficina aclaró que fue una imprecisión y que prevalece la Resolución 58/21 (Comunicación General 1/2022, apartados a, b y c). No conviene fundar un planteo en eso.
- Dictamen de la comisión de preadjudicación: no es vinculante, pero tiene que explicar por qué una oferta es inadmisible o inconveniente (Comunicación General 1/2021, punto 3). El punto 4 manda interpretar la subsanación a favor de tener más ofertas válidas: sirve contra un descarte formal. No permite mejorar la oferta.
- Qué pasa con la impugnación: la comisión toma conocimiento, dictamina el servicio jurídico, la comisión se expide y la impugnación se resuelve en el acto que adjudica (Manual, cap. II, procesos 14 y 15). Si el acto adjudicó sin tratarla, es un vicio para plantear en el recurso.
- Precio más de un 20 % arriba de lo estimado: hay que justificar la conveniencia, y antes de declarar fracasada la compra por precio hay que pedir una mejora (Manual, cap. II, proceso 13).
- Desdoblamiento: la Ley 1015 lo prohíbe (art. 33). Para la Oficina Provincial de Contrataciones tienen que darse todos los elementos juntos: mismo objeto, 15 días hábiles, misma dependencia y la finalidad de eludir un procedimiento más exigente (Comunicación General 2/2021). Es interpretación del órgano rector: el punto 34.34 del Decreto 674/11 habla de una presunción, y la otra parte se va a apoyar en eso.
- Proveedor no inscripto en el PROTDF: la inscripción es la regla (Ley 1015, art. 24), con las excepciones del punto 34.5 del Decreto 674/11, que hoy se leen con los incisos b, c, d, e, h, j y m del art. 18 de la Ley 1015 (Resolución O.P.C. 24/25, art. 1). También queda exceptuada la compra en remate público (art. 2).
- Redeterminación de precios: solo si el pliego o la solicitud de cotización la previó, si el contrato supera los 6 meses y si la variación llega al 10 % (Resolución O.P.C. 202/20, Anexo IV, puntos 1 y 8). Cubre lo que se cumplió en tiempo y forma. Si el pliego no la previó, hay que buscar otro camino y decirle al cliente que por acá no va.
- Una impugnación presentada fuera de lo que prevé la reglamentación no tiene efecto suspensivo (Ley 1015, art. 29). La suspensión se pide aparte (Ley 141, art. 107).
- Correo electrónico: en contrataciones la notificación por ese medio vale, según lo establezca la reglamentación (Ley 1015, art. 27). No conviene apoyar el caso en que fue por correo, sino en lo que le faltó al contenido (Ley 141, arts. 52 y 53).
- Antes de que el contrato se perfeccione, la administración puede dejar sin efecto la licitación con fundamento y sin indemnizar (Ley 1015, art. 31). Hay que avisarle al cliente que ganar la impugnación no asegura la adjudicación.
- La demanda tiene que apoyarse en los mismos hechos que se plantearon en sede administrativa (Ley 133, art. 13).
- La reconsideración contra un acto definitivo lleva implícito el jerárquico o la alzada (Ley 141, art. 130).

## Qué escritos se usan

- Particular, contra una sanción de Defensa del Consumidor: apelación judicial, o nota para acreditar el pago del 50 %.
- Particular: pedido de vista, reconsideración, jerárquico, alzada, reclamo, pronto despacho, amparo por mora y demanda.
- Administración: dictamen jurídico, proyecto de resolución, nueva notificación, declaración de lesividad y demanda de lesividad.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después las Cámaras. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)», desde 2012. El texto completo está desde 1994.
3. Procuración del Tesoro (https://busquedadictamenes.ptn.gob.ar/): orienta, y a menudo aplica una ley nacional distinta de la provincial.

Buscar siempre también lo que juega en contra, y citar con página y enlace al documento.

## Fuentes

- Leyes 141 y 133, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/Ley%20141-133-110-162.pdf
- Ley provincial 962, texto actualizado de SAIJ (cotejar con el Boletín Oficial): https://www.argentina.gob.ar/normativa/provincial/ley-962-123456789-0abc-defg-164-1000vvorpyel/actualizacion
- Ley provincial 1015, edición digital de la Legislatura: https://legistdf.gob.ar/lp/leyes/Provinciales/LEYP1015.pdf
- Normas de la Oficina Provincial de Contrataciones, con el Decreto 674/11 y el pliego único: https://compras.tierradelfuego.gob.ar/?page_id=11
- Decretos 1543/2012 y 788/2013, que modificaron el 674/11, en la página pública del Tribunal de Cuentas: https://www.tcptdf.gob.ar/normativa-mas-info/142. El 788/2013 nombra otro modificatorio, el Decreto 2184/2012, que no se encontró publicado.
- Pliegos provinciales recientes que repiten el plazo de 2 días para impugnar la preadjudicación: https://compras.tierradelfuego.gob.ar/wp-content/uploads/2026/09/res.-lic-priv-05-2026.pdf (art. 34) y https://compras.tierradelfuego.gob.ar/wp-content/uploads/2025/07/disposicion-ddgam-n-120-25-llamado-licitacion-privada-n-02-25-y-pliego.pdf (art. 31)
- Ley 24.240, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm
- Constitución de la Provincia: https://www.tierradelfuego.gob.ar/wp-content/uploads/2025/06/const_tdf.pdf
- Convenio colectivo general de la Administración Pública Provincial: https://secretariageneral.tierradelfuego.gob.ar/wp-content/uploads/2023/07/CCTG-ADMINISTRACION-PUBLICA-PROVINCIAL.pdf
- Ley 22.140, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/16169/texact.htm
- Decreto 1797/80, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/19201/texact.htm',
  'vigente'
) on conflict (materia) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

commit;
