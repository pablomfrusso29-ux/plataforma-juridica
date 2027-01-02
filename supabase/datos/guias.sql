-- Generado por scripts/guias-a-sql.py desde supabase/datos/guias: no editar a mano.

begin;

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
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
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'amparo',
  'Amparo y cobertura de salud en Tierra del Fuego',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['cp-tdf-020', 'cp-tdf-043', 'cp-tdf-053', 'ley-tdf-1496-001', 'ley-tdf-1496-003', 'ley-tdf-1496-004', 'ley-tdf-1496-005', 'ley-tdf-1496-006', 'ley-tdf-1496-007', 'ley-tdf-1496-009', 'ley-tdf-1496-010', 'ley-tdf-1496-011', 'ley-tdf-1496-014', 'ley-tdf-1496-016', 'ley-tdf-1496-017', 'ley-tdf-1496-019', 'ley-tdf-1496-020', 'ley-tdf-1496-022', 'ley-tdf-133-017', 'ley-tdf-133-018', 'ley-tdf-133-019', 'ley-tdf-147-165', 'ley-tdf-147-224', 'ley-tdf-162-013', 'ley-tdf-1071-001', 'ley-tdf-1071-002', 'ley-tdf-1071-003', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo provincial, con la cobertura de salud como caso más común. Contra una obra social nacional o una prepaga puede corresponder la justicia federal: hay que revisar la competencia antes de usarla.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿La obra social es provincial, nacional o una prepaga? ¿Quién es el titular?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Ley provincial 1496, que regula el amparo del art. 43 de la Constitución provincial: cuándo procede (art. 3), ante quién (art. 4), qué lleva el escrito (art. 5), cautelar (art. 9) y prueba (arts. 10 y 11).
2. Ley 24.901, arts. 1, 2, 34 y 39: cobertura total de las prestaciones básicas para las personas con discapacidad. Obliga a las obras sociales de la Ley 23.660.
3. Ley provincial 1071, art. 1: la obra social de la Provincia se rige por su ley y por las Leyes 23.660 y 23.661. Es el apoyo para aplicarle la 24.901, y hay que decir que el abogado lo confirme.
4. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.
5. Constitución provincial, arts. 20 y 53: discapacidad y salud.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Contestar el amparo | 3 días, sin plazo de gracia | Ley 1496, art. 7 | `amp-contestacion` |
| Apelar la sentencia, el rechazo o una cautelar, con el recurso fundado | 2 días, sin plazo de gracia | Ley 1496, art. 16 | `amp-apelacion` |
| Casación | 2 días, sin plazo de gracia | Ley 1496, art. 17 | `amp-casacion` |
| El juez decide si lo admite | 2 días desde que se presenta | Ley 1496, art. 6 | sin regla: corre para el juez |
| Caducidad por falta de impulso | 30 días; no se cuentan las ferias | Ley 1496, art. 19 | sin regla |

## Trampas propias de la Provincia

- Si el daño es inminente, el amparo es el camino principal y su escrito es «Demanda». Un recurso administrativo no frena el corte: la reconsideración se resuelve en 30 días (Ley 141, art. 129).
- La reconsideración con pedido de suspensión se puede presentar el mismo día, como resguardo. Sirve porque la Ley 133, que se aplica en forma supletoria a la cautelar contra una autoridad pública, pide haber planteado antes la suspensión ante la Administración si el acto todavía se puede impugnar (Ley 1496, art. 9, y Ley 133, art. 19). Nunca demora el amparo.
- Hay que explicar por qué no existe otra vía más idónea (art. 3) y por qué el daño es actual o inminente (art. 6): por eso lo pueden rechazar sin trámite.
- Hay que mostrar la arbitrariedad: qué no explicó la nota, qué informe no consideró, qué venía cubriendo.
- La cautelar se resuelve con una vista de dos días, salvo urgencia: pedir que se dicte sin sustanciar (art. 9).
- En enero hay feria judicial: pedir que se habiliten días y horas (Ley 147, art. 165).
- La competencia contra una autoridad pública es del juzgado civil y comercial del distrito donde la decisión tiene efecto; en empleo público, el del trabajo (art. 4).
- Toda la prueba documental va con el escrito, con tres testigos como máximo (arts. 10 y 11). La pericia es excepcional.
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.
- No paga tasa si no se lo rechaza (Ley 162, art. 13 inc. b). No lleva mediación previa: la Ley 804 no lo nombra (art. 18).

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: recurso de reconsideración y pedido de suspensión, con el informe médico.
- Después: apelación en dos días, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Ley provincial 1496: https://www.argentina.gob.ar/normativa/provincial/ley-1496-123456789-0abc-defg-694-1000vvorpyel/actualizacion
- Ley provincial 1071: https://www.argentina.gob.ar/normativa/provincial/ley-1071-123456789-0abc-defg-665-1000vvorpyel/actualizacion
- Ley provincial 147, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf
- Ley provincial 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
- Ley provincial 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
- Leyes provinciales 133 y 141 y Constitución provincial: textos cargados en la app.
- Ley 24.901: https://www.argentina.gob.ar/normativa/nacional/ley-24901-47677/actualizacion
- Ley 26.061: https://www.argentina.gob.ar/normativa/nacional/ley-26061-110778/actualizacion',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'cobro',
  'Cobro de pesos y facturas impagas en Tierra del Fuego',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['ley-tdf-804-004', 'ley-tdf-804-007', 'ley-tdf-804-018', 'ley-tdf-804-019', 'ley-tdf-804-020', 'ley-tdf-147-020', 'ley-tdf-147-335', 'ley-tdf-147-336', 'ley-tdf-147-338', 'ley-tdf-147-340', 'ley-tdf-147-346', 'ley-tdf-162-002', 'ley-tdf-162-004', 'ley-tdf-162-009', 'ley-tdf-162-013']::text[],
  'Esta guía cubre deudas de dinero sin un título ejecutivo: facturas, presupuestos aceptados, préstamos sin pagaré. Con cheque, pagaré o un reconocimiento con firma certificada hay que mirar el juicio ejecutivo.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
2. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
3. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
4. Ley provincial 804, art. 18 incs. a y b: mediación previa y obligatoria en las acciones de cobro y de cumplimiento de contrato.
5. Ley provincial 147, arts. 20.3, 335, 336 y 338: juez y tipo de proceso. Art. 340.3: se puede pedir antes la intimación y los documentos.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Duración de la mediación | Hasta 45 días hábiles desde que se fija el primer encuentro | Ley 804, art. 19 | sin regla |
| Recusar al mediador | 3 días desde que se notifica la designación | Ley 804, Anexo III, art. 2 | `civ-recusar-mediador` |
| Contestar la demanda en el ordinario | 20 días | Ley 147, art. 352.1 | `civ-contestacion-ordinario` |
| Contestar la demanda en el sumario | 10 días | Ley 147, art. 431.1 | `civ-contestacion-sumario` |

## Trampas propias de la Provincia

- Sin la constancia de la mediación no se puede iniciar la demanda (Ley 804, art. 18). En los procesos de ejecución es optativa.
- El acuerdo de mediación equivale a una sentencia y se ejecuta sin homologarlo (Ley 804, arts. 7 y 8): es una buena salida para un pago en cuotas.
- La prescripción se suspende desde que el Centro recibe el formulario (Ley 804, art. 19). Reconocer la deuda, también con un pago parcial o un audio que se pueda probar, la interrumpe (Código Civil y Comercial, art. 2545).
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- El tipo de proceso depende del monto comparado con la tasa de los juicios de monto indeterminado vigente ese día: ordinario, sumario si no pasa de 125 veces, sumarísimo si no pasa de 62 (Ley 147, arts. 335, 336 y 338). Una factura común no es título ejecutivo.
- La tasa es el 3% de lo que se reclama, con los intereses ya devengados, y la mitad se paga al iniciar (Ley 162, arts. 2, 4 y 9).
- Sin interés pactado no se pone una tasa de memoria: se pide la que corresponda por el art. 768 y se muestra de qué fallo o norma sale.
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.

## Qué escritos se usan

- Quien reclama: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, requerimiento de mediación, demanda, pedido de embargo preventivo.
- Quien es reclamado: respuesta a la intimación, observación de la factura, contestación de demanda.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Ley provincial 147, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf
- Ley provincial 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
- Ley provincial 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'danos',
  'Daños y accidentes de tránsito en Tierra del Fuego',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['ley-tdf-804-004', 'ley-tdf-804-007', 'ley-tdf-804-018', 'ley-tdf-804-019', 'ley-tdf-804-020', 'ley-tdf-147-020', 'ley-tdf-147-335', 'ley-tdf-147-336', 'ley-tdf-147-346', 'ley-tdf-162-004', 'ley-tdf-162-009', 'ley-tdf-162-013', 'ley-nac-17418-109', 'ley-nac-17418-118', 'ley-nac-24449-040', 'ley-nac-24449-041', 'ley-nac-24449-044', 'ley-nac-24449-064', 'ley-nac-24449-068']::text[],
  'Esta guía cubre los daños entre particulares y los choques. El accidente de trabajo, la mala praxis y los reclamos contra el Estado tienen sus propias reglas: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 1757, 1758 y 1769: en un choque la responsabilidad del dueño y del guardián es objetiva. Art. 1729: el hecho de la víctima la puede limitar o excluir.
2. Código Civil y Comercial, arts. 1737 a 1746: qué daños se pagan. La incapacidad es el art. 1746 y las consecuencias no patrimoniales, el art. 1741.
3. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba, ante el juez del lugar del hecho o del domicilio de la aseguradora.
4. Ley 24.449, arts. 41, 44 y 64: prioridad de paso, semáforo y presunción contra quien cometió una infracción relacionada con el accidente. Con luz amarilla hay que detenerse si no se alcanza a pasar antes de la roja (art. 44). El casco es obligatorio en moto (art. 40 inc. j).
5. Ley provincial 804, art. 18 inc. c: mediación previa y obligatoria en daños y perjuicios.
6. Ley provincial 147, arts. 20.4, 335 y 336: juez del lugar del hecho o del domicilio del demandado, y tipo de proceso.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción de la acción de daños | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Duración de la mediación | Hasta 45 días hábiles desde que se fija el primer encuentro | Ley 804, art. 19 | sin regla |
| Recusar al mediador | 3 días desde que se notifica la designación | Ley 804, Anexo III, art. 2 | `civ-recusar-mediador` |
| Contestar la demanda en el ordinario | 20 días | Ley 147, art. 352.1 | `civ-contestacion-ordinario` |
| Contestar la demanda en el sumario | 10 días | Ley 147, art. 431.1 | `civ-contestacion-sumario` |

## Trampas propias de la Provincia

- Sin la constancia de la mediación no se puede iniciar la demanda, salvo lo cautelar, que se pide directo al juez (Ley 804, art. 18).
- La prescripción se suspende desde que el Centro de Mediación recibe el formulario hasta que se entrega la constancia de cierre (Ley 804, art. 19). La regla nacional es distinta (Código Civil y Comercial, art. 2542): no conviene llegar justo.
- La carta documento suspende la prescripción una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541). Negociar con la aseguradora no la suspende por sí solo.
- El tipo de proceso depende del monto comparado con la tasa de los juicios de monto indeterminado vigente ese día: ordinario, sumario si no pasa de 125 veces, sumarísimo si no pasa de 62 (Ley 147, arts. 335, 336 y 338). Hay que decirlo y dejar que el abogado lo confirme.
- La tasa es el 3% de lo que se reclama, y la mitad se paga al iniciar (Ley 162, arts. 2, 4 y 9), salvo beneficio de litigar sin gastos (art. 13 inc. a).
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra (el casco, el semáforo en amarillo) se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- El casco importa si agravó la lesión: en una lesión que el casco no protege, no cambia el daño.
- Aceptar el pago total de la aseguradora cierra el reclamo. Los gastos de sanatorio los tiene que pagar de inmediato, y no vale la renuncia que se firme por ese pago (Ley 24.449, art. 68).
- Si volvía del trabajo o iba, puede haber además un reclamo por accidente de trabajo.

## Qué escritos se usan

