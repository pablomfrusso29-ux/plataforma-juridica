---
materia: administrativo
titulo: Reclamos y recursos administrativos en Tierra del Fuego
estado: vigente
alias: administrativ, empleo publico, licitacion, contratacion publica, defensa del consumidor
articulos: cp-tdf 16, 48, 157; ley-tdf-141 1, 49, 50, 52, 53, 54, 59, 60, 61, 65, 99, 102, 103, 106, 107, 109, 110, 113, 114, 127, 129, 130, 131, 132, 133, 134, 135, 138, 140, 141, 142, 143, 148, 149, 151, 152, 161; ley-tdf-962 12, 27, 28, 38, 40, 41, 45, 50; ley-nac-24240 11, 12, 13, 14, 15, 17; ley-tdf-133 1, 3, 7, 8, 9, 13, 16, 19, 20, 21, 24, 61, 82, 83; cct-tdf-general 1, 2, 5, 19, 20, 24, 28, 66.2, 66.23.2.1, 71, 72; ley-nac-22140 16, 30, 32, 33, 34, 36, 38, 39, 42; dto-nac-1797-80 32, 35, 38, 42
---

## Qué preguntar primero

1. ¿El cliente es el particular o la administración?
2. ¿Qué organismo firmó, y qué cargo tenía quien firmó? Define qué recurso va y quién lo resuelve.
3. ¿Hay un acto escrito, un silencio, un hecho o un acto general? Cada uno abre una vía distinta.
4. ¿Qué día se notificó y por qué medio? ¿La notificación traía el texto completo y decía qué recursos había y en qué plazo?
5. ¿Se presentó algo? ¿Cuándo, dónde y con qué cargo de recepción?
6. ¿El acto ya se está ejecutando? ¿Qué daño causa mientras tanto?
7. ¿Hay un régimen especial: empleo público, contrataciones, previsional, tributario o municipal?
8. Si es empleo público: ¿es de planta permanente, y desde cuándo? ¿Trabaja en la Administración Central o en un ente autárquico? ¿Hubo sumario? Si le imputan abandono, ¿lo intimaron por telegrama a volver?

## Qué normas mirar primero

1. Constitución provincial: art. 16 inc. 12 (estabilidad), art. 48 (mora) y art. 157 inc. 4 (competencia del Superior Tribunal).
2. Ley provincial 141, de procedimiento administrativo.
3. Ley provincial 133, Código Contencioso Administrativo.
4. El régimen especial. Si existe, va primero y la Ley 141 lo completa (art. 1).
   - Empleo público en la Administración Central: convenio colectivo general, homologado por la Resolución M.T. y E. 425/22. Quedan afuera los entes autárquicos, la policía, el Servicio Penitenciario y la docencia (arts. 1 y 2).
   - De forma supletoria, en beneficio del trabajador o para lo que el convenio no previó (art. 72): Ley nacional 22.140 y su Decreto 1797/80. Están derogados para la Nación, pero siguen en el compendio provincial de normas de personal.
   - Multas y otras sanciones provinciales de Defensa del Consumidor: Ley provincial 962. Fija el procedimiento, el recurso y las multas. La Ley 141 la completa (art. 50). El art. 45 de la Ley nacional 24.240 trae otro recurso y otro plazo, que son los de la autoridad nacional, y deja que cada provincia dicte los suyos. La infracción de fondo sí sale de la Ley 24.240: si es por la garantía de un producto, arts. 11 a 17.
5. Recién después, el Código Civil y Comercial y los dictámenes nacionales, que orientan pero no obligan en la Provincia.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Recurso de reconsideración | 10 días | Ley 141, art. 127 | `adm-reconsideracion` |
| Recurso jerárquico | 15 días | Ley 141, art. 134 | `adm-jerarquico` |
| Recurso de alzada, contra entes autárquicos o descentralizados | 15 días | Ley 141, arts. 134 y 140 | `adm-alzada` |
| Recurso, si la notificación no indicó los recursos | 90 días | Ley 141, art. 54 | `adm-recurso-sin-indicacion` |
| Apelar una sanción provincial de Defensa del Consumidor | 5 días | Ley 962, arts. 12 inc. c) y 38 | `adm-apelacion-consumo` |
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
- Ley 24.240, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm
- Constitución de la Provincia: https://www.tierradelfuego.gob.ar/wp-content/uploads/2025/06/const_tdf.pdf
- Convenio colectivo general de la Administración Pública Provincial: https://secretariageneral.tierradelfuego.gob.ar/wp-content/uploads/2023/07/CCTG-ADMINISTRACION-PUBLICA-PROVINCIAL.pdf
- Ley 22.140, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/16169/texact.htm
- Decreto 1797/80, texto actualizado: https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/19201/texact.htm
