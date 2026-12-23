-- Generado por scripts/guias-a-sql.py desde supabase/datos/guias: no editar a mano.

begin;

insert into public.guias_materia (materia, titulo, alias, articulos, contenido, estado) values (
  'administrativo',
  'Reclamos y recursos administrativos en Tierra del Fuego',
  array['administrativ', 'empleo publico', 'licitacion', 'contratacion publica']::text[],
  array['cp-tdf-016', 'cp-tdf-048', 'cp-tdf-157', 'ley-tdf-141-001', 'ley-tdf-141-049', 'ley-tdf-141-050', 'ley-tdf-141-052', 'ley-tdf-141-053', 'ley-tdf-141-054', 'ley-tdf-141-059', 'ley-tdf-141-060', 'ley-tdf-141-061', 'ley-tdf-141-065', 'ley-tdf-141-099', 'ley-tdf-141-102', 'ley-tdf-141-103', 'ley-tdf-141-106', 'ley-tdf-141-107', 'ley-tdf-141-109', 'ley-tdf-141-110', 'ley-tdf-141-113', 'ley-tdf-141-114', 'ley-tdf-141-127', 'ley-tdf-141-129', 'ley-tdf-141-130', 'ley-tdf-141-131', 'ley-tdf-141-132', 'ley-tdf-141-133', 'ley-tdf-141-134', 'ley-tdf-141-135', 'ley-tdf-141-138', 'ley-tdf-141-140', 'ley-tdf-141-141', 'ley-tdf-141-142', 'ley-tdf-141-143', 'ley-tdf-141-148', 'ley-tdf-141-149', 'ley-tdf-141-151', 'ley-tdf-141-152', 'ley-tdf-141-161', 'ley-tdf-133-001', 'ley-tdf-133-003', 'ley-tdf-133-007', 'ley-tdf-133-008', 'ley-tdf-133-009', 'ley-tdf-133-013', 'ley-tdf-133-016', 'ley-tdf-133-019', 'ley-tdf-133-020', 'ley-tdf-133-021', 'ley-tdf-133-024', 'ley-tdf-133-061', 'ley-tdf-133-082', 'ley-tdf-133-083']::text[],
  '## Qué preguntar primero

1. ¿El cliente es el particular o la administración?
2. ¿Qué organismo firmó, y qué cargo tenía quien firmó? Define qué recurso va y quién lo resuelve.
3. ¿Hay un acto escrito, un silencio, un hecho o un acto general? Cada uno abre una vía distinta.
4. ¿Qué día se notificó y por qué medio? ¿La notificación traía el texto completo y decía qué recursos había y en qué plazo?
5. ¿Se presentó algo? ¿Cuándo, dónde y con qué cargo de recepción?
6. ¿El acto ya se está ejecutando? ¿Qué daño causa mientras tanto?
7. ¿Hay un régimen especial: empleo público, contrataciones, previsional, tributario o municipal?

## Qué normas mirar primero

1. Constitución provincial: art. 16 inc. 12 (estabilidad), art. 48 (mora) y art. 157 inc. 4 (competencia del Superior Tribunal).
2. Ley provincial 141, de procedimiento administrativo.
3. Ley provincial 133, Código Contencioso Administrativo.
4. El régimen especial. Si existe, va primero y la Ley 141 lo completa (art. 1).
5. Recién después, el Código Civil y Comercial y los dictámenes nacionales, que orientan pero no obligan en la Provincia.

## Qué plazos corren

| Situación | Plazo | Norma | Regla del motor |
| --- | --- | --- | --- |
| Recurso de reconsideración | 10 días | Ley 141, art. 127 | `adm-reconsideracion` |
| Recurso jerárquico | 15 días | Ley 141, art. 134 | `adm-jerarquico` |
| Recurso de alzada, contra entes autárquicos o descentralizados | 15 días | Ley 141, arts. 134 y 140 | `adm-alzada` |
| Recurso, si la notificación no indicó los recursos | 90 días | Ley 141, art. 54 | `adm-recurso-sin-indicacion` |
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

Los plazos de la Ley 141 son en días hábiles administrativos (art. 59). Pedir vista los suspende (art. 50). Un recurso mal calificado, o presentado por error excusable ante un órgano equivocado, igual los interrumpe (art. 65).

Si la notificación omitió decir que el acto agotaba la vía administrativa, el plazo para demandar empieza recién cuando terminan los 90 días del art. 54 de la Ley 141.

Si el plazo lo fija un pliego o un régimen especial, manda ese: hay que pedir el documento y no suponerlo.

## Trampas propias de la Provincia

- Pronto despacho o amparo por mora: si se presenta el pronto despacho, no se puede ir al amparo hasta que pasen los 15 días (Ley 141, art. 103).
- Los recursos no suspenden el acto, salvo norma expresa (Ley 141, art. 106). Hay que pedir la suspensión aparte (art. 107).
- Cesantías: el juez no puede suspenderlas mientras dura el juicio (Ley 133, art. 21 inc. b).
- Empleo público: se demanda ante el Juzgado del Trabajo, no ante el Superior Tribunal (Ley 133, art. 3).
- La demanda tiene que apoyarse en los mismos hechos que se plantearon en sede administrativa (Ley 133, art. 13).
- La reconsideración contra un acto definitivo lleva implícito el jerárquico o la alzada (Ley 141, art. 130).

## Qué escritos se usan

- Particular: pedido de vista, reconsideración, jerárquico, alzada, reclamo, pronto despacho, amparo por mora y demanda.
- Administración: dictamen jurídico, proyecto de resolución, nueva notificación, declaración de lesividad y demanda de lesividad.

## Dónde buscar

1. Juris, del Poder Judicial de Tierra del Fuego (https://juris.justierradelfuego.gov.ar/): primero el Superior Tribunal, después las Cámaras. Campo «Voces».
2. Corte Suprema (https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html): campo «Tema (Voces)», desde 2012. El texto completo está desde 1994.
3. Procuración del Tesoro (https://busquedadictamenes.ptn.gob.ar/): orienta, y a menudo aplica una ley nacional distinta de la provincial.

Buscar siempre también lo que juega en contra, y citar con página y enlace al documento.

## Fuentes

- Leyes 141 y 133, edición digital de la Legislatura: https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/Ley%20141-133-110-162.pdf
- Constitución de la Provincia: https://www.tierradelfuego.gob.ar/wp-content/uploads/2025/06/const_tdf.pdf',
  'vigente'
) on conflict (materia) do update set titulo = excluded.titulo, alias = excluded.alias,
  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();

commit;