- Quien reclama: carta documento al conductor, al dueño y a la aseguradora; requerimiento de mediación; demanda con citación en garantía; beneficio de litigar sin gastos.
- Quien es reclamado: denuncia a su aseguradora, contestación con la citación en garantía.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Ley provincial 147, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf
- Ley provincial 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
- Ley provincial 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
- Ley 17.418: https://www.argentina.gob.ar/normativa/nacional/ley-17418-39520/actualizacion
- Ley 24.449: https://www.argentina.gob.ar/normativa/nacional/ley-24449-818/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'familia',
  'Alimentos y mediación previa en Tierra del Fuego',
  array['familia', 'alimento', 'alimentari']::text[],
  array['ley-tdf-147-148', 'ley-tdf-147-168', 'ley-tdf-147-433', 'ley-tdf-147-586', 'ley-tdf-147-587', 'ley-tdf-147-588', 'ley-tdf-147-589', 'ley-tdf-147-590', 'ley-tdf-147-591', 'ley-tdf-147-592', 'ley-tdf-147-593', 'ley-tdf-147-594', 'ley-tdf-147-595', 'ley-tdf-147-596', 'ley-tdf-147-598', 'ley-tdf-147-599', 'ley-tdf-804-004', 'ley-tdf-804-007', 'ley-tdf-804-008', 'ley-tdf-804-018', 'ley-tdf-804-019', 'ley-tdf-804-020', 'ley-tdf-804-x3-001', 'ley-tdf-804-x3-002', 'ley-tdf-804-x3-004', 'ley-tdf-804-x3-006', 'ley-tdf-804-x3-007', 'ley-tdf-804-x3-008', 'ley-tdf-531-003', 'ley-tdf-531-004', 'ley-tdf-531-005', 'ley-tdf-521-068', 'ley-tdf-162-013', 'ley-tdf-1384-050', 'ley-tdf-1384-054', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'Esta guía cubre alimentos y mediación previa. Violencia, cuidado personal, autorización de viaje, divorcio y filiación van a tener la suya: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama la cuota o se la reclaman?
2. ¿Para quién es? Edad de cada hijo, con quién vive y quién lo cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
3. ¿El otro progenitor reconoció a los hijos?
4. ¿Hubo un reclamo antes: carta documento, mediación o denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
5. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
6. ¿De qué trabaja quien tiene que pagar y cuánto gana? Si es informal: cuántos días al mes y cuánto por día.
7. ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hay violencia? Si la hay, primero la protección de la Ley provincial 1022, y sin esperar para demandar los alimentos.
9. Si el cliente es el demandado: ¿qué día lo notificaron, para cuándo es la audiencia y puede ir? Si no puede, ¿cómo se prueba?
10. ¿Se quiere reclamar lo gastado antes de la demanda? ¿En el mismo juicio o aparte? Lo decide el abogado.

## Qué normas mirar primero

1. Ley provincial 147, arts. 586 a 599: el juicio de alimentos, y litisexpensas.
2. Código Civil y Comercial: arts. 658 a 670 (hijos), 537 a 554 (parientes y reglas comunes), 432 a 434 (cónyuges) y 716 (juez del centro de vida del niño).
3. Ley provincial 804: mediación previa y obligatoria en alimentos (art. 18 inc. e), y su reglamento de procedimiento (Anexo III).
4. Ley provincial 521, de protección integral de niños: completa a la 147. Los arts. 262, 264, 265 y 266 de la Ley 147 no se aplican a los menores de 21 años (art. 68).
5. Ley provincial 1022, si hay violencia.
6. Ley provincial 531: registro de deudores alimentarios.
7. Ley nacional 13.944: delito de incumplimiento de los deberes de asistencia familiar.
8. Costos: la demanda de alimentos no paga tasa de justicia (Ley 162, art. 13 inc. i). Para los honorarios, la base son dos años de cuota y, en un incidente, un año de la diferencia (Ley 1384, art. 54).

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |
| Apelar la sentencia de alimentos, con el recurso fundado | 5 días | Ley 147, art. 433.2 | `civ-apelacion-sumarisimo` |
| Pagar después de la intimación; si no, embargo y venta | 5 días | Ley 147, art. 596 | `civ-pago-alimentos` |
| Recusar al mediador | 3 días desde que se notifica la designación | Ley 804, Anexo III, art. 2 | `civ-recusar-mediador` |
| Primera reunión de la mediación | 10 días hábiles desde que el Centro recibe el formulario | Ley 804, Anexo III, art. 6 | sin regla: corre para el Centro |
| Duración de la mediación | Hasta 45 días hábiles desde que se fija el primer encuentro; las partes pueden prorrogarla | Ley 804, art. 19 | sin regla |
| Audiencia preliminar | Dentro de los 10 días de presentada la demanda | Ley 147, art. 587.1 | sin regla: corre para el juez |
| Sentencia, si no hay acuerdo | 5 días desde que se produjo la prueba de la parte actora | Ley 147, art. 592.1 | sin regla: corre para el juez |
| Aumento de la cuota | Rige desde que se notifica el pedido | Ley 147, art. 598.2 | sin regla: no vence |
| Caducidad de instancia por falta de impulso | 3 meses; no se cuentan las ferias judiciales ni las suspensiones | Ley 147, arts. 326.2 y 327 | sin regla: la calcula la ficha del expediente, como sumarísimo |
| Inscribir en el registro de deudores | 3 cuotas seguidas, o 5 alternadas en 24 meses | Ley 531, art. 3 | sin regla |

Los días son hábiles judiciales: los inhábiles no se cuentan (Ley 147, art. 168.2).

El plazo de cinco días para apelar sale de un fallo: el Superior Tribunal aplicó las reglas del sumarísimo por el art. 543 del Código Civil y Comercial (expte. 2734/20, mayo de 2021).

## Trampas propias de la Provincia

- Apelar en 15 días: es tarde. Son 5 (Superior Tribunal, 2734/20). La apelación no frena el cobro si la sentencia fijó alimentos (Ley 147, art. 595).
- Apelar lo resuelto en un incidente de aumento, reducción o cese: la Ley 147 los tramita como incidentes (art. 598.1), y las interlocutorias se apelan en 6 días (art. 276.1), pero el art. 554 del Código Civil y Comercial también manda usar el proceso más breve. Ningún fallo leído lo resuelve: conviene presentar dentro de los 5.
- Contestar traslados dentro del juicio: en el sumarísimo son 3 días (Ley 147, art. 433.2). Ningún fallo leído dice si eso alcanza a todo el juicio de alimentos: conviene contestar dentro de los 3.
- Caducidad: se toman los 3 meses del sumarísimo, no los 6 del ordinario (Ley 147, art. 326.2). Es el criterio de trabajo de la app: ningún fallo leído lo trata. Corre también contra los menores, salvo que no tengan representación legal en el juicio (art. 330), y se suspende mientras el expediente está en mediación (art. 329.6).
- Sin mediación previa no se puede iniciar la demanda, pero la cuota provisoria se pide directo al juez, que la resuelve antes de derivar a mediación (Ley 804, art. 18).
- El acuerdo de mediación equivale a una sentencia, pero si hay hijos menores necesita la aprobación del Ministerio Pupilar (Ley 804, art. 7).
- Desde cuándo se debe: la Ley 147 dice desde que se presenta el formulario de mediación (art. 592.1), y así lo confirmó la Cámara Norte (11299/2025). La intimación anterior sirve solo si se demanda dentro de los seis meses. Los provisorios fijados en un expediente de violencia no salvan ese plazo (mismo fallo).
- Lo gastado antes de ese momento no lo reclama el hijo, sino el progenitor que lo cuidó, por derecho propio (Código Civil y Comercial, art. 669). El fallo 1882/14 del Superior Tribunal le negó el reclamo a la hija con el Código anterior.
- La demanda lleva en un mismo escrito el vínculo, el caudal aproximado del otro y toda la prueba (Ley 147, art. 586). Sin datos de los ingresos, la cuota puede salir más baja (Cámara Norte, 11400/2025).
- Audiencia: si falta el demandado sin justificar, el juez dicta sentencia en el acto (art. 588) y queda notificado aunque no reciba otra cédula (Superior Tribunal, 2539/18). Si falta quien reclama, se fija otra (art. 589). La falta se justifica una sola vez (art. 590).
- Defensa del demandado: solo puede acompañar documentos y pedir informes que no demoren la sentencia (art. 591).
- Lo que ofrece quien debe pagar no obliga al juez. Los pagos en especie sin probar no se descuentan (Cámara Norte, 11417/2025).
- Porcentajes: los fallos leídos muestran 13%, 15%, 20% y 30% en casos muy distintos. Se muestran como ejemplos, cada uno con su fallo; no hay que recomendar uno.
- El descuento directo del sueldo no es un embargo en sentido técnico (Cámara Norte, 11417/2025). El empleador que no cumple la orden responde por la deuda (Código Civil y Comercial, art. 551).
- Costas: van a cargo del alimentante aunque la cuota salga menor que la pedida, salvo un reclamo manifiestamente infundado u obstruccionista (Superior Tribunal, 2865/21).
- Liquidación: lleva los ajustes que fijó la sentencia y los intereses desde el vencimiento de cada cuota, y descuenta lo pagado como provisorio (Cámara Norte, 11287/2025). Quien la impugna conviene que presente su propia planilla.
- Tasa de interés de las cuotas devengadas durante el juicio: la Cámara Sur usó, por mayoría, el promedio entre la tasa activa máxima y la pasiva mínima del Banco de Tierra del Fuego (1633/2024). El fallo leído de la Cámara Norte no dice qué tasa usar. Para el incumplimiento de una cuota ya fijada, el art. 552 del Código Civil y Comercial manda la más alta que cobran los bancos, más la que agregue el juez. Hay que mostrar la tasa con su fallo y que el abogado la confirme.
- Intereses que la sentencia no nombró: se pueden liquidar igual (Cámara Sur, 1633/2024). Conviene pedirlos siempre en la demanda.
- Casación contra lo resuelto sobre una liquidación: no procede, salvo que se pruebe un perjuicio irreparable (Superior Tribunal, 3487/2025).
- Notificar la demanda: el juez tiene que ordenar que la cédula lleve el texto de la Ley 531 (art. 5 de esa ley).
- El art. 597 de la Ley 147 habla del divorcio por culpa, que el Código Civil y Comercial ya no prevé: no conviene fundar un planteo en ese artículo.
- La denuncia penal y el registro de deudores son caminos distintos: la Ley 13.944 castiga no dar lo indispensable para la subsistencia, y la inscripción en el registro la ordena el juez (Ley 531, art. 4).

## Qué escritos se usan

- Quien reclama: intimación por carta documento, requerimiento de mediación, pedido de cuota provisoria, demanda, demanda con pedido de cuota provisoria en el mismo escrito, liquidación, intimación de pago y embargo, inscripción en el registro de deudores.
- Los provisorios y la demanda van juntos o por separado: lo elige el abogado. Si van juntos y ya hubo mediación, se acompaña la constancia; si todavía no la hubo, el juez resuelve la cuota provisoria antes de derivar a mediación (Ley 804, art. 18).
- Quien es reclamado: presentación para la audiencia con documentos y pedido de informes, impugnación de la liquidación.
- Ambos: justificación de la inasistencia, apelación, incidente de aumento, reducción o cese.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso, porque la Norte y la Sur pueden diferir. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra, y citar con página y enlace al documento. Los fallos de familia se citan con las partes en iniciales, como los publica Juris.

## Fuentes

- Ley provincial 147, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf
- Leyes provinciales en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 531: https://www.argentina.gob.ar/normativa/provincial/ley-531-123456789-0abc-defg-320-1000vvorpyel/actualizacion
  - Ley 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
  - Ley 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
  - Ley 1384: https://www.argentina.gob.ar/normativa/provincial/ley-1384-123456789-0abc-defg-878-1000vvorpyel/actualizacion
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Fallos del Superior Tribunal en Juris: 1882/14 (https://juris.justierradelfuego.gov.ar/fallo/91748), 2539/18 (https://juris.justierradelfuego.gov.ar/fallo/96894), 2734/20 (https://juris.justierradelfuego.gov.ar/fallo/101900), 2865/21 (https://juris.justierradelfuego.gov.ar/fallo/103746) y 3487/2025 (https://juris.justierradelfuego.gov.ar/fallo/114043).
- Fallos de Cámara en Juris: 11299/2025 (https://juris.justierradelfuego.gov.ar/fallo/111923), 11287/2025 (https://juris.justierradelfuego.gov.ar/fallo/111720), 11400/2025 (https://juris.justierradelfuego.gov.ar/fallo/111913), 11417/2025 (https://juris.justierradelfuego.gov.ar/fallo/112483) y 1633/2024 (https://juris.justierradelfuego.gov.ar/fallo/111600).',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'laboral',
  'Despido y registración en el empleo privado en Tierra del Fuego',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-nac-20744-009', 'ley-nac-20744-012', 'ley-nac-20744-015', 'ley-nac-20744-020', 'ley-nac-20744-023', 'ley-nac-20744-052', 'ley-nac-20744-055', 'ley-nac-20744-057', 'ley-nac-20744-058', 'ley-nac-20744-063', 'ley-nac-20744-066', 'ley-nac-20744-067', 'ley-nac-20744-068', 'ley-nac-20744-069', 'ley-nac-20744-070', 'ley-nac-20744-071', 'ley-nac-20744-074', 'ley-nac-20744-075', 'ley-nac-20744-080', 'ley-nac-20744-081', 'ley-nac-20744-084', 'ley-nac-20744-085', 'ley-nac-20744-086', 'ley-nac-20744-087', 'ley-nac-20744-088', 'ley-nac-20744-090', 'ley-nac-20744-092', 'ley-nac-20744-092-bis', 'ley-nac-20744-093', 'ley-nac-20744-094', 'ley-nac-20744-095', 'ley-nac-20744-121', 'ley-nac-20744-123', 'ley-nac-20744-124', 'ley-nac-20744-125', 'ley-nac-20744-128', 'ley-nac-20744-131', 'ley-nac-20744-132-bis', 'ley-nac-20744-133', 'ley-nac-20744-135', 'ley-nac-20744-140', 'ley-nac-20744-145', 'ley-nac-20744-150', 'ley-nac-20744-154', 'ley-nac-20744-155', 'ley-nac-20744-156', 'ley-nac-20744-178', 'ley-nac-20744-182', 'ley-nac-20744-196', 'ley-nac-20744-201', 'ley-nac-20744-203', 'ley-nac-20744-208', 'ley-nac-20744-209', 'ley-nac-20744-210', 'ley-nac-20744-211', 'ley-nac-20744-212', 'ley-nac-20744-213', 'ley-nac-20744-218', 'ley-nac-20744-219', 'ley-nac-20744-220', 'ley-nac-20744-221', 'ley-nac-20744-222', 'ley-nac-20744-223', 'ley-nac-20744-223-bis', 'ley-nac-20744-224', 'ley-nac-20744-231', 'ley-nac-20744-232', 'ley-nac-20744-233', 'ley-nac-20744-234', 'ley-nac-20744-240', 'ley-nac-20744-241', 'ley-nac-20744-242', 'ley-nac-20744-243', 'ley-nac-20744-244', 'ley-nac-20744-245', 'ley-nac-20744-245-bis', 'ley-nac-20744-246', 'ley-nac-20744-247', 'ley-nac-20744-250', 'ley-nac-20744-252', 'ley-nac-20744-255', 'ley-nac-20744-255-bis', 'ley-nac-20744-256', 'ley-nac-20744-257', 'ley-nac-20744-260', 'ley-nac-20744-276', 'ley-nac-20744-277', 'ley-nac-24013-007-ter', 'ley-nac-24013-007-quater', 'ley-nac-24013-098', 'ley-nac-24013-104', 'ley-nac-24013-113', 'ley-nac-24013-115', 'ley-nac-11544-001', 'ley-nac-27742-099', 'ley-nac-27742-100', 'ley-nac-27802-055', 'ley-nac-27802-058', 'ley-nac-27802-064', 'ley-nac-27802-068', 'ley-nac-27802-168', 'ley-nac-27802-171', 'ley-nac-23551-048', 'ley-nac-23551-050', 'ley-nac-23551-052', 'ley-tdf-147-080', 'ley-tdf-147-329', 'ley-tdf-147-360', 'ley-tdf-147-362', 'ley-tdf-147-365', 'ley-tdf-147-407', 'ley-tdf-147-431', 'ley-tdf-147-638', 'ley-tdf-147-639', 'ley-tdf-147-640', 'ley-tdf-147-641', 'ley-tdf-147-642', 'ley-tdf-147-643', 'ley-tdf-147-644', 'ley-tdf-147-645', 'ley-tdf-147-646', 'ley-tdf-147-647', 'ley-tdf-147-648', 'ley-tdf-110-053', 'ley-tdf-162-013', 'ley-tdf-804-007', 'ley-tdf-804-018', 'ley-tdf-804-021']::text[],
  'Esta guía cubre el despido, la registración irregular y, si el cliente es el empleador, los conflictos durante la relación, del trabajador privado regido por la Ley de Contrato de Trabajo (LCT). No sirve para empleo público, accidentes de trabajo, casas particulares, trabajo agrario ni construcción: tienen régimen propio.

Todo lo que nace de una misma relación laboral contra el mismo empleador es un solo problema: despido, fecha de ingreso o sueldo mal registrados, horas extra, salarios, aguinaldo, vacaciones y certificado de trabajo. Va en un solo telegrama y en una sola demanda. Se separa solo si el reclamo es contra otra persona o va por otra vía, como un accidente de trabajo.

La guía sirve para los dos lados. Primero se define a quién se representa. Si el cliente es el empleador, manda la parte «Si el cliente es el empleador»; lo que se aconseja para el trabajador muestra qué puede hacer la otra parte, y no se le recomienda a la empresa.

## Qué preguntar primero

1. ¿El cliente es el trabajador o el empleador? Las preguntas que siguen son para el trabajador; las del empleador están en su parte.
2. ¿Cómo terminó la relación y qué día? ¿Lo despidieron, se consideró despedido, renunció o firmó un acuerdo? ¿Hay comunicación escrita y qué dice, palabra por palabra?
3. ¿Qué día empezó de verdad y qué fecha figura en el recibo?
4. ¿Cuánto cobraba por mes en el último año, qué parte figuraba en el recibo y cómo le pagaban el resto?
5. ¿Qué tareas hacía, con qué categoría y qué convenio figura en el recibo? ¿Cuál es el básico y cuántos años de antigüedad le pagaban? ¿Cuántas personas trabajan en la empresa?
6. ¿Qué días y horarios cumplía? ¿Hizo horas extra? ¿Cuántas por semana y desde cuándo?
7. ¿Qué telegramas o cartas documento se mandaron, qué día se recibió cada una y qué se contestó?
8. ¿Qué cobró al irse y qué firmó? ¿Le entregaron el certificado de trabajo?
9. ¿Estaba embarazada, de licencia, enfermo o con actividad gremial? ¿Hubo un motivo discriminatorio?
10. ¿Quién puede declarar y qué mensajes, transferencias o planillas hay?

## Qué normas mirar primero

1. La causa del despido: LCT, arts. 242 (injuria) y 243 (la causa va por escrito, clara, y después no se puede cambiar). Si el que rompe el contrato es el trabajador, art. 246.
2. Lo que se cobra si no hay justa causa:
   - Antigüedad: art. 245. Un mes de la mejor remuneración mensual, normal y habitual por año de servicio o fracción mayor de tres meses. No entran el aguinaldo, las vacaciones ni los premios que no son mensuales. Las horas extra habituales entran, por el promedio de los últimos seis meses o del último año si conviene más. Tiene un tope de tres veces el promedio del convenio, pero nunca puede quedar por debajo del 67% de la remuneración, ni de un mes de sueldo.
   - Preaviso: arts. 231 y 232. Un mes hasta cinco años de antigüedad; dos meses si es mayor. En una pequeña empresa, de hasta 40 trabajadores y con facturación menor al límite de su actividad, es de un mes con cualquier antigüedad: lo confirma el abogado (Ley 24.467, arts. 83 y 95).
   - Integración del mes de despido: art. 233. Son los salarios de los días que faltan: sumados a los días trabajados dan un sueldo, no más.
3. Lo que se cobra siempre, cualquiera sea la causa: días trabajados (art. 74), aguinaldo proporcional (art. 123) y vacaciones no gozadas (art. 156).
4. Registración: arts. 52 (registro ante ARCA), 55 (sin registro, se presume lo que dice el trabajador), 23 (presunción de contrato) y 57 (silencio del empleador ante una intimación). Ley 24.013, art. 7 ter: la irregularidad se informa a ARCA.
5. Aportes retenidos y no depositados: art. 132 bis.
6. Certificado de trabajo: art. 80, y Resolución General ARCA 5848/2026.
7. Horas extra: art. 201 y Ley 11.544, art. 1 (8 horas por día o 48 por semana).
8. Agravantes: arts. 178 y 182 (embarazo y maternidad) y 245 bis (discriminación).
9. Actualización del crédito: art. 276 (IPC más 3% anual).
10. El juicio: Ley provincial 147, arts. 638 a 649. Tramita ante el Juzgado de Primera Instancia del Trabajo (Ley provincial 110, art. 53).

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Reclamar los créditos laborales | 2 años; el reclamo ante la autoridad administrativa del trabajo interrumpe, por no más de 6 meses | LCT, arts. 256 y 257 | sin regla: son años |
| Que el empleador conteste una intimación | El plazo que se fije, nunca menos de 2 días hábiles | LCT, art. 57 | sin regla: corre para el empleador |
| Pagar la liquidación y las indemnizaciones | 4 días hábiles desde la extinción, si cobraba por mes o quincena; 3, si cobraba por semana | LCT, arts. 128 y 255 bis | sin regla: corre para el empleador |
| Entregar el certificado de trabajo | 45 días hábiles desde la extinción | LCT, art. 80 | sin regla: corre para el empleador |
| Cuestionar una sanción disciplinaria | 30 días corridos desde que se notifica | LCT, art. 67 | sin regla |
| Pedir la prestación por desempleo | 90 días desde el cese; si se pide después, se descuentan los días de más | Ley 24.013, art. 115 | sin regla |
| Contestar la demanda, si el juzgado ordena hacerlo por escrito | 10 días | Ley 147, art. 431.1 | `civ-contestacion-sumario` |
| Ofrecer la prueba, si se contesta en la audiencia | 3 días después de la audiencia, o en ella | Ley 147, art. 642.3 | `lab-ofrecer-prueba` |
| Apelar la sentencia definitiva o lo resuelto sobre una cautelar | 6 días | Ley 147, art. 646 | `lab-apelacion-definitiva` |
| Recurso de casación | 15 días | Ley 147, art. 288 | `civ-casacion` |

Los plazos del juicio son en días hábiles judiciales (Ley 147, art. 168.2).

## Trampas propias de la Provincia

### Del juicio en Tierra del Fuego

- Cómo se contesta la demanda: manda la providencia que corre el traslado. La Ley 147 prevé que sea en la audiencia de conciliación, si no hay acuerdo (art. 642.2). Pero hay juzgados que ordenan contestar antes por escrito, en los 10 días del sumario (arts. 431.1 y 638). Leer la cédula palabra por palabra: si da un plazo, corre desde la notificación y no se espera la audiencia.
- La demanda tiene que nombrar todos los rubros. El juez puede dar más plata que la pedida, pero no un rubro que no se reclamó (Ley 147, art. 646).
- Se apela en 6 días, no en 15 (Ley 147, art. 646).
- El despedido que no cobró puede pedir una cautelar sin probar el peligro en la demora y sin dar caución. Si el reclamo aparece acreditado, el juez la tiene que dictar en 48 horas (Ley 147, arts. 643.1 y 643.3). Si el cliente es el trabajador, conviene ofrecerla siempre.
- Mediación o conciliación previa: la Ley 804 no nombra el juicio laboral entre los casos obligatorios (art. 18), y la Ley 147 pone la conciliación dentro del juicio (art. 642.2). Por eso no se la trata como un requisito para demandar. Pero ese artículo sí nombra las «acciones de cobro» y ningún fallo leído lo aclara: el abogado confirma el criterio del juzgado. La Ley 24.635 rige para la justicia nacional, no acá.
- El acuerdo de una mediación laboral necesita homologación (Ley 804, art. 7).
- El juicio laboral no caduca (Ley 147, art. 329.5), pero dejarlo quieto dos años hace prescribir el reclamo: Superior Tribunal, «Venegas», expte. 3188/23.
- Si el empleador no exhibe los libros o no están en regla, le toca probar lo contrario de lo que dice el trabajador; y si se discute el sueldo, también, una vez probada la relación (Ley 147, art. 644).
- Testigos: hasta cinco por parte (Ley 147, art. 431.5).
- El trabajador litiga sin gastos (Ley 147, art. 640), no paga tasa de justicia (Ley 162, art. 13 inc. e) y puede dar carta-poder (Ley 147, art. 641).
- Elegir el juzgado: a elección del trabajador que demanda, el de su domicilio, el del empleador, o el del lugar donde se hizo o se cumplió el contrato (Ley 147, art. 639).
- La gravedad de la injuria la deciden el juez y la Cámara. En casación no se revisa, salvo absurdo: Superior Tribunal, «Hancherek», expte. 2429/16.

### De la reforma laboral

- Mirar primero la fecha del despido. Los textos de la LCT de esta guía son los posteriores a la Ley 27.802, publicada el 6 de marzo de 2026. Para un despido anterior hay que buscar el texto que regía ese día.
- No reclamar las multas viejas por mala registración o por falta de pago: las de los arts. 8 a 15 de la Ley 24.013 y la Ley 25.323 fueron derogadas, igual que la indemnización por no entregar el certificado (Ley 27.742, arts. 99 y 100, desde el 9 de julio de 2024). Si los hechos son anteriores, se discute si corresponden: lo decide el abogado.
- La mala registración igual pesa. La antigüedad y el sueldo reales son la base de todo el cálculo, y la registración tardía hace perder el período de prueba (LCT, art. 92 bis). Si el convenio paga un adicional por antigüedad, se reclama también la diferencia de los últimos dos años entre la fecha real y la del recibo.
- La irregularidad hay que informarla a ARCA apenas se la conoce (Ley 24.013, art. 7 ter). Se prepara junto con el telegrama.
- La sanción del art. 132 bis exige que se hayan retenido aportes y no se hayan depositado. No corresponde por sueldo pagado en negro, porque ahí no hubo retención. Se verifica con la constancia de aportes.
- La presunción del art. 23 no corre si hubo facturas o recibos de honorarios, o pago por banco. En ese caso hay que probar la dependencia.
- El certificado se cumple si está en la sede de la empresa o disponible en la página de ARCA. Hay que revisar «Trabajo en Blanco» antes de reclamarlo.
- Cobrar la indemnización del art. 245 cierra cualquier otro reclamo vinculado al despido. Un pago insuficiente vale como pago a cuenta (art. 260). Antes de aconsejar que cobre, avisarle al abogado que las dos reglas pueden chocar.
- No inflar el reclamo. El art. 20 hace responsable de las costas también al abogado si hay pluspetición inexcusable. Ese artículo y el 277 están suspendidos por medidas cautelares pedidas por colegios de abogados de otras jurisdicciones, según la prensa de diciembre de 2026. No se encontró que alcancen a Tierra del Fuego: el abogado lo verifica al presentar.
- Juicios que ya estaban en trámite el 6 de marzo de 2026: no va el art. 276, sino la tasa pasiva del Banco Central, con un techo de IPC más 3% y un piso del 67% de ese cálculo (Ley 27.802, art. 55). La Corte Suprema mandó aplicarlo el 5 de noviembre de 2026, en «Cabana Opanasiuk», sin tratar si es constitucional. Se conoce por la prensa: leer el fallo antes de citarlo.

### De la prueba y de los telegramas

- El telegrama dice todo: fecha real de ingreso, sueldo real, horario, categoría y cada rubro. Lleva el plazo para contestar y qué se va a hacer si no responden.
- Si el despido vino por escrito, copiar la causa exacta. Si es vaga, ese es el primer argumento del trabajador (LCT, art. 243).
- Si ya lo despidieron, no corresponde que se considere despedido: se rechaza la causa y se reclama.
- Abandono de trabajo: necesita una intimación previa a volver (LCT, art. 244).
- El tope del art. 245, las escalas y los adicionales salen del convenio. Si el texto del convenio no está cargado, se dice y se pide; no se calcula de memoria.

### Si el cliente es el empleador

La consulta suele llegar mucho antes que un telegrama: «me está robando», «no me hace caso», «¿lo puedo sancionar?». El objetivo es resolver el problema con la medida más chica que alcance, y dejarlo escrito. Así se evita el juicio o, si llega, la empresa lo enfrenta con pruebas. No todo termina en un despido ni en una demanda, y recomendar «por ahora no hacer nada, solo anotarlo» es una respuesta válida.

#### Qué preguntarle en la primera consulta

1. ¿Qué pasó exactamente? Día, hora, lugar, quiénes estaban y cuándo se enteró la empresa.
2. ¿Qué quiere lograr: que cambie la conducta, que se vaya, recuperar algo o cuidarse por si reclama?
3. ¿Ya hizo algo? Una charla, un mensaje, una sanción, un descuento, una acusación delante de otros.
4. ¿Cómo se prueba? Testigos, cámaras, mensajes, planillas, inventarios. ¿El trabajador sabía que existían esos controles?
5. ¿Es la primera vez? ¿Qué sanciones tuvo, cómo se notificaron y si las cuestionó?
6. ¿Había una regla o una orden clara, y se la exige a todos por igual?
7. ¿Qué antigüedad, tareas, categoría y convenio tiene?
8. ¿Está registrado con la fecha, la jornada y el sueldo reales? ¿Cobra algo fuera del recibo? ¿Están depositados los aportes?
9. ¿Hay embarazo, maternidad, licencia por enfermedad, cargo o candidatura gremial, o un reclamo reciente?

Las preguntas 8 y 9 van siempre, aunque el cliente no las vea relacionadas: si algo está mal registrado, cualquier sanción puede despertar ese reclamo, y si hay una protección especial cambia lo que se puede hacer.

#### Cómo se maneja cualquier conflicto

1. Juntar la prueba antes de hablar con el trabajador: guardar los videos, hacer el inventario, anotar quién vio qué.
2. Pedirle su versión por escrito, con un plazo corto. La LCT no lo exige, pero ayuda: muestra buena fe (LCT, art. 63) y a veces aclara todo.
3. Elegir la medida proporcionada a la falta (LCT, art. 67). Comparar siempre tres caminos: corregir y seguir, sancionar, o terminar la relación, con el costo y el riesgo de cada uno.
4. Actuar pronto. Dejar pasar el tiempo sin motivo debilita la medida. Si hace falta investigar, dejar constancia de cuándo empezó, qué se hizo y cuándo terminó.
5. Notificar por escrito y con constancia de recepción. Si no quiere firmar, carta documento.
6. Un hecho, una sola sanción.
7. Tratar igual a quienes hicieron lo mismo (LCT, art. 81).
8. No acusar en público, no presionar para que renuncie y no descontar por cuenta propia.

#### Cómo se sanciona

- De menor a mayor: llamado de atención o apercibimiento por escrito, suspensión, despido. No es una escalera obligatoria: una falta muy grave puede ir directo al último paso, y una leve no lo justifica.
- Mirar primero el convenio colectivo de la actividad y el reglamento de la empresa: pueden fijar pasos o topes propios (LCT, art. 68). Si el convenio no está en la Biblioteca, decirlo y pedirlo.
- La nota dice qué hizo, qué día, a qué hora, dónde, qué deber incumplió, qué sanción se aplica y qué se espera de ahí en más.
- La suspensión necesita justa causa, plazo fijo y aviso por escrito (LCT, arts. 218 y 219). Las disciplinarias no pueden pasar de 30 días en un año, contado desde la primera (LCT, art. 220). Si una suspensión excede su plazo, o todas juntas pasan de 90 días en ese año, el trabajador que no las aceptó puede considerarse despedido (LCT, art. 222).
- El trabajador tiene 30 días corridos para cuestionarla; después queda consentida (LCT, art. 67). Si la suspensión no cumplió con la causa, el plazo o el aviso y él la impugnó, se le pagan esos días (LCT, art. 223).
- Está prohibido sancionar con multas o descuentos (LCT, art. 131), o cambiando la categoría, el horario o el lugar como castigo (LCT, art. 69).

#### Consultas típicas

**«Creo que me está robando»**

- Separar la sospecha de la prueba. Con sospecha sola no se sanciona, no se despide y no se acusa: se controla y se documenta.
- Los controles tienen que ser conocidos por el personal (LCT, art. 71). Los de salida o de bolsos cuidan la dignidad, son discretos y alcanzan a todos por selección automática (LCT, art. 70). No poner una cámara oculta ni revisarle a él solo sin consultarlo antes con el abogado.
- Con prueba: descargo, y decisión pronta. Si se despide, la carta cuenta el hecho, no dice solo «robo» ni «pérdida de confianza» (LCT, art. 243).
- La denuncia penal es una decisión aparte. No es requisito para despedir, y tiene riesgo: si se lo suspende por esa denuncia y después se la desestima o lo sobreseen, hay que reincorporarlo y pagarle los sueldos perdidos, o él puede considerarse despedido (LCT, art. 224). Consultar con un penalista antes de presentarla.
- Si hay que apartarlo mientras se averigua y no hay denuncia, lo prudente es hacerlo con goce de sueldo, por escrito y por pocos días.
- No descontarle el faltante del sueldo (LCT, art. 131). Si no alcanza la prueba, comparar seguir con más control, un despido sin causa o un acuerdo.

**«No hace lo que le digo»**

- Primero ver si la orden era válida. El trabajador debe cumplir las órdenes sobre el modo de hacer su trabajo (LCT, art. 86). No está obligado, salvo excepciones, a hacer horas extra (LCT, art. 203), ni a aceptar cambios que alteren lo esencial del contrato (LCT, art. 66), y puede negarse si hay peligro inminente por falta de seguridad (LCT, art. 75).
- Si era válida: repetir la orden por escrito, clara y con plazo. Si no cumple, apercibimiento; si insiste, suspensión. Los antecedentes escritos son los que después sostienen un despido.
- Si hubo insultos, amenazas o violencia, es otra falta y se evalúa por su gravedad.

**«Falta o llega tarde»**

- Asistir puntualmente es un deber (LCT, art. 84). Registrar cada caso, pedir la justificación y sancionar de a poco. El tiempo no trabajado sin justificar no se paga; eso no es una multa.
- Si dejó de venir, no darlo por renunciado (LCT, art. 58). Intimarlo a volver, con un plazo y por un medio que deje constancia (LCT, art. 244). Contar el plazo desde que recibe la intimación y esperar a que venza. Si contesta y da una razón, revisar antes de despedir.

**«Trae certificados médicos y no le creo»**

- Tiene que avisar en la primera jornada en que no puede ir (LCT, art. 209). El certificado lleva diagnóstico, tratamiento y días de reposo, y firma digital (LCT, art. 210).
- La respuesta es el control médico, no la sanción. La empresa manda a su médico y el trabajador debe someterse. Si los médicos no coinciden, se puede pedir una junta médica oficial, donde la autoridad del trabajo la tenga habilitada, o el dictamen de una institución reconocida, que paga la empresa (LCT, art. 210). Averiguar si en la Provincia hay junta habilitada: no está confirmado.
- No dejar de pagar por una sola inasistencia al control. Darle enseguida otro turno, por escrito.
- Un certificado adulterado es otra cosa: es una falta grave, y hay que pedirle al médico que confirme por escrito.
- El sueldo por enfermedad se paga 3 o 6 meses según la antigüedad, y el doble si tiene familia a cargo (LCT, art. 208). Después se guarda el puesto un año (LCT, art. 211). Si vuelve con menos capacidad, ver el art. 212.

**«Trabaja mal» o «rinde poco»**

- Debe trabajar con diligencia (LCT, art. 84), pero hay que poder medirlo. Fijar por escrito qué se espera, dar los medios y un plazo, y volver a evaluar. Sin eso, un despido con causa es difícil de sostener.

**«Rompió algo» o «falta plata en la caja»**

- Responde solo si hubo intención o culpa grave (LCT, art. 87). El desgaste normal no se le cobra (LCT, art. 86).
- No se le descuenta. Si el daño fue grave e intencional en instalaciones, herramientas o materiales, se consigna ante el juez el porcentaje permitido del sueldo, y la acción vence a los 90 días (LCT, arts. 133 y 135). Es un plazo corto: avisar en la primera consulta.

**«Se pelea con un compañero» o «hay una denuncia de acoso»**

- Actuar el mismo día: separar a las personas sin perjudicar a quien denuncia, tomar la versión de cada una y de los testigos por separado, y guardar reserva. La empresa debe cuidar la seguridad en el trabajo (LCT, art. 75). No hacer nada también genera responsabilidad.

**«Trabaja para la competencia» o «pasa información»**

- No puede negociar por su cuenta en perjuicio de la empresa sin autorización (LCT, art. 88), y debe guardar reserva (LCT, art. 85). Otro empleo, por sí solo, no alcanza: hay que mostrar el perjuicio o la información revelada.

**«Quiero cambiarle el horario, las tareas o el lugar»**

- Se puede si no toca lo esencial del contrato ni le causa un perjuicio material (LCT, art. 66). Avisar por escrito, con tiempo y con el motivo real de la empresa. Si el cambio le suma gastos o viaje, ofrecer compensarlo o acordarlo por escrito.
- Si el trabajador intima a dejarlo sin efecto, no ignorarlo: puede considerarse despedido (LCT, art. 66). Muchas veces conviene volver atrás.

**«Bajó el trabajo y no puedo pagarles a todos»**

- Antes de despedir: vacaciones en fecha legal, con 30 días de aviso escrito (LCT, art. 154); suspensión por falta de trabajo, hasta 30 días por año (LCT, art. 220) y en el orden de antigüedad que fija el art. 221; o suspensiones acordadas con una suma compensatoria y homologadas (LCT, art. 223 bis). Si alcanza a mucha gente, ver el procedimiento de crisis más abajo.

**«Lo tengo en negro» o «cobra una parte por afuera»**

- Es lo primero que hay que resolver, antes de cualquier sanción. Sin registro se presume cierto lo que diga el trabajador (LCT, art. 55). Calcular lo que se debe y regularizar con la fecha y el sueldo reales. No despedir para evitarlo.

**«Quiero que se vaya, pero bien»**

- Comparar el despido sin causa con un acuerdo. Hay dos vías para acordar y no protegen igual: mostrar siempre las dos, con sus pasos y su riesgo, y que elija el abogado.
- Mutuo acuerdo (LCT, art. 241). Es más lento y más firme. Pasos: calcular lo que se debe siempre y, aparte, la suma que se ofrece; redactar el acuerdo con los dos importes separados; firmarlo con el trabajador presente, por escritura pública o ante la autoridad judicial o administrativa del trabajo; pedir la homologación si tiene que cerrar reclamos (LCT, art. 15); pagar y entregar el certificado. Sin la presencia o sin esa forma es nulo.
- Renuncia del trabajador (LCT, art. 240). Es más rápida y más barata. Pasos: el trabajador la manda por telegrama, que es gratuito, o la presenta ante la autoridad del trabajo; la empresa guarda la constancia de recepción; paga la liquidación final; entrega el certificado. El riesgo es que después diga que lo obligaron, más si solo cobró lo que ya se le debía o si ese día se habló de despedirlo con causa. No redactársela ni pedírsela bajo presión. Si se paga una suma extra, va documentada con su concepto y por el banco. La renuncia termina el contrato, pero no cierra los reclamos por lo que se deba (LCT, arts. 12, 15 y 260).
- En las dos vías, la liquidación final y el certificado se deben igual: no se condicionan a que renuncie o firme. Plazos: 4 días hábiles si cobraba por mes o quincena, 3 si cobraba por semana (LCT, arts. 128 y 255 bis), y 45 días hábiles para el certificado (LCT, art. 80).
- Si la alternativa es un despido con causa, la carta documento se redacta y se revisa antes de la charla, con el hecho, la fecha y la prueba (LCT, art. 243). Se manda solo si la causa se puede probar, y no se usa como amenaza para que renuncie o firme. Con el juicio empezado todavía se puede acordar, con homologación.

#### Antes de despedir

El despido es el último recurso. Si se llega acá, se decide con las preguntas de la primera consulta ya contestadas.

- La salida se elige por lo que se puede probar:

| Salida | Cuándo sirve | Qué se paga además de lo ya ganado | Norma |
| --- | --- | --- | --- |
| Con justa causa | Hay una falta grave, probada, que no permite seguir | Nada más, si el juez la da por válida | LCT, arts. 242 y 243 |
| Sin causa | La falta es leve o no se puede probar | Antigüedad, preaviso e integración | LCT, arts. 231 a 233 y 245 |
| Fuerza mayor o falta de trabajo | No es culpa de la empresa y está demostrado | La mitad de la antigüedad, y el preaviso e integración completos | LCT, arts. 231 a 233 y 247 |
| Período de prueba | Está registrado desde el primer día y no pasaron los 6 meses, o los que fije el convenio | Nada más | LCT, art. 92 bis |
| Acuerdo de las dos partes | Los dos quieren terminar | Lo que se pacte | LCT, art. 241 |
| Jubilación | Tiene 70 años y los requisitos cumplidos | Nada por antigüedad; hay que esperar hasta un año | LCT, art. 252 |

- Lo ya ganado se paga siempre: días trabajados, aguinaldo proporcional y vacaciones (LCT, arts. 74, 123 y 156).
- Calcular primero cuánto costaría el despido si el juez no acepta la causa. Ese número va en la recomendación.
- Antes de despedir por una falta aislada, preguntarse si alcanzaba con una suspensión. Es lo primero que va a mirar el juez.
- Un solo hecho puede alcanzar si es grave y está probado. El Superior Tribunal dejó firme un despido por gritos y amenazas de un empleado de una empresa de seguridad: «Hancherek», expte. 2429/16.
- La carta de despido cuenta el hecho concreto: qué hizo, qué día, a qué hora, dónde y ante quién. Después no se puede cambiar ni agregar otra causa (LCT, art. 243). En «Hancherek» se aceptó una carta que decía el lugar, la fecha, la hora, la persona agredida y las amenazas. «Pérdida de confianza», sola, no cuenta ningún hecho.
- Bloqueo o toma del establecimiento: antes de despedir hay que intimar a que cese, salvo que haya daños a personas o cosas (LCT, art. 242).
- El despido no se puede retirar sin acuerdo del trabajador (LCT, art. 234).

#### Cuándo frenar y revisar con más cuidado

- Embarazo o maternidad: si se despide en los siete meses y medio anteriores o posteriores al parto, y el embarazo estaba notificado, se presume que fue por eso. La empresa tiene que probar otra causa o paga un año de sueldos más (LCT, arts. 178 y 182).
- Delegado o representante gremial: no se lo puede despedir, suspender ni cambiarle las condiciones sin que antes un juez lo autorice. Vale también para una sanción chica. El candidato notificado está protegido por seis meses (Ley 23.551, arts. 48, 50 y 52).
- Licencia por enfermedad: si se despide durante el período pago, se suman los sueldos hasta el alta o hasta el fin de ese período (LCT, art. 213).
- Discriminación: el motivo lo tiene que probar quien lo alega. Si se prueba, la indemnización sube entre 50% y 100% (LCT, art. 245 bis).
- Despidos o suspensiones de varias personas por crisis: si alcanzan a más del 15% del personal, en una empresa de menos de 400 trabajadores, primero va el procedimiento preventivo de crisis. Mientras dura no se pueden ejecutar (Ley 24.013, arts. 98 y 104).

#### Cuando llega un telegrama

- Contestar por escrito y punto por punto. Si la empresa calla dos días hábiles, o el plazo mayor que se haya fijado, se presume en su contra (LCT, art. 57).
- Antes de negar una fecha de ingreso o un sueldo, cotejar los registros, los recibos y los aportes. Si el trabajador tiene razón, conviene corregir a tiempo: la falta de registro hace presumir lo que él dice (LCT, art. 55).
- Si reclama pero todavía no se consideró despedido, la respuesta puede evitar el juicio. Decir qué se reconoce, qué se paga y cuándo.

#### Al terminar la relación

- Pagar en 4 días hábiles si cobraba por mes o quincena, y en 3 si cobraba por semana (LCT, arts. 128 y 255 bis). El sueldo se paga en la cuenta del trabajador, y la constancia del banco prueba el pago (LCT, arts. 124 y 125).
- Poner el certificado a disposición dentro de los 45 días hábiles y guardar la prueba (LCT, art. 80).
- Depositar los aportes retenidos. Si faltan, se debe un sueldo por mes hasta que se acredite el depósito (LCT, art. 132 bis).
- Un recibo o un acuerdo privado no cierran el conflicto. El acuerdo necesita homologación judicial o administrativa (LCT, art. 15); el recibo no puede contener renuncias (LCT, art. 145), y un pago menor vale solo a cuenta (LCT, art. 260).
- Mutuo acuerdo: por escritura pública o ante la autoridad judicial o administrativa del trabajo, con el trabajador presente (LCT, art. 241).
- Si el trabajador no quiere cobrar o no se le puede pagar de forma segura, se puede consignar ante el juez (Código Civil y Comercial, arts. 904 a 907).
- Fondo de Asistencia Laboral: rige desde el 1 de diciembre de 2026, pero no paga hasta reunir doce contribuciones mensuales (Decreto 1228/2026). Hasta entonces la empresa paga con fondos propios. Después cubre solo a trabajadores registrados al menos doce meses antes, y la empresa sigue respondiendo por el total (Ley 27.802, arts. 58, 64 y 68).

#### La defensa en el juicio

- Primero, la fecha límite: la da la cédula. Si ordena contestar por escrito en un plazo, son 10 días hábiles judiciales desde la notificación (Ley 147, arts. 168 y 431.1), y con la contestación van las excepciones y toda la prueba. Si cita a audiencia, se contesta ahí y la prueba se ofrece en ese acto o hasta tres días después (arts. 642.2 y 642.3). En los dos casos la documental de las excepciones acompaña al escrito (art. 362).
- Si la empresa invoca un contrato a plazo fijo, tiene que probarlo (LCT, art. 92). Hacen falta el contrato escrito con su plazo y una razón de la tarea que lo justifique (art. 90), y el preaviso de entre uno y dos meses antes del vencimiento, si duraba un mes o más (art. 94). Sin preaviso, o con contratos sucesivos sin esa razón, pasa a ser por tiempo indeterminado (arts. 90 y 94). Pedirle a la empresa todos los contratos y la constancia de cada preaviso antes de elegir la defensa. Aunque el plazo fijo sea válido, si el contrato duró un año o más y venció con preaviso se debe la indemnización del art. 250.
- Negar uno por uno los hechos, los documentos y la recepción de los telegramas que correspondan. El silencio, la evasiva o la negativa general pueden tomarse como reconocimiento (Ley 147, arts. 365 y 407). No negar lo que consta en los registros propios.
- Contar la versión de la empresa y la causa tal como está en la carta. Agregar otra no sirve (LCT, art. 243).
- Prescripción: 2 años por cada crédito (LCT, art. 256). Hay que pedirla al contestar; después se pierde (Código Civil y Comercial, art. 2553). Antes de contar, descontar lo que la frena: una intimación fehaciente la suspende una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541), y el reclamo ante la autoridad del trabajo la interrumpe por no más de seis (LCT, art. 257).
- Revisar la liquidación de la demanda, rubro por rubro:
  - multas derogadas por la Ley 27.742, arts. 99 y 100;
  - la mejor remuneración mal tomada, con aguinaldo, vacaciones o premios que no son mensuales, y el tope del convenio (LCT, art. 245);
  - la sanción del art. 132 bis cuando no hubo aportes retenidos sin depositar;
  - pagos ya hechos que no se descontaron (LCT, art. 260), o indemnizaciones de un período anterior con la misma empresa (LCT, art. 255);
  - horas extra sin decir días ni horarios;
  - el certificado que ya estaba a disposición (LCT, art. 80).
- La prueba pesa sobre la empresa. Si no exhibe los registros o están mal, o si se discute el sueldo, le toca probar lo contrario de lo que dice el trabajador (Ley 147, art. 644). También tiene que probar la causa del despido que invocó.
- Si reconoce una deuda líquida, el trabajador puede ejecutar esa parte enseguida (Ley 147, art. 647). El abogado decide si conviene pagarla antes.
- Si el reclamo es justo, evaluar el allanamiento. Para no cargar con las costas tiene que ser total, oportuno y con pago, y sin mora previa (Ley 147, art. 80).
- Se puede reconvenir solo por la misma causa de la demanda (Ley 147, art. 431.3).
- Cautelar del trabajador: puede salir en 48 horas, sin caución (Ley 147, art. 643). Tener a mano los pagos y la prueba de la causa, para apelar en 6 días (art. 646).
- La condena se actualiza por IPC más 3% anual desde que se debía cada suma (LCT, art. 276). Incluir ese costo al comparar juicio con acuerdo.
- Pago en cuotas de la sentencia: el art. 277 permite hasta 6 para una gran empresa y hasta 12 para una pyme. Está suspendido por cautelares de otras jurisdicciones, igual que el art. 20: el abogado verifica si rige acá.

#### Qué dijeron los jueces

Fuera de «Hancherek», estos fallos son de Mendoza y de Córdoba. No hay uno fueguino leído sobre estos puntos: sirven para orientar y para citar aclarando de dónde son. Se leyó cómo votó la mayoría.

- Demora: en «Martínez c/ Operadora de Estaciones de Servicio» (Suprema Corte de Mendoza, 05/04/2024) la falta de contemporaneidad alcanzó para que el despido fuera ilegítimo. En «Acchura c/ ESI Gas» (misma Corte, 26/05/2026) se aceptó un despido hecho unas tres semanas después de que la empresa pudo ver la causa penal, y se dijo que el poco valor de lo sustraído no lo impide. El voto que exigía un descargo previo quedó en minoría.
- Causa penal: en «Giraudo c/ FADEA» (Tribunal Superior de Córdoba, 01/07/2024) el trabajador fue absuelto y la empresa tuvo que indemnizar. Pesaron la antigüedad, la falta de sanciones previas y la demora.
- Antecedentes: en «Carvajal Ortega c/ Dinosaurio» (Suprema Corte de Mendoza, 10/11/2026) se validó, por mayoría, un despido por incumplimientos probados sumados a sanciones anteriores. En «Busto c/ Ramero» (misma Corte, 18/06/2025) pasó lo contrario: había conflicto, pero la empresa debió sancionar antes con algo menor.
- Doble sanción: no se puede despedir por un hecho ya sancionado: «Aguilera Moreno c/ Alimentos de Cuyo» (Séptima Cámara del Trabajo de Mendoza, 15/06/2017).
- Abandono: no lo hay si se despide antes de que venza el plazo, contado desde que el trabajador recibió la intimación: «Montaña c/ TN Cuyana» (Suprema Corte de Mendoza, 27/11/2025). Sí lo hubo cuando la junta médica oficial le dio el alta y él no volvió: «Martínez c/ Autotransportes Iselin» (misma Corte, 04/08/2025).
- Control médico: en «Fernández c/ Fecovita» (misma Corte, 14/04/2026) perdió la empresa que dejó de pagar porque la trabajadora faltó a un control, cuando ella había pedido enseguida otro turno.
- Certificado adulterado: justificó el despido en «Pacheco c/ Rumbo» (Primera Cámara del Trabajo de Mendoza, 18/12/2014).
- Cambio de lugar: en «Azcurra c/ Productos Agrícolas Mercedes» (Suprema Corte de Mendoza, 28/07/2026) el traslado que sumaba 44 kilómetros por día, sin compensación ni necesidad probada, justificó que el trabajador se considerara despedido. Juzgó también el perjuicio moral; el art. 66 de hoy habla solo del material.

#### Lo que no está resuelto

- La LCT no fija cuántos días tiene la empresa para sancionar desde que se entera. Decir que se resuelve caso por caso y no dar un número.
- La LCT no regula una suspensión para investigar cuando no hay denuncia penal. Por eso se aconseja que sea paga y breve.
- El régimen para regularizar trabajadores (Ley 27.802, arts. 168 a 171) alcanzaba solo a relaciones vigentes y, según la prensa, venció el 28 de noviembre de 2026. Verificar en ARCA si se prorrogó antes de proponerlo.

## Qué escritos se usan

- Trabajador: un solo telegrama laboral, que es gratuito (Ley 23.789; Decreto 150/96); la denuncia de la irregularidad ante ARCA; el reclamo ante el Ministerio de Trabajo provincial, si conviene; la demanda con todos los rubros, la liquidación y la prueba; la cautelar; la liquidación y la ejecución de sentencia.
- La cautelar va junto con la demanda o antes: lo elige el abogado.
- Empleador, antes del conflicto: orden por escrito, pedido de descargo, apercibimiento, suspensión con causa y plazo, intimación a volver o a cumplir, citación al control médico, aviso de cambio de tareas u horario, acuerdo.
- Empleador, con el conflicto abierto: carta documento que contesta, o que despide con la causa clara; puesta a disposición de la liquidación y del certificado; demanda de consignación; contestación en la audiencia, con las excepciones; ofrecimiento de prueba.
- Ambos: acuerdo para homologar, apelación, contestación de la apelación.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunales del trabajo de otras provincias y la Cámara Nacional del Trabajo, cuando no hay un fallo fueguino. Hay que decir que no es de acá.

Revisar la fecha de cada fallo: uno anterior al 6 de marzo de 2026 puede aplicar un texto de la LCT que cambió. Buscar siempre también lo que juega en contra, y citar con página y enlace al documento.

## Fuentes

- Leyes nacionales, en su texto actualizado:
  - LCT, 20.744: https://www.argentina.gob.ar/normativa/nacional/ley-20744-25552/actualizacion
  - Ley 24.013: https://www.argentina.gob.ar/normativa/nacional/ley-24013-412/actualizacion
  - Ley 24.467: https://www.argentina.gob.ar/normativa/nacional/ley-24467-15932/actualizacion
  - Ley 11.544: https://www.argentina.gob.ar/normativa/nacional/ley-11544-63368/actualizacion
  - Ley 27.742: https://www.argentina.gob.ar/normativa/nacional/ley-27742-401266/texto
  - Ley 27.802: https://www.argentina.gob.ar/normativa/nacional/ley-27802-423680/texto
  - Ley 23.551 y Código Civil y Comercial: texto cargado en la app
  - Decreto 1228/2026: https://www.uart.org.ar/decreto-nro-1228-2026/
  - Decreto 150/96: https://www.argentina.gob.ar/normativa/nacional/norma-33672/texto
  - Resolución General ARCA 5848/2026: https://www.argentina.gob.ar/normativa/nacional/norma-425871/texto
- Leyes provinciales, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 147: https://www.argentina.gob.ar/normativa/provincial/ley-147-123456789-0abc-defg-646-0000vvorpyel/actualizacion
  - Ley 110: https://www.argentina.gob.ar/normativa/provincial/ley-110-123456789-0abc-defg-506-0000vvorpyel/actualizacion
  - Ley 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
  - Ley 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
- Fallos del Superior Tribunal, leídos completos: 3188/23 (https://justierradelfuego.gov.ar/wp-content/uploads/2024/10/3188Venegas.pdf) y 2429/16 (https://justierradelfuego.gov.ar/wp-content/uploads/2023/05/Hancherek-2429-16-SR.pdf).
- Fallos de otras provincias, con el texto completo en la app: «Martínez» (https://www2.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=10330054088), «Acchura» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=12068599757), «Giraudo» (https://drive.google.com/file/d/1kY9giUWnDIAWFQNvNwscgVt8o61v5hE-/view?usp=sharing), «Busto» (https://www2.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=11300961256), «Carvajal Ortega» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=12512101307), «Aguilera Moreno» (https://www2.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=5568327179), «Montaña» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=11678179687), «Martínez c/ Iselin» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=11398179545), «Fernández» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=11968457757), «Pacheco» (https://www2.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=3998309922) y «Azcurra» (https://wwwnoti.jus.mendoza.gov.ar/listas/proveidos/vertexto.php?ide=12181740002).
- Prensa, solo como aviso, no para citar en un escrito: el fin de la regularización (https://www.mdzol.com/economia/2026/11/10/quedan-tres-semanas-para-blanquear-empleados-que-pasa-el-29-de-noviembre-con-los-que-no-lo-hicieron-1994243.html); el fallo de la Corte (https://metajuridico.com/fallo-corte-suprema-art-55-ley-27802/) y las cautelares (https://www.infobae.com/politica/2026/12/22/la-reforma-laboral-sumo-otro-reves-judicial-dos-articulos-fueron-suspendidos-a-pedido-de-un-colegio-publico-de-abogados/).',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'tdf',
  'sucesion',
  'Sucesiones en Tierra del Fuego',
  array['sucesi', 'sucesori']::text[],
  array['ley-tdf-147-020', 'ley-tdf-147-663', 'ley-tdf-147-664', 'ley-tdf-147-665', 'ley-tdf-147-666', 'ley-tdf-147-667', 'ley-tdf-147-669', 'ley-tdf-147-671', 'ley-tdf-147-672', 'ley-tdf-147-673', 'ley-tdf-147-674', 'ley-tdf-147-675', 'ley-tdf-147-676', 'ley-tdf-147-683', 'ley-tdf-162-003', 'ley-tdf-162-004', 'ley-tdf-162-009']::text[],
  'Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Ley provincial 147, arts. 663 a 685: cómo se inicia y sigue el trámite.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentarse y acreditar el derecho, desde la citación | 30 días | Ley 147, art. 673.1 | sin regla: lo ordena el juez |
| Comunicar el inicio al Registro de Juicios Universales | Dentro del tercer día | Ley 147, art. 664.2 | sin regla |
| Apelar una resolución dictada fuera de audiencia | 6 días | Ley 147, art. 276.1 | `civ-apelacion-interlocutoria` |

## Trampas propias de la Provincia

- No es una demanda contra alguien. El escrito inicial pide la apertura, la citación de los herederos, los edictos y la declaratoria: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, prueba de que es parte legítima, y el nombre y domicilio de todos los herederos conocidos o de sus representantes (Ley 147, art. 663). Dejar afuera a un heredero conocido es el error más grave: si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Edictos: la Ley 147 manda tres días en el Boletín Oficial y en un diario (art. 673.2), y el Código Civil y Comercial, un día (art. 2340). Hay que avisarlo para que el abogado confirme qué ordena el juzgado.
- Con un heredero menor de edad el trámite no puede seguir extrajudicialmente (Ley 147, art. 672.1), la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103). Lo representa su madre o su padre.
- No se vende ni se transfiere un bien registrable sin declaratoria. Si hay un menor, la venta necesita además la autorización del juez.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- Tasa reducida a la mitad, sobre el valor de los bienes, y se paga antes de inscribir la declaratoria (Ley 162, arts. 3 inc. c, 4 inc. g y 9 inc. c).
- La Ley 804 no nombra la sucesión entre los casos de mediación previa obligatoria (art. 18).
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Inicio de la sucesión, que en la app es «Demanda». Es lo principal: si nadie la inició, es el escrito que conviene preparar.
- Dentro del trámite: oficios a bancos y registros, designación de administrador, pedido de declaratoria, reconocimiento de la habitación, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después la Cámara del distrito del caso. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Ley provincial 147, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf
- Ley provincial 162: https://www.argentina.gob.ar/normativa/provincial/ley-162-123456789-0abc-defg-446-0000vvorpyel/actualizacion
- Ley provincial 804: https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'amparo',
  'Amparo y cobertura de salud en la Ciudad de Buenos Aires',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['cp-caba-014', 'ley-caba-2145-002', 'ley-caba-2145-003', 'ley-caba-2145-004', 'ley-caba-2145-006', 'ley-caba-2145-007', 'ley-caba-2145-008', 'ley-caba-2145-009', 'ley-caba-2145-010', 'ley-caba-2145-014', 'ley-caba-2145-016', 'ley-caba-2145-019', 'ley-caba-2145-020', 'ley-caba-2145-021', 'ley-caba-2145-022', 'ley-caba-2145-023', 'ley-caba-2145-025', 'ley-caba-472-002', 'ley-caba-472-003', 'ley-caba-472-019', 'ley-caba-472-028', 'ley-nac-16986-001', 'ley-nac-16986-002', 'ley-nac-16986-004', 'ley-nac-16986-008', 'ley-nac-16986-015', 'ley-nac-17454-321', 'ley-nac-17454-498', 'ley-nac-23661-038', 'ley-nac-26682-007', 'ley-nac-26589-005', 'ley-nac-26589-006', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo, con la cobertura de salud como caso más común. En la Ciudad lo primero es saber a quién se demanda, porque de eso dependen el juez, la ley y los plazos.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿La obra social es provincial, nacional o una prepaga? ¿Quién es el titular?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Contra el Gobierno de la Ciudad o su obra social: Constitución de la Ciudad, art. 14, y Ley 2145 de la Ciudad, ante el fuero Contencioso Administrativo, Tributario y de Relaciones de Consumo (art. 6).
2. Contra una obra social nacional o una prepaga: la Ley 23.661, art. 38, somete a los agentes del seguro de salud a la justicia federal. La vía es la Ley 16.986 o el sumarísimo del art. 321 inc. 2 de la Ley 17.454: el abogado elige según el demandado y el juzgado.
3. Ley 24.901, arts. 1, 2, 34 y 39: cobertura total de las prestaciones básicas para las personas con discapacidad. La prepaga también las debe dar (Ley 26.682, art. 7).
4. Ley 472 de la Ciudad, arts. 2, 3 y 19: la obra social de la Ciudad (ObSBA), qué debe prestar y a quién.
5. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentar el amparo contra la Ciudad | La Ley 2145 no fija un plazo en el texto cargado | Ley 2145, arts. 2 a 7 | sin regla: igual conviene presentarlo enseguida |
| Presentar el amparo de la Ley 16.986 | 15 días hábiles desde que el acto se ejecutó o debió producirse | Ley 16.986, art. 2 inc. e | sin regla: se cuenta a mano |
| Contestar el amparo de la Ciudad | 10 días la autoridad; 5 días un particular, prorrogable una vez | Ley 2145, art. 10 | sin regla |
| Apelar en el amparo de la Ciudad, con el recurso fundado | 3 días | Ley 2145, art. 19 | sin regla: se cuenta a mano |
| Queja por apelación denegada en el amparo de la Ciudad | 2 días | Ley 2145, art. 20 | sin regla: se cuenta a mano |
| Apelar en el amparo de la Ley 16.986, con el recurso fundado | 48 horas | Ley 16.986, art. 15 | sin regla: se cuenta en horas |
| Contestar la demanda en el sumarísimo | 5 días | CPCCN (Ley 17.454), art. 498 inc. 3 | `nac-contestacion-sumarisimo` |
| Apelar en el sumarísimo | 3 días | CPCCN (Ley 17.454), art. 498 inc. 3 | `nac-apelacion-sumarisimo` |

## Trampas propias de la Provincia

- El error más caro es el juez equivocado. Ciudad y ObSBA: fuero de la Ciudad (Ley 2145, art. 6, y Ley 472, art. 28). Obra social nacional: justicia federal. Prepaga: en general se va a la federal, pero no se encontró en la ley un artículo que lo diga; el abogado lo confirma.
- Las leyes tienen plazos distintos para lo mismo: apelar son 3 días en la Ciudad, 48 horas en la Ley 16.986 y 3 días en el sumarísimo. Hay que anotar cuál se eligió desde el primer día.
- En el amparo de la Ciudad no se pueden reclamar daños y perjuicios (Ley 2145, art. 3): van en otro juicio.
- El juez de la Ciudad puede rechazarlo sin más dentro de los dos primeros días (Ley 2145, art. 4). Hay que mostrar de entrada que la arbitrariedad es manifiesta: qué no explicó la nota, qué informe no consideró, qué venía cubriendo.
- Toda la documental va con la demanda (Ley 2145, art. 9). Como máximo, tres testigos; la pericia es excepcional y no hay prueba confesional (art. 8).
- Cautelar contra la Ciudad: hay que fundar cuatro cosas a la vez, derecho, peligro en la demora, que no se frustra el interés público y contracautela (Ley 2145, art. 14).
- El amparo de la Ciudad caduca a los 30 días sin impulso (Ley 2145, art. 23). Es muy poco: conviene agendarlo.
- Con la Ley 16.986, si se cortó una cobertura que se daba todos los meses, hay que explicar que la lesión sigue y que por eso se está en término. Hay que decir también por qué no sirve otro camino (art. 2 inc. a).
- Mediación: el amparo no la lleva (Ley 26.589, art. 5). Contra obras sociales y prepagas es optativa (art. 6): no conviene si el corte ya tiene fecha.
- El amparo de la Ciudad es gratuito (Ley 2145, art. 2). En la justicia nacional y federal, está exento de tasa si no lo rechazan (Ley 23.898, art. 13).
- En enero hay feria judicial: pedir que se habiliten días y horas.
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: el reclamo escrito a la obra social con el informe médico. Nunca demora el amparo.
- Después: apelación en el plazo de la ley elegida, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. Contra la Ciudad o la ObSBA: Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/) y la Cámara del fuero Contencioso Administrativo, Tributario y de Relaciones de Consumo.
2. Contra obras sociales y prepagas: buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/), la Cámara federal que corresponda.
3. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Constitución de la Ciudad, Ley 2145 (amparo) y Ley 472 (ObSBA): en el texto consolidado cargado en la app (cotejar con el Boletín Oficial de la Ciudad).
- Leyes 16.986, 23.661, 24.901, 26.061 y 26.682: los artículos nombrados, en el texto cargado en la app.
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'cobro',
  'Cobro de pesos y facturas impagas en la Ciudad de Buenos Aires',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['ley-nac-17454-005', 'ley-nac-17454-084', 'ley-nac-17454-207', 'ley-nac-17454-330', 'ley-nac-17454-333', 'ley-nac-17454-338', 'ley-nac-17454-520', 'ley-nac-17454-523', 'ley-nac-17454-525', 'ley-nac-17454-531', 'ley-nac-17454-542', 'ley-nac-26589-001', 'ley-nac-26589-002', 'ley-nac-26589-004', 'ley-nac-26589-005', 'ley-nac-26589-006', 'ley-nac-26589-018', 'ley-nac-26589-020', 'ley-nac-26589-023', 'ley-nac-26589-028', 'ley-nac-26589-030', 'ley-nac-26589-051', 'ley-nac-23898-002', 'ley-nac-23898-009', 'ley-nac-23898-013']::text[],
  'Esta guía cubre deudas de dinero sin un título ejecutivo: facturas, presupuestos aceptados, préstamos sin pagaré. Con cheque, pagaré, alquileres o un reconocimiento con firma certificada hay que mirar el juicio ejecutivo.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
2. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
3. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
4. Ley 26.589: mediación previa, obligatoria en el juicio de conocimiento y optativa en la ejecución (art. 6).
5. Ley 17.454, arts. 5, 330, 333 y 338: lugar, demanda, prueba y traslado. Arts. 520, 523, 525, 531 y 542: juicio ejecutivo.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Primera audiencia de mediación | Dentro de los 15 días corridos desde que el mediador recibió el caso | Ley 26.589, art. 23 | sin regla: corre para el mediador |
| Duración de la mediación | Hasta 60 días corridos desde la última notificación; se prorroga por acuerdo | Ley 26.589, art. 20 | sin regla |
| Iniciar el juicio después del acta de cierre | 1 año desde que se expidió el acta | Ley 26.589, art. 51 | sin regla |
| Contestar la demanda en el juicio ordinario | 15 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-ordinario` |
| Contestar el traslado de los documentos del responde | 5 días | CPCCN (Ley 17.454), art. 358 | `nac-traslado-documentos` |
| Oponer excepciones en el juicio ejecutivo | 5 días | CPCCN (Ley 17.454), art. 542 | `nac-ejecutivo-excepciones` |
| Demandar o pedir la mediación después de trabar una cautelar previa | 10 días | CPCCN (Ley 17.454), art. 207 | sin regla: se cuenta desde la traba |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Expresar agravios en la Cámara, si la apelación es libre | 10 días | CPCCN (Ley 17.454), art. 259 | `nac-agravios` |

## Trampas propias de la Provincia

- La justicia que interviene es la nacional, con el Código Procesal Nacional. El código contencioso de la Ciudad (Ley 189) solo se usa si se demanda al Gobierno de la Ciudad. Y si el caso es de consumo, hay que mirar el fuero de la Ciudad en las Relaciones de Consumo (Ley 6407), que tiene otros plazos.
- Juez: la deuda regida por leyes comerciales va a la Justicia Nacional en lo Comercial; lo regido por leyes civiles, a la Civil. También es comercial la locación de obra o de servicios si quien la presta es una sociedad mercantil o un comerciante matriculado (Decreto-Ley 1285/58, arts. 43 y 43 bis, según la Ley 23.637). Con un monotributista o un profesional, el abogado lo define antes de presentar.
- Lugar: donde había que pagar; si no se pactó, el domicilio del demandado o el del lugar del contrato si el demandado se encuentra ahí (Ley 17.454, art. 5 inc. 3).
- Sin el acta de cierre de la mediación no se puede demandar (Ley 26.589, arts. 1 y 2). La cautelar, la prueba anticipada y las causas contra el Estado o la Ciudad quedan afuera (art. 5).
- La prescripción se suspende según cómo se eligió al mediador: por sorteo, desde que se lo adjudica; por acuerdo o a propuesta de quien reclama, desde que se envía la notificación de la primera audiencia o desde que se hace, lo que pase primero. A propuesta de quien reclama, solo corre contra el que fue notificado. Se reanuda a los 20 días de que el acta de cierre quede a disposición (Ley 26.589, art. 18): no conviene llegar justo.
- Faltar a la mediación sin justificar lleva una multa (Ley 26.589, art. 28). Lo que se acuerda se ejecuta como una sentencia (art. 30).
- Reconocer la deuda, también con un pago parcial o un audio que se pueda probar, interrumpe la prescripción (Código Civil y Comercial, art. 2545).
- Una factura común no es título ejecutivo; la factura de crédito, el cheque, el pagaré y el crédito por alquileres sí lo son (Ley 17.454, art. 523). Si hay un documento firmado, se puede pedir antes que el deudor reconozca la firma (art. 525).
- La cautelar trabada antes de la demanda se cae sola a los 10 días si no se demanda ni se inicia la mediación. Con la mediación iniciada, el plazo vuelve a correr 20 días después del acta (Ley 17.454, art. 207).
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- Intereses: si no hay una tasa pactada o fijada por ley, rige el art. 768 del Código Civil y Comercial. No se encontró una ley que fije una tasa para la justicia nacional: hay que buscar el criterio de la sala y decirlo, no copiar la tasa de otra provincia.
- La tasa es el 3% y se paga al iniciar (Ley 23.898, arts. 2 y 9). Quien pide el beneficio de litigar sin gastos no la paga mientras se tramita (art. 13), y si se lo conceden alcanza desde la demanda (Ley 17.454, art. 84).
- Si el deudor es un consumidor, cambian el juez, la conciliación previa y los plazos: no usar los de esta guía sin revisarlo.
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Quien reclama: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, pedido de mediación, demanda, pedido de embargo preventivo.
- Quien es reclamado: respuesta a la intimación, observación de la factura, contestación de demanda, excepciones en el juicio ejecutivo.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Comercial o en lo Civil, según el juez, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'danos',
  'Daños y accidentes de tránsito en la Ciudad de Buenos Aires',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['ley-nac-17454-005', 'ley-nac-17454-084', 'ley-nac-17454-330', 'ley-nac-17454-333', 'ley-nac-17454-338', 'ley-nac-26589-001', 'ley-nac-26589-002', 'ley-nac-26589-004', 'ley-nac-26589-005', 'ley-nac-26589-018', 'ley-nac-26589-020', 'ley-nac-26589-023', 'ley-nac-26589-028', 'ley-nac-26589-051', 'ley-nac-23898-002', 'ley-nac-23898-009', 'ley-nac-23898-013', 'ley-caba-2148-05-05-01', 'ley-caba-2148-06-01-10', 'ley-caba-2148-06-01-15', 'ley-caba-2148-06-02-02', 'ley-caba-2148-06-02-03', 'ley-caba-2148-06-07-02', 'ley-caba-2148-06-10-03', 'ley-caba-2148-06-10-07', 'ley-caba-2148-06-10-09', 'ley-nac-24449-041', 'ley-nac-24449-064', 'ley-nac-17418-109', 'ley-nac-17418-118']::text[],
  'Esta guía cubre los daños entre particulares y los choques ocurridos en la Ciudad. El accidente de trabajo, la mala praxis y los reclamos contra el Gobierno de la Ciudad tienen sus propias reglas: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 1757, 1758 y 1769: en un choque la responsabilidad del dueño y del guardián es objetiva. Art. 1729: el hecho de la víctima la puede limitar o excluir.
2. Código Civil y Comercial, arts. 1737 a 1746: qué daños se pagan. La incapacidad es el art. 1746 y las consecuencias no patrimoniales, el art. 1741.
3. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba, ante el juez del lugar del hecho o del domicilio de la aseguradora.
4. Ley 2148 de la Ciudad, que es su Código de Tránsito: prioridad de paso (6.7.2), semáforo (6.1.10), velocidad (6.2.2 y 6.2.3), casco (6.10.3 y 6.10.7) y deberes después del choque (5.5.1).
5. Ley 24.449, arts. 41 y 64: la ley nacional de tránsito, como apoyo.
6. Ley 26.589: mediación previa y obligatoria.
7. Ley 17.454, arts. 5, 330, 333 y 338: lugar, contenido de la demanda, prueba y traslado.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción de la acción de daños | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Primera audiencia de mediación | Dentro de los 15 días corridos desde que el mediador recibió el caso | Ley 26.589, art. 23 | sin regla: corre para el mediador |
| Duración de la mediación | Hasta 60 días corridos desde la última notificación; se prorroga por acuerdo | Ley 26.589, art. 20 | sin regla |
| Iniciar el juicio después del acta de cierre | 1 año desde que se expidió el acta | Ley 26.589, art. 51 | sin regla |
| Contestar la demanda en el juicio ordinario | 15 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-ordinario` |
| Contestar el traslado de los documentos del responde | 5 días | CPCCN (Ley 17.454), art. 358 | `nac-traslado-documentos` |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Expresar agravios en la Cámara, si la apelación es libre | 10 días | CPCCN (Ley 17.454), art. 259 | `nac-agravios` |

## Trampas propias de la Provincia

- La justicia que interviene es la nacional, con el Código Procesal Nacional. El código contencioso de la Ciudad (Ley 189) solo se usa si se demanda al Gobierno de la Ciudad. Y si el caso es de consumo, hay que mirar el fuero de la Ciudad en las Relaciones de Consumo (Ley 6407), que tiene otros plazos.
- Juez: los reclamos de daños por hechos ilícitos van a la Justicia Nacional en lo Civil (Decreto-Ley 1285/58, art. 43, según la Ley 23.637). Lugar: el del hecho o el del domicilio del demandado, a elección de quien reclama (Ley 17.454, art. 5 inc. 4).
- Prioridad sin semáforo: primero manda la jerarquía de la calle (avenida, calle, pasaje). Recién entre arterias iguales pasa el que viene por la derecha, y la pierde si se detuvo o si va a girar, entre otros casos (Ley 2148, 6.7.2). La Ley 24.449, art. 41, está redactada de otro modo: no hay que mezclarlas.
- El 6.7.2 remite al 6.7.1, que no está en el texto cargado: si hay un peatón, el abogado lo lee antes de citarlo.
- Con semáforo no rigen las reglas comunes de paso. Con luz amarilla hay que detenerse si no se alcanza a cruzar antes de la roja (Ley 2148, 6.1.10).
- El ciclista tiene prioridad frente al auto que gira para entrar en otra calle (Ley 2148, 6.10.9).
- El casco es obligatorio en moto, también para el acompañante (Ley 2148, 6.10.3), y en bicicleta hay que mirar 6.10.7. Importa si agravó la lesión.
- Se presume responsable al que no tenía prioridad o cometió una infracción relacionada con el choque (Ley 24.449, art. 64).
- Sin el acta de cierre de la mediación no se puede demandar (Ley 26.589, arts. 1 y 2). La cautelar, la prueba anticipada y las causas contra el Estado o la Ciudad quedan afuera (art. 5).
- La prescripción se suspende según cómo se eligió al mediador: por sorteo, desde que se lo adjudica; por acuerdo o a propuesta de quien reclama, desde que se envía la notificación de la primera audiencia o desde que se hace, lo que pase primero. A propuesta de quien reclama, solo corre contra el que fue notificado. Se reanuda a los 20 días de que el acta de cierre quede a disposición (Ley 26.589, art. 18): no conviene llegar justo.
- Faltar a la mediación sin justificar lleva una multa (Ley 26.589, art. 28). Lo que se acuerda se ejecuta como una sentencia (art. 30).
- La carta documento suspende la prescripción una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541). Negociar con la aseguradora no la suspende por sí solo.
- A la mediación conviene citar a todos los que se va a demandar: conductor, dueño y aseguradora. El acta es la que habilita la demanda.
- La demanda lleva el monto, salvo que no se pueda determinar al iniciar (Ley 17.454, art. 330), y toda la prueba documental (art. 333).
- Intereses: si no hay una tasa pactada o fijada por ley, rige el art. 768 del Código Civil y Comercial. No se encontró una ley que fije una tasa para la justicia nacional: hay que buscar el criterio de la sala y decirlo, no copiar la tasa de otra provincia.
- La tasa es el 3% y se paga al iniciar (Ley 23.898, arts. 2 y 9). Quien pide el beneficio de litigar sin gastos no la paga mientras se tramita (art. 13), y si se lo conceden alcanza desde la demanda (Ley 17.454, art. 84).
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- Aceptar el pago total de la aseguradora cierra el reclamo. Si volvía del trabajo o iba, puede haber además un reclamo por accidente de trabajo.
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Quien reclama: carta documento al conductor, al dueño y a la aseguradora; pedido de mediación; demanda con citación en garantía; beneficio de litigar sin gastos.
- Quien es reclamado: denuncia a su aseguradora, contestación con la citación en garantía.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Civil, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 2148 de la Ciudad, Código de Tránsito y Transporte: en el texto consolidado cargado en la app (cotejar con el Boletín Oficial de la Ciudad).
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Ley 24.449, tránsito: los artículos nombrados, en el texto cargado en la app.
- Ley 17.418: https://www.argentina.gob.ar/normativa/nacional/ley-17418-39520/actualizacion
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'familia',
  'Divorcio y alimentos en la Ciudad de Buenos Aires',
  array['familia', 'alimento', 'alimentari', 'divorci']::text[],
  array['ley-nac-17454-638', 'ley-nac-17454-639', 'ley-nac-17454-640', 'ley-nac-17454-641', 'ley-nac-17454-643', 'ley-nac-17454-644', 'ley-nac-17454-645', 'ley-nac-17454-647', 'ley-nac-17454-648', 'ley-nac-17454-650', 'ley-nac-26589-005', 'ley-nac-26589-018', 'ley-nac-26589-031', 'ley-nac-26589-036', 'ley-nac-23898-009', 'ley-nac-23898-013', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'Esta guía cubre el divorcio y los alimentos. Violencia, cuidado personal, autorización de viaje y filiación no están: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente pide o le piden? ¿Divorcio, alimentos o las dos cosas?
2. Divorcio: ¿cuándo y dónde se casaron, cuál fue el último domicilio juntos y desde cuándo están separados? ¿El otro está de acuerdo?
3. ¿Qué bienes y deudas hay, cuándo se compraron y a nombre de quién? ¿Quién vive en la casa?
4. ¿Alguno quedó en peor situación económica por el matrimonio? ¿Dejó de trabajar o de estudiar?
5. ¿Hay hijos? Edad de cada uno, con quién viven y quién los cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
6. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
7. ¿De qué trabaja quien tiene que pagar y cuánto gana? ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hubo una carta documento, una mediación o una denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
9. ¿Hay violencia? Si la hay, primero la protección.

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 437 a 445: divorcio, propuesta, convenio, uso de la vivienda y compensación económica (arts. 441 y 442). Arts. 658 a 670: alimentos de los hijos.
2. Código Civil y Comercial, arts. 705 a 723: principios y competencia en los procesos de familia. El divorcio es el art. 717.
3. Ley 17.454, arts. 638 a 650: el juicio de alimentos.
4. Ley 26.589, arts. 5 y 31: qué pasa por mediación y qué no.
5. Ley 13.944: delito de incumplimiento de los deberes de asistencia familiar.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Audiencia de alimentos | Dentro de los 10 días de presentada la demanda | Ley 17.454, art. 639 | sin regla: corre para el juez |
| Sentencia de alimentos | 5 días desde que se produjo la prueba de quien reclama | Ley 17.454, art. 644 | sin regla: corre para el juez |
| Pagar después de la intimación | 5 días | Ley 17.454, art. 648 | sin regla: se cuenta a mano |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Pedir la compensación económica | 6 meses desde la sentencia de divorcio | Código Civil y Comercial, art. 442 | sin regla: son meses |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |

## Trampas propias de la Provincia

### Del juzgado

- Interviene la Justicia Nacional en lo Civil, en los juzgados con competencia en familia. En la Ciudad no hay un código procesal de familia: se combinan el Código Civil y Comercial y el Código Procesal Nacional.

### Del divorcio

- Sin propuesta reguladora no se le da trámite (Código Civil y Comercial, art. 438).
- Juzgado: el del último domicilio conyugal o el del demandado, a elección de quien pide; si es de común acuerdo, el de cualquiera de los dos (Código Civil y Comercial, art. 717).
- No lleva mediación, pero lo patrimonial sí: el juez separa esa parte y la manda al mediador (Ley 26.589, art. 5 inc. b).
- El Código Procesal no trae un plazo para contestar el divorcio del Código Civil y Comercial: rige el que fije el juez en el traslado. No hay que poner uno de otra provincia.
- Lo que no se acuerda no frena el divorcio (Código Civil y Comercial, art. 438).
- Nada se reclama por culpa: no se cuentan infidelidades ni reproches como fundamento.

### De los alimentos

- Mediación: los alimentos pasan por mediación, salvo los provisorios (Ley 26.589, art. 31). Conviene pedirla ya: la cuota corre desde que se interpuso (Ley 17.454, art. 644). Si hubo una intimación fehaciente antes y se demanda dentro de los seis meses, se puede cobrar desde ella (Código Civil y Comercial, art. 669).
- La mediación es gratuita para quien prueba que no tiene recursos (Ley 26.589, art. 36).
- En un mismo escrito: el vínculo, el caudal aproximado de quien debe pagar, los documentos y la prueba (Ley 17.454, art. 638).
- El demandado no puede plantear cualquier defensa: en la audiencia solo acompaña documentos y pide informes que no demoren la sentencia (art. 643).
- Si falta el demandado, hay multa y sigue el trámite (art. 640). Si falta quien reclama, se fija otra audiencia con aviso de tenerlo por desistido (art. 641).
- Apelar no frena el cobro de la cuota fijada (art. 647).
- El aumento rige desde que se notifica el pedido (art. 650), no desde la sentencia: conviene notificarlo rápido.
- Lo que se acumuló durante el juicio se paga en una cuota suplementaria aparte (art. 645).
- La sentencia o el acuerdo tienen que decir cómo se actualiza la cuota: conviene proponerlo.
- Interés: la tasa más alta que cobran los bancos a sus clientes, según las reglas del Banco Central, más lo que el juez agregue (Código Civil y Comercial, art. 552).

### De las dos cosas

- No pagan tasa los alimentos ni lo que no es patrimonial, como el divorcio (Ley 23.898, art. 13 inc. i). La liquidación de los bienes sí paga (art. 9).
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Divorcio: petición conjunta con convenio regulador, petición unilateral con propuesta, contestación con otra propuesta.
- Alimentos: intimación por carta documento, pedido de mediación, pedido de alimentos provisorios, demanda de alimentos, ejecución, inscripción en el registro de deudores.
- Aparte: liquidación de la comunidad de bienes, compensación económica, uso de la vivienda, si no se acordaron.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Civil, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'laboral',
  'Despido y registración en el empleo privado en la Ciudad de Buenos Aires',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-nac-18345-024', 'ley-nac-18345-041', 'ley-nac-18345-046', 'ley-nac-18345-062', 'ley-nac-18345-065', 'ley-nac-18345-067', 'ley-nac-18345-068', 'ley-nac-18345-071', 'ley-nac-18345-090', 'ley-nac-18345-094', 'ley-nac-18345-116', 'ley-nac-18345-117', 'ley-nac-24635-001', 'ley-nac-24635-002', 'ley-nac-24635-007', 'ley-nac-24635-017', 'ley-nac-24635-018', 'ley-nac-24635-022', 'ley-nac-24635-026', 'ley-nac-27802-090', 'ley-nac-27802-091', 'ley-nac-27802-092', 'ley-caba-6790-151', 'ley-caba-6790-153', 'ley-caba-6790-210', 'ley-caba-6790-211']::text[],
  'Esta parte se suma a la nacional: la causa del despido, las indemnizaciones, los telegramas y la reforma laboral son iguales en todo el país.

## Qué preguntar primero

- ¿Ya se pasó por el SECLO? ¿Qué día se presentó el reclamo y cómo terminó? ¿Hay acta?
- ¿Dónde se firmó el contrato, dónde se trabajó y dónde tiene domicilio el empleador: en la Ciudad o en la provincia de Buenos Aires?

## Qué normas mirar primero

- **El fuero está cambiando.** Hoy el juicio tramita en la Justicia Nacional del Trabajo con la Ley 18.345. La Ley 27.802 (arts. 90 a 92) aprobó pasar el fuero a la Ciudad, que ya tiene su código: la Ley 6790. Antes de presentar, mirar la primera trampa de abajo.
- Antes del juicio: Ley 24.635, conciliación laboral obligatoria (SECLO), arts. 1, 2, 7 y 18.
- La demanda es el art. 65 de la Ley 18.345 y el traslado, el art. 68.

## Qué plazos corren

Del juicio en la Justicia Nacional del Trabajo, en días hábiles judiciales:

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Duración de la conciliación en el SECLO | 20 días hábiles desde la audiencia, más una prórroga de hasta 15 | Ley 24.635, art. 18 | sin regla |
| Corregir la demanda si el juez lo pide | 3 días | Ley 18.345, art. 67 | sin regla: se cuenta a mano |
| Contestar la demanda | 10 días | Ley 18.345, art. 68 | `nac-lab-contestacion` |
| Contestar la reconvención | 10 días | Ley 18.345, art. 75 | `nac-lab-contestacion-reconvencion` |
| Alegar | 10 días | Ley 18.345, art. 94 | sin regla: se cuenta a mano |
| Apelar la sentencia, con el recurso fundado | 6 días | Ley 18.345, art. 116 | `nac-lab-apelacion-sentencia` |
| Apelar otras resoluciones, sin fundar | 3 días | Ley 18.345, art. 117 | `nac-lab-apelacion-interlocutoria` |
| Contestar los agravios | 3 días | Ley 18.345, art. 119 | `nac-lab-contestar-agravios` |

## Trampas propias de la Provincia

### Del juicio en la Ciudad de Buenos Aires

- **Confirmar el día de la presentación qué tribunal y qué conciliación corresponden.** La Ley 18.345 sigue vigente hasta que termine el pase (Ley 27.802, art. 92). Las causas nuevas irán a los juzgados del trabajo de la Ciudad cuando empiecen a funcionar. Al 1 de enero de 2027 no se encontró una fecha oficial; las notas de prensa hablan de los primeros meses de 2027.
- La Legislatura sancionó en diciembre de 2026 una conciliación propia de la Ciudad. No se encontró su reglamentación ni su fecha de comienzo. Hasta que empiece, se va al SECLO nacional.
- Con el código de la Ciudad hay plazos que coinciden: contestar la demanda, 10 días (Ley 6790, art. 151); apelar la sentencia, 6 días y fundado (art. 210). Lo demás hay que leerlo de nuevo: no trasladar las reglas de la Ley 18.345.
- Sin haber agotado la conciliación, la demanda está incompleta (Ley 18.345, art. 65 inc. 7). Quedan afuera, entre otros, el amparo y las cautelares, la prueba anticipada, los empleadores concursados, el Estado y los menores (Ley 24.635, art. 2).
- El reclamo ante el SECLO suspende la prescripción (Ley 24.635, art. 7), por el término que fija el art. 257 de la LCT. El plazo es de dos años: no conviene llegar justo.
- A la conciliación se va con abogado o con el sindicato (Ley 24.635, art. 17). El acuerdo necesita homologación (art. 22). Si no se cumple, se ejecuta con una multa de hasta el 30% (art. 26).
- El trabajador elige dónde demandar: el lugar de trabajo, el de celebración del contrato o el domicilio del demandado (Ley 18.345, art. 24). Si trabajaba en el conurbano puede convenir otra jurisdicción: cambian los plazos y el código.
- Las resoluciones que no son la sentencia se apelan en 3 días y sin fundar; se fundan al apelar la sentencia (Ley 18.345, art. 117). Si no se apelaron a tiempo, quedan firmes.
- Toda la prueba se ofrece en la demanda o en la contestación. El juicio caduca a los seis meses sin impulso (Ley 18.345, art. 46).
- Si no se contesta la demanda, se presumen ciertos los hechos, salvo prueba en contrario (Ley 18.345, art. 71).
- El trabajador litiga gratis (Ley 18.345, art. 41) y está exento de la tasa (Ley 23.898, art. 13).
- El embargo preventivo se puede pedir desde antes (Ley 18.345, art. 62).
- El pacto de honorarios en la conciliación no puede pasar del 10% de lo acordado (Ley 24.635, art. 17).
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Trabajador, en la Ciudad: reclamo ante el SECLO; demanda con la constancia de la conciliación; embargo preventivo; apelación fundada.
- Empleador, en la Ciudad: presentación en el SECLO; contestación de demanda con las excepciones y toda la prueba; apelación fundada.

## Dónde buscar

- En la Ciudad, primero: buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/), la Cámara Nacional de Apelaciones del Trabajo, empezando por la sala que tocó.

## Fuentes

- Ley 18.345, procedimiento laboral: https://www.argentina.gob.ar/normativa/nacional/ley-18345-45628/actualizacion
- Ley 24.635, conciliación laboral: https://www.argentina.gob.ar/normativa/nacional/ley-24635-36739/texto
- Ley 27.802 y Ley 6790 de la Ciudad: los artículos nombrados, en el texto cargado en la app.
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Conciliación laboral de la Ciudad: https://www.iprofesional.com/legales/472700-nuevo-seclo-porteno-la-ciudad-no-cede-y-conciliadores-irian-a-la-justicia.amp y https://www.ambito.com/novedades-fiscales/caba-instrumento-el-nuevo-servicio-conciliacion-laboral-obligatorio-n6358357
- Organización de los juzgados del trabajo de la Ciudad (Ley 7042, publicada el 23 de diciembre de 2026): https://blogdelcontador.com.ar/caba-ley-7042-justicia-del-trabajo-ministerio-publico/
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'caba',
  'sucesion',
  'Sucesiones en la Ciudad de Buenos Aires',
  array['sucesi', 'sucesori']::text[],
  array['ley-nac-17454-689', 'ley-nac-17454-690', 'ley-nac-17454-697', 'ley-nac-17454-698', 'ley-nac-17454-699', 'ley-nac-17454-700', 'ley-nac-17454-726', 'ley-nac-26589-005', 'ley-nac-23898-002', 'ley-nac-23898-003', 'ley-nac-23898-009']::text[],
  'Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Ley 17.454, arts. 689 a 735: cómo se inicia y sigue el trámite ante la Justicia Nacional en lo Civil.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Comunicar el inicio al Registro de Juicios Universales | Dentro del tercer día de iniciado | Ley 17.454, art. 690 | sin regla: se cuenta a mano |
| Que se presenten los que se crean con derecho | 30 días | Ley 17.454, art. 699, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Publicar los edictos | 3 días en el Boletín Oficial y en un diario, según el Código Procesal; 1 día en el Boletín Oficial, según el Código Civil y Comercial | Ley 17.454, art. 699, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Pagar la tasa de justicia | Al pedir la inscripción de la declaratoria o del testamento | Ley 23.898, art. 9 | sin regla |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |

## Trampas propias de la Provincia

- Interviene la Justicia Nacional en lo Civil si el último domicilio estaba en la Ciudad (Código Civil y Comercial, art. 2336). Si vivía en el conurbano, la sucesión va a la provincia de Buenos Aires aunque los bienes estén en la Ciudad.
- No es una demanda contra alguien. El escrito inicial pide la apertura, la citación de los herederos, los edictos y la declaratoria: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, prueba de su vínculo, y el nombre y domicilio de todos los herederos conocidos (Ley 17.454, art. 689). Si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Edictos: los dos códigos no dicen lo mismo. El Procesal pide tres días y un diario, y el Civil y Comercial, que es posterior, un día en el Boletín Oficial (art. 2340). El juzgado dice cuál aplica: no publicar antes de leer el auto de apertura.
- A los herederos con domicilio conocido en el país se los notifica además por cédula, oficio o exhorto (Ley 17.454, art. 699).
- Después de la declaratoria hay una audiencia para designar administrador, inventariador y tasador (Ley 17.454, art. 697).
- Para ahorrar tiempo: si todos los herederos son capaces y no hay desacuerdo, lo que sigue a la declaratoria puede ir extrajudicialmente, a cargo del abogado (Ley 17.454, art. 698). Con acuerdo también se puede presentar la partición (art. 726).
- Con un heredero menor de edad la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103).
- No se vende ni se transfiere un bien registrable sin declaratoria. Si hay un menor, la venta necesita además la autorización del juez.
- No lleva mediación previa (Ley 26.589, art. 5 inc. h).
- La tasa se reduce a la mitad del 3%, o sea 1,5% (Ley 23.898, arts. 2 y 3), y no se paga al iniciar.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Inicio de la sucesión, que en la app es «Demanda». Es lo principal: si nadie la inició, es el escrito que conviene preparar.
- Dentro del trámite: constancia de los edictos, oficios a bancos y registros, pedido de declaratoria, propuesta de administrador, inventario y partición de común acuerdo, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Civil, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'amparo',
  'Amparo y cobertura de salud en Córdoba',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['cp-cba-027', 'cp-cba-048', 'cp-cba-059', 'ley-cba-4915-001', 'ley-cba-4915-002', 'ley-cba-4915-003', 'ley-cba-4915-004', 'ley-cba-4915-004-bis', 'ley-cba-4915-005', 'ley-cba-4915-006', 'ley-cba-4915-007', 'ley-cba-4915-008', 'ley-cba-4915-009', 'ley-cba-4915-010', 'ley-cba-4915-011', 'ley-cba-4915-014', 'ley-cba-4915-015', 'ley-cba-4915-016', 'ley-cba-4915-017', 'ley-cba-9277-003', 'ley-cba-9277-010', 'ley-cba-9277-012', 'ley-cba-9277-013', 'ley-cba-9277-014', 'ley-cba-9277-015', 'ley-cba-9277-039', 'ley-cba-8465-459', 'ley-cba-8465-483', 'ley-cba-8465-484', 'ley-cba-10543-006', 'ley-cba-6006-354', 'ley-nac-23661-038', 'ley-nac-26682-007', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo, con la cobertura de salud como caso más común. Lo primero es saber a quién se demanda: la APROSS va a la justicia provincial, ante una Cámara, y las obras sociales nacionales, a la federal.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿La obra social es provincial, nacional o una prepaga? ¿Quién es el titular?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Constitución de la Provincia, arts. 27 (discapacidad), 48 (amparo) y 59 (salud).
2. Ley provincial 4915, que regula el amparo: cuándo no procede y en qué plazo (art. 2), juez (arts. 4 y 4 bis), demanda y prueba (arts. 6 y 7), trámite (arts. 8 a 11) y apelación (art. 15).
3. Ley provincial 9277, arts. 10, 12, 14 y 15: qué cubre la APROSS, qué excluye y quién decide lo que no está previsto.
4. Contra una obra social nacional: Ley 23.661, art. 38 (justicia federal), y Ley 24.901, arts. 1, 2, 34 y 39 (cobertura total para las personas con discapacidad). La prepaga también las debe dar (Ley 26.682, art. 7).
5. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentar el amparo | 15 días hábiles desde que el acto se ejecutó o debió producirse | Ley 4915, art. 2 inc. e | sin regla: se cuenta a mano |
| Contestar el informe | El que fije el juez, hasta 3 días | Ley 4915, art. 8 | sin regla |
| Audiencia de prueba | Dentro de los 3 días | Ley 4915, art. 9 | sin regla: corre para el juez |
| Sentencia | 3 días | Ley 4915, art. 11 | sin regla: corre para el juez |
| Apelar, con el recurso fundado | 48 horas | Ley 4915, art. 15 | sin regla: se cuenta en horas |
| Recurso directo si se deniega la apelación | 24 horas | Ley 4915, art. 15 | sin regla: se cuenta en horas |

## Trampas propias de la Provincia

- El error más caro es el tribunal. Contra la Provincia, la APROSS u otro ente provincial no va al juez de primera instancia: va a la Cámara en lo Contencioso Administrativo de turno y, en el interior, a la Cámara Civil y Comercial con esa competencia (Ley 4915, art. 4 bis). Contra un particular, al juez de primera instancia de turno (art. 4).
- Si resuelve una Cámara, la Ley 4915 no dice en los artículos cargados qué recurso sigue: el abogado confirma el recurso y el plazo antes de que corran las 48 horas.
- Son 15 días hábiles. Si se cortó una cobertura que se daba todos los meses, hay que explicar que la lesión sigue y que por eso se está en término.
- Hay que decir por qué no sirve otro camino y por qué no hace falta más prueba o debate: son dos causas de rechazo sin trámite (Ley 4915, arts. 2 y 3).
- Obra social nacional: justicia federal, con la Ley 16.986. Prepaga: en general se va a la federal, pero no se encontró en la ley un artículo que lo diga; el abogado lo confirma.
- La APROSS se va a defender con su propia ley: cubre «en la medida de las posibilidades» (art. 13), excluye lo que no está en sus listados (art. 14) y trata como inadmisibles los reclamos por lo excluido (art. 39). Hay que contestarlo de entrada: mostrar que la prestación entra en el art. 12, que incluye la atención especial de la discapacidad, o plantear que esa exclusión es inconstitucional en el caso.
- A favor: la Cámara Contencioso Administrativa de 3.ª Nominación obligó a la APROSS a cubrir un medicamento fuera de su menú (sentencia 46, 7 de septiembre de 2023). El caso era de una enfermedad poco frecuente, con una ley propia: abrir el fallo y ver si sirve para este.
- Discapacidad: no se encontró el texto de una adhesión plena de la Provincia a la Ley 24.901. Una resolución provincial de 2005 dice que la Ley 8811 aprobó un convenio de incorporación gradual. Leer esa ley antes de afirmar que la APROSS está obligada por la 24.901, y fundar primero en la Constitución provincial.
- Como máximo, cinco testigos por parte, y cada parte se ocupa de que vayan. No hay absolución de posiciones (Ley 4915, art. 7).
- Si quien demanda falta a la audiencia, se lo tiene por desistido y paga las costas (art. 10): avisarle la fecha por escrito.
- No hay excepciones previas, incidentes ni recusación sin causa (art. 16).
- La cautelar sigue las reglas del Código Procesal: derecho, urgencia y contracautela (Ley 8465, arts. 459, 483 y 484).
- No paga tasa (Código Tributario, art. 354 inc. 6) ni lleva mediación (Ley 10.543, art. 6 inc. 4).
- En enero hay feria judicial: pedir que se habiliten días y horas.
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: el reclamo escrito a la APROSS o a la obra social con el informe médico. Nunca demora el amparo.
- Después: apelación fundada en 48 horas, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. Buscador del Poder Judicial de Córdoba (https://www.justiciacordoba.gob.ar/): primero el Tribunal Superior de Justicia, después las Cámaras en lo Contencioso Administrativo.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: los fallos que nombra salen de un resumen y hay que abrirlos enteros antes de citarlos.

## Fuentes

- Constitución de la Provincia, Ley 4915 (amparo) y Ley 9277 (APROSS): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Cámara Contencioso Administrativa de 3.ª Nominación, sentencia 46 del 7 de septiembre de 2023: https://www.justiciacordoba.gob.ar/JusticiaCordoba/Inicio/fileAdjunto.aspx?id=22719
- Resolución 105/2005 del IPAM, que menciona la Ley 8811: https://e-legis-ar.msal.gov.ar/htdocs/legisalud/migration/pdf/9273.pdf
- Ley 8465, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.543, mediación previa: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Leyes 16.986, 23.661, 24.901, 26.061 y 26.682: los artículos nombrados, en el texto cargado en la app.
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'cobro',
  'Cobro de pesos y facturas impagas en Córdoba',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['ley-cba-8465-006', 'ley-cba-8465-101', 'ley-cba-8465-103', 'ley-cba-8465-107', 'ley-cba-8465-163', 'ley-cba-8465-175', 'ley-cba-8465-182', 'ley-cba-8465-192', 'ley-cba-8465-197', 'ley-cba-8465-418', 'ley-cba-8465-465', 'ley-cba-8465-466', 'ley-cba-8465-493', 'ley-cba-8465-507', 'ley-cba-8465-508', 'ley-cba-8465-510', 'ley-cba-8465-517', 'ley-cba-8465-518', 'ley-cba-8465-519', 'ley-cba-8465-526', 'ley-cba-8465-545', 'ley-cba-8465-547', 'ley-cba-10543-005', 'ley-cba-10543-006', 'ley-cba-10543-007', 'ley-cba-10543-017', 'ley-cba-10543-019', 'ley-cba-10543-022', 'ley-cba-10543-029', 'ley-cba-10543-030', 'ley-cba-10543-080', 'ley-cba-10555-001', 'ley-cba-10555-002', 'ley-cba-10555-003', 'ley-cba-6006-347', 'ley-cba-6006-354']::text[],
  'Esta guía cubre deudas de dinero sin un título ejecutivo: facturas, presupuestos aceptados, préstamos sin pagaré. Con cheque, pagaré, alquileres o una firma reconocida hay que mirar el juicio ejecutivo.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
2. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
3. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
4. Ley provincial 10.543: mediación previa, obligatoria en el juicio de conocimiento y optativa para quien ejecuta (art. 7).
5. Ley 8465, arts. 6, 175, 182, 418, 493 y 508: lugar, demanda, tipo de juicio y traslado. Arts. 517, 518, 519, 526, 545 y 547: juicio ejecutivo.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Primera reunión de mediación | Dentro de los 10 días hábiles desde que queda firme la aceptación de los mediadores | Ley 10.543, art. 17 | sin regla: corre para el Centro de Mediación |
| Duración de la mediación | 60 días hábiles desde la primera reunión; se prorroga hasta otro tanto por acuerdo | Ley 10.543, art. 30 | sin regla |
| Comparecer y contestar la demanda en el juicio abreviado, con toda la prueba | 6 días | CPCC Córdoba (Ley 8465), art. 508 | `cba-contestacion-abreviado` |
| Contestar las excepciones o la reconvención en el abreviado | 6 días | CPCC Córdoba (Ley 8465), art. 510 | `cba-traslado-abreviado` |
| Comparecer en el juicio ordinario | 3 días | CPCC Córdoba (Ley 8465), art. 163 | `cba-comparendo` |
| Contestar la demanda en el juicio ordinario, después de comparecer | 10 días | CPCC Córdoba (Ley 8465), art. 493 | `cba-contestacion-ordinario` |
| Contestar el traslado de los documentos del responde | 6 días | CPCC Córdoba (Ley 8465), art. 197 | `cba-traslado-documentos` |
| Comparecer y oponer excepciones en el juicio ejecutivo | 6 días | CPCC Córdoba (Ley 8465), arts. 163, 526 y 545 | `cba-ejecutivo-excepciones` |
| Demandar después de trabar una cautelar previa | 10 días hábiles | Ley 8465, art. 465 | sin regla: se cuenta desde la traba, o desde que la deuda es exigible |
| Apelar la sentencia, sin fundar | 5 días | CPCC Córdoba (Ley 8465), art. 366 | `cba-apelacion` |
| Expresar agravios en la Cámara | 10 días | CPCC Córdoba (Ley 8465), art. 371 | `cba-agravios` |
| Recurso de casación ante el Tribunal Superior | 15 días | CPCC Córdoba (Ley 8465), art. 385 | `cba-casacion` |

## Trampas propias de la Provincia

- Qué juicio es: hasta 250 jus va por abreviado, con 6 días para comparecer, contestar y ofrecer la prueba; si los supera, por ordinario (Ley 8465, arts. 418 y 508). Si la cantidad es parte de una deuda mayor discutida, cuenta la mayor (art. 421).
- En el ordinario primero se comparece, en 3 días, y recién después corre el traslado de 10 para contestar (Ley 8465, arts. 163 y 493).
- El juicio es por audiencias. La Ley 10.555, modificada por la Ley 10.855, rige el proceso oral, y un informe del Tribunal Superior dice que desde octubre de 2023 los juzgados civiles tramitan así todos los juicios declarativos. El texto de la Ley 10.555 cargado en la app es anterior a esa reforma: leer los dos antes de citar un artículo. Si nadie va a la audiencia preliminar sin justificarlo, se archiva la causa.
- Juez: el Juzgado Civil y Comercial del lugar donde había que pagar; si no se pactó, el del lugar del contrato. Con un solo demandado, también se puede elegir su domicilio (Ley 8465, art. 6).
- Mediación previa: la demanda sin el certificado de cumplimiento es inadmisible (Ley 8465, art. 182). Quedan afuera, entre otros, las cautelares, la prueba anticipada y las causas contra la Provincia o un municipio (Ley 10.543, art. 6). La ley entró en vigencia de a una sede por vez (art. 80): si la causa no va a la ciudad de Córdoba ni a Río Cuarto, confirmar que ya rija ahí.
- Se puede elegir el Centro Judicial o un centro o mediador habilitado (Ley 10.543, art. 5). Hay que ir en persona y con abogado (art. 19). Faltar a la primera reunión cuesta 5 jus a una persona y 10 a una empresa (art. 22); si falta quien reclama, tiene que empezar de nuevo.
- El acuerdo se ejecuta como una sentencia y sin homologarlo, salvo que haya que inscribir un bien o haya personas incapaces (Ley 10.543, art. 29).
- La prescripción se suspende desde la notificación de la primera reunión y se reanuda 20 días hábiles después de notificada el acta de cierre (Ley 10.543, art. 17). El Código Civil y Comercial, art. 2542, no dice «hábiles»: por prudencia, contarlos corridos.
- Reconocer la deuda, también con un pago parcial o un audio que se pueda probar, interrumpe la prescripción (Código Civil y Comercial, art. 2545).
- Una factura común no es título ejecutivo (Ley 8465, art. 518). Si hay un documento firmado, se puede pedir antes que el deudor reconozca la firma (art. 519).
- El embargo preventivo se puede pedir antes de demandar y sin acreditar la deuda: alcanza con una fianza o caución suficiente (Ley 8465, art. 466). Es una ventaja de esta Provincia.
- La cautelar trabada antes se cae a pedido del deudor si no se demanda en 10 días hábiles. Iniciar la mediación suspende ese plazo hasta el acta (Ley 8465, art. 465).
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- Intereses: los juzgados civiles suelen usar la tasa pasiva del Banco Central más 2% mensual hasta el 31 de diciembre de 2022 y más 3% desde el 1 de enero de 2023, la de «Seren» (Sala Laboral del Tribunal Superior, sentencia 128, 1 de septiembre de 2023). Así lo hizo, por ejemplo, el Juzgado de 49.ª Nominación en la sentencia 140 del 27 de junio de 2025. No se encontró un fallo reciente de la Sala Civil que fije la tasa: confirmar el criterio del juzgado.
- Quien obtiene el beneficio de litigar sin gastos no paga la tasa (Ley 8465, art. 107). Para que alcance a la tasa hay que iniciarlo junto con la demanda, y caduca a los seis meses sin impulso (Código Tributario, art. 354 inc. 1). La alícuota y el momento de pago los fija la Ley Impositiva del año: hay que confirmarlos.
- Si el deudor es un consumidor, cambian las reglas: no usar los plazos de esta guía sin revisarlo.
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.

## Qué escritos se usan

- Quien reclama: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, embargo preventivo, solicitud de mediación, demanda.
- Quien es reclamado: respuesta a la intimación, observación de la factura, comparendo, contestación de demanda, excepciones en el juicio ejecutivo.

## Dónde buscar

1. Buscador del Poder Judicial de Córdoba (https://www.justiciacordoba.gob.ar/): primero el Tribunal Superior de Justicia, después las Cámaras de Apelaciones en lo Civil y Comercial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: los fallos que nombra salen de un resumen y hay que abrirlos enteros antes de citarlos.

## Fuentes

- Ley 8465, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.543, mediación previa: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.855, que modifica el proceso oral de la Ley 10.555: https://legislaturacba.gob.ar/wp-content/uploads/2022/12/14-12-2022-ley-10.855-Modificaciones-a-la-Ley-Nº-10555.pdf
- Informe del Tribunal Superior de Justicia sobre el fuero civil, julio de 2024 a diciembre de 2025: https://www.justiciacordoba.gob.ar/CargaWebWeb/_News/file.aspx?id=23167
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Sentencia 140 del Juzgado Civil y Comercial de 49.ª Nominación (27 de junio de 2025), sobre la tasa de interés: https://www.justiciacordoba.gob.ar/cargawebweb/_News/file.aspx?id=23147
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'danos',
  'Daños y accidentes de tránsito en Córdoba',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['ley-cba-8465-006', 'ley-cba-8465-101', 'ley-cba-8465-103', 'ley-cba-8465-107', 'ley-cba-8465-163', 'ley-cba-8465-175', 'ley-cba-8465-182', 'ley-cba-8465-192', 'ley-cba-8465-197', 'ley-cba-8465-418', 'ley-cba-8465-493', 'ley-cba-8465-507', 'ley-cba-8465-508', 'ley-cba-8465-510', 'ley-cba-10543-005', 'ley-cba-10543-006', 'ley-cba-10543-017', 'ley-cba-10543-019', 'ley-cba-10543-022', 'ley-cba-10543-029', 'ley-cba-10543-030', 'ley-cba-10543-080', 'ley-cba-10555-001', 'ley-cba-10555-002', 'ley-cba-10555-003', 'ley-cba-8560-050', 'ley-cba-8560-052', 'ley-cba-8560-054', 'ley-cba-8560-055', 'ley-cba-8560-080', 'ley-cba-8560-104', 'ley-cba-6006-347', 'ley-cba-6006-354', 'ley-nac-17418-109', 'ley-nac-17418-118']::text[],
  'Esta guía cubre los daños entre particulares y los choques ocurridos en la Provincia. El accidente de trabajo, la mala praxis y los reclamos contra el Estado tienen sus propias reglas: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 1757, 1758 y 1769: en un choque la responsabilidad del dueño y del guardián es objetiva. Art. 1729: el hecho de la víctima la puede limitar o excluir.
2. Código Civil y Comercial, arts. 1737 a 1746: qué daños se pagan. La incapacidad es el art. 1746 y las consecuencias no patrimoniales, el art. 1741.
3. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba, ante el juez del lugar del hecho o del domicilio de la aseguradora.
4. Ley provincial 8560, de tránsito: velocidad (50), prioridad de paso (52), semáforo (54), peatones (55), casco y cinturón (80).
5. Ley provincial 10.543: mediación previa y obligatoria.
6. Ley 8465, arts. 6, 175, 182, 418, 493 y 508: lugar, demanda, documentos, tipo de juicio y traslado. Ley 10.555: proceso oral.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción de la acción de daños | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Primera reunión de mediación | Dentro de los 10 días hábiles desde que queda firme la aceptación de los mediadores | Ley 10.543, art. 17 | sin regla: corre para el Centro de Mediación |
| Duración de la mediación | 60 días hábiles desde la primera reunión; se prorroga hasta otro tanto por acuerdo | Ley 10.543, art. 30 | sin regla |
| Comparecer y contestar la demanda en el juicio abreviado, con toda la prueba | 6 días | CPCC Córdoba (Ley 8465), art. 508 | `cba-contestacion-abreviado` |
| Contestar las excepciones o la reconvención en el abreviado | 6 días | CPCC Córdoba (Ley 8465), art. 510 | `cba-traslado-abreviado` |
| Comparecer en el juicio ordinario | 3 días | CPCC Córdoba (Ley 8465), art. 163 | `cba-comparendo` |
| Contestar la demanda en el juicio ordinario, después de comparecer | 10 días | CPCC Córdoba (Ley 8465), art. 493 | `cba-contestacion-ordinario` |
| Contestar el traslado de los documentos del responde | 6 días | CPCC Córdoba (Ley 8465), art. 197 | `cba-traslado-documentos` |
| Apelar la sentencia, sin fundar | 5 días | CPCC Córdoba (Ley 8465), art. 366 | `cba-apelacion` |
| Expresar agravios en la Cámara | 10 días | CPCC Córdoba (Ley 8465), art. 371 | `cba-agravios` |
| Recurso de casación ante el Tribunal Superior | 15 días | CPCC Córdoba (Ley 8465), art. 385 | `cba-casacion` |

## Trampas propias de la Provincia

- Qué juicio es: hasta 250 jus va por abreviado; si los supera, por ordinario (Ley 8465, art. 418). El valor del jus cambia: se toma el del día de la demanda. En la duda, el más amplio (art. 420).
- En el abreviado son 6 días para todo: comparecer, contestar y ofrecer la prueba. Quien demanda ofrece la suya con la demanda o la pierde (Ley 8465, arts. 507 y 508).
- En el ordinario primero se comparece, en 3 días, y recién después corre el traslado de 10 para contestar (Ley 8465, arts. 163 y 493). Son dos vencimientos distintos: hay que agendar los dos.
- El juicio es por audiencias. La Ley 10.555, modificada por la Ley 10.855, rige el proceso oral, y un informe del Tribunal Superior dice que desde octubre de 2023 los juzgados civiles tramitan así todos los juicios declarativos. El texto de la Ley 10.555 cargado en la app es anterior a esa reforma: leer los dos antes de citar un artículo. Si nadie va a la audiencia preliminar sin justificarlo, se archiva la causa.
- Juez: el Juzgado Civil y Comercial del lugar del hecho. Con un solo demandado, también se puede elegir su domicilio (Ley 8465, art. 6).
- Prioridad: pasa el que viene por la derecha, salvo que haya una señal, que venga por calle sin pavimentar, que el otro ya esté en la rotonda o que gire a la izquierda frente a quien viene en sentido contrario (Ley 8560, art. 52). El artículo no nombra a las avenidas como excepción: no hay que traer esa regla de otra provincia.
- El peatón tiene prioridad en la senda y en las esquinas urbanas sin semáforo, aunque no haya senda pintada (Ley 8560, art. 55).
- En una esquina sin semáforo ni señal, la velocidad nunca puede pasar de 30 km/h (Ley 8560, art. 50).
- La Ley 8560, art. 104, presume responsable a quien violó la prioridad o cometió una infracción, pero aclara que es para la falta de tránsito. Para la indemnización manda el Código Civil y Comercial: la infracción se usa como prueba, no como presunción automática.
- El casco es obligatorio para quien maneja la moto y para el acompañante (Ley 8560, art. 80). Importa si agravó la lesión.
- Mediación previa: la demanda sin el certificado de cumplimiento es inadmisible (Ley 8465, art. 182). Quedan afuera, entre otros, las cautelares, la prueba anticipada y las causas contra la Provincia o un municipio (Ley 10.543, art. 6). La ley entró en vigencia de a una sede por vez (art. 80): si la causa no va a la ciudad de Córdoba ni a Río Cuarto, confirmar que ya rija ahí.
- Se puede elegir el Centro Judicial o un centro o mediador habilitado (Ley 10.543, art. 5). Hay que ir en persona y con abogado (art. 19). Faltar a la primera reunión cuesta 5 jus a una persona y 10 a una empresa (art. 22); si falta quien reclama, tiene que empezar de nuevo.
- El acuerdo se ejecuta como una sentencia y sin homologarlo, salvo que haya que inscribir un bien o haya personas incapaces (Ley 10.543, art. 29).
- La prescripción se suspende desde la notificación de la primera reunión y se reanuda 20 días hábiles después de notificada el acta de cierre (Ley 10.543, art. 17). El Código Civil y Comercial, art. 2542, no dice «hábiles»: por prudencia, contarlos corridos.
- La carta documento suspende la prescripción una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541). Negociar con la aseguradora no la suspende por sí solo.
- A la mediación conviene citar a todos los que se va a demandar: conductor, dueño y aseguradora.
- La demanda lleva el monto cuando es posible, también el de los rubros que dependen del criterio del juez (Ley 8465, art. 175 inc. 3).
- Al contestar, callar o responder con evasivas puede tomarse como confesión (Ley 8465, art. 192): hay que negar hecho por hecho y documento por documento.
- Intereses: los juzgados civiles suelen usar la tasa pasiva del Banco Central más 2% mensual hasta el 31 de diciembre de 2022 y más 3% desde el 1 de enero de 2023, la de «Seren» (Sala Laboral del Tribunal Superior, sentencia 128, 1 de septiembre de 2023). Así lo hizo, por ejemplo, el Juzgado de 49.ª Nominación en la sentencia 140 del 27 de junio de 2025. No se encontró un fallo reciente de la Sala Civil que fije la tasa: confirmar el criterio del juzgado.
- Quien obtiene el beneficio de litigar sin gastos no paga la tasa (Ley 8465, art. 107). Para que alcance a la tasa hay que iniciarlo junto con la demanda, y caduca a los seis meses sin impulso (Código Tributario, art. 354 inc. 1). La alícuota y el momento de pago los fija la Ley Impositiva del año: hay que confirmarlos.
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- Aceptar el pago total de la aseguradora cierra el reclamo. Si volvía del trabajo o iba, puede haber además un reclamo por accidente de trabajo.

## Qué escritos se usan

- Quien reclama: carta documento al conductor, al dueño y a la aseguradora; solicitud de mediación; demanda con citación en garantía; beneficio de litigar sin gastos, el mismo día.
- Quien es reclamado: denuncia a su aseguradora, comparendo, contestación con la citación en garantía.

## Dónde buscar

1. Buscador del Poder Judicial de Córdoba (https://www.justiciacordoba.gob.ar/): primero el Tribunal Superior de Justicia, después las Cámaras de Apelaciones en lo Civil y Comercial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: los fallos que nombra salen de un resumen y hay que abrirlos enteros antes de citarlos.

## Fuentes

- Ley 8465, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.543, mediación previa: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.855, que modifica el proceso oral de la Ley 10.555: https://legislaturacba.gob.ar/wp-content/uploads/2022/12/14-12-2022-ley-10.855-Modificaciones-a-la-Ley-Nº-10555.pdf
- Informe del Tribunal Superior de Justicia sobre el fuero civil, julio de 2024 a diciembre de 2025: https://www.justiciacordoba.gob.ar/CargaWebWeb/_News/file.aspx?id=23167
- Ley 8560, de tránsito: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Sentencia 140 del Juzgado Civil y Comercial de 49.ª Nominación (27 de junio de 2025), sobre la tasa de interés: https://www.justiciacordoba.gob.ar/cargawebweb/_News/file.aspx?id=23147
- Ley 17.418: https://www.argentina.gob.ar/normativa/nacional/ley-17418-39520/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'familia',
  'Divorcio y alimentos en Córdoba',
  array['familia', 'alimento', 'alimentari', 'divorci']::text[],
  array['ley-cba-10305-016', 'ley-cba-10305-021', 'ley-cba-10305-054', 'ley-cba-10305-056', 'ley-cba-10305-060', 'ley-cba-10305-064', 'ley-cba-10305-065', 'ley-cba-10305-073', 'ley-cba-10305-074', 'ley-cba-10305-076', 'ley-cba-10305-077', 'ley-cba-10305-089', 'ley-cba-10305-090', 'ley-cba-10305-091', 'ley-cba-10305-092', 'ley-cba-10305-093', 'ley-cba-10305-094', 'ley-cba-10305-095', 'ley-cba-10305-096', 'ley-cba-10305-097', 'ley-cba-10305-099', 'ley-cba-10305-110', 'ley-cba-10305-121', 'ley-cba-10305-122', 'ley-cba-10305-123', 'ley-cba-10305-144', 'ley-cba-8892-002', 'ley-cba-8892-003', 'ley-cba-8892-004', 'ley-cba-10543-006', 'ley-cba-6006-354', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'Esta guía cubre el divorcio y los alimentos. Violencia, cuidado personal, autorización de viaje y filiación no están: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente pide o le piden? ¿Divorcio, alimentos o las dos cosas?
2. Divorcio: ¿cuándo y dónde se casaron, cuál fue el último domicilio juntos y desde cuándo están separados? ¿El otro está de acuerdo?
3. ¿Qué bienes y deudas hay, cuándo se compraron y a nombre de quién? ¿Quién vive en la casa?
4. ¿Alguno quedó en peor situación económica por el matrimonio? ¿Dejó de trabajar o de estudiar?
5. ¿Hay hijos? Edad de cada uno, con quién viven y quién los cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
6. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
7. ¿De qué trabaja quien tiene que pagar y cuánto gana? ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hubo una carta documento, una mediación o una denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
9. ¿Hay violencia? Si la hay, primero la protección.

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 437 a 445: divorcio, propuesta, convenio, uso de la vivienda y compensación económica (arts. 441 y 442). Arts. 658 a 670: alimentos de los hijos.
2. Ley provincial 10.305, el Código de Procedimiento de Familia: divorcio (arts. 91 a 98), alimentos (arts. 89, 90 y 99), etapa previa (arts. 54 a 65) y ejecución (arts. 121 a 125).
3. Código Civil y Comercial, arts. 716 y 717: qué juez corresponde.
4. Ley provincial 8892: Registro de Deudores Alimentarios Morosos.
5. Ley 13.944: delito de incumplimiento de los deberes de asistencia familiar.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Contestar el pedido de divorcio y presentar otra propuesta | 10 días | Procedimiento de familia Córdoba (Ley 10.305), art. 95 | `cba-fam-divorcio` |
| Contestar la propuesta del otro cónyuge | 5 días | Procedimiento de familia Córdoba (Ley 10.305), art. 95 | `cba-fam-divorcio-propuesta` |
| Contestar la demanda de alimentos | 3 días | Procedimiento de familia Córdoba (Ley 10.305), arts. 89 y 99 inc. 2 | `cba-fam-alimentos` |
| Audiencia de alimentos | Dentro de los 5 días de proveída la prueba | Ley 10.305, art. 89 | sin regla: corre para el juez |
| Pagar en la ejecución de alimentos | 3 días | Procedimiento de familia Córdoba (Ley 10.305), art. 122 | `cba-fam-ejecucion-alimentos` |
| Observar la liquidación u oponer excepciones | 3 días | Procedimiento de familia Córdoba (Ley 10.305), art. 122 | `cba-fam-liquidacion` |
| Contestar la demanda en el juicio común de familia | 6 días | Procedimiento de familia Córdoba (Ley 10.305), art. 77 | `cba-fam-contestacion` |
| Apelar, con el recurso fundado | 10 días | Procedimiento de familia Córdoba (Ley 10.305), art. 144 | `cba-fam-apelacion` |
| Iniciar la etapa previa o la demanda después de una medida patrimonial | 10 días | Procedimiento de familia Córdoba (Ley 10.305), art. 74 | `cba-fam-cautelar-demanda` |
| Pedir la compensación económica | 6 meses desde la sentencia de divorcio | Código Civil y Comercial, art. 442 | sin regla: son meses |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |

## Trampas propias de la Provincia

### Del juzgado

- Interviene el Juzgado de Familia (Ley 10.305, art. 21). Donde no hay uno, confirmar qué juzgado de la sede tiene esa competencia.
- La apelación en familia va fundada y son 10 días (art. 144). No es como en lo civil, donde son 5 y se funda después: es la confusión más peligrosa.

### Del divorcio

- Sin convenio o propuesta no se le da trámite, salvo que se diga que no hay nada que convenir o que se ratifique un convenio anterior (Ley 10.305, art. 92). Hay que acompañar también los elementos en que se funda (art. 96).
- Juzgado: el del último domicilio conyugal o el del demandado, a elección de quien pide; si es de común acuerdo, el de cualquiera de los dos (Código Civil y Comercial, art. 717).
- Si van juntos, alcanza con un solo escrito y un solo abogado. Si llevan propuestas distintas, un abogado cada uno (Ley 10.305, art. 94).
- No lleva mediación ni etapa previa (Ley 10.543, art. 6 inc. 2). Sí la lleva la compensación económica (Ley 10.305, arts. 54 y 56).
- Lo que no se acuerda no frena el divorcio: se dicta la sentencia y hay una audiencia dentro de los 20 días (Ley 10.305, arts. 93 a 95).
- Nada se reclama por culpa: no se cuentan infidelidades ni reproches como fundamento.

### De los alimentos

- Etapa previa: es obligatoria en lo que nace de la responsabilidad parental, ante el Asesor de Familia o el Centro de Mediación, y sin el certificado no se admite la demanda (Ley 10.305, arts. 54, 56 y 65). El artículo no nombra los alimentos por separado: confirmar el criterio del juzgado.
- No hace falta esa etapa para pedir alimentos provisorios (art. 54). Se resuelven en una audiencia a la que hay que llevar toda la prueba; si es urgente, el juez los puede fijar antes (art. 73).
- Tramita como incidente: la demanda va fundada, con los documentos y toda la prueba, y se contesta en solo 3 días (arts. 89 y 99).
- Apelar no frena el cobro de la cuota fijada (art. 90).
- En la ejecución solo se pueden oponer falsedad, prescripción, pago y quita, espera o remisión; el pago se prueba con un papel del que cobra (art. 123).
- Con tres cuotas seguidas o cinco alternadas impagas, corresponde informar al Registro de Deudores Alimentarios (Ley 8892, arts. 2 y 3).
- La sentencia o el acuerdo tienen que decir cómo se actualiza la cuota: conviene proponerlo.
- Interés: el del Código Civil y Comercial, art. 552, al que remite la Ley 10.305, art. 122. Los juzgados de familia de la ciudad de Córdoba informaron en 2023 que usan la tasa pasiva del Banco Central más 3% mensual: confirmar si sigue.

### De las dos cosas

- No pagan tasa los alimentos, el cuidado de los hijos ni el régimen de comunicación (Código Tributario, art. 354 inc. 3). El divorcio no aparece nombrado: confirmarlo. La liquidación de los bienes se rige por las normas de la sucesión (Ley 10.305, art. 121).
- El juicio común caduca al año, y los incidentes y las modificaciones, a los tres meses sin impulso (Ley 10.305, art. 110).

## Qué escritos se usan

- Divorcio: petición conjunta con convenio regulador, petición unilateral con propuesta, contestación con otra propuesta.
- Alimentos: intimación por carta documento, presentación ante el Asesor de Familia o pedido de mediación, pedido de alimentos provisorios, demanda de alimentos, ejecución, inscripción en el registro de deudores.
- Aparte: liquidación de la comunidad de bienes, compensación económica, uso de la vivienda, si no se acordaron.

## Dónde buscar

1. Buscador del Poder Judicial de Córdoba (https://www.justiciacordoba.gob.ar/): primero el Tribunal Superior de Justicia, después las Cámaras de Familia.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: los fallos que nombra salen de un resumen y hay que abrirlos enteros antes de citarlos.

## Fuentes

- Ley 10.305, Código de Procedimiento de Familia, y Ley 8892, Registro de Deudores Alimentarios: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.543, mediación previa: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Tasa de interés de los juzgados de familia (22 de mayo de 2023): https://www.justiciacordoba.gob.ar/justiciacordoba/Inicio/indexDetalle.aspx?codNovedad=33157
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'laboral',
  'Despido y registración en el empleo privado en Córdoba',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-cba-7987-001', 'ley-cba-7987-003', 'ley-cba-7987-004', 'ley-cba-7987-009', 'ley-cba-7987-015', 'ley-cba-7987-025', 'ley-cba-7987-029', 'ley-cba-7987-039', 'ley-cba-7987-046', 'ley-cba-7987-047', 'ley-cba-7987-048', 'ley-cba-7987-049', 'ley-cba-7987-050', 'ley-cba-7987-051', 'ley-cba-7987-052', 'ley-cba-7987-068', 'ley-cba-7987-069', 'ley-cba-7987-083-ter', 'ley-cba-7987-083-quater', 'ley-cba-7987-083-quinquies', 'ley-cba-7987-094', 'ley-cba-7987-095', 'ley-cba-7987-099', 'ley-cba-7987-100', 'ley-cba-6006-354', 'ley-cba-10543-006']::text[],
  'Esta parte se suma a la nacional: la causa del despido, las indemnizaciones, los telegramas y la reforma laboral son iguales en todo el país.

## Qué preguntar primero

- ¿Dónde se trabajó, dónde se firmó el contrato y dónde vive el trabajador?
- ¿La relación está registrada? ¿Bien o mal? De eso depende si se puede usar la vía abreviada.
- ¿Hay salarios impagos? ¿Se intimó por telegrama, y qué día se recibió?

## Qué normas mirar primero

- El juicio: Ley provincial 7987. Empieza ante el Juzgado de Conciliación y Trabajo (art. 4). La demanda es el art. 46; la audiencia, los arts. 47 a 50, y la contestación, el art. 51. En el juicio común decide la Cámara del Trabajo, en instancia única y oral (art. 3).
- Vía rápida: Ley provincial 7987, arts. 83 bis a 83 septies, procedimiento abreviado con audiencia única, que resuelve el Juzgado de Conciliación. Arts. 68 y 69: juicio ejecutivo y cómo prepararlo.

## Qué plazos corren

Del juicio en Córdoba, en días hábiles judiciales:

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Contestar la demanda en el juicio común | En la audiencia de conciliación, si no hay acuerdo | Ley 7987, arts. 47 y 51 | sin regla: se agenda la fecha de la audiencia |
| Contestar la reconvención | 3 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 51 | `cba-lab-contestacion-reconvencion` |
| Ofrecer la prueba en el juicio común | 6 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 52 | `cba-lab-ofrecer-prueba` |
| Contestar la demanda en el abreviado, con toda la prueba | 6 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 83 quater | `cba-lab-contestacion-abreviado` |
| Contestar las excepciones y ampliar la prueba en el abreviado | 3 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 83 quater | `cba-lab-traslado-abreviado` |
| Apelar la sentencia del abreviado | 5 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 83 septies | `cba-lab-apelacion-abreviado` |
| Apelar una resolución del Juzgado de Conciliación, con el recurso fundado | 5 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 95 | `cba-lab-apelacion` |
| Recurso de casación contra la sentencia de la Cámara | 10 días | Código Procesal del Trabajo Córdoba (Ley 7987), art. 100 | `cba-lab-casacion` |

## Trampas propias de la Provincia

### Del juicio en Córdoba

- No hay una conciliación administrativa previa como el SECLO: la conciliación es la primera audiencia del juicio (Ley 7987, arts. 47 a 50), y la mediación civil no se aplica (Ley 10.543, art. 6 inc. 12). Por eso conviene demandar sin esperar: el plazo de prescripción es de dos años.
- La audiencia de conciliación es el día clave. Si falta quien demanda sin justificarlo, se lo tiene por desistido; si falta el empleador, se presumen ciertos los hechos de la demanda (art. 49). Si no hay acuerdo, el empleador contesta ahí mismo, con las excepciones y la reconvención (art. 51): tiene que llegar con el escrito listo.
- Hay que ir en persona, con abogado. El empleador puede mandar un apoderado con poder para obligarse (art. 49).
- Abreviado: entran, entre otros, el despido directo sin causa, el indirecto fundado solo en salarios impagos ya intimados, los salarios en mora y la entrega de certificados (art. 83 bis). No procede si la relación no está registrada. Si está mal registrada o hay deudores solidarios, el juez lo puede pasar al común (art. 83 quinquies). El art. 83 bis no está en la biblioteca: leerlo en la fuente de abajo antes de elegir la vía.
- En el abreviado toda la prueba va con la demanda (art. 83 ter) o con la contestación, y no hay reconvención (art. 83 quater).
- El trabajador elige dónde demandar: el lugar de trabajo, el de celebración del contrato, su propio domicilio o el del demandado (art. 9). Poder demandar en el propio domicilio es una ventaja de esta Provincia.
- En el juicio común no hay apelación contra la sentencia de la Cámara: queda solo la casación, en 10 días (arts. 99 y 100).
- Al empleador le toca probar lo contrario cuando se reclaman obligaciones de la ley o del convenio, cuando no exhibe los libros o no están en regla, o cuando se discute el sueldo legal (art. 39).
- El trabajador no paga tasa (Código Tributario, art. 354 inc. 2), y el Estado le anticipa los gastos del juicio (Ley 7987, art. 29). Pedir de más sin excusa se paga con costas, y también las paga el abogado (art. 28).
- Interés: el Tribunal Superior aplica el art. 55 de la Ley 27.802 solo desde el 6 de marzo de 2026 («Manzanelli», 23 de septiembre de 2026). Antes va la tasa de «Seren»: pasiva del Banco Central más 2% mensual hasta el 31 de diciembre de 2022 y más 3% desde el 1 de enero de 2023. El de «Manzanelli» es un sumario: abrir el fallo antes de citarlo. Es anterior al de la Corte Suprema en «Cabana Opanasiuk» (5 de noviembre de 2026): el corte se puede discutir.

## Qué escritos se usan

- Trabajador, en Córdoba: demanda ante el Juzgado de Conciliación y Trabajo, común o abreviada; preparación de la vía ejecutiva por salarios; recurso de casación.
- Empleador, en Córdoba: contestación de demanda lista para la audiencia, con las excepciones; ofrecimiento de prueba; recurso de casación.

## Dónde buscar

- En Córdoba, primero: buscador del Poder Judicial (https://www.justiciacordoba.gob.ar/): la Sala Laboral del Tribunal Superior y después las Cámaras del Trabajo.

## Fuentes

- Ley 7987, Código Procesal del Trabajo: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.596, que creó el procedimiento abreviado (art. 83 bis): https://www.argentina.gob.ar/normativa/provincial/ley-10596-123456789-0abc-defg-695-0100ovorpyel/actualizacion
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Sumario de «Manzanelli»: https://www.eldial.com/nuevo/nuevo_diseno/v2/fallo4.asp?base=14&id=66611&t=j&h=u
- Fallo «Seren»: https://ninolegal.com/fallo/seren',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'cordoba',
  'sucesion',
  'Sucesiones en Córdoba',
  array['sucesi', 'sucesori']::text[],
  array['ley-cba-8465-649', 'ley-cba-8465-654', 'ley-cba-8465-655', 'ley-cba-8465-656', 'ley-cba-8465-658', 'ley-cba-8465-659', 'ley-cba-8465-660', 'ley-cba-8465-661', 'ley-cba-8465-669', 'ley-cba-8465-670', 'ley-cba-8465-671', 'ley-cba-7869-002', 'ley-cba-7869-003', 'ley-cba-7869-004', 'ley-cba-10543-006', 'ley-cba-6006-347', 'ley-cba-6006-354']::text[],
  'Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Ley 8465, arts. 654 a 671: primero la declaratoria de herederos y después el juicio sucesorio. Ley 7869: Registro Público de Juicios Universales.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Que se presenten los que se crean con derecho | 20 días desde el último edicto, según el Código Procesal; 30 días, según el Código Civil y Comercial | Ley 8465, art. 658, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Publicar los edictos | 1 día en el Boletín Oficial, según el Código Civil y Comercial; el Código Procesal remite a la forma ordinaria | Código Civil y Comercial, art. 2340, y Ley 8465, art. 658 | sin regla: lo ordena el juez |
| Audiencia, después de los edictos | Se convoca con 6 días de anticipación | Ley 8465, art. 660 | sin regla: la fija el juez |
| Comunicar el inicio al Registro de Juicios Universales | 3 días | Ley 7869, art. 3 | sin regla: corre para el juzgado |
| Apelar la sentencia, sin fundar | 5 días | CPCC Córdoba (Ley 8465), art. 366 | `cba-apelacion` |

## Trampas propias de la Provincia

- Juez: el Civil y Comercial del último domicilio (Código Civil y Comercial, art. 2336).
- Son dos etapas: primero se pide la declaratoria de herederos y, cuando queda firme, se abre el juicio sucesorio para repartir (Ley 8465, arts. 654 y 669). El primer escrito pide la declaratoria, no la partición.
- No es una demanda contra alguien: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, documentos que prueban su vínculo y domicilios que conozca de los otros herederos (Ley 8465, art. 655). Si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Edictos y plazo: los dos códigos no dicen lo mismo, y el Civil y Comercial es posterior. El juzgado dice cuál aplica: no publicar antes de leer el decreto.
- Sin el informe del Registro de Juicios Universales no hay declaratoria (Ley 7869, art. 4): controlar que el juzgado lo haya pedido.
- Interviene el Ministerio Público Fiscal y, si hay menores o personas incapaces, el asesor letrado (Ley 8465, art. 659).
- Para ahorrar tiempo y honorarios: si todos los herederos firman la manifestación y adjudicación de bienes, no hace falta audiencia para nombrar perito inventariador, tasador y partidor (Ley 8465, art. 670).
- Con un heredero menor de edad la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103).
- No se vende ni se transfiere un bien registrable sin declaratoria. Si hay un menor, la venta necesita además la autorización del juez.
- Si hay riesgo de que alguien saque bienes, se pueden pedir medidas conservatorias (Ley 8465, art. 649).
- No lleva mediación previa, salvo las cuestiones patrimoniales que nazcan de la sucesión (Ley 10.543, art. 6 inc. 8).
- La tasa de justicia, su base y el momento de pago los fija la Ley Impositiva del año: hay que confirmarlos, no están cargados.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Pedido de declaratoria de herederos, que en la app es «Demanda». Es lo principal: si nadie lo inició, es el escrito que conviene preparar.
- Dentro del trámite: constancia de los edictos, oficios a bancos y registros, apertura del sucesorio, manifestación y adjudicación de bienes de común acuerdo, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. Buscador del Poder Judicial de Córdoba (https://www.justiciacordoba.gob.ar/): primero el Tribunal Superior de Justicia, después las Cámaras de Apelaciones en lo Civil y Comercial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: los fallos que nombra salen de un resumen y hay que abrirlos enteros antes de citarlos.

## Fuentes

- Ley 8465, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 7869, Registro Público de Juicios Universales: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Ley 10.543, mediación previa: en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Código Tributario (Ley 6006): en el texto actualizado cargado en la app (cotejar con el Boletín Oficial de la Provincia).
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'amparo',
  'Amparo y cobertura de salud en Mendoza',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['ley-mza-9001-005', 'ley-mza-9001-060', 'ley-mza-9001-112', 'ley-mza-9001-219', 'ley-mza-9001-220', 'ley-mza-9001-221', 'ley-mza-9001-222', 'ley-mza-8373-001', 'ley-mza-8373-002', 'ley-mza-4373-002', 'ley-mza-4373-004', 'ley-mza-4373-016', 'ley-mza-4373-040', 'ley-mza-9388-006', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo provincial, con la cobertura de salud como caso más común. Contra una obra social nacional o una prepaga puede corresponder la justicia federal: hay que revisar la competencia antes de usarla.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿La obra social es provincial, nacional o una prepaga? ¿Quién es el titular?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Ley provincial 9001, arts. 219 a 222, que regulan el amparo: cuándo procede y en qué plazo (art. 219), quién puede pedirlo (art. 220), ante quién (art. 221) y cómo sigue (art. 222).
2. Ley provincial 8373, arts. 1 y 2: Mendoza adhirió a la Ley 24.901, y la OSEP tiene que dar a sus afiliados la cobertura integral de esas prestaciones. Es el apoyo directo contra la obra social provincial.
3. Ley 24.901, arts. 1, 2, 34 y 39: cobertura total de las prestaciones básicas para las personas con discapacidad.
4. Decreto-Ley provincial 4373/63, arts. 2, 4, 16 y 40: qué debe cubrir la OSEP y qué resuelve su directorio, que actúa como instancia administrativa única en los reintegros.
5. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentar el amparo | 15 días corridos desde que se conoció el acto; si la lesión continúa, mientras dure | Ley 9001, art. 219.IV.c | sin regla: se cuenta a mano, en días corridos |
| Amparo por mora de la Administración | 30 días corridos desde que venció el plazo para resolver | Ley 9001, art. 219.IV.c | sin regla |
| El juez lo provee | 24 horas, también en días inhábiles | Ley 9001, art. 222.I | sin regla: corre para el juez |
| Contestar el informe o la demanda | 3 días | Ley 9001, art. 222.II y III | sin regla |
| Apelar la sentencia o una cautelar, con el recurso fundado | 2 días | CPCCT Mendoza (Ley 9001), art. 222.X | `mza-amparo-apelacion` |

## Trampas propias de la Provincia

- El plazo es de 15 días corridos: no se descuentan sábados, domingos ni feriados, y la ley no dice que la feria lo frene. Es lo primero que se mira. Si se cortó una cobertura que se daba todos los meses, hay que explicar que la lesión sigue y que por eso también se está en término (Ley 9001, art. 219.IV.c).
- Hay que decir por qué no se agotó la vía administrativa: no hace falta si ese camino puede causar un daño grave e irreparable (Ley 9001, art. 219.IV). Se cuenta con fechas: qué tratamiento se corta, cuándo y qué dijo el médico.
- Hay que mostrar que la arbitrariedad es ostensible: qué no explicó la nota, qué informe no consideró, qué venía cubriendo (art. 219.I).
- No se admite contra un acto de un juez, ni si compromete un servicio público esencial (art. 219.VI).
- Es competente el Juzgado Civil y Comercial del lugar donde el acto se ejecutó o debe ejecutarse (arts. 5 y 221). No se puede recusar sin causa.
- Como máximo, tres testigos por parte (art. 222.V). No hay excepciones previas, reconvención ni incidentes (art. 222.IV).
- La cautelar sigue las reglas comunes: derecho, urgencia y contracautela (Ley 9001, art. 112). La caución juratoria hay que pedirla y fundarla en la extrema vulnerabilidad. La prueba se recibe en un día y se resuelve en otro (art. 112.X).
- En enero hay feria judicial: pedir que se habiliten días y horas (Ley 9001, art. 60).
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.
- No lleva conciliación previa (Ley 9388, art. 6 inc. 1). Se inicia sin pagar tasa ni aportes, que se reponen al terminar (Ley 9001, art. 222.IX).

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: el reclamo escrito a la obra social con el informe médico. Nunca demora el amparo.
- Después: apelación en dos días, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. Buscador de jurisprudencia del Poder Judicial de Mendoza (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php): primero la Suprema Corte, después las Cámaras en lo Civil, Comercial y Minas. Campos «Tesauro» y «Libre».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 8373, adhesión a la Ley 24.901: https://www.argentina.gob.ar/normativa/provincial/ley-8373-123456789-0abc-defg-373-8000mvorpyel/actualizacion
  - Ley 4373, carta orgánica de la OSEP: https://www.argentina.gob.ar/normativa/provincial/ley-4373-123456789-0abc-defg-373-4000mvorpyel/actualizacion
  - Ley 9388, Oficina de Conciliación Civil y Comercial: https://www.argentina.gob.ar/normativa/provincial/ley-9388-123456789-0abc-defg-883-9000mvorpyel/actualizacion
- Ley 24.901: https://www.argentina.gob.ar/normativa/nacional/ley-24901-47677/actualizacion
- Ley 26.061: https://www.argentina.gob.ar/normativa/nacional/ley-26061-110778/actualizacion',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'cobro',
  'Cobro de pesos y facturas impagas en Mendoza',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['ley-mza-9001-005', 'ley-mza-9001-006', 'ley-mza-9001-112', 'ley-mza-9001-156', 'ley-mza-9001-160', 'ley-mza-9001-232', 'ley-mza-9001-233', 'ley-mza-9001-234', 'ley-mza-9001-235', 'ley-mza-9388-002', 'ley-mza-9388-006', 'ley-mza-9388-007', 'ley-mza-9388-025', 'ley-mza-9388-035', 'ley-mza-9388-037', 'ley-mza-9388-038', 'ley-mza-9041-001', 'ley-mza-9041-002', 'ley-mza-4362-305', 'ley-mza-4362-306', 'ley-mza-4362-312']::text[],
  'Esta guía cubre deudas de dinero sin un título ejecutivo: facturas, presupuestos aceptados, préstamos sin pagaré. Con cheque, pagaré o un reconocimiento con firma certificada hay que mirar el proceso monitorio.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
2. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
3. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
4. Ley provincial 9388, arts. 2, 6 y 7: conciliación previa, obligatoria en el juicio de conocimiento y optativa en el monitorio.
5. Ley provincial 9001, arts. 5, 6, 156 y 160: juez, lugar, demanda y traslado. Arts. 232 a 235: proceso monitorio.
6. Ley provincial 9041: el interés si no se pactó uno.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Primera audiencia de conciliación | 15 días hábiles desde que se pide | Ley 9388, art. 25 | sin regla: corre para la oficina |
| Duración de la conciliación | Hasta 30 días hábiles desde la primera audiencia; se puede prorrogar por otro tanto | Ley 9388, art. 38 | sin regla |
| Recusar al conciliador | 3 días hábiles desde que se notifica | Ley 9388, art. 16 | sin regla |
| Contestar la demanda | 20 días | CPCCT Mendoza (Ley 9001), art. 160 | `mza-contestacion` |
| Contestar la demanda de un consumidor | 10 días | CPCCT Mendoza (Ley 9001), art. 206 inc. 2 | `mza-contestacion-consumo` |
| Contestar el traslado del responde y ampliar la prueba | 10 días | CPCCT Mendoza (Ley 9001), art. 165 | `mza-traslado-responde` |
| Apelar la sentencia, sin fundar | 5 días | CPCCT Mendoza (Ley 9001), art. 133.II | `mza-apelacion` |
| Oponerse a una sentencia monitoria | 5 días | CPCCT Mendoza (Ley 9001), art. 235.I | `mza-monitorio-oposicion` |

## Trampas propias de la Provincia

- Sin el acta de cierre de la conciliación no se puede iniciar la demanda: es el certificado que la acompaña (Ley 9388, arts. 2 y 35). La cautelar, la prueba anticipada y el beneficio de litigar sin gastos van directo al juez (art. 6).
- La Ley 9388 entró en vigencia por etapas según la circunscripción (art. 44). La oficina funciona desde el 10 de febrero de 2025, pero no se encontró una norma que diga en qué circunscripciones: en San Rafael, el Este o el Valle de Uco, el abogado lo confirma.
- El acuerdo de la conciliación se ejecuta como una sentencia y sin homologarlo, salvo que haya que inscribir un bien o haya menores (Ley 9388, art. 37): es una buena salida para un pago en cuotas.
- La prescripción se suspende desde que se presenta la solicitud hasta 20 días corridos después de la audiencia de cierre (Ley 9388, art. 25). La regla nacional es distinta (Código Civil y Comercial, art. 2542): no conviene llegar justo.
- Reconocer la deuda, también con un pago parcial o un audio que se pueda probar, interrumpe la prescripción (Código Civil y Comercial, art. 2545).
- Una factura común no es título ejecutivo. Para ir por la vía monitoria hace falta un título con fuerza ejecutiva o una firma reconocida o certificada (Ley 9001, art. 234). Si hay un documento privado firmado, se puede pedir antes que el deudor reconozca la firma (art. 233).
- El reclamo que nace de un contrato va al Juzgado Civil y Comercial sin importar el monto. Lo monitorio y lo de una locación, al de Paz Letrado (Ley 9001, art. 5).
- Lugar: el que se acordó para pagar, el de la ejecución o la celebración del contrato, o el domicilio del demandado (Ley 9001, art. 6).
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- Intereses: si no hay una tasa pactada o fijada por ley, rige la Ley 9041: la variación de la UVA, y hasta un 5% anual más si el juez lo funda. No hay que copiar la tasa de otra provincia.
- La cautelar dictada antes de la demanda se cae sola si no se demanda en 15 días (Ley 9001, art. 112.VIII). Si hay que pasar por la conciliación, la solicitud frena ese plazo (Ley 9388, art. 25). La contracautela no puede ser una fianza de profesionales; la caución juratoria queda para los casos que autoriza la ley de fondo y para la extrema vulnerabilidad (art. 112.III).
- Toda la prueba va con la demanda, también la que juntó el abogado antes: informes, pericias previas y consultas en línea con su fecha y hora (Ley 9001, art. 156).
- La tasa de justicia se paga entera al iniciar (Código Fiscal, art. 306). Sin el pago no se da trámite: el juzgado emplaza por 15 días hábiles y después desglosa la demanda (art. 309). En 2026 fue el 3% del monto; la alícuota la fija la Ley Impositiva de cada año y hay que confirmar la vigente.
- El beneficio de litigar sin gastos evita ese pago desde que se pide, aunque todavía no esté resuelto (Ley 9001, art. 97, y Código Fiscal, art. 312).
- Si el deudor es un consumidor, rigen las reglas del proceso de consumo (Ley 9001, arts. 204 a 206).
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.

## Qué escritos se usan

- Quien reclama: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, solicitud de conciliación, demanda, pedido de embargo preventivo.
- Quien es reclamado: respuesta a la intimación, observación de la factura, contestación de demanda, oposición a la sentencia monitoria.

## Dónde buscar

1. Buscador de jurisprudencia del Poder Judicial de Mendoza (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php): primero la Suprema Corte, después las Cámaras en lo Civil, Comercial y Minas. Campos «Tesauro» y «Libre».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 9388, Oficina de Conciliación Civil y Comercial: https://www.argentina.gob.ar/normativa/provincial/ley-9388-123456789-0abc-defg-883-9000mvorpyel/actualizacion
  - Ley 9041, intereses: https://www.argentina.gob.ar/normativa/provincial/ley-9041-123456789-0abc-defg-140-9000mvorpyel/actualizacion
- Código Fiscal de Mendoza (texto ordenado 2026): https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf
- Tabla orientativa de tasa de justicia 2026 del Poder Judicial de Mendoza: https://jusmendoza.gob.ar/wp-content/uploads/2026/02/TASA-DE-JUSTICIA-2026.pdf
- Comienzo de la Oficina de Conciliación Civil y Comercial, Gobierno de Mendoza: https://www.mendoza.gov.ar/prensa/entra-en-funcionamiento-la-nueva-oficina-de-conciliacion-civil-y-comercial/
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'danos',
  'Daños y accidentes de tránsito en Mendoza',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['ley-mza-9001-005', 'ley-mza-9001-006', 'ley-mza-9001-007', 'ley-mza-9001-095', 'ley-mza-9001-097', 'ley-mza-9001-156', 'ley-mza-9001-160', 'ley-mza-9388-002', 'ley-mza-9388-006', 'ley-mza-9388-025', 'ley-mza-9388-035', 'ley-mza-9388-037', 'ley-mza-9388-038', 'ley-mza-9024-036', 'ley-mza-9024-044', 'ley-mza-9024-045', 'ley-mza-9024-048', 'ley-mza-9024-060', 'ley-mza-9024-107', 'ley-mza-9041-001', 'ley-mza-9041-002', 'ley-mza-4362-305', 'ley-mza-4362-306', 'ley-mza-4362-312', 'ley-nac-17418-109', 'ley-nac-17418-118']::text[],
  'Esta guía cubre los daños entre particulares y los choques. El accidente de trabajo, la mala praxis y los reclamos contra el Estado tienen sus propias reglas: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 1757, 1758 y 1769: en un choque la responsabilidad del dueño y del guardián es objetiva. Art. 1729: el hecho de la víctima la puede limitar o excluir.
2. Código Civil y Comercial, arts. 1737 a 1746: qué daños se pagan. La incapacidad es el art. 1746 y las consecuencias no patrimoniales, el art. 1741.
3. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba, ante el juez del lugar del hecho o del domicilio de la aseguradora.
4. Ley provincial 9024, que es la ley de tránsito de Mendoza: prioridad de paso (art. 45), semáforo (art. 48), velocidad (art. 60), seguro (art. 36) y deberes después del choque (art. 107).
5. Ley provincial 9388, arts. 2 y 6: conciliación previa y obligatoria.
6. Ley provincial 9001, arts. 5, 6, 156 y 160: juez, lugar, contenido de la demanda y traslado.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción de la acción de daños | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Primera audiencia de conciliación | 15 días hábiles desde que se pide | Ley 9388, art. 25 | sin regla: corre para la oficina |
| Duración de la conciliación | Hasta 30 días hábiles desde la primera audiencia; se puede prorrogar por otro tanto | Ley 9388, art. 38 | sin regla |
| Recusar al conciliador | 3 días hábiles desde que se notifica | Ley 9388, art. 16 | sin regla |
| Contestar la demanda | 20 días | CPCCT Mendoza (Ley 9001), art. 160 | `mza-contestacion` |
| Contestar el traslado del responde y ampliar la prueba | 10 días | CPCCT Mendoza (Ley 9001), art. 165 | `mza-traslado-responde` |
| Apelar la sentencia, sin fundar | 5 días | CPCCT Mendoza (Ley 9001), art. 133.II | `mza-apelacion` |

## Trampas propias de la Provincia

- La Ley nacional 24.449 no se cita de memoria: Mendoza adhirió solo a una parte (Ley 9024, arts. 22 y 35). La prioridad, el semáforo y la velocidad se fundan en la Ley 9024.
- Quien viene por la derecha tiene prioridad en la bocacalle. La pierde, entre otros casos, frente a una vía de mayor jerarquía, al desembocar de tierra a pavimento, o si se detuvo o va a girar (Ley 9024, art. 45).
- Si en el accidente participó un peatón, se presume la culpa del conductor o del ciclista (Ley 9024, art. 45).
- Con luz amarilla hay que detenerse si no se alcanza a cruzar antes de la roja (Ley 9024, art. 48).
- El art. 44 de la Ley 9024 exige casco en bicicletas, con o sin motor, y dispositivos de movilidad personal. En el texto cargado no se encontró el artículo para motos: el abogado lo confirma antes de citarlo. El casco importa si agravó la lesión.
- Sin el acta de cierre de la conciliación no se puede iniciar la demanda: es el certificado que la acompaña (Ley 9388, arts. 2 y 35). La cautelar, la prueba anticipada y el beneficio de litigar sin gastos van directo al juez (art. 6).
- La Ley 9388 entró en vigencia por etapas según la circunscripción (art. 44). La oficina funciona desde el 10 de febrero de 2025, pero no se encontró una norma que diga en qué circunscripciones: en San Rafael, el Este o el Valle de Uco, el abogado lo confirma.
- La prescripción se suspende desde que se presenta la solicitud hasta 20 días corridos después de la audiencia de cierre (Ley 9388, art. 25). La regla nacional es distinta (Código Civil y Comercial, art. 2542): no conviene llegar justo.
- La carta documento suspende la prescripción una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541). Negociar con la aseguradora no la suspende por sí solo.
- El juez depende del monto: hasta el tope del art. 7 de la Ley 9001 va al Juzgado de Paz Letrado; si lo pasa, al Juzgado Civil y Comercial (art. 5). El texto cargado del art. 7 no trae el tope: hay que confirmarlo y decirlo.
- Lugar: el del hecho o el del domicilio del demandado, a elección de quien reclama (Ley 9001, art. 6).
- Toda la prueba va con la demanda, también la que juntó el abogado antes: informes, pericias previas y consultas en línea con su fecha y hora (Ley 9001, art. 156).
- Intereses: si no hay una tasa pactada o fijada por ley, rige la Ley 9041: la variación de la UVA, y hasta un 5% anual más si el juez lo funda. No hay que copiar la tasa de otra provincia.
- La tasa de justicia se paga entera al iniciar (Código Fiscal, art. 306). Sin el pago no se da trámite: el juzgado emplaza por 15 días hábiles y después desglosa la demanda (art. 309). En 2026 fue el 3% del monto; la alícuota la fija la Ley Impositiva de cada año y hay que confirmar la vigente.
- El beneficio de litigar sin gastos evita ese pago desde que se pide, aunque todavía no esté resuelto (Ley 9001, art. 97, y Código Fiscal, art. 312).
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- Aceptar el pago total de la aseguradora cierra el reclamo. Si volvía del trabajo o iba, puede haber además un reclamo por accidente de trabajo.

## Qué escritos se usan

- Quien reclama: carta documento al conductor, al dueño y a la aseguradora; solicitud de conciliación; demanda con citación en garantía; beneficio de litigar sin gastos.
- Quien es reclamado: denuncia a su aseguradora, contestación con la citación en garantía.

## Dónde buscar

1. Buscador de jurisprudencia del Poder Judicial de Mendoza (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php): primero la Suprema Corte, después las Cámaras en lo Civil, Comercial y Minas. Campos «Tesauro» y «Libre».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 9388, Oficina de Conciliación Civil y Comercial: https://www.argentina.gob.ar/normativa/provincial/ley-9388-123456789-0abc-defg-883-9000mvorpyel/actualizacion
  - Ley 9024, seguridad vial: https://www.argentina.gob.ar/normativa/provincial/ley-9024-123456789-0abc-defg-420-9000mvorpyel/actualizacion
  - Ley 9041, intereses: https://www.argentina.gob.ar/normativa/provincial/ley-9041-123456789-0abc-defg-140-9000mvorpyel/actualizacion
- Código Fiscal de Mendoza (texto ordenado 2026): https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf
- Tabla orientativa de tasa de justicia 2026 del Poder Judicial de Mendoza: https://jusmendoza.gob.ar/wp-content/uploads/2026/02/TASA-DE-JUSTICIA-2026.pdf
- Comienzo de la Oficina de Conciliación Civil y Comercial, Gobierno de Mendoza: https://www.mendoza.gov.ar/prensa/entra-en-funcionamiento-la-nueva-oficina-de-conciliacion-civil-y-comercial/
- Ley 17.418: https://www.argentina.gob.ar/normativa/nacional/ley-17418-39520/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'familia',
  'Divorcio y alimentos en Mendoza',
  array['familia', 'alimento', 'alimentari', 'divorci']::text[],
  array['ley-mza-9120-004', 'ley-mza-9120-013', 'ley-mza-9120-014', 'ley-mza-9120-015', 'ley-mza-9120-016', 'ley-mza-9120-023', 'ley-mza-9120-025', 'ley-mza-9120-035', 'ley-mza-9120-038', 'ley-mza-9120-049', 'ley-mza-9120-063', 'ley-mza-9120-144', 'ley-mza-9120-145', 'ley-mza-9120-148', 'ley-mza-9120-151', 'ley-mza-9120-152', 'ley-mza-9120-158', 'ley-mza-9120-159', 'ley-mza-9120-160', 'ley-mza-9120-161', 'ley-mza-9120-162', 'ley-mza-9120-163', 'ley-mza-9120-164', 'ley-mza-9120-165', 'ley-mza-9120-166', 'ley-mza-9120-169', 'ley-mza-9120-171', 'ley-mza-9120-172', 'ley-mza-9120-173', 'ley-mza-9120-174', 'ley-mza-9120-175', 'ley-mza-9120-176', 'ley-mza-9388-006', 'ley-mza-4362-305', 'ley-mza-4362-312', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'Esta guía cubre el divorcio y los alimentos. Violencia, cuidado personal, autorización de viaje y filiación no están: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente pide o le piden? ¿Divorcio, alimentos o las dos cosas?
2. Divorcio: ¿cuándo y dónde se casaron, cuál fue el último domicilio juntos y desde cuándo están separados? ¿El otro está de acuerdo?
3. ¿Qué bienes y deudas hay, cuándo se compraron y a nombre de quién? ¿Quién vive en la casa?
4. ¿Alguno quedó en peor situación económica por el matrimonio? ¿Dejó de trabajar o de estudiar?
5. ¿Hay hijos? Edad de cada uno, con quién viven y quién los cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
6. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
7. ¿De qué trabaja quien tiene que pagar y cuánto gana? ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hubo una carta documento, una mediación o una denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
9. ¿Hay violencia? Si la hay, primero la protección.

## Qué normas mirar primero

1. Ley provincial 9120, arts. 171 a 176: el divorcio. Arts. 144 a 169: los alimentos.
2. Código Civil y Comercial, arts. 437 a 445: divorcio, propuesta, convenio, uso de la vivienda y compensación económica (arts. 441 y 442). Arts. 658 a 670: alimentos de los hijos.
3. Ley provincial 9120, arts. 23 a 25: mediación previa y cuándo corresponde.
4. Ley provincial 9120, arts. 13 a 16: qué juzgado y qué tipo de proceso.
5. Ley nacional 13.944: delito de incumplimiento de los deberes de asistencia familiar.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Contestar el pedido de divorcio y presentar otra propuesta | 5 días | Código Procesal de Familia Mendoza (Ley 9120), art. 174 | `mza-fam-divorcio` |
| Contestar la demanda de alimentos definitivos | 5 días | Código Procesal de Familia Mendoza (Ley 9120), arts. 163 y 63 | `mza-fam-alimentos` |
| Apelar, sin fundar | 5 días | Código Procesal de Familia Mendoza (Ley 9120), art. 38 | `mza-fam-apelacion` |
| Apelar la sentencia en la ejecución de alimentos | 3 días | Código Procesal de Familia Mendoza (Ley 9120), art. 165 | `mza-fam-apelacion-ejecucion-alimentos` |
| Oponerse a la sentencia monitoria que ejecuta la cuota | 5 días | CPCCT Mendoza (Ley 9001), art. 235.I, aplicable por el art. 3 inc. i de la Ley 9120 | `mza-fam-monitorio-oposicion` |
| Audiencia de alimentos provisorios | Se cita dentro de los 2 días de la demanda y se hace dentro de los 3 siguientes | Ley 9120, art. 160 | sin regla: corre para el juez |
| Sentencia de divorcio | 10 días desde el pedido conjunto, o desde que venció el traslado | Ley 9120, arts. 173 y 174 | sin regla: corre para el juez |
| Mediación | Audiencia dentro de los 10 días; todo el trámite, 15 días, prorrogable una vez por otros 15 | Ley 9120, art. 25 | sin regla |
| Pedir la compensación económica | 6 meses desde la sentencia de divorcio | Código Civil y Comercial, art. 442 | sin regla: son meses |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |

## Trampas propias de la Provincia

### Del divorcio

- Sin propuesta reguladora no se le da trámite. Y hay que decir si hubo separación de hecho y desde qué fecha (Ley 9120, art. 172). Si el otro no contesta, esa fecha se tiene por cierta y fija cuándo terminó la comunidad de bienes (art. 175): conviene preguntarla bien y probarla.
- Juzgado: el del último domicilio conyugal o el del demandado, a elección de quien pide; si es de común acuerdo, el de cualquiera de los dos (art. 16 inc. b). Donde no hay Juzgado de Familia, entiende el de Paz, si se declara que no hay bienes (art. 15).
- No lleva mediación previa: el art. 23 no nombra el divorcio. Las partes la pueden pedir si quieren.
- Lo que no se acuerda no frena el divorcio: se dicta la sentencia, hay una audiencia y lo que queda sigue por su vía (arts. 173 y 174). La sentencia no se apela, salvo por los acuerdos, los honorarios y las costas (art. 176).
- Nada se reclama por culpa: no se cuentan infidelidades ni reproches como fundamento.

### De los alimentos

- Encabezado: Juzgado de Familia y Violencia Familiar. Para los hijos, a elección de quien demanda, el del domicilio o centro de vida, el del domicilio del demandado o donde tenga bienes (art. 16 inc. g).
- Mediación: es previa en las acciones que nacen de la responsabilidad parental (art. 23), y el acta es imprescindible para iniciar (art. 25). El artículo no nombra los alimentos ni aclara si los provisorios se piden antes de mediar: por la urgencia conviene pedirlos igual y que el abogado confirme el criterio del juzgado. Las medidas urgentes van por el proceso urgente (art. 13 inc. 3).
- El pedido de alimentos definitivos no se acumula con otro reclamo (art. 163): va en escrito aparte del divorcio.
- La demanda prueba el vínculo, estima un monto, dice los ingresos del otro si se conocen y ofrece tres testigos como máximo, con el interrogatorio (art. 145).
- Provisorios: si el demandado no muestra papeles de sus ingresos, se tiene por cierto lo que dijo quien reclama (art. 161). Si falta, se resuelve en el acto; si falta quien reclama, se lo da por desistido, salvo que sea un niño (art. 162). En esa audiencia no se admiten excepciones previas.
- El aumento rige desde que se presenta la demanda; la reducción y el cese, desde la sentencia firme (art. 169).
- La sentencia tiene que fijar cómo se actualiza la cuota (art. 148): conviene proponerlo.
- Interés: la tasa más alta que cobra el Banco Nación, más punitorios si el juez los agrega (arts. 152 y 158). La Ley 9041 habla de otra tasa para alimentos: se muestran las dos y el abogado confirma.
- La cuota impaga se ejecuta por vía monitoria, y solo se puede oponer pago documentado y prescripción (arts. 164 y 165).
- Las costas van a cargo del alimentante, aunque se allane o haya acuerdo (art. 151).

### De las dos cosas

- Están exentos de tasa el divorcio y los alimentos (Código Fiscal, art. 312 inc. 6). La liquidación de los bienes sí paga, sobre el activo (art. 305 inc. 3). De la compensación económica no dice nada: hay que confirmarlo.
- Las cuestiones patrimoniales entre mayores caducan y necesitan impulso; las demás, no (Ley 9120, art. 4).

## Qué escritos se usan

- Divorcio: petición conjunta con convenio regulador, petición unilateral con propuesta, contestación con otra propuesta.
- Alimentos: intimación por carta documento, pedido de mediación, demanda de alimentos provisorios, demanda de alimentos definitivos, ejecución, inscripción en el registro de deudores.
- Aparte: liquidación de la comunidad de bienes, compensación económica, uso de la vivienda, si no se acordaron.

## Dónde buscar

1. Buscador de jurisprudencia del Poder Judicial de Mendoza (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php): primero la Suprema Corte, después la Cámara de Apelaciones de Familia. Campos «Tesauro» y «Libre».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 9120, Código Procesal de Familia y Violencia Familiar: https://www.argentina.gob.ar/normativa/provincial/ley-9120-123456789-0abc-defg-021-9000mvorpyel/actualizacion
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 9041, intereses: https://www.argentina.gob.ar/normativa/provincial/ley-9041-123456789-0abc-defg-140-9000mvorpyel/actualizacion
  - Ley 9388, Oficina de Conciliación Civil y Comercial: https://www.argentina.gob.ar/normativa/provincial/ley-9388-123456789-0abc-defg-883-9000mvorpyel/actualizacion
- Código Fiscal de Mendoza (texto ordenado 2026): https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'laboral',
  'Despido y registración en el empleo privado en Mendoza',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-mza-2144-001', 'ley-mza-2144-002', 'ley-mza-2144-004', 'ley-mza-2144-021', 'ley-mza-2144-023', 'ley-mza-2144-032', 'ley-mza-2144-043', 'ley-mza-2144-045', 'ley-mza-2144-046', 'ley-mza-2144-047', 'ley-mza-2144-048', 'ley-mza-2144-051', 'ley-mza-2144-055', 'ley-mza-2144-082', 'ley-mza-2144-085', 'ley-mza-2144-088', 'ley-mza-2144-091', 'ley-mza-2144-108', 'ley-mza-8990-002', 'ley-mza-8990-004', 'ley-mza-8990-010', 'ley-mza-8990-015', 'ley-mza-8990-016', 'ley-mza-8990-017', 'ley-mza-8990-020', 'ley-mza-9041-001', 'ley-mza-9041-002', 'ley-mza-4362-305', 'ley-mza-4362-312']::text[],
  'Esta parte se suma a la nacional: la causa del despido, las indemnizaciones, los telegramas y la reforma laboral son iguales en todo el país.

## Qué preguntar primero

- ¿Ya se pasó por la Oficina de Conciliación Laboral? ¿Qué día se presentó el reclamo y cómo terminó? ¿Hay certificado?
- ¿En qué departamento se firmó el contrato y se trabajó?

## Qué normas mirar primero

- El juicio: Ley provincial 2144. Tramita en instancia única, oral, ante la Cámara del Trabajo (art. 1). La demanda es el art. 43 y el traslado, el art. 45.
- Antes del juicio: Ley provincial 8990, conciliación laboral obligatoria (arts. 2, 4, 15 y 17).
- Vía rápida: Ley provincial 2144, art. 88, proceso monitorio para el despido directo sin causa, la muerte del trabajador o del empleador, la fuerza mayor y los salarios vencidos.

## Qué plazos corren

Del juicio en Mendoza, en días hábiles judiciales:

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Audiencia de conciliación | Dentro de los 10 días de designado el conciliador | Ley 8990, art. 15 | sin regla: corre para la oficina |
| Duración de la conciliación | 20 días desde la audiencia, más una prórroga de hasta 15 corridos | Ley 8990, art. 17 | sin regla |
| Contestar la demanda, con las excepciones y la reconvención | 8 días | Código Procesal Laboral Mendoza (Ley 2144), art. 45 | `mza-lab-contestacion` |
| Ampliar la prueba por los hechos nuevos de la contestación | 3 días | Código Procesal Laboral Mendoza (Ley 2144), art. 47 | `mza-lab-traslado-responde` |
| Contestar las excepciones o la reconvención | 6 días | Código Procesal Laboral Mendoza (Ley 2144), art. 47 | `mza-lab-traslado-reconvencion` |
| Oponerse a la sentencia monitoria | 5 días | CPCCT Mendoza (Ley 9001), art. 235.I, aplicable por el art. 88 de la Ley 2144 | `mza-lab-monitorio-oposicion` |
| Demandar por una rebaja de salario o un cambio de condiciones | 30 días | Código Procesal Laboral Mendoza (Ley 2144), art. 91 | `mza-lab-rebaja-salarial` |
| Recurso extraordinario contra la sentencia | 15 días | CPCCT Mendoza (Ley 9001), art. 146.III, aplicable por el art. 85 de la Ley 2144 | `mza-lab-extraordinario` |

## Trampas propias de la Provincia

### Del juicio en Mendoza

- Sin el certificado de la Oficina de Conciliación Laboral la demanda está incompleta (Ley 2144, art. 43 inc. f). Quedan afuera de la conciliación las cautelares, la prueba anticipada, los empleadores concursados o quebrados, el Estado, los menores y los accidentes de trabajo (Ley 8990, art. 4).
- El reclamo ante la oficina interrumpe la prescripción mientras dura el trámite, pero no más de seis meses (Ley 8990, art. 15). El plazo es de dos años: no conviene llegar justo.
- Se concurre en persona y con abogado; el trabajador puede elegir a su sindicato, que también lleva abogado (Ley 8990, arts. 15 y 16). El acuerdo necesita la homologación de la Subsecretaría de Trabajo (art. 20).
- No hay apelación. La Cámara del Trabajo es la única instancia y después queda solo el recurso extraordinario ante la Suprema Corte, en 15 días (Ley 2144, art. 85). Toda la prueba y todos los argumentos van en la demanda o en la contestación.
- Para contestar son 8 días, no 20. Si no se contesta y se prueba que trabajaba ahí, se tiene por contestada en forma afirmativa (Ley 2144, art. 45).
- El despido sin causa se puede cobrar por la vía monitoria, que es más rápida, si los papeles alcanzan para probar el vínculo y hacer la cuenta (Ley 2144, art. 88). Si hay que discutir la fecha de ingreso o el sueldo en negro, conviene el juicio común: lo decide el abogado.
- La demanda dice el monto de cada rubro. Lo que no se pueda calcular se difiere, pero hay que nombrar el rubro y las pautas para liquidarlo (Ley 2144, art. 43 inc. d).
- Al empleador le toca probar lo contrario si se discute el sueldo, o si no exhibe los libros o no están en regla (Ley 2144, art. 55).
- Negar sin razón un documento o la recepción de una carta se castiga: en el monitorio, con un interés del doble del máximo del art. 275 de la LCT (Ley 2144, arts. 46 y 88).
- Cautelar: se puede pedir en cualquier momento y al trabajador no se le exige fianza (Ley 2144, art. 32).
- El trabajador litiga gratis (Ley 2144, art. 21) y puede dar poder ante el secretario o un juez de paz (art. 23). La tasa se calcula al final, sobre la sentencia o el acuerdo (Código Fiscal, art. 305 inc. 7).
- Elegir el tribunal: el trabajador que demanda elige entre el lugar de celebración del contrato y el domicilio del demandado (Ley 2144, art. 4). El texto cargado repite dos veces la misma opción, y parece un error de transcripción: si conviene el lugar de trabajo, cotejar con el Boletín Oficial.
- El juicio caduca si pasa un año sin impulso (Ley 2144, art. 19 bis).
- El pacto de honorarios no va dentro del poder: se acompaña aparte (Ley 2144, art. 23). En la conciliación no puede pasar del 20% (Ley 8990, art. 10).
- Interés: se debe aunque no se pida (Ley 2144, art. 82). Primero se mira la regla de la LCT (art. 276) y la Ley 27.802, art. 55; la Ley provincial 9041 rige solo si no hay una tasa fijada por ley.

## Qué escritos se usan

- Trabajador, en Mendoza: reclamo ante la Oficina de Conciliación Laboral; demanda ante la Cámara del Trabajo, con el certificado; demanda monitoria; cautelar; recurso extraordinario.
- Empleador, en Mendoza: presentación en la conciliación; contestación de demanda con las excepciones y toda la prueba; oposición a la sentencia monitoria; recurso extraordinario.

## Dónde buscar

- En Mendoza, primero: buscador de jurisprudencia del Poder Judicial (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php), la Suprema Corte y después las Cámaras del Trabajo. Campos «Tesauro» y «Libre».

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 2144, Código Procesal Laboral: https://www.argentina.gob.ar/normativa/provincial/ley-2144-123456789-0abc-defg-441-2000mvorpyel/actualizacion
  - Ley 8990, Oficina de Conciliación Laboral: https://www.argentina.gob.ar/normativa/provincial/ley-8990-123456789-0abc-defg-099-8000mvorpyel/actualizacion
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 9041, intereses: https://www.argentina.gob.ar/normativa/provincial/ley-9041-123456789-0abc-defg-140-9000mvorpyel/actualizacion
- Código Fiscal de Mendoza (texto ordenado 2026): https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'mendoza',
  'sucesion',
  'Sucesiones en Mendoza',
  array['sucesi', 'sucesori']::text[],
  array['ley-mza-9001-005', 'ley-mza-9001-072', 'ley-mza-9001-323', 'ley-mza-9001-324', 'ley-mza-9001-325', 'ley-mza-9001-326', 'ley-mza-9001-327', 'ley-mza-9001-328', 'ley-mza-9001-330', 'ley-mza-9001-331', 'ley-mza-9001-332', 'ley-mza-9001-350', 'ley-mza-9388-006', 'ley-mza-4362-305', 'ley-mza-4362-306']::text[],
  'Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Ley provincial 9001, arts. 321 a 353: cómo se inicia y sigue el trámite. Tramita ante el Juzgado Civil y Comercial (art. 5).

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Audiencia a la que se cita a herederos y acreedores | Dentro de los 30 días del auto de apertura | Ley 9001, art. 326.I | sin regla: la fija el juez |
| Publicar los edictos | Al menos 10 días antes de la audiencia | Ley 9001, art. 326.I | sin regla: se cuenta hacia atrás desde la audiencia |
| Que los herederos inicien, si los emplaza un tercero interesado | 30 días | Ley 9001, art. 325.II | sin regla: lo ordena el juez |
| Pagar la tasa de justicia | 30 días hábiles desde que queda firme la aprobación de la partición o adjudicación, o antes si hay que cumplirla | Código Fiscal, art. 306 inc. 2 | sin regla |
| Apelar una sentencia o un auto apelable, sin fundar | 5 días | CPCCT Mendoza (Ley 9001), art. 133.II | `mza-apelacion` |

## Trampas propias de la Provincia

- No es una demanda contra alguien. El escrito inicial pide la apertura, la audiencia, la citación de los herederos, los edictos y la declaratoria: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, prueba de su vínculo, y el nombre y domicilio de todos los herederos conocidos. Si calla a uno, carga con las costas y los daños (Ley 9001, art. 325.I). Si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Todo gira alrededor de una audiencia (Ley 9001, arts. 326 y 327). Ahí se acreditan los vínculos, se muestra la publicación, se presentan los acreedores y se proponen administrador y perito. Si los edictos salieron tarde, la audiencia se cae.
- Edictos: una sola vez, en el Boletín Oficial y en las páginas del Poder Judicial y del Colegio de Abogados de la circunscripción (Ley 9001, arts. 72 y 326.III). Coincide con el día que pide el Código Civil y Comercial (art. 2340).
- Se cita al Ministerio Público Fiscal, al organismo recaudador y, si hay menores o personas con capacidad restringida, al Ministerio Pupilar (Ley 9001, art. 326.IV).
- El juez pide informe al Registro de Actos de Última Voluntad (Ley 9001, art. 324). Con testamento ológrafo hay una audiencia previa.
- Para ahorrar tiempo y honorarios: si todos los herederos son mayores, capaces y están de acuerdo en la adjudicación de todo, el denuncio de bienes y la propuesta firmados por todos reemplazan al perito (Ley 9001, art. 350.III).
- Con un heredero menor de edad la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103).
- No se vende ni se transfiere un bien registrable sin declaratoria (Ley 9001, art. 330). Si hay un menor, la venta necesita además la autorización del juez.
- No lleva conciliación previa: es un proceso universal (Ley 9388, art. 6 inc. 7).
- La tasa se calcula sobre el activo, que incluye la parte ganancial del cónyuge que sobrevive, y se paga al final, no al iniciar (Código Fiscal, arts. 305 inc. 3 y 306 inc. 2). La alícuota la fija la Ley Impositiva del año: hay que confirmarla.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Inicio de la sucesión, que en la app es «Demanda». Es lo principal: si nadie la inició, es el escrito que conviene preparar.
- Dentro del trámite: constancia de los edictos, oficios a bancos y registros, propuesta de administrador y perito en la audiencia, pedido de declaratoria, denuncio de bienes y adjudicación de común acuerdo, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. Buscador de jurisprudencia del Poder Judicial de Mendoza (https://wwwjuri.jus.mendoza.gov.ar/bib/jurisprudencia/consultar.php): primero la Suprema Corte, después las Cámaras en lo Civil, Comercial y Minas. Campos «Tesauro» y «Libre».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Leyes provinciales de Mendoza, en el texto actualizado de SAIJ (cotejar con el Boletín Oficial):
  - Ley 9001, Código Procesal Civil, Comercial y Tributario: https://www.argentina.gob.ar/normativa/provincial/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion
  - Ley 9388, Oficina de Conciliación Civil y Comercial: https://www.argentina.gob.ar/normativa/provincial/ley-9388-123456789-0abc-defg-883-9000mvorpyel/actualizacion
- Código Fiscal de Mendoza (texto ordenado 2026): https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'administrativo',
  'Reclamos, recursos y juicios contra la Administración nacional',
  array['administrativ', 'empleo publico', 'licitacion', 'contratacion publica', 'defensa del consumidor']::text[],
  array['ley-nac-19549-001', 'ley-nac-19549-001-bis', 'ley-nac-19549-007', 'ley-nac-19549-009', 'ley-nac-19549-010', 'ley-nac-19549-012', 'ley-nac-19549-014', 'ley-nac-19549-015', 'ley-nac-19549-017', 'ley-nac-19549-022', 'ley-nac-19549-023', 'ley-nac-19549-024', 'ley-nac-19549-025', 'ley-nac-19549-025-bis', 'ley-nac-19549-026', 'ley-nac-19549-028', 'ley-nac-19549-030', 'ley-nac-19549-031', 'ley-nac-19549-032', 'ley-nac-26854-002', 'ley-nac-26854-003', 'ley-nac-26854-004', 'ley-nac-26854-005', 'ley-nac-26854-008', 'ley-nac-26854-010', 'ley-nac-26854-013', 'ley-nac-26854-014', 'ley-nac-26854-015', 'ley-nac-25164-017', 'ley-nac-25164-030', 'ley-nac-25164-031', 'ley-nac-25164-032', 'ley-nac-25164-033', 'ley-nac-25164-035', 'ley-nac-25164-036', 'ley-nac-25164-037', 'ley-nac-25164-038', 'ley-nac-25164-039', 'ley-nac-25164-040', 'ley-nac-25164-041', 'ley-nac-24463-015', 'ley-nac-17454-338']::text[],
  'Esta guía cubre los actos de la Administración nacional y el empleo público nacional. Los impuestos, la aduana, las compras del Estado y las sanciones de organismos con ley propia tienen reglas especiales: hay que leerlas primero. Contra una provincia o un municipio se usa la guía de esa provincia.

## Qué preguntar primero

1. ¿El cliente es el particular, el agente o la administración?
2. ¿Qué organismo nacional firmó, y qué cargo tenía quien firmó? Define qué recurso va y si la vía ya está agotada.
3. ¿Hay un acto escrito, un silencio, un hecho o una norma general? Cada uno abre una vía distinta.
4. ¿Qué día se notificó y por qué medio? ¿La notificación decía qué recursos había, en qué plazo o si el acto agotaba la vía?
5. ¿Se presentó algo? ¿Cuándo, dónde y con qué constancia? ¿Se pidió vista?
6. ¿El acto ya se está ejecutando? ¿Qué daño causa mientras tanto? ¿Se pidió la suspensión en sede administrativa?
7. ¿Hay un régimen especial: empleo público, previsional, tributario, aduanero, contrataciones o un ente regulador?
8. Si es empleo público: ¿tiene estabilidad, está contratado o en período de prueba? ¿Hubo sumario? ¿Cuándo fue la falta?

## Qué normas mirar primero

1. Ley 19.549, de procedimientos administrativos, con los cambios de la Ley 27.742 de 2024: requisitos y nulidades del acto (arts. 7, 14 y 15), cuándo se puede ir a juicio (arts. 23 y 24), plazos para demandar (arts. 25 y 25 bis), amparo por mora (art. 28) y reclamo previo (arts. 30 a 32).
2. Decreto 1759/72, su reglamento, con los cambios del Decreto 695/2024: los recursos administrativos (arts. 84 a 102). No está cargado en la app: el enlace está en las fuentes.
3. Ley 26.854: cautelares contra el Estado nacional.
4. Empleo público: Ley 25.164. Sanciones (arts. 30 a 33), sumario (arts. 35 y 38), prescripción (art. 37) y recurso directo (arts. 39 y 40). Se completa con el convenio colectivo, que hay que pedir.
5. Jubilaciones y pensiones de la ANSES: Ley 24.463, art. 15. Es solo el punto de partida: el reajuste de haberes no está en esta guía.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Recurso de reconsideración | 20 días | Decreto 1759/72, art. 84 | sin regla: se cuenta a mano |
| Recurso jerárquico | 30 días | Decreto 1759/72, art. 90 | sin regla: se cuenta a mano |
| Recurso de alzada, contra un ente autárquico | 30 días; es optativo | Decreto 1759/72, arts. 94 y 98 | sin regla: se cuenta a mano |
| Aclaratoria | 5 días | Decreto 1759/72, art. 102 | sin regla: se cuenta a mano |
| Que resuelvan la reconsideración o el jerárquico | 30 días cada uno; después es silencio, sin pronto despacho | Decreto 1759/72, arts. 86, 87 y 91 | sin regla |
| Silencio, si no hay un plazo especial | 60 días | Ley 19.549, art. 10 | sin regla |
| Reclamo previo: que lo resuelvan | 90 días, y otros 45 después del pronto despacho | Ley 19.549, art. 31 | sin regla |
| Demanda contra el acto que agota la vía, o contra el rechazo expreso del reclamo | 180 días hábiles judiciales | Ley 19.549, arts. 25 y 31 | sin regla: se cuenta a mano |
| Recurso judicial directo, cuando una ley lo prevé | 30 días hábiles judiciales; no valen los plazos menores de leyes especiales | Ley 19.549, art. 25 bis | sin regla: se cuenta a mano |
| Demanda por silencio | En cualquier momento, salvo prescripción | Ley 19.549, art. 26 | sin regla: no vence |
| Recurso directo de un agente contra una sanción | 90 días hábiles judiciales | Ley 25.164, art. 40 | sin regla: se cuenta a mano |
| Demanda contra una resolución de la ANSES | 180 días hábiles judiciales | Ley 24.463, art. 15, y Ley 19.549, art. 25 | sin regla: se cuenta a mano |
| Demandar después de trabar una cautelar, si la vía está agotada | 10 días | Ley 26.854, art. 8 | sin regla: se cuenta desde la traba |
| Contestar la demanda, si el demandado es la Nación | 60 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-estado` |
| Apelar la sentencia | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |

## Trampas propias de la Provincia

- Los plazos cambiaron en 2024: la reconsideración pasó a 20 días, el jerárquico a 30 y la demanda a 180. Un modelo, un libro o un fallo anterior puede traer los viejos.
- Son dos maneras de contar: en la Administración, días hábiles administrativos (Ley 19.549, art. 1 bis inc. g); para demandar, días hábiles judiciales (art. 25).
- Antes de demandar hay que ver si el acto agota la vía. La agotan el que resuelve un jerárquico, los del Poder Ejecutivo y los de los órganos superiores de un ente descentralizado (Ley 19.549, art. 23 inc. c). Desde ahí los recursos son optativos. No hace falta agotarla en un amparo, si solo se ataca la constitucionalidad de la ley aplicada o si sería inútil (inc. b).
- La notificación que no dice qué recursos hay y en qué plazo, o que el acto agota la vía, es inválida (art. 1 bis inc. g, punto iii). Es un argumento fuerte si el plazo venció, pero no hay que apoyarse en él para demorarse.
- Pedir vista suspende los plazos para recurrir y para demandar, por lo menos 10 días (art. 1 bis inc. g, punto vii). Un recurso mal calificado, o presentado ante un órgano incompetente, también los interrumpe (inc. i).
- Recurso vencido: se puede presentar como denuncia de ilegitimidad, dentro de los 180 días de la notificación (inc. h).
- La reconsideración contra un acto definitivo lleva el jerárquico en subsidio (Decreto 1759/72, art. 88).
- Elegir la vía judicial hace perder la administrativa (Decreto 1759/72, art. 95).
- Los recursos no suspenden el acto (Ley 19.549, art. 12). Para la cautelar, mientras la vía no esté agotada, hay que haber pedido antes la suspensión a la Administración y esperar la negativa o 5 días (Ley 26.854, art. 13 inc. 2).
- Cautelar contra el Estado nacional: rige la Ley 26.854. El juez le pide antes un informe, con 5 días para contestarlo (art. 4), y la medida dura hasta seis meses, prorrogables (art. 5). Hay que probar cinco cosas a la vez: perjuicio grave de reparación imposible, derecho verosímil, ilegitimidad verosímil, que no afecta el interés público y que no produce efectos irreversibles (art. 13). La caución es real o personal; la juratoria solo vale si están en juego la salud, los alimentos, el ambiente o personas vulnerables (arts. 2 y 10).
- La cautelar que se trabó durante la vía administrativa cae a los 10 días de notificado el acto que la agota (Ley 26.854, art. 8): agendarlo.
- Reclamo previo: es obligatorio para demandar al Estado si no se impugna un acto (Ley 19.549, art. 30). No hace falta para pedir daños ni cuando sería un trámite inútil (art. 32).
- Juez: en la Ciudad, el fuero Contencioso Administrativo Federal (Ley 13.998, art. 45, citado en el dictamen «Schalling»); en las provincias, el juzgado federal.
- Traslado: el Estado nacional contesta en 60 días (Ley 17.454, art. 338). El plazo de 30 de la Ley 25.344, art. 9, es un mínimo: rige el mayor.
- Antes del traslado va una copia de la demanda a la Procuración del Tesoro y una vista al fiscal (Ley 25.344, art. 8), por la plataforma digital del organismo. Si no hace falta habilitar la instancia, ese aviso se hace 30 días hábiles judiciales antes del traslado (art. 10). Sin eso el juicio no avanza. No rige en amparos ni sumarísimos (art. 11).
- Multa: no se puede exigir el pago previo para admitir el recurso judicial directo (Ley 19.549, art. 25 bis). Las normas que lo pedían quedaron derogadas.
- Empleo público, la elección es definitiva: o recurso administrativo y después juicio, o recurso directo a la Cámara. Elegir una cierra la otra (Ley 25.164, art. 39). El directo solo discute la ilegitimidad de la sanción.
- El recurso directo va a la Cámara Contencioso Administrativo Federal o a la cámara federal del lugar donde trabajaba el agente (art. 39).
- Abandono: más de 3 faltas continuas sin causa y una intimación previa fehaciente (art. 32 inc. b). Sin la intimación, es el punto fuerte del agente. Las cesantías de los incisos a, b y c no llevan sumario (art. 35).
- Prescripción de la sanción, desde la falta: 1 año para apercibir o suspender, 2 para la cesantía y 4 para la exoneración (art. 37). Mirarlo siempre primero.
- La suspensión preventiva no puede pasar de 3 meses (art. 36).
- ANSES: no hace falta recurrir antes en sede administrativa (Ley 24.463, art. 15). Para la causa de jubilaciones no hay tasa (Ley 23.898, art. 13 inc. f).
- Cobrar una condena contra el Estado lleva tiempo: se paga con la partida del presupuesto y, si no alcanza, pasa al del año siguiente. Para eso el organismo tiene que conocer la condena antes del 31 de julio (Ley 11.672, art. 170, y Ley 23.982, art. 22). Los fondos del presupuesto no se embargan (Ley 11.672, art. 165). Hay que avisarle al cliente desde el principio.

## Qué escritos se usan

- Particular: pedido de vista, reconsideración, jerárquico, alzada, reclamo previo, pronto despacho, amparo por mora, pedido de suspensión, demanda de nulidad con cautelar.
- Agente: descargo en el sumario, recurso administrativo o recurso directo ante la Cámara.
- Administración: dictamen jurídico, proyecto de resolución, informe del art. 4 de la Ley 26.854, contestación de demanda.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Contencioso Administrativo Federal o la cámara federal de la sección.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Procuración del Tesoro (https://busquedadictamenes.ptn.gob.ar/): para la Administración nacional es la interpretación oficial. Confirmar si el dictamen es anterior a la reforma de 2024.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: de los casos que nombra se leyó el dictamen de la Procuración General, no el fallo, y hay que abrirlo antes de citarlo.

## Fuentes

- Ley 19.549 y leyes 24.463, 25.164 y 26.854: los artículos nombrados, en el texto actualizado cargado en la app.
- Decreto 1759/72, texto actualizado: https://www.argentina.gob.ar/normativa/nacional/21715/actualizacion
- Ley 25.344, juicios contra el Estado: https://www.argentina.gob.ar/normativa/nacional/65053/actualizacion
- Ley 23.982: https://www.argentina.gob.ar/normativa/nacional/norma-381/texto. Ley 11.672, texto ordenado por el Decreto 740/2014: https://www.argentina.gob.ar/normativa/nacional/230268/texto
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Dictamen en «Schalling» (CIV 100708/2024): https://www.mpf.gob.ar/dictamenes/2026%5CLMonti%5Cjunio%5CSchalling_Christian_CIV_100708_2024_CS1.pdf',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'amparo',
  'Amparo y cobertura de salud ante la justicia federal',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['cn-045', 'ley-nac-16986-001', 'ley-nac-16986-002', 'ley-nac-16986-003', 'ley-nac-16986-004', 'ley-nac-16986-006', 'ley-nac-16986-007', 'ley-nac-16986-008', 'ley-nac-16986-009', 'ley-nac-16986-010', 'ley-nac-16986-011', 'ley-nac-16986-014', 'ley-nac-16986-015', 'ley-nac-16986-016', 'ley-nac-16986-018', 'ley-nac-17454-005', 'ley-nac-17454-321', 'ley-nac-17454-498', 'ley-nac-26854-002', 'ley-nac-26854-004', 'ley-nac-26854-005', 'ley-nac-26854-007', 'ley-nac-26854-010', 'ley-nac-26854-019', 'ley-nac-23661-038', 'ley-nac-26682-007', 'ley-nac-26682-009', 'ley-nac-26682-010', 'ley-nac-26589-005', 'ley-nac-26589-006', 'ley-nac-23898-013', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo ante la justicia federal: contra el Estado nacional, una obra social nacional, el PAMI o una prepaga. La obra social de una provincia va a la justicia de esa provincia: se usa su guía.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿Es una obra social nacional, el PAMI, una prepaga o un organismo del Estado? ¿Quién es el titular y dónde tiene domicilio cada uno?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Constitución Nacional, art. 43: amparo contra autoridades y contra particulares.
2. Ley 16.986: el amparo contra una autoridad nacional. Cuándo no procede y en qué plazo (art. 2), juez (art. 4), demanda y prueba (arts. 6 y 7), trámite (arts. 8 a 11) y apelación (art. 15).
3. Ley 17.454, arts. 321 inc. 2 y 498: el sumarísimo, que es la vía contra un particular, como una prepaga.
4. Ley 23.661, art. 38: las obras sociales nacionales están sometidas a la justicia federal.
5. Ley 24.901, arts. 1, 2, 34 y 39: cobertura total de las prestaciones básicas para las personas con discapacidad. La prepaga también las debe dar, además del Programa Médico Obligatorio (Ley 26.682, art. 7).
6. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.
7. Ley 26.854: de las cautelares contra el Estado, al amparo solo se le aplican los arts. 4 inc. 2, 5, 7 y 20 (art. 19).

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentar el amparo de la Ley 16.986 | 15 días hábiles desde que el acto se ejecutó o debió producirse | Ley 16.986, art. 2 inc. e | sin regla: se cuenta a mano |
| Contestar el informe | El que fije el juez | Ley 16.986, art. 8 | sin regla |
| Audiencia de prueba | Dentro del tercer día | Ley 16.986, art. 9 | sin regla: corre para el juez |
| Sentencia | 48 horas si no hay prueba; tercer día si la hubo | Ley 16.986, arts. 8 y 11 | sin regla: corre para el juez |
| Apelar, con el recurso fundado | 48 horas | Ley 16.986, art. 15 | sin regla: se cuenta en horas |
| Recurso directo si se deniega la apelación | 24 horas | Ley 16.986, art. 15 | sin regla: se cuenta en horas |
| Contestar la demanda en el sumarísimo | 5 días | CPCCN (Ley 17.454), art. 498 inc. 3 | `nac-contestacion-sumarisimo` |
| Apelar en el sumarísimo | 3 días | CPCCN (Ley 17.454), art. 498 inc. 3 | `nac-apelacion-sumarisimo` |
| Recurso extraordinario ante la Corte Suprema | 10 días | CPCCN (Ley 17.454), art. 257 | `nac-extraordinario` |

## Trampas propias de la Provincia

- Obra social nacional: justicia federal por ley (Ley 23.661, art. 38). PAMI: también, según la Ley 19.032, art. 14, citada en un dictamen de agosto de 2026.
- Prepaga: no se encontró en la ley un artículo que lo diga, pero en un amparo contra OSDE por cobertura y cuotas los dos jueces coincidieron en que es federal y la Procuración General opinó que siguiera ahí (dictamen del 12 de mayo de 2026, CIV 16819/2026). Sirve para fundar la competencia; buscar el fallo de la Corte en esa causa.
- Qué juzgado federal: el del lugar donde el acto tiene efecto (Ley 16.986, art. 4) o donde se cumple la obligación (Ley 17.454, art. 5 inc. 3). En ese mismo dictamen, como no surgía dónde se cumplía, se aceptó que dos afiliados con domicilio en la provincia de Buenos Aires demandaran en el domicilio de la prepaga. Elegir mal puede costar semanas con la cautelar sin resolver: decir en la demanda por qué se eligió ese juez.
- En la Ciudad interviene el fuero Civil y Comercial Federal en la cobertura de salud; si además se discute un acto de la Administración, puede ser el Contencioso Administrativo Federal.
- Decidir el primer día qué vía se usa: con la Ley 16.986 se apela en 48 horas; en el sumarísimo, en 3 días. Por prudencia, agendar el más corto hasta que el juez lo defina.
- Los 15 días son hábiles. Si se cortó una cobertura que se daba todos los meses, hay que explicar que la lesión sigue y que por eso se está en término.
- Hay que decir por qué no sirve otro camino y por qué no hace falta más prueba o debate (Ley 16.986, art. 2 incs. a y d): es la causa más común de rechazo sin trámite (art. 3).
- Como máximo, cinco testigos por parte, y cada parte se ocupa de que vayan (art. 7). Si quien demanda falta a la audiencia, se lo tiene por desistido y paga las costas (art. 10): avisarle la fecha por escrito.
- No hay excepciones previas, incidentes, cuestiones de competencia ni recusación sin causa (art. 16).
- Cautelar contra una obra social o una prepaga: reglas comunes del Código Procesal, con la urgencia probada por el médico tratante. Contra el Estado nacional, en el amparo de la Ley 16.986: el juez pide un informe por 3 días (Ley 26.854, art. 4 inc. 2) y la medida dura hasta tres meses, salvo que esté en juego la salud (art. 5). Para que salga sin informe se puede invocar el art. 4 inc. 3, pero el art. 19 no lo nombra entre los que se aplican al amparo: conviene fundarlo también en la urgencia, con la constancia médica.
- La prepaga solo puede dar de baja con tres cuotas seguidas impagas, intimando antes por 10 días, o por falsear la declaración jurada (Ley 26.682, art. 9). Si dio de baja por otra cosa, es el argumento principal.
- Si lo único que se reclama es plata ya gastada o un daño, el amparo no es la vía: va por juicio ordinario, también en la justicia federal si se demanda a una obra social o al PAMI.
- Contra una ART por prestaciones médicas: una nota sobre un caso de octubre de 2023 dice que la Corte lo mandó a la justicia ordinaria. No usar esta guía.
- El amparo no lleva mediación (Ley 26.589, art. 5 inc. e). Contra obras sociales y prepagas es optativa (art. 6): no conviene si el corte ya tiene fecha.
- No paga tasa si no lo rechazan (Ley 23.898, art. 13 inc. b).
- En enero hay feria judicial: pedir que se habiliten días y horas.
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: el reclamo escrito a la obra social o a la prepaga con el informe médico. Nunca demora el amparo.
- Después: apelación en el plazo de la vía elegida, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Civil y Comercial Federal o la cámara federal de la sección.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Dictámenes de la Procuración General ante la Corte (https://www.mpf.gob.ar/): sirven sobre todo para la competencia.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: de los casos que nombra se leyó el dictamen de la Procuración General, no el fallo, y hay que abrirlo antes de citarlo.

## Fuentes

- Constitución Nacional y leyes 16.986, 23.661, 24.901, 26.061, 26.682 y 26.854: los artículos nombrados, en el texto cargado en la app.
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Dictamen en el amparo contra OSDE (CIV 16819/2026): https://www.mpf.gob.ar/dictamenes/2026%5CVAbramovich%5Cmayo%5CR_I_A_CIV_16819_2026_CS1.pdf
- Dictamen en el caso contra el PAMI (FMZ 11644/2026): https://www.mpf.gob.ar/dictamenes/2026%5CVAbramovich%5Cagosto%5CM_Noelia_FMZ_11644_2026_CS1.pdf
- Nota sobre el caso contra una ART (11 de octubre de 2023): https://www.diariojudicial.com/news-96173-derechito-al-fuero-ordinario
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'cobro',
  'Cobro de pesos y facturas impagas ante la justicia federal',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['cn-118', 'ley-nac-48-002', 'ley-nac-48-010', 'ley-nac-48-011', 'ley-nac-48-012', 'ley-nac-19549-001', 'ley-nac-19549-023', 'ley-nac-19549-030', 'ley-nac-19549-031', 'ley-nac-19549-032', 'ley-nac-26854-009', 'ley-nac-17454-004', 'ley-nac-17454-005', 'ley-nac-17454-084', 'ley-nac-17454-195', 'ley-nac-17454-207', 'ley-nac-17454-242', 'ley-nac-17454-330', 'ley-nac-17454-333', 'ley-nac-17454-338', 'ley-nac-17454-520', 'ley-nac-17454-523', 'ley-nac-17454-525', 'ley-nac-17454-531', 'ley-nac-17454-542', 'ley-nac-26589-002', 'ley-nac-26589-005', 'ley-nac-26589-006', 'ley-nac-26589-018', 'ley-nac-26589-043', 'ley-nac-23898-002', 'ley-nac-23898-009', 'ley-nac-23898-013']::text[],
  'Esta guía cubre las deudas que van a la justicia federal: las del Estado nacional y las que hay entre vecinos de distintas provincias. El resto de los cobros va a la justicia de la provincia o a la nacional en la Ciudad: se usa esa guía. Los impuestos y las deudas de un contrato de obra pública tienen reglas propias.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?
9. ¿El deudor es un organismo nacional? ¿Hay contrato, orden de compra, factura conformada y expediente?
10. ¿Dónde tiene domicilio cada parte y desde cuándo? Define si puede ir a la justicia federal.

## Qué normas mirar primero

1. Constitución Nacional, art. 116, y Ley 48, arts. 2, 10, 11 y 12: cuándo interviene la justicia federal. Es lo primero que se resuelve.
2. Contra el Estado nacional: Ley 19.549, arts. 23 y 30 a 32, sobre qué hay que hacer antes de demandar. El pliego y el contrato mandan sobre intereses y plazos de pago.
3. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
4. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
5. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
6. Ley 17.454, arts. 5, 330, 333 y 338: lugar, demanda, prueba y traslado. Arts. 520, 523, 525, 531 y 542: juicio ejecutivo.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Cuestionar un acto dictado durante un contrato con el Estado | 30 días desde la notificación | Ley 19.549, art. 23 inc. e | sin regla: se cuenta a mano |
| Impugnar en juicio ese acto | Hasta 180 días después de terminado el contrato | Ley 19.549, art. 23 inc. e | sin regla: se cuenta a mano |
| Reclamo previo al Estado: que lo resuelvan | 90 días, y otros 45 después del pronto despacho | Ley 19.549, art. 31 | sin regla |
| Demandar después del rechazo expreso del reclamo | 180 días hábiles judiciales | Ley 19.549, art. 31 | sin regla: se cuenta a mano |
| Contestar la demanda en el juicio ordinario | 15 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-ordinario` |
| Contestar la demanda, si el demandado es la Nación, una provincia o un municipio | 60 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-estado` |
| Contestar el traslado de los documentos del responde | 5 días | CPCCN (Ley 17.454), art. 358 | `nac-traslado-documentos` |
| Oponer excepciones en el juicio ejecutivo | 5 días | CPCCN (Ley 17.454), art. 542 | `nac-ejecutivo-excepciones` |
| Demandar o pedir la mediación después de trabar una cautelar previa | 10 días | CPCCN (Ley 17.454), art. 207 | sin regla: se cuenta desde la traba |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Expresar agravios en la Cámara, si la apelación es libre | 10 días | CPCCN (Ley 17.454), art. 259 | `nac-agravios` |
| Recurso extraordinario ante la Corte Suprema | 10 días | CPCCN (Ley 17.454), art. 257 | `nac-extraordinario` |
| Queja ante la Corte, si lo deniegan | 5 días | CPCCN (Ley 17.454), arts. 285 y 282 | `nac-queja-csjn` |

## Trampas propias de la Provincia

- Primero la competencia: el juez federal que no es competente lo declara de oficio (Ley 17.454, art. 4). La demanda tiene que decir en un párrafo por qué el caso es federal.
- Por vecindad: la justicia federal interviene si un vecino de una provincia demanda al de otra, o un argentino a un extranjero (Ley 48, art. 2 inc. 2). Si son varios, todos tienen que cumplirlo (art. 10). La vecindad se prueba: dos años de residencia, un inmueble o un comercio (art. 11). Se puede renunciar: quien demanda ante el juez provincial, o contesta ahí sin plantear la incompetencia, se queda en esa justicia (art. 12 inc. 4).
- El concurso, la quiebra y la sucesión del deudor van a la justicia ordinaria aunque las partes sean de distintas provincias (Ley 48, art. 12 inc. 1).
- Contra el Estado nacional no alcanza con una carta documento: salvo excepciones, hace falta el reclamo administrativo previo (Ley 19.549, art. 30). Si no contestan en 90 días, se pide pronto despacho y se esperan otros 45 (art. 31).
- No hace falta el reclamo si una norma lo dice, si se piden daños por responsabilidad contractual o si la conducta del Estado muestra que sería inútil (art. 32). Cobrar el precio de una factura no es lo mismo que pedir daños: ante la duda, hacer el reclamo.
- Si durante el contrato el organismo rechazó una factura o aplicó un descuento, hay 30 días para cuestionarlo por escrito (Ley 19.549, art. 23 inc. e). Es el plazo que más se pierde.
- El Banco de la Nación y las empresas del Estado no se rigen por la Ley 19.549, sino por el derecho privado (art. 1 inc. c): no llevan reclamo previo por esa ley.
- Traslado: el Estado nacional contesta en 60 días (Ley 17.454, art. 338). El plazo de 30 de la Ley 25.344, art. 9, es un mínimo: rige el mayor.
- Antes del traslado va una copia de la demanda a la Procuración del Tesoro y una vista al fiscal (Ley 25.344, art. 8), por la plataforma digital del organismo. Si no hace falta habilitar la instancia, ese aviso se hace 30 días hábiles judiciales antes del traslado (art. 10). Sin eso el juicio no avanza. No rige en amparos ni sumarísimos (art. 11).
- No hay embargo preventivo contra el Estado: no se pueden afectar sus recursos (Ley 26.854, art. 9, y Ley 17.454, art. 195).
- Cobrar una condena contra el Estado lleva tiempo: se paga con la partida del presupuesto y, si no alcanza, pasa al del año siguiente. Para eso el organismo tiene que conocer la condena antes del 31 de julio (Ley 11.672, art. 170, y Ley 23.982, art. 22). Los fondos del presupuesto no se embargan (Ley 11.672, art. 165). Hay que avisarle al cliente desde el principio.
- Mediación: no va si es parte el Estado nacional, una provincia o un municipio (Ley 26.589, art. 5 inc. c). Entre particulares es obligatoria, pero en los juzgados federales está suspendida hasta que el sistema se implemente en cada sección (art. 43): preguntar en el juzgado antes de demandar. Sin el acta, donde rige, no se puede demandar (art. 2). En la ejecución es optativa (art. 6).
- Una factura común no es título ejecutivo; la factura de crédito, el cheque, el pagaré y el crédito por alquileres sí lo son (Ley 17.454, art. 523). Si hay un documento firmado, se puede pedir antes que el deudor reconozca la firma (art. 525).
- Reconocer la deuda, también con un pago parcial, interrumpe la prescripción (Código Civil y Comercial, art. 2545).
- La cautelar trabada antes de la demanda se cae sola a los 10 días si no se demanda ni se inicia la mediación (Ley 17.454, art. 207).
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- Intereses: si no hay una tasa pactada o fijada por ley, rige el art. 768 del Código Civil y Comercial. Hay que buscar el criterio de la sala y decirlo, no copiar la tasa de una provincia.
- La tasa es el 3% y se paga al iniciar (Ley 23.898, arts. 2 y 9). Quien pide el beneficio de litigar sin gastos no la paga mientras se tramita (art. 13), y si se lo conceden alcanza desde la demanda (Ley 17.454, art. 84).
- Apelar tiene un piso: los juicios de monto menor no se pueden apelar (Ley 17.454, art. 242). La Corte actualiza la suma: el texto cargado dice $ 3.200.000, según la Acordada 20/2025. Confirmar la que regía el día de la demanda.
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.

## Qué escritos se usan

- Quien reclama a un particular: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, mediación si rige, demanda, pedido de embargo preventivo.
- Quien reclama al Estado: presentación de la factura en el expediente, reclamo administrativo previo, pronto despacho, demanda.
- Quien es reclamado: respuesta a la intimación, observación de la factura, excepción de incompetencia si corresponde, contestación, excepciones en el juicio ejecutivo.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Contencioso Administrativo Federal si se demanda al Estado, o la cámara federal de la sección.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Dictámenes de la Procuración General ante la Corte (https://www.mpf.gob.ar/): sirven sobre todo para la competencia.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: no nombra fallos porque no se leyó ninguno para hacerla.

## Fuentes

- Constitución Nacional y leyes 48, 19.549 y 26.854: los artículos nombrados, en el texto cargado en la app.
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 25.344, juicios contra el Estado: https://www.argentina.gob.ar/normativa/nacional/65053/actualizacion
- Ley 23.982: https://www.argentina.gob.ar/normativa/nacional/norma-381/texto. Ley 11.672, texto ordenado por el Decreto 740/2014: https://www.argentina.gob.ar/normativa/nacional/230268/texto
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'danos',
  'Daños y accidentes ante la justicia federal',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['cn-118', 'ley-nac-48-002', 'ley-nac-48-010', 'ley-nac-48-011', 'ley-nac-48-012', 'ley-nac-26944-001', 'ley-nac-26944-002', 'ley-nac-26944-003', 'ley-nac-26944-004', 'ley-nac-26944-005', 'ley-nac-26944-006', 'ley-nac-26944-007', 'ley-nac-26944-008', 'ley-nac-26944-009', 'ley-nac-26944-010', 'ley-nac-19549-026', 'ley-nac-19549-032', 'ley-nac-17454-004', 'ley-nac-17454-005', 'ley-nac-17454-084', 'ley-nac-17454-330', 'ley-nac-17454-333', 'ley-nac-17454-338', 'ley-nac-17454-242', 'ley-nac-26589-002', 'ley-nac-26589-005', 'ley-nac-26589-018', 'ley-nac-26589-043', 'ley-nac-23898-002', 'ley-nac-23898-009', 'ley-nac-23898-013', 'ley-nac-24449-041', 'ley-nac-24449-064', 'ley-nac-17418-109', 'ley-nac-17418-118', 'ley-nac-17285-198', 'ley-nac-17285-228', 'ley-nac-23661-038']::text[],
  'Esta guía cubre los daños que van a la justicia federal: contra el Estado nacional, contra una obra social nacional o el PAMI, entre vecinos de distintas provincias y en el transporte aéreo. Si no es ninguno de esos casos, el juicio es de la justicia de la provincia o de la nacional en la Ciudad: se usa esa guía. El accidente de trabajo no está.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman? ¿Quién causó el daño: un organismo nacional, una empresa o un particular?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?
10. ¿Dónde vive cada parte y desde cuándo? ¿Alguna es extranjera? Define si puede ir a la justicia federal.

## Qué normas mirar primero

1. Constitución Nacional, art. 116, y Ley 48, arts. 2, 10, 11 y 12: cuándo interviene la justicia federal. Es lo primero que se resuelve.
2. Contra el Estado nacional: Ley 26.944. Es la ley que rige, no el Código Civil y Comercial (art. 1). Requisitos si el Estado actuó mal (art. 3) y si actuó conforme a la ley (arts. 4 y 5), eximentes (art. 2) y prescripción (art. 7).
3. Entre particulares: Código Civil y Comercial, arts. 1757, 1758 y 1769 en un choque, art. 1729 por el hecho de la víctima y arts. 1737 a 1746 para los rubros.
4. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba.
5. Ley 24.449, arts. 41 y 64, para el tránsito: rige en jurisdicción federal y donde la provincia adhirió (art. 1). Si fue en una calle o ruta provincial, mirar la ley de tránsito local.
6. Código Aeronáutico (Ley 17.285), arts. 198 y 228: transporte aéreo.
7. Ley 17.454, arts. 5, 330, 333 y 338: lugar, contenido de la demanda, prueba y traslado.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción contra el Estado nacional | 3 años desde que se verificó el daño o quedó expedita la acción | Ley 26.944, art. 7 | sin regla: la calcula el análisis |
| Prescripción de la acción de daños entre particulares | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Prescripción en el transporte aéreo interno | 1 año | Ley 17.285, art. 228 | sin regla: se cuenta a mano |
| Contestar la demanda en el juicio ordinario | 15 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-ordinario` |
| Contestar la demanda, si el demandado es la Nación, una provincia o un municipio | 60 días | CPCCN (Ley 17.454), art. 338 | `nac-contestacion-estado` |
| Contestar el traslado de los documentos del responde | 5 días | CPCCN (Ley 17.454), art. 358 | `nac-traslado-documentos` |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Expresar agravios en la Cámara, si la apelación es libre | 10 días | CPCCN (Ley 17.454), art. 259 | `nac-agravios` |
| Recurso extraordinario ante la Corte Suprema | 10 días | CPCCN (Ley 17.454), art. 257 | `nac-extraordinario` |
| Queja ante la Corte, si lo deniegan | 5 días | CPCCN (Ley 17.454), arts. 285 y 282 | `nac-queja-csjn` |

## Trampas propias de la Provincia

- Primero la competencia: el juez federal que no es competente lo declara de oficio (Ley 17.454, art. 4). La demanda tiene que decir en un párrafo por qué el caso es federal.
- Contra el Estado nacional por el mal cumplimiento de sus funciones: en la Ciudad va al fuero Contencioso Administrativo Federal, no al Civil y Comercial Federal. Así lo sostuvo la Procuración General en «Schalling», por el secuestro de un vehículo por la Aduana (CIV 100708/2024, dictamen de junio de 2026). En las provincias, al juzgado federal.
- No fundar la demanda contra el Estado en el Código Civil y Comercial: la Ley 26.944, art. 1, excluye su aplicación directa y subsidiaria. Hay que describir la falta de servicio: qué tenía que hacer el organismo, qué hizo y cómo eso causó el daño (art. 3).
- Si el Estado omitió algo, hay que señalar la norma que lo obligaba de modo expreso y determinado (art. 3 inc. d). Una obligación genérica de cuidado no alcanza.
- Si actuó conforme a la ley, la indemnización es excepcional, pide un sacrificio especial y no cubre el lucro cesante (arts. 4 y 5).
- El Estado no responde por lo que hace el concesionario de un servicio (art. 6): en una ruta concesionada o un servicio privatizado, demandar al concesionario.
- No hace falta el reclamo administrativo previo para pedir daños (Ley 19.549, art. 32 inc. b). Si el daño viene de un acto que hay que anular, los dos pedidos pueden ir juntos o primero la nulidad (Ley 26.944, art. 8): cuidar el plazo de 180 días para impugnarlo.
- Traslado: el Estado nacional contesta en 60 días (Ley 17.454, art. 338). El plazo de 30 de la Ley 25.344, art. 9, es un mínimo: rige el mayor.
- Antes del traslado va una copia de la demanda a la Procuración del Tesoro y una vista al fiscal (Ley 25.344, art. 8), por la plataforma digital del organismo. Si no hace falta habilitar la instancia, ese aviso se hace 30 días hábiles judiciales antes del traslado (art. 10). Sin eso el juicio no avanza. No rige en amparos ni sumarísimos (art. 11).
- Mala praxis con una obra social nacional demandada: la Procuración General sostuvo que va a la justicia federal, con cita de varios fallos de la Corte, aunque también se demande al médico (CSJ 282/2025, dictamen del 27 de mayo de 2025). Con el PAMI, lo mismo (FMZ 11644/2026).
- Si además del Estado nacional se demanda a una provincia o a la Ciudad, el juez puede dividir el juicio y mandar esa parte a la justicia local. Hay que avisarle al cliente que pueden ser dos.
- Por vecindad: la justicia federal interviene si un vecino de una provincia demanda al de otra, o un argentino a un extranjero (Ley 48, art. 2 inc. 2). Si son varios, todos tienen que cumplirlo (art. 10). La vecindad se prueba: dos años de residencia, un inmueble o un comercio (art. 11). Se puede renunciar: quien demanda ante el juez provincial, o contesta ahí sin plantear la incompetencia, se queda en esa justicia (art. 12 inc. 4).
- En un choque entre vecinos de distintas provincias conviene comparar: la justicia de la provincia puede ser más rápida o tener una tasa de interés mejor. Es una elección de quien demanda.
- Transporte aéreo: la prescripción es de un año (Ley 17.285, art. 228). Si el vuelo es internacional rige un tratado, que no está en la app: confirmar el plazo.
- Mediación: no va si es parte el Estado nacional, una provincia o un municipio (Ley 26.589, art. 5 inc. c). Entre particulares es obligatoria, pero en los juzgados federales está suspendida hasta que el sistema se implemente en cada sección (art. 43): preguntar en el juzgado antes de demandar. Sin el acta, donde rige, no se puede demandar (art. 2).
- Se presume responsable al que no tenía prioridad o cometió una infracción relacionada con el choque (Ley 24.449, art. 64).
- La demanda lleva el monto, salvo que no se pueda determinar al iniciar (Ley 17.454, art. 330), y toda la prueba (art. 333).
- Intereses: no se encontró una ley que fije una tasa para estos juicios. Hay que buscar el criterio de la sala y decirlo, no copiar la tasa de una provincia.
- La tasa es el 3% y se paga al iniciar (Ley 23.898, arts. 2 y 9). Quien pide el beneficio de litigar sin gastos no la paga mientras se tramita (art. 13), y si se lo conceden alcanza desde la demanda (Ley 17.454, art. 84).
- Apelar tiene un piso: los juicios de monto menor no se pueden apelar (Ley 17.454, art. 242). La Corte actualiza la suma: el texto cargado dice $ 3.200.000, según la Acordada 20/2025. Confirmar la que regía el día de la demanda.
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- Cobrar una condena contra el Estado lleva tiempo: se paga con la partida del presupuesto y, si no alcanza, pasa al del año siguiente. Para eso el organismo tiene que conocer la condena antes del 31 de julio (Ley 11.672, art. 170, y Ley 23.982, art. 22). Los fondos del presupuesto no se embargan (Ley 11.672, art. 165). Hay que avisarle al cliente desde el principio.

## Qué escritos se usan

- Quien reclama: carta documento; pedido de informes o de vista al organismo; demanda con la explicación de la competencia federal y toda la prueba; citación en garantía si hay seguro; beneficio de litigar sin gastos.
- Quien es reclamado: denuncia a su aseguradora, excepción de incompetencia si corresponde, contestación con la citación en garantía.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Contencioso Administrativo Federal, la Civil y Comercial Federal o la cámara federal de la sección, según el caso.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Dictámenes de la Procuración General ante la Corte (https://www.mpf.gob.ar/): sirven sobre todo para la competencia.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas: de los casos que nombra se leyó el dictamen de la Procuración General, no el fallo, y hay que abrirlo antes de citarlo.

## Fuentes

- Constitución Nacional y leyes 48, 17.285, 17.418, 19.549, 23.661, 24.449 y 26.944: los artículos nombrados, en el texto cargado en la app.
- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 25.344, juicios contra el Estado: https://www.argentina.gob.ar/normativa/nacional/65053/actualizacion
- Ley 23.982: https://www.argentina.gob.ar/normativa/nacional/norma-381/texto. Ley 11.672, texto ordenado por el Decreto 740/2014: https://www.argentina.gob.ar/normativa/nacional/230268/texto
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Dictamen en «Schalling» (CIV 100708/2024): https://www.mpf.gob.ar/dictamenes/2026%5CLMonti%5Cjunio%5CSchalling_Christian_CIV_100708_2024_CS1.pdf
- Dictamen en el caso de mala praxis con obra social (CSJ 282/2025): https://www.mpf.gob.ar/dictamenes/2025%5CVAbramovich%5Cmayo%5CC_M_CSJ_282_2025_CS1.pdf
- Dictamen en el caso contra el PAMI (FMZ 11644/2026): https://www.mpf.gob.ar/dictamenes/2026%5CVAbramovich%5Cagosto%5CM_Noelia_FMZ_11644_2026_CS1.pdf
- Dictamen sobre la demanda conjunta a un ente nacional y a la Ciudad (CCF 19136/2022): https://www.mpf.gob.ar/dictamenes/2026%5CLMonti%5Cjunio%5CCirigliano_Giselle_CCF_19136_2022_CA1CS1.pdf
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'familia',
  'Divorcio y alimentos ante la justicia nacional',
  array['familia', 'alimento', 'alimentari', 'divorci']::text[],
  array['ley-nac-17454-638', 'ley-nac-17454-639', 'ley-nac-17454-640', 'ley-nac-17454-641', 'ley-nac-17454-643', 'ley-nac-17454-644', 'ley-nac-17454-645', 'ley-nac-17454-647', 'ley-nac-17454-648', 'ley-nac-17454-650', 'ley-nac-26589-005', 'ley-nac-26589-018', 'ley-nac-26589-031', 'ley-nac-26589-036', 'ley-nac-23898-009', 'ley-nac-23898-013', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'El divorcio y los alimentos no van a la justicia federal: van a la de la provincia o, en la Ciudad de Buenos Aires, a la Justicia Nacional en lo Civil. Esta guía es la de ese fuero nacional. Si el caso es de una provincia, hay que cambiar la jurisdicción del caso y usar la guía local.

Esta guía cubre el divorcio y los alimentos. Violencia, cuidado personal, autorización de viaje y filiación no están: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente pide o le piden? ¿Divorcio, alimentos o las dos cosas?
2. Divorcio: ¿cuándo y dónde se casaron, cuál fue el último domicilio juntos y desde cuándo están separados? ¿El otro está de acuerdo?
3. ¿Qué bienes y deudas hay, cuándo se compraron y a nombre de quién? ¿Quién vive en la casa?
4. ¿Alguno quedó en peor situación económica por el matrimonio? ¿Dejó de trabajar o de estudiar?
5. ¿Hay hijos? Edad de cada uno, con quién viven y quién los cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
6. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
7. ¿De qué trabaja quien tiene que pagar y cuánto gana? ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hubo una carta documento, una mediación o una denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
9. ¿Hay violencia? Si la hay, primero la protección.

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 437 a 445: divorcio, propuesta, convenio, uso de la vivienda y compensación económica (arts. 441 y 442). Arts. 658 a 670: alimentos de los hijos.
2. Código Civil y Comercial, arts. 705 a 723: principios y competencia en los procesos de familia. El divorcio es el art. 717.
3. Ley 17.454, arts. 638 a 650: el juicio de alimentos.
4. Ley 26.589, arts. 5 y 31: qué pasa por mediación y qué no.
5. Ley 13.944: delito de incumplimiento de los deberes de asistencia familiar.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Audiencia de alimentos | Dentro de los 10 días de presentada la demanda | Ley 17.454, art. 639 | sin regla: corre para el juez |
| Sentencia de alimentos | 5 días desde que se produjo la prueba de quien reclama | Ley 17.454, art. 644 | sin regla: corre para el juez |
| Pagar después de la intimación | 5 días | Ley 17.454, art. 648 | sin regla: se cuenta a mano |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |
| Pedir la compensación económica | 6 meses desde la sentencia de divorcio | Código Civil y Comercial, art. 442 | sin regla: son meses |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |

## Trampas propias de la Provincia

### Del juzgado

- Interviene la Justicia Nacional en lo Civil, en los juzgados con competencia en familia. En la Ciudad no hay un código procesal de familia: se combinan el Código Civil y Comercial y el Código Procesal Nacional.

### Del divorcio

- Sin propuesta reguladora no se le da trámite (Código Civil y Comercial, art. 438).
- Juzgado: el del último domicilio conyugal o el del demandado, a elección de quien pide; si es de común acuerdo, el de cualquiera de los dos (Código Civil y Comercial, art. 717).
- No lleva mediación, pero lo patrimonial sí: el juez separa esa parte y la manda al mediador (Ley 26.589, art. 5 inc. b).
- El Código Procesal no trae un plazo para contestar el divorcio del Código Civil y Comercial: rige el que fije el juez en el traslado. No hay que poner uno de otra provincia.
- Lo que no se acuerda no frena el divorcio (Código Civil y Comercial, art. 438).
- Nada se reclama por culpa: no se cuentan infidelidades ni reproches como fundamento.

### De los alimentos

- Mediación: los alimentos pasan por mediación, salvo los provisorios (Ley 26.589, art. 31). Conviene pedirla ya: la cuota corre desde que se interpuso (Ley 17.454, art. 644). Si hubo una intimación fehaciente antes y se demanda dentro de los seis meses, se puede cobrar desde ella (Código Civil y Comercial, art. 669).
- La mediación es gratuita para quien prueba que no tiene recursos (Ley 26.589, art. 36).
- En un mismo escrito: el vínculo, el caudal aproximado de quien debe pagar, los documentos y la prueba (Ley 17.454, art. 638).
- El demandado no puede plantear cualquier defensa: en la audiencia solo acompaña documentos y pide informes que no demoren la sentencia (art. 643).
- Si falta el demandado, hay multa y sigue el trámite (art. 640). Si falta quien reclama, se fija otra audiencia con aviso de tenerlo por desistido (art. 641).
- Apelar no frena el cobro de la cuota fijada (art. 647).
- El aumento rige desde que se notifica el pedido (art. 650), no desde la sentencia: conviene notificarlo rápido.
- Lo que se acumuló durante el juicio se paga en una cuota suplementaria aparte (art. 645).
- La sentencia o el acuerdo tienen que decir cómo se actualiza la cuota: conviene proponerlo.
- Interés: la tasa más alta que cobran los bancos a sus clientes, según las reglas del Banco Central, más lo que el juez agregue (Código Civil y Comercial, art. 552).

### De las dos cosas

- No pagan tasa los alimentos ni lo que no es patrimonial, como el divorcio (Ley 23.898, art. 13 inc. i). La liquidación de los bienes sí paga (art. 9).
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Divorcio: petición conjunta con convenio regulador, petición unilateral con propuesta, contestación con otra propuesta.
- Alimentos: intimación por carta documento, pedido de mediación, pedido de alimentos provisorios, demanda de alimentos, ejecución, inscripción en el registro de deudores.
- Aparte: liquidación de la comunidad de bienes, compensación económica, uso de la vivienda, si no se acordaron.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Civil, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'laboral',
  'Despido y registración en el empleo privado ante la justicia nacional del trabajo',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-nac-18345-024', 'ley-nac-18345-041', 'ley-nac-18345-046', 'ley-nac-18345-062', 'ley-nac-18345-065', 'ley-nac-18345-067', 'ley-nac-18345-068', 'ley-nac-18345-071', 'ley-nac-18345-090', 'ley-nac-18345-094', 'ley-nac-18345-116', 'ley-nac-18345-117', 'ley-nac-24635-001', 'ley-nac-24635-002', 'ley-nac-24635-007', 'ley-nac-24635-017', 'ley-nac-24635-018', 'ley-nac-24635-022', 'ley-nac-24635-026', 'ley-nac-27802-090', 'ley-nac-27802-091', 'ley-nac-27802-092', 'ley-caba-6790-151', 'ley-caba-6790-153', 'ley-caba-6790-210', 'ley-caba-6790-211']::text[],
  'El despido en el empleo privado no va a la justicia federal: va a los tribunales del trabajo de la provincia o, en la Ciudad de Buenos Aires, a la Justicia Nacional del Trabajo, que es la de esta guía. Si el caso es de una provincia, hay que cambiar la jurisdicción del caso y usar la guía local. El empleo público nacional está en la guía de reclamos administrativos.

Esta parte se suma a la nacional: la causa del despido, las indemnizaciones, los telegramas y la reforma laboral son iguales en todo el país.

## Qué preguntar primero

- ¿Ya se pasó por el SECLO? ¿Qué día se presentó el reclamo y cómo terminó? ¿Hay acta?
- ¿Dónde se firmó el contrato, dónde se trabajó y dónde tiene domicilio el empleador: en la Ciudad o en la provincia de Buenos Aires?

## Qué normas mirar primero

- **El fuero está cambiando.** Hoy el juicio tramita en la Justicia Nacional del Trabajo con la Ley 18.345. La Ley 27.802 (arts. 90 a 92) aprobó pasar el fuero a la Ciudad, que ya tiene su código: la Ley 6790. Antes de presentar, mirar la primera trampa de abajo.
- Antes del juicio: Ley 24.635, conciliación laboral obligatoria (SECLO), arts. 1, 2, 7 y 18.
- La demanda es el art. 65 de la Ley 18.345 y el traslado, el art. 68.

## Qué plazos corren

Del juicio en la Justicia Nacional del Trabajo, en días hábiles judiciales:

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Duración de la conciliación en el SECLO | 20 días hábiles desde la audiencia, más una prórroga de hasta 15 | Ley 24.635, art. 18 | sin regla |
| Corregir la demanda si el juez lo pide | 3 días | Ley 18.345, art. 67 | sin regla: se cuenta a mano |
| Contestar la demanda | 10 días | Ley 18.345, art. 68 | `nac-lab-contestacion` |
| Contestar la reconvención | 10 días | Ley 18.345, art. 75 | `nac-lab-contestacion-reconvencion` |
| Alegar | 10 días | Ley 18.345, art. 94 | sin regla: se cuenta a mano |
| Apelar la sentencia, con el recurso fundado | 6 días | Ley 18.345, art. 116 | `nac-lab-apelacion-sentencia` |
| Apelar otras resoluciones, sin fundar | 3 días | Ley 18.345, art. 117 | `nac-lab-apelacion-interlocutoria` |
| Contestar los agravios | 3 días | Ley 18.345, art. 119 | `nac-lab-contestar-agravios` |

## Trampas propias de la Provincia

### Del juicio en la Ciudad de Buenos Aires

- **Confirmar el día de la presentación qué tribunal y qué conciliación corresponden.** La Ley 18.345 sigue vigente hasta que termine el pase (Ley 27.802, art. 92). Las causas nuevas irán a los juzgados del trabajo de la Ciudad cuando empiecen a funcionar. Al 1 de enero de 2027 no se encontró una fecha oficial; las notas de prensa hablan de los primeros meses de 2027.
- La Legislatura sancionó en diciembre de 2026 una conciliación propia de la Ciudad. No se encontró su reglamentación ni su fecha de comienzo. Hasta que empiece, se va al SECLO nacional.
- Con el código de la Ciudad hay plazos que coinciden: contestar la demanda, 10 días (Ley 6790, art. 151); apelar la sentencia, 6 días y fundado (art. 210). Lo demás hay que leerlo de nuevo: no trasladar las reglas de la Ley 18.345.
- Sin haber agotado la conciliación, la demanda está incompleta (Ley 18.345, art. 65 inc. 7). Quedan afuera, entre otros, el amparo y las cautelares, la prueba anticipada, los empleadores concursados, el Estado y los menores (Ley 24.635, art. 2).
- El reclamo ante el SECLO suspende la prescripción (Ley 24.635, art. 7), por el término que fija el art. 257 de la LCT. El plazo es de dos años: no conviene llegar justo.
- A la conciliación se va con abogado o con el sindicato (Ley 24.635, art. 17). El acuerdo necesita homologación (art. 22). Si no se cumple, se ejecuta con una multa de hasta el 30% (art. 26).
- El trabajador elige dónde demandar: el lugar de trabajo, el de celebración del contrato o el domicilio del demandado (Ley 18.345, art. 24). Si trabajaba en el conurbano puede convenir otra jurisdicción: cambian los plazos y el código.
- Las resoluciones que no son la sentencia se apelan en 3 días y sin fundar; se fundan al apelar la sentencia (Ley 18.345, art. 117). Si no se apelaron a tiempo, quedan firmes.
- Toda la prueba se ofrece en la demanda o en la contestación. El juicio caduca a los seis meses sin impulso (Ley 18.345, art. 46).
- Si no se contesta la demanda, se presumen ciertos los hechos, salvo prueba en contrario (Ley 18.345, art. 71).
- El trabajador litiga gratis (Ley 18.345, art. 41) y está exento de la tasa (Ley 23.898, art. 13).
- El embargo preventivo se puede pedir desde antes (Ley 18.345, art. 62).
- El pacto de honorarios en la conciliación no puede pasar del 10% de lo acordado (Ley 24.635, art. 17).
- Después de la Cámara: desde el caso «Ferrari c/ Levinas» (Corte Suprema, 27 de diciembre de 2024), el Tribunal Superior de Justicia de la Ciudad revisa las sentencias de las cámaras nacionales ordinarias antes de ir a la Corte. El dato sale de una publicación jurídica: el fallo no se leyó para esta guía. Antes de recurrir, el abogado confirma el recurso, el plazo y el criterio actual de la sala.

## Qué escritos se usan

- Trabajador, en la Ciudad: reclamo ante el SECLO; demanda con la constancia de la conciliación; embargo preventivo; apelación fundada.
- Empleador, en la Ciudad: presentación en el SECLO; contestación de demanda con las excepciones y toda la prueba; apelación fundada.

## Dónde buscar

- En la Ciudad, primero: buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/), la Cámara Nacional de Apelaciones del Trabajo, empezando por la sala que tocó.

## Fuentes

- Ley 18.345, procedimiento laboral: https://www.argentina.gob.ar/normativa/nacional/ley-18345-45628/actualizacion
- Ley 24.635, conciliación laboral: https://www.argentina.gob.ar/normativa/nacional/ley-24635-36739/texto
- Ley 27.802 y Ley 6790 de la Ciudad: los artículos nombrados, en el texto cargado en la app.
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Conciliación laboral de la Ciudad: https://www.iprofesional.com/legales/472700-nuevo-seclo-porteno-la-ciudad-no-cede-y-conciliadores-irian-a-la-justicia.amp y https://www.ambito.com/novedades-fiscales/caba-instrumento-el-nuevo-servicio-conciliacion-laboral-obligatorio-n6358357
- Organización de los juzgados del trabajo de la Ciudad (Ley 7042, publicada el 23 de diciembre de 2026): https://blogdelcontador.com.ar/caba-ley-7042-justicia-del-trabajo-ministerio-publico/
- Efectos del fallo «Levinas», elDial: https://novedades.eldial.com/2026/06/fallo-levinas-efectos-posteriores.html',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'nacion',
  'sucesion',
  'Sucesiones ante la justicia nacional',
  array['sucesi', 'sucesori']::text[],
  array['ley-nac-17454-689', 'ley-nac-17454-690', 'ley-nac-17454-697', 'ley-nac-17454-698', 'ley-nac-17454-699', 'ley-nac-17454-700', 'ley-nac-17454-726', 'ley-nac-26589-005', 'ley-nac-23898-002', 'ley-nac-23898-003', 'ley-nac-23898-009', 'ley-nac-48-012']::text[],
  'La sucesión no va a la justicia federal, aunque los herederos vivan en distintas provincias o sean extranjeros (Ley 48, art. 12 inc. 1): va al juez del último domicilio. Esta guía es la de la Justicia Nacional en lo Civil, para quien vivía en la Ciudad de Buenos Aires. Si vivía en una provincia, hay que cambiar la jurisdicción del caso y usar la guía local.

Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Ley 17.454, arts. 689 a 735: cómo se inicia y sigue el trámite ante la Justicia Nacional en lo Civil.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Comunicar el inicio al Registro de Juicios Universales | Dentro del tercer día de iniciado | Ley 17.454, art. 690 | sin regla: se cuenta a mano |
| Que se presenten los que se crean con derecho | 30 días | Ley 17.454, art. 699, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Publicar los edictos | 3 días en el Boletín Oficial y en un diario, según el Código Procesal; 1 día en el Boletín Oficial, según el Código Civil y Comercial | Ley 17.454, art. 699, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Pagar la tasa de justicia | Al pedir la inscripción de la declaratoria o del testamento | Ley 23.898, art. 9 | sin regla |
| Apelar, sin fundar | 5 días | CPCCN (Ley 17.454), art. 244 | `nac-apelacion` |

## Trampas propias de la Provincia

- Interviene la Justicia Nacional en lo Civil si el último domicilio estaba en la Ciudad (Código Civil y Comercial, art. 2336). Si vivía en el conurbano, la sucesión va a la provincia de Buenos Aires aunque los bienes estén en la Ciudad.
- No es una demanda contra alguien. El escrito inicial pide la apertura, la citación de los herederos, los edictos y la declaratoria: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, prueba de su vínculo, y el nombre y domicilio de todos los herederos conocidos (Ley 17.454, art. 689). Si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Edictos: los dos códigos no dicen lo mismo. El Procesal pide tres días y un diario, y el Civil y Comercial, que es posterior, un día en el Boletín Oficial (art. 2340). El juzgado dice cuál aplica: no publicar antes de leer el auto de apertura.
- A los herederos con domicilio conocido en el país se los notifica además por cédula, oficio o exhorto (Ley 17.454, art. 699).
- Después de la declaratoria hay una audiencia para designar administrador, inventariador y tasador (Ley 17.454, art. 697).
- Para ahorrar tiempo: si todos los herederos son capaces y no hay desacuerdo, lo que sigue a la declaratoria puede ir extrajudicialmente, a cargo del abogado (Ley 17.454, art. 698). Con acuerdo también se puede presentar la partición (art. 726).
- Con un heredero menor de edad la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103).
- No se vende ni se transfiere un bien registrable sin declaratoria. Si hay un menor, la venta necesita además la autorización del juez.
- No lleva mediación previa (Ley 26.589, art. 5 inc. h).
- La tasa se reduce a la mitad del 3%, o sea 1,5% (Ley 23.898, arts. 2 y 3), y no se paga al iniciar.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Inicio de la sucesión, que en la app es «Demanda». Es lo principal: si nadie la inició, es el escrito que conviene preparar.
- Dentro del trámite: constancia de los edictos, oficios a bancos y registros, pedido de declaratoria, propuesta de administrador, inventario y partición de común acuerdo, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. Buscador del Poder Judicial de la Nación (https://www.pjn.gov.ar/): la Cámara Nacional de Apelaciones en lo Civil, empezando por la sala que tocó.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».
3. Tribunal Superior de Justicia de la Ciudad (https://www.tsjbaires.gov.ar/): para saber cómo resuelve los recursos contra sentencias de la justicia nacional.

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla.

## Fuentes

- Ley 17.454, Código Procesal Civil y Comercial de la Nación: https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion
- Ley 26.589, mediación: https://www.argentina.gob.ar/normativa/nacional/ley-26589-166999/actualizacion
- Ley 23.898, tasa de justicia: https://www.argentina.gob.ar/normativa/nacional/ley-23898-298/actualizacion
- Ley 23.637, competencia de los juzgados civiles y comerciales: https://www.argentina.gob.ar/normativa/nacional/ley-23637-36/texto
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'borrador'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'amparo',
  'Amparo y cobertura de salud en la provincia de Buenos Aires',
  array['amparo', 'cobertura de salud', 'obra social', 'prepaga']::text[],
  array['cp-pba-020', 'cp-pba-036', 'ley-pba-13928-002', 'ley-pba-13928-003', 'ley-pba-13928-005', 'ley-pba-13928-006', 'ley-pba-13928-009', 'ley-pba-13928-010', 'ley-pba-13928-011', 'ley-pba-13928-013', 'ley-pba-13928-016', 'ley-pba-13928-017', 'ley-pba-13928-020', 'ley-pba-13928-022', 'ley-pba-13928-023', 'ley-pba-13928-025', 'ley-pba-6982-001', 'ley-pba-6982-007', 'ley-pba-6982-010', 'ley-pba-6982-015', 'ley-pba-6982-022', 'ley-pba-13951-004', 'ley-nac-23661-038', 'ley-nac-26682-007', 'ley-nac-24901-001', 'ley-nac-24901-002', 'ley-nac-24901-009', 'ley-nac-24901-010', 'ley-nac-24901-011', 'ley-nac-24901-015', 'ley-nac-24901-016', 'ley-nac-24901-019', 'ley-nac-24901-034', 'ley-nac-24901-039', 'ley-nac-26061-003', 'ley-nac-26061-014']::text[],
  'Esta guía cubre el amparo, con la cobertura de salud como caso más común. Lo primero es saber a quién se demanda: el IOMA va a la justicia provincial y las obras sociales nacionales, a la federal.

## Qué preguntar primero

1. ¿Quién decidió, qué decidió y qué día lo avisó? ¿Hay algo por escrito?
2. ¿Hasta cuándo sigue la cobertura o qué día se produce el daño?
3. ¿La obra social es provincial, nacional o una prepaga? ¿Quién es el titular?
4. ¿Qué indicó el médico, con qué informe y de qué fecha? ¿Qué pasa si se interrumpe?
5. ¿Hay certificado de discapacidad vigente?
6. ¿Qué reclamos se hicieron: escritos, en el mostrador o por mensaje? ¿Qué constancia quedó?
7. ¿Puede pagarlo mientras tanto? ¿Cuánto cuesta y cuánto gana?
8. Si es para un hijo, ¿quién lo representa?

## Qué normas mirar primero

1. Constitución de la Provincia, art. 20 inc. 2 (amparo) y art. 36 (niñez, discapacidad y salud).
2. Ley provincial 13.928, que regula el amparo: cuándo no procede (art. 2), juez (art. 3), plazo (art. 5), demanda (art. 6) y trámite (arts. 9 a 17).
3. Ley provincial 6982, arts. 1, 7 y 10: qué es el IOMA, qué presta y cómo se recurre lo que decide.
4. Ley provincial 10.592, art. 19: asistencia integral del IOMA a sus afiliados con discapacidad. No está cargada en la app: leerla antes de citarla.
5. Contra una obra social nacional: Ley 23.661, art. 38 (justicia federal), y Ley 24.901, arts. 1, 2, 34 y 39 (cobertura total para las personas con discapacidad). La prepaga también las debe dar (Ley 26.682, art. 7).
6. Ley 26.061, arts. 3 y 14, y Código Civil y Comercial, arts. 26 y 103, si es un niño.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Presentar el amparo | 30 días desde que se conoció el acto o la omisión; si se repite, se cuenta cada uno | Ley 13.928, art. 5 | sin regla: se cuenta a mano |
| Contestar el amparo | 5 días | Ley 13.928, art. 10 | sin regla: se cuenta a mano |
| Audiencia | Dentro de los 10 días | Ley 13.928, art. 11 | sin regla: corre para el juez |
| Sentencia | 5 días | Ley 13.928, art. 13 | sin regla: corre para el juez |
| Apelar, con el recurso fundado | 3 días | Ley 13.928, arts. 16 y 17 | sin regla: se cuenta a mano |
| Recurrir en sede administrativa una decisión del directorio del IOMA | 10 días hábiles, ante el Poder Ejecutivo y solo por ilegitimidad | Ley 6982, art. 10 | sin regla: no frena el plazo del amparo |

## Trampas propias de la Provincia

- El error más caro es confiar en el reclamo administrativo: ni las intimaciones ni las presentaciones ante el IOMA interrumpen los 30 días (Ley 13.928, art. 5). Si la cobertura se niega todos los meses, cada negativa tiene su propio plazo: hay que decirlo con fechas.
- El art. 5 no aclara si los 30 días son hábiles o corridos. Por prudencia, contarlos corridos.
- IOMA: justicia provincial. La Suprema Corte lo resolvió en la causa A. 78.463 (12 de mayo de 2023), siguiendo a la Corte Suprema. Sirve cualquier juez letrado del lugar donde la falta de cobertura tiene efecto (art. 3).
- Obra social nacional: justicia federal, con la Ley 16.986, que tiene 15 días hábiles para presentarlo y 48 horas para apelar. Prepaga: en general se va a la federal, pero no se encontró en la ley un artículo que lo diga; el abogado lo confirma.
- No se encontró una ley de la Provincia que adhiera a la Ley 24.901. Contra el IOMA conviene apoyarse primero en la Constitución provincial, la Ley 6982 y la Ley 10.592, y usar la 24.901 como refuerzo.
- Hay que mostrar por qué otro camino llegaría tarde o causaría un daño grave (Ley 13.928, art. 2), y que la arbitrariedad es manifiesta: qué no explicó la nota, qué informe no consideró, qué venía cubriendo.
- La cautelar se puede pedir en cualquier momento y se resuelve el mismo día (Ley 13.928, art. 23). El juez puede pedir contracautela: ofrecer la juratoria y decir por qué.
- Si quien demanda falta a la audiencia, se lo tiene por desistido (art. 11): avisarle al cliente la fecha por escrito.
- No hay reconvención, incidentes ni recusación sin causa (art. 22). No paga tasa (art. 20) ni lleva mediación (Ley 13.951, art. 4 inc. 5).
- En enero hay feria judicial: pedir que se habiliten días y horas.
- No hay que decir que hubo un reclamo escrito si fue en el mostrador o por mensaje: se cuenta como fue.

## Qué escritos se usan

- Amparo con cautelar y habilitación de feria, que en la app es «Demanda». Es lo principal si el corte ya tiene fecha.
- Como resguardo, el mismo día: el reclamo escrito al IOMA o a la obra social con el informe médico. Nunca demora el amparo.
- Después: apelación fundada en 3 días, denuncia de incumplimiento de la cautelar.

## Dónde buscar

1. JUBA, el buscador de la Suprema Corte de Justicia de la Provincia (https://juba.scba.gov.ar/): primero la Suprema Corte, después las Cámaras de Apelación en lo Contencioso Administrativo.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla: los que nombra salen de notas y hay que abrirlos antes de citarlos.

## Fuentes

- Constitución de la Provincia, Ley 13.928 (amparo) y Ley 6982 (IOMA): en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Suprema Corte, causa A. 78.463, competencia en los amparos contra el IOMA: https://cijur.mpba.gov.ar/files/articles/4564/scba_competencia_judicial_IOMA_2023_Ver_sentencia__causa_A_78463_.pdf
- Ley 13.951, mediación previa: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Leyes 16.986, 23.661, 24.901, 26.061 y 26.682: los artículos nombrados, en el texto cargado en la app.
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'cobro',
  'Cobro de pesos y facturas impagas en la provincia de Buenos Aires',
  array['cobro de pesos', 'cobro de facturas']::text[],
  array['ley-pba-7425-005', 'ley-pba-7425-083', 'ley-pba-7425-207', 'ley-pba-7425-320', 'ley-pba-7425-330', 'ley-pba-7425-332', 'ley-pba-7425-484', 'ley-pba-7425-518', 'ley-pba-7425-521', 'ley-pba-7425-523', 'ley-pba-7425-529', 'ley-pba-7425-540', 'ley-pba-13951-002', 'ley-pba-13951-004', 'ley-pba-13951-005', 'ley-pba-13951-007', 'ley-pba-13951-009', 'ley-pba-13951-012', 'ley-pba-13951-014', 'ley-pba-13951-015', 'ley-pba-13951-016', 'ley-pba-13951-018', 'ley-pba-13951-019', 'ley-pba-13951-020', 'ley-pba-13951-023', 'ley-pba-13951-040', 'ley-pba-5827-050', 'ley-pba-5827-061', 'ley-pba-10397-337', 'ley-pba-10397-338']::text[],
  'Esta guía cubre deudas de dinero sin un título ejecutivo: facturas, presupuestos aceptados, préstamos sin pagaré. Con cheque, pagaré, alquileres o un reconocimiento con firma certificada hay que mirar el juicio ejecutivo.

## Qué preguntar primero

1. ¿Quién es el acreedor y quién el deudor: la persona o la sociedad? Nombre completo y CUIT.
2. ¿Qué se contrató, cuándo y cómo se aceptó?
3. De cada factura: fecha, importe, vencimiento, cómo se entregó y si la observaron.
4. ¿Qué se pagó, cuándo y qué dijo el pago? ¿Cuánto queda sin contar lo ya pagado?
5. ¿Cómo se prueba la entrega de cada parte? ¿Qué no tiene remito?
6. ¿Hubo quejas por lo entregado? ¿Cómo terminaron?
7. ¿Se pactaron intereses? ¿Hay cheques, pagarés o un reconocimiento firmado?
8. ¿El cliente aceptaría cuotas, y con qué garantía?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 730, 766, 768 y 886: el cobro, los intereses moratorios y la mora automática al vencer el plazo. Para una deuda con plazo no hace falta intimar.
2. Código Civil y Comercial, art. 1145: la factura no observada dentro de los diez días de recibida se presume aceptada.
3. Código Civil y Comercial, arts. 900 a 903: a qué se imputa un pago parcial.
4. Ley provincial 13.951: mediación previa, obligatoria en el juicio de conocimiento y optativa para quien ejecuta (art. 5).
5. Decreto-Ley 7425/68, arts. 5, 320, 330, 332 y 484: lugar, tipo de juicio, demanda y traslado. Arts. 518, 521, 523, 529 y 540: juicio ejecutivo.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción, si no hay un plazo especial | 5 años desde cada vencimiento | Código Civil y Comercial, art. 2560 | sin regla: la calcula el análisis |
| Presentar el formulario sorteado al mediador | 3 días | Ley 13.951, art. 8 | sin regla: se cuenta a mano |
| Primera audiencia de mediación | Dentro de los 45 días corridos | Ley 13.951, art. 9 | sin regla: corre para el mediador |
| Duración de la mediación | 60 días corridos, con una prórroga de hasta 15 | Ley 13.951, art. 12 | sin regla |
| Contestar la demanda en el juicio sumario | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 484 | `pba-contestacion-sumario` |
| Ampliar la prueba por los hechos nuevos de la contestación, en el sumario | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 484 | `pba-ampliar-prueba-sumario` |
| Contestar la demanda en el juicio ordinario | 15 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 337 | `pba-contestacion-ordinario` |
| Contestar el traslado de los documentos del responde, en el ordinario | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 356 | `pba-traslado-documentos` |
| Oponer excepciones en el juicio ejecutivo | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 540 | `pba-ejecutivo-excepciones` |
| Demandar después de trabar una cautelar previa | 10 días | Decreto-Ley 7425/68, art. 207 | sin regla: se cuenta desde la traba |
| Apelar, sin fundar | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 244 | `pba-apelacion` |
| Expresar agravios en la Cámara, en el sumario | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 254 | `pba-agravios-sumario` |
| Expresar agravios en la Cámara, en el ordinario | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 254 | `pba-agravios-ordinario` |
| Recurso de inaplicabilidad de ley ante la Suprema Corte | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 279 | `pba-inaplicabilidad` |

## Trampas propias de la Provincia

- Qué juicio es: hasta 4.500 jus va por sumario, con 10 días para contestar; si los supera, por ordinario, con 15 (Decreto-Ley 7425/68, arts. 320, 337 y 484). El valor del jus cambia: se toma el del día de la demanda.
- En el sumario toda la prueba va con la demanda o con la contestación (art. 484).
- Juez: el Juzgado Civil y Comercial (Ley 5827, art. 50). El ejecutivo también puede ir al Juzgado de Paz Letrado, si el partido no está en la lista del art. 61, inciso I, de esa ley.
- Lugar: donde había que pagar; si no surge, a elección de quien reclama, el domicilio del demandado o el lugar del contrato si el demandado se encuentra ahí (Decreto-Ley 7425/68, art. 5 inc. 3).
- Mediación previa: sin el acta no se puede demandar (Ley 13.951, arts. 2 y 18). Quedan afuera las cautelares, la prueba anticipada, las causas contra el Estado, las de menores que requieren al Ministerio Público y las que van a un Juzgado de Paz Letrado (art. 4).
- En el mismo sorteo salen el mediador y el juzgado que va a intervenir (Ley 13.951, art. 7). Hay que ir en persona y con abogado (arts. 15 y 16); faltar sin justificar lleva multa (art. 14).
- El acuerdo lo homologa el juzgado sorteado (Ley 13.951, arts. 19 y 20). Si no se cumple, se ejecuta con una multa que puede llegar al 30% (art. 23).
- Prescripción: la Ley 13.951, art. 40, le da a la mediación el efecto de una intimación y remite al Código Civil anterior. El Código Civil y Comercial la suspende desde la notificación de la audiencia, o desde que se hace, hasta 20 días después del acta (art. 2542). Como no dicen lo mismo, no conviene llegar justo.
- Reconocer la deuda, también con un pago parcial o un audio que se pueda probar, interrumpe la prescripción (Código Civil y Comercial, art. 2545).
- Una factura común no es título ejecutivo. Si hay un documento firmado, se puede pedir antes que el deudor reconozca la firma (Decreto-Ley 7425/68, art. 523).
- La cautelar trabada antes de la demanda se cae sola a los 10 días si la deuda ya es exigible y no se demanda (art. 207). El artículo no dice que la mediación frene ese plazo: el abogado lo define antes de trabarla.
- El capital es lo facturado menos lo pagado. Si el cliente habla del total como si fuera el saldo, hay que corregirlo: reclamar de más expone a costas.
- Intereses y actualización: en «Barrios» (causa C. 124.096, 17 de abril de 2024), la Suprema Corte declaró inconstitucional en ese caso la prohibición de indexar del art. 7 de la Ley 23.928. Según la nota oficial, es el juez quien elige cómo actualizar. Hay que pedirlo y fundarlo en la demanda, mostrando cuánto se licúa el crédito, y abrir el fallo antes de citarlo.
- La tasa la paga quien demanda al iniciar (Código Fiscal, art. 338) y se calcula sobre el monto (art. 337). La alícuota la fija la Ley Impositiva del año: hay que confirmarla, no está cargada. Mientras se tramita el beneficio de litigar sin gastos no se paga (Decreto-Ley 7425/68, art. 83).
- Si el deudor es un consumidor, cambian las reglas: no usar los plazos de esta guía sin revisarlo.
- La queja por lo entregado es la defensa que va a venir: conviene adelantarse con la prueba de que se arregló.

## Qué escritos se usan

- Quien reclama: carta documento, propuesta de pago en cuotas con reconocimiento de deuda, formulario de mediación, demanda, pedido de embargo preventivo.
- Quien es reclamado: respuesta a la intimación, observación de la factura, contestación de demanda, excepciones en el juicio ejecutivo.

## Dónde buscar

1. JUBA, el buscador de la Suprema Corte de Justicia de la Provincia (https://juba.scba.gov.ar/): primero la Suprema Corte, después la Cámara Civil y Comercial del departamento judicial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla: los que nombra salen de notas y hay que abrirlos antes de citarlos.

## Fuentes

- Decreto-Ley 7425/68, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 13.951, mediación previa: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Código Fiscal (Ley 10.397) y Ley 5827, orgánica del Poder Judicial: los artículos nombrados, en el texto cargado en la app.
- Nota de la Suprema Corte sobre el fallo «Barrios» (17 de abril de 2024): https://www.scba.gov.ar/institucional/nota.asp?id=54323
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'danos',
  'Daños y accidentes de tránsito en la provincia de Buenos Aires',
  array['danos y perjuicios', 'responsabilidad civil']::text[],
  array['ley-pba-7425-005', 'ley-pba-7425-083', 'ley-pba-7425-320', 'ley-pba-7425-330', 'ley-pba-7425-332', 'ley-pba-7425-484', 'ley-pba-13951-002', 'ley-pba-13951-004', 'ley-pba-13951-007', 'ley-pba-13951-009', 'ley-pba-13951-012', 'ley-pba-13951-014', 'ley-pba-13951-015', 'ley-pba-13951-016', 'ley-pba-13951-018', 'ley-pba-13951-019', 'ley-pba-13951-020', 'ley-pba-13951-023', 'ley-pba-13951-040', 'ley-pba-13927-001', 'ley-pba-13927-028-bis', 'ley-pba-13927-028-ter', 'ley-pba-13927-028-quater', 'ley-pba-13927-048', 'ley-pba-10397-337', 'ley-pba-10397-338', 'ley-nac-24449-064', 'ley-nac-17418-109', 'ley-nac-17418-118']::text[],
  'Esta guía cubre los daños entre particulares y los choques ocurridos en la Provincia. El accidente de trabajo, la mala praxis y los reclamos contra el Estado tienen sus propias reglas: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente reclama o lo reclaman?
2. ¿Qué día, a qué hora y dónde fue? ¿Cómo fue la maniobra de cada uno?
3. ¿Quién manejaba, quién es el dueño del vehículo y cuál es la aseguradora?
4. ¿Qué lesiones hubo, qué tratamiento y qué quedó? ¿Tiene alta y pronóstico?
5. ¿De qué trabaja, cuánto gana y cómo lo prueba? ¿Cuánto tiempo no pudo trabajar?
6. ¿Qué gastó y qué presupuesto tiene? ¿A nombre de quién está el vehículo?
7. ¿Hay acta policial, testigos, fotos o cámaras?
8. ¿Iba con casco o cinturón? ¿Hay algo que le juegue en contra?
9. ¿Le ofrecieron plata? ¿Firmó algo? ¿Volvía del trabajo o iba?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 1757, 1758 y 1769: en un choque la responsabilidad del dueño y del guardián es objetiva. Art. 1729: el hecho de la víctima la puede limitar o excluir.
2. Código Civil y Comercial, arts. 1737 a 1746: qué daños se pagan. La incapacidad es el art. 1746 y las consecuencias no patrimoniales, el art. 1741.
3. Ley 17.418, art. 118: citación en garantía de la aseguradora, hasta que la causa se reciba a prueba, ante el juez del lugar del hecho o del domicilio de la aseguradora.
4. Ley provincial 13.927, que es el Código de Tránsito: velocidad (28 bis), alcohol (28 ter), prioridad de paso (28 quater) y casco (48). La Provincia adhirió a la Ley nacional 24.449 en lo que no se le oponga (art. 1).
5. Ley provincial 13.951: mediación previa y obligatoria.
6. Decreto-Ley 7425/68, arts. 5, 320, 330, 332 y 484: lugar, tipo de juicio, demanda, documentos y traslado.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Prescripción de la acción de daños | 3 años | Código Civil y Comercial, art. 2561 | sin regla: la calcula el análisis |
| Presentar el formulario sorteado al mediador | 3 días | Ley 13.951, art. 8 | sin regla: se cuenta a mano |
| Primera audiencia de mediación | Dentro de los 45 días corridos | Ley 13.951, art. 9 | sin regla: corre para el mediador |
| Duración de la mediación | 60 días corridos, con una prórroga de hasta 15 | Ley 13.951, art. 12 | sin regla |
| Contestar la demanda en el juicio sumario | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 484 | `pba-contestacion-sumario` |
| Ampliar la prueba por los hechos nuevos de la contestación, en el sumario | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 484 | `pba-ampliar-prueba-sumario` |
| Apelar, sin fundar | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 244 | `pba-apelacion` |
| Expresar agravios en la Cámara, en el sumario | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 254 | `pba-agravios-sumario` |
| Recurso de inaplicabilidad de ley ante la Suprema Corte | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 279 | `pba-inaplicabilidad` |

## Trampas propias de la Provincia

- El juicio de daños por un hecho ilícito va por sumario, sin importar el monto (Decreto-Ley 7425/68, art. 320 inc. 2). Por eso se contesta en 10 días, no en 15.
- En el sumario toda la prueba se ofrece con la demanda o con la contestación, y no se puede recusar sin causa (art. 484). Lo que falta ese día no entra después, salvo por los hechos nuevos que traiga la otra parte.
- Juez: el Juzgado Civil y Comercial del lugar del hecho o del domicilio del demandado, a elección de quien reclama (art. 5 inc. 4).
- Prioridad: pasa siempre el que viene por la derecha, salvo las excepciones de la Ley 13.927, art. 28 quater. Las que más se discuten: la pierde frente a una avenida o una ruta, si viene por calle de tierra hacia una pavimentada, si va a girar, si se detuvo por completo o si hay peatones cruzando.
- El orden de esas excepciones importa: si hay varias a la vez, manda la que está primero en la lista (art. 28 quater).
- El casco es obligatorio para quien maneja y para el acompañante (Ley 13.927, art. 48). Importa si agravó la lesión.
- Se presume responsable al que no tenía prioridad o cometió una infracción relacionada con el choque (Ley 24.449, art. 64).
- Mediación previa: sin el acta no se puede demandar (Ley 13.951, arts. 2 y 18). Quedan afuera las cautelares, la prueba anticipada, las causas contra el Estado, las de menores que requieren al Ministerio Público y las que van a un Juzgado de Paz Letrado (art. 4).
- En el mismo sorteo salen el mediador y el juzgado que va a intervenir (Ley 13.951, art. 7). Hay que ir en persona y con abogado (arts. 15 y 16); faltar sin justificar lleva multa (art. 14).
- El acuerdo lo homologa el juzgado sorteado (Ley 13.951, arts. 19 y 20). Si no se cumple, se ejecuta con una multa que puede llegar al 30% (art. 23).
- Prescripción: la Ley 13.951, art. 40, le da a la mediación el efecto de una intimación y remite al Código Civil anterior. El Código Civil y Comercial la suspende desde la notificación de la audiencia, o desde que se hace, hasta 20 días después del acta (art. 2542). Como no dicen lo mismo, no conviene llegar justo.
- La carta documento suspende la prescripción una sola vez, hasta seis meses (Código Civil y Comercial, art. 2541). Negociar con la aseguradora no la suspende por sí solo.
- A la mediación conviene citar a todos los que se va a demandar: conductor, dueño y aseguradora.
- La demanda lleva el monto, salvo que no se pueda determinar al iniciar (Decreto-Ley 7425/68, art. 330).
- Intereses y actualización: en «Barrios» (causa C. 124.096, 17 de abril de 2024), la Suprema Corte declaró inconstitucional en ese caso la prohibición de indexar del art. 7 de la Ley 23.928. Según la nota oficial, es el juez quien elige cómo actualizar. Hay que pedirlo y fundarlo en la demanda, mostrando cuánto se licúa el crédito, y abrir el fallo antes de citarlo.
- La tasa la paga quien demanda al iniciar (Código Fiscal, art. 338) y se calcula sobre el monto (art. 337). La alícuota la fija la Ley Impositiva del año: hay que confirmarla, no está cargada. Mientras se tramita el beneficio de litigar sin gastos no se paga (Decreto-Ley 7425/68, art. 83).
- Cada rubro va separado, con su prueba y su cuenta. El porcentaje de incapacidad sale de la pericia: no se inventa. El monto se pide «o lo que en más o en menos resulte de la prueba».
- Un hecho en contra se avisa al abogado. En la demanda no se confiesa, ni se afirma lo contrario de lo que contó el cliente.
- Aceptar el pago total de la aseguradora cierra el reclamo. Si volvía del trabajo o iba, puede haber además un reclamo por accidente de trabajo.

## Qué escritos se usan

- Quien reclama: carta documento al conductor, al dueño y a la aseguradora; formulario de mediación; demanda con toda la prueba y citación en garantía; beneficio de litigar sin gastos.
- Quien es reclamado: denuncia a su aseguradora, contestación con toda la prueba y la citación en garantía.

## Dónde buscar

1. JUBA, el buscador de la Suprema Corte de Justicia de la Provincia (https://juba.scba.gov.ar/): primero la Suprema Corte, después la Cámara Civil y Comercial del departamento judicial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla: los que nombra salen de notas y hay que abrirlos antes de citarlos.

## Fuentes

- Decreto-Ley 7425/68, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 13.951, mediación previa: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 13.927, Código de Tránsito: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 24.449, tránsito: el artículo nombrado, en el texto cargado en la app.
- Código Fiscal (Ley 10.397) y Ley 5827, orgánica del Poder Judicial: los artículos nombrados, en el texto cargado en la app.
- Ley 17.418: https://www.argentina.gob.ar/normativa/nacional/ley-17418-39520/actualizacion
- Nota de la Suprema Corte sobre el fallo «Barrios» (17 de abril de 2024): https://www.scba.gov.ar/institucional/nota.asp?id=54323
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'familia',
  'Divorcio y alimentos en la provincia de Buenos Aires',
  array['familia', 'alimento', 'alimentari', 'divorci']::text[],
  array['ley-pba-7425-635', 'ley-pba-7425-636', 'ley-pba-7425-637', 'ley-pba-7425-640', 'ley-pba-7425-641', 'ley-pba-7425-642', 'ley-pba-7425-644', 'ley-pba-7425-645', 'ley-pba-7425-647', 'ley-pba-7425-827', 'ley-pba-7425-828', 'ley-pba-7425-837', 'ley-pba-7425-838', 'ley-pba-7425-842', 'ley-pba-13951-004', 'ley-pba-5827-061', 'ley-pba-10397-337', 'ley-pba-10397-338', 'ley-pba-10397-343', 'ley-nac-13944-001', 'ley-nac-13944-002', 'ley-nac-13944-002-bis', 'ley-nac-13944-003']::text[],
  'Esta guía cubre el divorcio y los alimentos. Violencia, cuidado personal, autorización de viaje y filiación no están: no hay que resolverlos con esta.

## Qué preguntar primero

1. ¿El cliente pide o le piden? ¿Divorcio, alimentos o las dos cosas?
2. Divorcio: ¿cuándo y dónde se casaron, cuál fue el último domicilio juntos y desde cuándo están separados? ¿El otro está de acuerdo?
3. ¿Qué bienes y deudas hay, cuándo se compraron y a nombre de quién? ¿Quién vive en la casa?
4. ¿Alguno quedó en peor situación económica por el matrimonio? ¿Dejó de trabajar o de estudiar?
5. ¿Hay hijos? Edad de cada uno, con quién viven y quién los cuida cada día. Entre 21 y 25 años: ¿estudia y no puede mantenerse?
6. ¿Ya hay una cuota fijada o acordada? ¿Qué se pagó y qué no, mes por mes, y con qué comprobante?
7. ¿De qué trabaja quien tiene que pagar y cuánto gana? ¿Cuánto se gasta por mes en alquiler, comida, escuela, salud y ropa?
8. ¿Hubo una carta documento, una mediación o una denuncia? ¿Qué día se recibió? Define desde cuándo se cobra.
9. ¿Hay violencia? Si la hay, primero la protección.

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 437 a 445: divorcio, propuesta, convenio, uso de la vivienda y compensación económica (arts. 441 y 442). Arts. 658 a 670: alimentos de los hijos.
2. Código Civil y Comercial, arts. 705 a 723: principios y competencia en los procesos de familia. El divorcio es el art. 717.
3. Decreto-Ley 7425/68, arts. 635 a 647: el juicio de alimentos. Arts. 827 a 853: el proceso de familia y su etapa previa.
4. Ley 13.944: delito de incumplimiento de los deberes de asistencia familiar.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Audiencia de alimentos | Dentro de los 10 días de presentada la demanda | Decreto-Ley 7425/68, art. 636 | sin regla: corre para el juez |
| Sentencia de alimentos | 5 días desde que se produjo la prueba de quien reclama | Decreto-Ley 7425/68, art. 641 | sin regla: corre para el juez |
| Pagar los alimentos después de la intimación | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 645 | `pba-fam-alimentos-pago` |
| Contestar un pedido de aumento, rebaja o cese de la cuota | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), arts. 647 y 180 | `pba-fam-incidente-alimentos` |
| Contestar la demanda en un proceso de familia sin trámite especial | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), arts. 838 y 484 | `pba-fam-contestacion` |
| Apelar, sin fundar | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), arts. 852 y 244 | `pba-fam-apelacion` |
| Expresar agravios en la Cámara | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), arts. 838 y 254 | `pba-fam-agravios` |
| Pedir la compensación económica | 6 meses desde la sentencia de divorcio | Código Civil y Comercial, art. 442 | sin regla: son meses |
| Demandar después de intimar, para cobrar desde la intimación | 6 meses | Código Civil y Comercial, arts. 548 y 669 | sin regla: son meses |

## Trampas propias de la Provincia

### Del juzgado

- Interviene el Juzgado de Familia. En los partidos que no están en la lista del art. 61, inciso I, de la Ley 5827 también se puede ir al Juzgado de Paz Letrado, en divorcio y en alimentos.
- No hay mediación de la Ley 13.951 (art. 4 inc. 2). Lo que hay es una etapa previa con el Consejero de Familia (Decreto-Ley 7425/68, arts. 828 a 837). Lo urgente va directo al juez, si el juez lo acepta (art. 828).

### Del divorcio

- Sin propuesta reguladora no se le da trámite (Código Civil y Comercial, art. 438).
- Juzgado: el del último domicilio conyugal o el del demandado, a elección de quien pide; si es de común acuerdo, el de cualquiera de los dos (Código Civil y Comercial, art. 717).
- El Código Procesal no trae un plazo propio para contestar el divorcio del Código Civil y Comercial: rige el que fije el juez en el traslado. No hay que poner uno de otra provincia.
- Lo que no se acuerda no frena el divorcio (Código Civil y Comercial, art. 438).
- Nada se reclama por culpa: no se cuentan infidelidades ni reproches como fundamento.

### De los alimentos

- La etapa previa es optativa para quien pide alimentos (Decreto-Ley 7425/68, art. 828): si hace falta cobrar ya, conviene demandar y pedir provisorios.
- Desde cuándo se cobra: desde la intimación fehaciente, si se demanda dentro de los seis meses. Si no la hubo, desde el inicio de la etapa previa o desde la demanda, lo que fue antes (art. 641).
- Para el monto de los hijos menores de edad, el juez puede tener en cuenta la Canasta de Crianza del INDEC (art. 641): conviene acompañar el último valor y pedir que la cuota se actualice.
- El demandado no puede plantear cualquier defensa: en la audiencia solo acompaña documentos y pide informes que no demoren la sentencia (art. 640). Si falta sin causa, hay una multa a favor de la otra parte y se fija otra audiencia (art. 637).
- Apelar no frena el cobro de la cuota fijada (art. 644). Lo acumulado durante el juicio se paga en una cuota suplementaria aparte (art. 642).
- Si no paga dentro de los cinco días de intimado, hay embargo, venta de bienes e inscripción en el Registro de Deudores Alimentarios Morosos (art. 645).
- El aumento rige desde el pedido o desde la etapa previa, lo que fue primero, y las costas son del demandado. La rebaja rige desde la sentencia (art. 647).
- Interés: la tasa más alta que cobran los bancos a sus clientes, según las reglas del Banco Central, más lo que el juez agregue (Código Civil y Comercial, art. 552).

### De las dos cosas

- No pagan tasa las cuestiones de familia que no son patrimoniales, como el divorcio, ni los alimentos de monto bajo (Código Fiscal, art. 343). Los demás alimentos pagan al final y sobre dos cuotas (arts. 337 y 338). La liquidación de los bienes sí paga. Los topes y la alícuota hay que confirmarlos.

## Qué escritos se usan

- Divorcio: petición conjunta con convenio regulador, petición unilateral con propuesta, contestación con otra propuesta.
- Alimentos: intimación por carta documento, solicitud de etapa previa, demanda con pedido de provisorios, ejecución, inscripción en el registro de deudores, incidente de aumento.
- Aparte: liquidación de la comunidad de bienes, compensación económica, uso de la vivienda, si no se acordaron.

## Dónde buscar

1. JUBA, el buscador de la Suprema Corte de Justicia de la Provincia (https://juba.scba.gov.ar/): primero la Suprema Corte, después la Cámara Civil y Comercial del departamento judicial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla: los que nombra salen de notas y hay que abrirlos antes de citarlos.

## Fuentes

- Decreto-Ley 7425/68, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 13.951, mediación previa: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Código Fiscal (Ley 10.397) y Ley 5827, orgánica del Poder Judicial: los artículos nombrados, en el texto cargado en la app.
- Ley nacional 13.944: https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'laboral',
  'Despido y registración en el empleo privado en la provincia de Buenos Aires',
  array['laboral', 'despido', 'contrato de trabajo', 'derecho del trabajo']::text[],
  array['ley-pba-15057-003', 'ley-pba-15057-011', 'ley-pba-15057-018', 'ley-pba-15057-025', 'ley-pba-15057-028', 'ley-pba-15057-031', 'ley-pba-15057-032', 'ley-pba-15057-033', 'ley-pba-15057-034', 'ley-pba-15057-036', 'ley-pba-15057-038', 'ley-pba-15057-044', 'ley-pba-15057-052', 'ley-pba-15057-059', 'ley-pba-15057-060', 'ley-pba-15057-066', 'ley-pba-15057-067', 'ley-pba-15057-070', 'ley-pba-15057-082', 'ley-pba-15057-089', 'ley-pba-7425-279']::text[],
  'Esta parte se suma a la nacional: la causa del despido, las indemnizaciones, los telegramas y la reforma laboral son iguales en todo el país.

## Qué preguntar primero

- ¿En qué partido se trabajó, dónde se firmó el contrato y dónde tiene domicilio el empleador?
- ¿Hay salarios impagos? ¿Se intimó por telegrama o carta documento, y qué día se recibió?

## Qué normas mirar primero

- El juicio: Ley provincial 15.057. La demanda es el art. 31 y el traslado, el art. 33. Hoy la aplican los Tribunales del Trabajo, en instancia única.
- Vía rápida: Ley provincial 15.057, art. 66, para preparar la vía ejecutiva por salarios y rubros no remunerativos vencidos.

## Qué plazos corren

Del juicio en la Provincia, en días hábiles judiciales:

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Corregir la demanda si el tribunal lo pide | 5 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 32 | `pba-lab-subsanar` |
| Contestar la demanda, con las excepciones y la prueba | 10 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 33 | `pba-lab-contestacion` |
| Contestar el traslado de la contestación y ampliar la prueba | 5 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 34 | `pba-lab-traslado-responde` |
| Contestar la reconvención | 10 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 34 | `pba-lab-contestacion-reconvencion` |
| Audiencia preliminar | Dentro de los 20 días | Ley 15.057, art. 38 | sin regla: corre para el tribunal |
| Observar la pericia | 5 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 44 | `pba-lab-pericia` |
| Contestar el traslado de un hecho nuevo | 5 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 52 | `pba-lab-hechos-nuevos` |
| Observar la liquidación | 5 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 59 | `pba-lab-liquidacion` |
| Reposición contra una providencia | 3 días | Procedimiento laboral Buenos Aires (Ley 15.057), art. 70 | `pba-lab-reposicion` |
| Recurso de inaplicabilidad de ley contra la sentencia | 10 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 279, aplicable por el art. 89 de la Ley 15.057 | `pba-lab-inaplicabilidad` |

## Trampas propias de la Provincia

### Del juicio en la provincia de Buenos Aires

- **No hay apelación.** La Ley 15.057 prevé Cámaras del Trabajo, pero al 14 de diciembre de 2026 no estaban constituidas. Mientras tanto, la Resolución 1840/24 de la Suprema Corte deja sin aplicar los artículos de la apelación, y donde la ley dice «Juzgado» se lee «Tribunal del Trabajo». Confirmarlo el día de la presentación.
- Por eso toda la prueba y todos los argumentos van en la demanda o en la contestación. Después de la sentencia quedan solo los recursos extraordinarios ante la Suprema Corte. El de inaplicabilidad pide más de 500 jus por cada trabajador, salvo que el fallo contradiga la doctrina de la Corte (Ley 15.057, art. 82).
- El trabajador elige dónde demandar: el domicilio del demandado, el lugar de trabajo o el de celebración del contrato. El empleador solo puede demandar en el domicilio del trabajador (art. 3).
- Conciliación previa: la demanda pide la constancia «en caso de corresponder» (art. 31). No se encontró una conciliación provincial que hoy sea obligatoria en todos los casos: el abogado confirma con el tribunal. La mediación de la Ley 13.951 no se aplica (art. 4 inc. 11).
- La demanda lleva la liquidación de cada rubro (art. 31).
- Salarios impagos: si el empleador fue intimado de modo fehaciente y no paga, la sentencia suma un 30% sobre esos montos (art. 67). Conviene pedirlo y acompañar la intimación. Quien contesta puede evitarlo si paga al contestar.
- El trabajador litiga gratis (art. 25) y puede dar una carta poder con la firma autenticada (art. 28).
- El juicio puede caducar a los seis meses sin impulso, previa intimación de cinco días (art. 11).
- Interés: el art. 55 de la Ley 27.802. La Suprema Corte rechazó su inconstitucionalidad en «Fernández c/ Ozuna» (causa L. 130.895, 21 de octubre de 2026). El dato sale de una nota: el fallo no se leyó.

## Qué escritos se usan

- Trabajador, en la Provincia: demanda ante el Tribunal del Trabajo, con liquidación y toda la prueba; preparación de la vía ejecutiva por salarios; cautelar; recurso extraordinario.
- Empleador, en la Provincia: contestación de demanda con las excepciones y toda la prueba; pago de lo que reconoce; recurso extraordinario.

## Dónde buscar

- En la Provincia, primero: JUBA, el buscador de la Suprema Corte (https://juba.scba.gov.ar/): la Suprema Corte y después los Tribunales del Trabajo del departamento judicial.

## Fuentes

- Ley 15.057, procedimiento laboral: https://www.argentina.gob.ar/normativa/provincial/ley-15057-123456789-0abc-defg-750-5100bvorpyel/actualizacion
- Estado de las Cámaras del Trabajo, Colegio de Abogados de la Provincia (14 de diciembre de 2026): https://colproba.org.ar/l/2026/12/21/opinion-institucional-consejo-superior-14-de-diciembre-de-2026/
- Nota sobre el fallo «Fernández»: https://estudiovilaplana.com.ar/2026/10/21/actualizacion-creditos-laborales-scba-articulo-55-ley-27802/',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (
  'pba',
  'sucesion',
  'Sucesiones en la provincia de Buenos Aires',
  array['sucesi', 'sucesori']::text[],
  array['ley-pba-7425-724', 'ley-pba-7425-725', 'ley-pba-7425-732', 'ley-pba-7425-733', 'ley-pba-7425-734', 'ley-pba-7425-735', 'ley-pba-7425-761', 'ley-pba-13951-004', 'ley-pba-5827-050', 'ley-pba-5827-061', 'ley-pba-10397-337', 'ley-pba-10397-338']::text[],
  'Esta guía cubre la sucesión sin testamento y el comienzo de la que lo tiene. Las peleas entre herederos (colación, reducción, indignidad) no están.

## Qué preguntar primero

1. ¿Cuándo y dónde murió? ¿Cuál fue su último domicilio?
2. ¿Hay testamento, o se sabe de alguno?
3. ¿Estaba casado o en pareja? ¿Desde cuándo?
4. ¿Qué hijos tuvo, de todas sus parejas? ¿Alguno murió antes? ¿Dejó hijos? ¿De qué edad?
5. ¿Qué bienes hay, a nombre de quién y cuándo se compraron?
6. ¿Qué deudas dejó? ¿Hay algún juicio o intimación?
7. ¿Están todos de acuerdo? ¿Quién vive en la casa?
8. ¿Alguien empezó un trámite, vendió o sacó algo?

## Qué normas mirar primero

1. Código Civil y Comercial, arts. 2424 a 2433: quiénes heredan y en qué parte. Los hijos de un hijo fallecido lo representan y heredan por estirpe (arts. 2427 a 2429).
2. Código Civil y Comercial, art. 2433: el cónyuge que concurre con descendientes no hereda sobre la mitad de los gananciales del que murió; su propia mitad ya es suya. En los bienes propios lleva la parte de un hijo.
3. Código Civil y Comercial, arts. 2336, 2337 y 2340: juez del último domicilio, investidura de pleno derecho y declaratoria para transferir lo registrable.
4. Código Civil y Comercial, art. 2383: derecho de habitación del cónyuge, si la casa fue el último hogar y no estaba en condominio con otros.
5. Decreto-Ley 7425/68, arts. 724 a 761: cómo se inicia y sigue el trámite.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Que se presenten los que se crean con derecho | 30 días corridos | Decreto-Ley 7425/68, art. 734 | sin regla: lo ordena el juez |
| Publicar los edictos | 3 días en el Boletín Judicial y en otro diario, según el Código Procesal; 1 día en el Boletín Oficial, según el Código Civil y Comercial | Decreto-Ley 7425/68, art. 734, y Código Civil y Comercial, art. 2340 | sin regla: lo ordena el juez |
| Pagar la tasa de justicia | Al pedir la inscripción de la declaratoria, del testamento o de la partición | Código Fiscal, art. 338 | sin regla |
| Apelar, sin fundar | 5 días | CPCC Buenos Aires (Decreto-Ley 7425/68), art. 244 | `pba-apelacion` |

## Trampas propias de la Provincia

- Juez: el Civil y Comercial del último domicilio (Código Civil y Comercial, art. 2336). En los partidos que no están en la lista del art. 61, inciso I, de la Ley 5827 también entiende el Juzgado de Paz Letrado. Si vivía en la Ciudad de Buenos Aires, la sucesión va allá aunque los bienes estén en la Provincia.
- No es una demanda contra alguien. El escrito inicial pide la apertura, la citación de los herederos, los edictos y la declaratoria: no lleva demandado, condena ni pedido de costas contra la familia.
- Con quien se presenta: partida de defunción, prueba de su vínculo, y el nombre y domicilio de todos los herederos conocidos (Decreto-Ley 7425/68, art. 724). Si el cliente dice «somos dos», hay que revisar quiénes son por ley.
- Siempre se pide informe al Registro de Testamentos del Colegio de Escribanos de la Provincia (art. 724). Conviene pedir el oficio en el escrito inicial.
- Edictos: los dos códigos no dicen lo mismo. El Procesal pide tres días y otro diario, salvo en los patrimonios chicos, y el Civil y Comercial, que es posterior, un día en el Boletín Oficial (art. 2340). El juzgado dice cuál aplica: no publicar antes de leer el auto de apertura.
- A los herederos con domicilio conocido en el país se los notifica además por cédula, oficio o exhorto (Decreto-Ley 7425/68, art. 734).
- Después de la declaratoria hay una audiencia para designar administrador, inventariador y tasador (art. 732).
- Para ahorrar tiempo: si todos los herederos son capaces y están de acuerdo, lo que sigue a la declaratoria puede ir extrajudicialmente, a cargo del abogado (art. 733), y la partición puede ser privada (art. 761).
- Con un heredero menor de edad la partición es judicial (Código Civil y Comercial, art. 2371) e interviene el Ministerio Público (art. 103).
- No se vende ni se transfiere un bien registrable sin declaratoria. Si hay un menor, la venta necesita además la autorización del juez.
- No lleva mediación previa (Ley 13.951, art. 4 inc. 8).
- La tasa se calcula sobre el activo, sin la parte ganancial del cónyuge que sobrevive (Código Fiscal, art. 337), y no se paga al iniciar. La alícuota la fija la Ley Impositiva del año: hay que confirmarla.
- El saldo del banco y las deudas se piden por oficio dentro de la sucesión. No se inventan valores.
- El abogado puede representar a varios herederos si no hay intereses opuestos: con una viuda o un menor que pueda perder algo, hay que avisarlo.

## Qué escritos se usan

- Inicio de la sucesión, que en la app es «Demanda». Es lo principal: si nadie la inició, es el escrito que conviene preparar.
- Dentro del trámite: constancia de los edictos, oficios al Registro de Testamentos, a bancos y a registros, pedido de declaratoria, propuesta de administrador, partición de común acuerdo, autorización para vender, inscripción.
- Aparte: una nota a un heredero para que no venda ni retire bienes. Es un aviso, no reemplaza al inicio.

## Dónde buscar

1. JUBA, el buscador de la Suprema Corte de Justicia de la Provincia (https://juba.scba.gov.ar/): primero la Suprema Corte, después la Cámara Civil y Comercial del departamento judicial.
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)».

Buscar siempre también lo que juega en contra. Esta guía se armó con las normas y no se leyó ningún fallo completo para hacerla: los que nombra salen de notas y hay que abrirlos antes de citarlos.

## Fuentes

- Decreto-Ley 7425/68, Código Procesal Civil y Comercial de la Provincia: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Ley 13.951, mediación previa: en el texto actualizado cargado en la app (cotejar en https://normas.gba.gob.ar/).
- Código Fiscal (Ley 10.397) y Ley 5827, orgánica del Poder Judicial: los artículos nombrados, en el texto cargado en la app.
- Código Civil y Comercial (Ley 26.994): los artículos nombrados, en el texto cargado en la app.',
  'vigente'
) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

commit;
