/**
 * Regímenes procesales fuera de Tierra del Fuego: cómo se computa y qué plazos
 * tiene cada código. Los de Tierra del Fuego siguen en `reglas.ts`.
 *
 * Cada plazo se leyó entre el 23 y el 27/12/2026 en el texto actualizado de
 * InfoLEG (Nación), de SAIJ, en argentina.gob.ar (provincias), o de la Juristeca
 * del Consejo de la Magistratura (Ciudad, texto consolidado por Ley 6764). Lo que el código no fija en días
 * no se carga. Alcance: proceso civil y comercial, y en la
 * Ciudad el contencioso y el de consumo. No están cargados los fueros
 * laboral, de familia ni contencioso de las provincias.
 */

import type { Fuente } from './calendario';
import type { JurisdiccionConPlazos } from './jurisdicciones';
import { COMPUTO, NOMBRE_FUERO, reglasDelFuero, TIPO_DIAS_FUERO, type Fuero, type Regla, type ReglaComputo, type TipoDias } from './reglas';

export type ReglaRegimen = Omit<Regla, 'fuero'>;

export type Regimen = ReglaComputo & {
  id: string;
  jurisdiccion: JurisdiccionConPlazos;
  nombre: string;
  tipoDias: TipoDias;
  /** Lo que el cálculo no puede resolver solo y hay que controlar siempre. */
  avisos: string[];
  reglas: ReglaRegimen[];
};

/** [id, título, días, desde qué acto corre, artículo, nota] */
type Fila = [string, string, number, string, string, string?];

const T = 'la notificación del traslado';
const R = 'la notificación de la resolución';
const S = 'la notificación de la sentencia';
const D = 'la notificación de la demanda';

function armar(prefijo: string, cita: (articulo: string) => Fuente, filas: Fila[]): ReglaRegimen[] {
  return filas.map(([id, titulo, dias, desde, articulo, nota]) => ({
    id: `${prefijo}-${id}`,
    titulo,
    dias,
    tipoDias: 'habiles_judiciales',
    desde,
    fuente: cita(articulo),
    nota,
  }));
}

const SAIJ = 'https://www.argentina.gob.ar/normativa/provincial';
const cpccn = (a: string): Fuente => ({
  norma: `CPCCN (Ley 17.454), ${a}`,
  url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/16547/texact.htm',
  oficial: true,
});
const pba = (a: string): Fuente => ({
  norma: `CPCC Buenos Aires (Decreto-Ley 7425/68), ${a}`,
  url: `${SAIJ}/ley-7425-123456789-0abc-defg-524-7000bvorpyel/actualizacion`,
  oficial: true,
});
const cba = (a: string): Fuente => ({
  norma: `CPCC Córdoba (Ley 8465), ${a}`,
  url: `${SAIJ}/ley-8465-123456789-0abc-defg-564-8000ovorpyel/actualizacion`,
  oficial: true,
});
const mza = (a: string): Fuente => ({
  norma: `CPCCT Mendoza (Ley 9001), ${a}`,
  url: `${SAIJ}/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion`,
  oficial: true,
});

const ASUETOS = 'No están cargados los asuetos ni las suspensiones de plazos por juzgado, ciudad o departamento judicial.';

const NACION: Regimen = {
  id: 'nac-civil',
  jurisdiccion: 'nacion',
  nombre: 'Civil y comercial nacional y federal (CPCCN)',
  tipoDias: 'habiles_judiciales',
  computo: cpccn('art. 156'),
  gracia: { ...cpccn('art. 124'), detalle: 'dentro de las dos primeras horas del despacho' },
  avisos: [
    'Si la notificación fue electrónica, poné el día en que la cédula quedó disponible en la cuenta de destino (Acordada CSJN 31/2011). Si fue por ministerio de la ley, el martes o viernes que corresponda (CPCCN, art. 133).',
    'La ampliación por distancia (CPCCN, art. 158) no está sumada: es de un día cada 200 km, o fracción no menor a 100.',
    ASUETOS,
  ],
  reglas: armar('nac', cpccn, [
    ['contestacion-ordinario', 'Contestar demanda, juicio ordinario', 15, D, 'art. 338', 'En el mismo escrito se oponen las excepciones previas (art. 346).'],
    ['contestacion-estado', 'Contestar demanda si el demandado es la Nación, una provincia o un municipio', 60, D, 'art. 338'],
    ['contestacion-sumarisimo', 'Contestar demanda, sumarísimo', 5, D, 'art. 498 inc. 3', 'No admite excepciones previas ni reconvención. El desalojo tramita por esta vía desde el 15/12/2026 (art. 679, texto de la Ley 27.831): en los juicios anteriores controlá qué trámite fijó el juzgado.'],
    ['traslado-excepciones', 'Contestar las excepciones previas', 5, T, 'arts. 350 y 150', 'El art. 350 no fija días: rige el plazo general del art. 150.'],
    ['contestacion-reconvencion', 'Contestar la reconvención', 15, T, 'art. 358'],
    ['traslado-documentos', 'Contestar el traslado de documentos', 5, T, 'art. 358'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado', 5, T, 'art. 150'],
    ['incidente', 'Contestar un incidente', 5, T, 'art. 180'],
    ['pericia', 'Pedir explicaciones o impugnar la pericia', 5, 'la notificación del traslado del dictamen', 'arts. 473 y 150', 'El art. 473 no fija los días del traslado: rige el plazo general del art. 150.'],
    ['alegato', 'Alegato', 6, 'la notificación de la providencia que ordena alegar', 'art. 482', 'El plazo es común: controlá desde qué última notificación corre.'],
    ['aclaratoria', 'Aclaratoria', 3, R, 'art. 166 inc. 2', 'No suspende el plazo para apelar.'],
    ['reposicion', 'Recurso de reposición', 3, R, 'art. 239', 'Si la providencia se dictó en una audiencia, se plantea ahí mismo.'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición', 3, T, 'art. 240'],
    ['apelacion', 'Recurso de apelación', 5, R, 'art. 244', 'Se interpone sin fundar. Controlá el monto mínimo para apelar (art. 242), que la Corte actualiza.'],
    ['apelacion-sumarisimo', 'Apelación en el sumarísimo', 3, R, 'art. 498 inc. 3'],
    ['plazo-sumarisimo', 'Otros plazos del sumarísimo', 3, 'la notificación', 'art. 498 inc. 3', 'Salvo contestar la demanda, fundar la apelación y contestar el memorial, que son de 5 días.'],
    ['memorial', 'Memorial, apelación concedida en relación', 5, 'la notificación de la providencia que concede el recurso', 'art. 246'],
    ['contestar-memorial', 'Contestar el memorial', 5, T, 'art. 246'],
    ['agravios', 'Expresar agravios, juicio ordinario', 10, 'la notificación de la providencia de Cámara', 'art. 259'],
    ['contestar-agravios', 'Contestar agravios, juicio ordinario', 10, T, 'art. 265'],
    ['prueba-camara', 'Replantear prueba, fundar recursos diferidos o alegar hechos nuevos en Cámara', 5, 'la notificación de la providencia de Cámara', 'art. 260'],
    ['queja', 'Queja por apelación denegada', 5, 'la notificación de la denegatoria', 'art. 282'],
    ['extraordinario', 'Recurso extraordinario federal', 10, S, 'art. 257'],
    ['contestar-extraordinario', 'Contestar el recurso extraordinario federal', 10, T, 'art. 257'],
    ['queja-csjn', 'Queja ante la Corte Suprema', 5, 'la notificación de la denegatoria', 'arts. 285 y 282', 'Sumá la ampliación por distancia si corresponde.'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto', 'art. 170'],
    ['liquidacion', 'Observar la liquidación', 5, T, 'art. 503'],
    ['ejecucion-sentencia', 'Excepciones en la ejecución de sentencia', 5, 'la notificación de la citación de venta', 'art. 505'],
    ['ejecutivo-excepciones', 'Excepciones en el juicio ejecutivo', 5, 'la intimación de pago', 'art. 542'],
    ['ejecutivo-traslado', 'Contestar las excepciones del ejecutivo', 5, T, 'art. 547'],
  ]),
};

const PBA: Regimen = {
  id: 'pba-civil',
  jurisdiccion: 'pba',
  nombre: 'Civil y comercial (Decreto-Ley 7425/68)',
  tipoDias: 'habiles_judiciales',
  computo: pba('art. 156'),
  gracia: { ...pba('art. 124'), detalle: 'dentro de las cuatro primeras horas del despacho' },
  avisos: [
    'Si la notificación fue electrónica, no uses el día en que la recibiste: se tiene por cumplida el martes o viernes inmediato posterior a que quedó disponible, o el siguiente hábil si alguno es inhábil. Las urgentes, cuando quedan disponibles (Acuerdo SCBA 4013, Anexo I, art. 13).',
    'La ampliación por distancia (art. 158) no está sumada: es de un día cada 200 km, o fracción no menor a 100.',
    ASUETOS,
  ],
  reglas: armar('pba', pba, [
    ['contestacion-ordinario', 'Contestar demanda, juicio ordinario', 15, D, 'art. 337', 'Las excepciones previas vencen antes: dentro de los primeros 10 días (art. 344).'],
    ['excepciones-ordinario', 'Oponer excepciones previas, juicio ordinario', 10, D, 'art. 344', 'No suspende el plazo de 15 días para contestar la demanda. Si el demandado vive fuera de la sede del juzgado, el plazo es el que tenga para contestar menos 5 días.'],
    ['contestacion-sumario', 'Contestar demanda, juicio sumario', 10, D, 'art. 484', 'En el mismo escrito van las excepciones previas (art. 486) y toda la prueba.'],
    ['ampliar-prueba-sumario', 'Ampliar la prueba por hechos nuevos del demandado, sumario', 5, 'la notificación de la providencia que tiene por contestada la demanda', 'art. 484'],
    ['contestacion-sumarisimo', 'Contestar demanda, sumarísimo', 5, D, 'art. 496 inc. 2'],
    ['plazo-sumarisimo', 'Otros plazos del sumarísimo', 2, 'la notificación', 'art. 496 inc. 2'],
    ['traslado-excepciones', 'Contestar las excepciones previas', 5, T, 'arts. 348 y 150', 'El art. 348 no fija días: rige el plazo general del art. 150.'],
    ['contestacion-reconvencion', 'Contestar la reconvención, juicio ordinario', 15, T, 'art. 356'],
    ['traslado-documentos', 'Contestar el traslado de documentos', 5, T, 'art. 356'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado', 5, T, 'art. 150'],
    ['incidente', 'Contestar un incidente', 5, T, 'art. 180'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto', 'art. 170'],
    ['ofrecer-prueba', 'Ofrecer la prueba, juicio ordinario', 10, 'la notificación de la apertura a prueba', 'art. 365'],
    ['pericia', 'Pedir explicaciones o impugnar la pericia', 5, 'la notificación del traslado del dictamen', 'arts. 473 y 150', 'El art. 473 no fija los días del traslado: rige el plazo general del art. 150.'],
    ['alegato', 'Alegato', 6, 'la notificación de la providencia que ordena alegar', 'art. 480', 'Se entrega el expediente a cada letrado por su orden: controlá cómo lo fijó el juzgado.'],
    ['aclaratoria', 'Aclaratoria en primera instancia', 3, R, 'art. 166 inc. 2', 'No suspende el plazo para apelar.'],
    ['aclaratoria-camara', 'Aclaratoria en Cámara', 5, S, 'art. 267'],
    ['reposicion', 'Recurso de reposición', 3, R, 'art. 239', 'Si la providencia se dictó en una audiencia, se plantea ahí mismo.'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición', 3, T, 'art. 240'],
    ['apelacion', 'Recurso de apelación', 5, R, 'art. 244'],
    ['memorial', 'Memorial, apelación concedida en relación', 5, 'la notificación de la providencia que concede el recurso', 'art. 246'],
    ['contestar-memorial', 'Contestar el memorial', 5, T, 'art. 246'],
    ['agravios-ordinario', 'Expresar agravios, juicio ordinario', 10, 'la notificación de la providencia de Cámara', 'art. 254'],
    ['agravios-sumario', 'Expresar agravios, juicio sumario', 5, 'la notificación de la providencia de Cámara', 'art. 254'],
    ['contestar-agravios-ordinario', 'Contestar agravios, juicio ordinario', 10, T, 'art. 260'],
    ['contestar-agravios-sumario', 'Contestar agravios, juicio sumario', 5, T, 'art. 260'],
    ['queja', 'Queja por apelación denegada', 5, 'la notificación de la denegatoria', 'art. 275'],
    ['inaplicabilidad', 'Recurso de inaplicabilidad de ley o doctrina legal', 10, S, 'art. 279', 'Controlá el monto mínimo del art. 278 y el depósito previo del art. 280.'],
    ['nulidad-extraordinaria', 'Recurso extraordinario de nulidad', 10, S, 'arts. 297 y 279'],
    ['inconstitucionalidad', 'Recurso extraordinario de inconstitucionalidad', 10, S, 'arts. 300 y 279'],
    ['queja-scba', 'Queja ante la Suprema Corte', 5, 'la notificación de la denegatoria', 'art. 292'],
    ['liquidacion', 'Observar la liquidación', 5, T, 'art. 501'],
    ['ejecutivo-excepciones', 'Excepciones en el juicio ejecutivo', 5, 'la intimación de pago', 'art. 540'],
    ['ejecutivo-traslado', 'Contestar las excepciones del ejecutivo', 5, T, 'art. 545'],
  ]),
};

const CORDOBA: Regimen = {
  id: 'cba-civil',
  jurisdiccion: 'cordoba',
  nombre: 'Civil y comercial (Ley 8465)',
  tipoDias: 'habiles_judiciales',
  computo: cba('arts. 45 y 46'),
  gracia: { ...cba('art. 53'), detalle: 'dentro de las dos primeras horas de oficina' },
  avisos: [
    'Si la notificación fue por cédula electrónica, se tiene por hecha vencidos tres días hábiles desde que quedó disponible: poné ese día, no el que la recibiste (Acuerdo Reglamentario TSJ 1103).',
    'Los plazos para recurrir, pedir aclaratoria, oponer excepciones dilatorias y ofrecer prueba son fatales, igual que todos los del juicio abreviado (arts. 49 y 516). En los demás se puede cumplir el acto mientras no acusen la rebeldía (art. 47), pero no conviene contar con eso.',
    ASUETOS,
  ],
  reglas: armar('cba', cba, [
    ['comparendo', 'Comparecer, juicio ordinario', 3, 'la notificación de la citación', 'art. 163', 'Si la persona no está en el lugar del juicio, el plazo lo fija el tribunal.'],
    ['contestacion-ordinario', 'Contestar demanda, juicio ordinario', 10, 'la notificación del traslado de la demanda', 'art. 493', 'Corre después del comparendo. En el mismo plazo se oponen las excepciones dilatorias como artículo previo (art. 183).'],
    ['contestacion-abreviado', 'Comparecer y contestar demanda, juicio abreviado', 6, D, 'art. 508', 'En el mismo escrito van las excepciones, la reconvención y toda la prueba. El desalojo tramita por esta vía (art. 751).'],
    ['traslado-abreviado', 'Contestar excepciones o reconvención, juicio abreviado', 6, T, 'art. 510', 'Con la contestación se ofrece la prueba, bajo pena de caducidad.'],
    ['contestacion-reconvencion', 'Contestar la reconvención, juicio ordinario', 10, T, 'art. 496'],
    ['traslado-documentos', 'Contestar el traslado de documentos', 6, T, 'art. 197'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado', 3, T, 'art. 171'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto viciado', 'art. 78'],
    ['hechos-nuevos', 'Alegar hechos nuevos', 3, 'la notificación de la apertura a prueba', 'art. 203'],
    ['vista-hechos-nuevos', 'Contestar la vista de los hechos nuevos', 3, 'la notificación de la vista', 'art. 204'],
    ['perito-control', 'Informe del perito de control', 5, 'la notificación de la agregación del dictamen', 'art. 278'],
    ['idoneidad-testigo', 'Impugnar la idoneidad de un testigo', 5, 'la declaración', 'art. 314'],
    ['alegato', 'Alegato, juicio ordinario', 6, T, 'art. 505', 'Los traslados son sucesivos: el del demandado empieza después del del actor.'],
    ['aclaratoria', 'Aclaratoria', 3, S, 'art. 336'],
    ['reposicion', 'Recurso de reposición', 3, R, 'art. 359'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición', 3, T, 'art. 359'],
    ['apelacion', 'Recurso de apelación', 5, R, 'art. 366'],
    ['agravios', 'Expresar agravios', 10, T, 'art. 371'],
    ['contestar-agravios', 'Contestar agravios y adherir al recurso', 10, T, 'art. 372'],
    ['casacion', 'Recurso de casación', 15, S, 'art. 385'],
    ['contestar-casacion', 'Contestar la casación', 15, T, 'art. 386'],
    ['revision', 'Recurso de revisión', 30, 'el conocimiento del fraude o la obtención de los documentos', 'art. 397'],
    ['recurso-directo', 'Recurso directo (queja)', 10, 'la notificación de la denegatoria', 'art. 402'],
    ['perencion', 'Contestar el pedido de perención de instancia', 5, T, 'art. 345'],
    ['ejecutivo-excepciones', 'Comparecer y oponer excepciones, juicio ejecutivo', 6, 'la notificación de la citación de comparendo y remate', 'arts. 163, 526 y 545', 'Son 3 días para comparecer y los 3 siguientes para oponer excepciones. Si el tribunal fijó otro plazo de comparendo, usá «Otro plazo».'],
    ['ejecutivo-traslado', 'Contestar las excepciones del ejecutivo', 6, T, 'art. 551'],
    ['ejecutivo-alegato', 'Alegato, juicio ejecutivo', 5, T, 'art. 554'],
    ['liquidacion', 'Observar la liquidación, juicio ejecutivo', 3, 'la notificación de la vista', 'art. 564'],
  ]),
};

const MENDOZA: Regimen = {
  id: 'mza-civil',
  jurisdiccion: 'mendoza',
  nombre: 'Civil, comercial y tributario (Ley 9001)',
  tipoDias: 'habiles_judiciales',
  computo: mza('art. 63'),
  gracia: { ...mza('art. 61.III'), detalle: 'dentro de las dos primeras horas hábiles, solo para escritos en papel' },
  avisos: [
    'El plazo de gracia no rige para los escritos electrónicos (art. 61.III): esos se presentan hasta las 24 horas del día del vencimiento (art. 63).',
    'Si la notificación fue por lista, se tiene por hecha el día hábil siguiente (art. 66). Para la cédula electrónica, controlá la fecha según el art. 70 B.',
    'La ampliación por distancia (art. 64) no está sumada: es de un día cada 100 km, o fracción mayor de 50.',
    ASUETOS,
  ],
  reglas: armar('mza', mza, [
    ['contestacion', 'Contestar demanda, proceso de conocimiento', 20, D, 'art. 160', 'En el mismo escrito van las excepciones previas (art. 168) y toda la prueba.'],
    ['traslado-responde', 'Contestar el traslado del responde o la reconvención', 10, T, 'art. 165', 'En ese plazo el actor puede ampliar la prueba.'],
    ['contestacion-consumo', 'Contestar demanda, proceso de consumo', 10, D, 'art. 206 inc. 2'],
    ['apelacion-consumo', 'Apelación, proceso de consumo', 5, R, 'art. 206 inc. 6', 'Si se apela la sentencia, se funda en el mismo escrito.'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado', 3, T, 'art. 65'],
    ['incidente', 'Contestar un incidente', 5, T, 'art. 93.II'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto', 'art. 94.II'],
    ['hechos-nuevos', 'Contestar el traslado de hechos o pruebas nuevas', 5, T, 'art. 167.III'],
    ['pericia', 'Observar la pericia', 5, 'la notificación de la agregación del dictamen', 'art. 183.IV'],
    ['aclaratoria-auto', 'Aclaratoria de un auto', 1, R, 'art. 132.II'],
    ['aclaratoria-sentencia', 'Aclaratoria de la sentencia', 2, S, 'art. 132.II'],
    ['reposicion', 'Recurso de reposición', 5, R, 'art. 131.III'],
    ['contestar-reposicion', 'Contestar la vista de la reposición', 3, 'la notificación de la vista', 'art. 131.IV'],
    ['apelacion', 'Recurso de apelación', 5, R, 'art. 133.II', 'Se interpone sin fundar. Si la resolución se dictó en una audiencia en la que estabas, se apela ahí mismo.'],
    ['agravios', 'Expresar agravios', 5, 'la notificación del decreto de Cámara', 'art. 137.I'],
    ['contestar-agravios', 'Contestar agravios', 5, T, 'art. 137.II'],
    ['apelacion-abreviada', 'Fundar o contestar la apelación abreviada', 3, 'la notificación', 'art. 142.I'],
    ['recurso-directo', 'Recurso directo por apelación denegada', 3, 'la notificación de la denegatoria', 'art. 143.I'],
    ['extraordinario', 'Recurso extraordinario provincial', 15, R, 'art. 146.III', 'No confíes en que la aclaratoria interrumpe el plazo: no lo hace en los casos del mismo artículo.'],
    ['contestar-extraordinario', 'Contestar el recurso extraordinario provincial', 15, T, 'art. 149.I'],
    ['monitorio-oposicion', 'Oponerse a la sentencia monitoria', 5, 'la notificación de la sentencia monitoria', 'art. 235.I', 'En el desalojo rige el plazo que fija la sentencia para desocupar, de 15 días (art. 237).'],
    ['desalojo-oposicion', 'Oponerse al desalojo monitorio', 15, 'la notificación de la sentencia monitoria', 'art. 237 incs. 2 y 8', 'Es el plazo que la sentencia da para desocupar: controlá el que figura en la tuya.'],
    ['monitorio-traslado', 'Contestar la oposición en el monitorio', 5, T, 'art. 236.I'],
    ['monitorio-apelacion', 'Apelar la sentencia que resuelve la oposición', 3, S, 'art. 252.I', 'En el desalojo es el mismo plazo (art. 237 inc. 15).'],
    ['apremio-oposicion', 'Oponerse al apremio', 5, 'la notificación de la sentencia monitoria', 'art. 250.V'],
    ['apremio-traslado', 'Contestar las excepciones del apremio', 5, T, 'art. 250.VIII'],
    ['amparo-apelacion', 'Apelar en el amparo', 2, R, 'art. 222.X', 'Se funda en el mismo escrito.'],
    ['liquidacion', 'Observar la liquidación', 3, 'la notificación de la vista', 'art. 297'],
    ['ejecucion-sentencia', 'Excepciones en la ejecución de sentencia', 3, R, 'art. 302'],
    ['ejecucion-traslado', 'Contestar las excepciones de la ejecución de sentencia', 3, T, 'art. 303'],
  ]),
};

const JURISTECA = 'https://juristeca.jusbaires.gob.ar/compilacion-normativa-juristeca';
const ccayt = (a: string): Fuente => ({ norma: `CCAyT CABA (Ley 189), ${a}`, url: `${JURISTECA}/ley-189/`, oficial: true });
const consumo = (a: string): Fuente => ({
  norma: `Código de la Justicia en las Relaciones de Consumo CABA (Ley 6407), ${a}`,
  url: `${JURISTECA}/ley-6407/`,
  oficial: true,
});
const FERIADOS_CABA =
  'Los días inhábiles los fija el Reglamento del Consejo de la Magistratura de la Ciudad: controlá si hubo asuetos o suspensiones de plazos.';

const CABA_CONTENCIOSO: Regimen = {
  id: 'caba-contencioso',
  jurisdiccion: 'caba',
  nombre: 'Contencioso administrativo y tributario de la Ciudad (Ley 189)',
  tipoDias: 'habiles_judiciales',
  computo: ccayt('art. 140'),
  gracia: { ...ccayt('art. 110'), detalle: 'dentro de las dos primeras horas del horario de los tribunales' },
  avisos: [
    'Lo que no se notifica por cédula queda notificado los martes y viernes, o el siguiente hábil si alguno es feriado (art. 119).',
    'La ampliación por distancia (art. 142) no está sumada: es de un día cada 200 km, o fracción no menor a 100.',
    FERIADOS_CABA,
  ],
  reglas: armar('ccayt', ccayt, [
    ['demanda', 'Demandar a la Administración', 90, 'la notificación de la decisión que agota la instancia administrativa', 'art. 7', 'Es perentorio. El artículo no aclara que sean días hábiles: se cuentan así por la regla general del art. 140. No lo dejes para el final.'],
    ['revision-directa', 'Recurso directo ante la Cámara', 30, 'la notificación del acto', 'art. 467', 'Salvo que la norma especial fije otro plazo.'],
    ['contestacion-estado', 'Contestar demanda contra la Administración', 60, D, 'art. 278', 'Las excepciones previas vencen antes: dentro de los primeros 15 días (art. 284).'],
    ['contestacion-particular', 'Contestar demanda de la Administración contra un particular', 30, D, 'art. 289', 'Las excepciones previas vencen antes: dentro de los primeros 15 días (art. 284).'],
    ['contestacion-directa', 'Contestar el traslado del recurso directo', 20, T, 'art. 467'],
    ['excepciones', 'Oponer excepciones previas', 15, D, 'art. 284'],
    ['traslado-excepciones', 'Contestar las excepciones previas', 15, T, 'art. 287'],
    ['contestacion-reconvencion', 'Contestar la reconvención', 15, T, 'art. 283'],
    ['traslado-documentos', 'Contestar el traslado de documentos y ampliar la prueba', 5, T, 'art. 283'],
    ['desocupacion', 'Contestar la acción de desocupación', 10, T, 'art. 465'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado', 5, T, 'art. 135'],
    ['incidente', 'Contestar un incidente', 5, T, 'art. 165'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto', 'art. 155'],
    ['hechos-nuevos', 'Alegar hechos nuevos', 5, 'la audiencia preliminar', 'art. 295'],
    ['falsedad', 'Redargüir de falsedad un instrumento público', 10, 'la impugnación', 'art. 325'],
    ['impugnar-informe', 'Impugnar por falsedad un informe', 5, 'la notificación de su agregación', 'art. 333'],
    ['pericia', 'Pedir explicaciones o impugnar la pericia', 5, 'la notificación del traslado del dictamen', 'arts. 382 y 135', 'El art. 382 no fija los días del traslado: rige el plazo general del art. 135.'],
    ['alegato', 'Alegato', 6, 'la notificación de la providencia que ordena alegar', 'art. 392', 'Se retira el expediente por orden: controlá cómo lo fijó el juzgado.'],
    ['aclaratoria', 'Aclaratoria en primera instancia', 3, R, 'art. 151'],
    ['aclaratoria-camara', 'Aclaratoria en Cámara', 5, S, 'art. 245'],
    ['reposicion', 'Recurso de reposición', 3, R, 'art. 215', 'Si la resolución se dictó en una audiencia, se plantea ahí mismo.'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición', 3, T, 'art. 216'],
    ['apelacion', 'Recurso de apelación', 5, R, 'art. 223', 'Se puede fundar en el mismo escrito.'],
    ['memorial', 'Memorial, apelación concedida en relación', 5, 'la notificación de la providencia que concede el recurso', 'art. 225'],
    ['contestar-memorial', 'Contestar el memorial', 5, T, 'art. 225'],
    ['agravios', 'Expresar agravios', 10, 'la notificación de la providencia de Cámara', 'art. 232'],
    ['contestar-agravios', 'Contestar agravios', 10, T, 'art. 238'],
    ['prueba-camara', 'Fundar apelaciones diferidas o pedir prueba en Cámara', 5, 'la notificación de la providencia de Cámara', 'art. 233'],
    ['queja', 'Queja por apelación denegada', 5, 'la notificación de la denegatoria', 'art. 252'],
    ['inaplicabilidad', 'Recurso de inaplicabilidad de ley', 5, S, 'art. 254'],
    ['liquidacion', 'Observar la liquidación', 5, T, 'art. 404'],
    ['ejecucion-sentencia', 'Excepciones en la ejecución de sentencia', 5, 'la notificación de la citación de venta', 'art. 406'],
    ['ejecucion-traslado', 'Contestar las excepciones de la ejecución de sentencia', 5, T, 'art. 409'],
    ['fiscal-traslado', 'Contestar las excepciones de la ejecución fiscal', 5, T, 'art. 455'],
  ]),
};

const CABA_CONSUMO: Regimen = {
  id: 'caba-consumo',
  jurisdiccion: 'caba',
  nombre: 'Relaciones de consumo de la Ciudad (Ley 6407)',
  tipoDias: 'habiles_judiciales',
  computo: consumo('art. 89'),
  gracia: { ...consumo('art. 81'), detalle: 'dentro de las dos primeras horas del despacho' },
  avisos: [
    'La notificación electrónica hecha en un día inhábil, o entre las 20 y las 24 de un día hábil, se toma como practicada el primer día hábil siguiente (art. 89): poné ese día.',
    'La ampliación por distancia (art. 91) no está sumada: es de un día cada 200 km, o fracción no menor a 100.',
    FERIADOS_CABA,
  ],
  reglas: armar('consumo', consumo, [
    ['contestacion-ordinario', 'Contestar demanda, proceso ordinario', 5, D, 'art. 215', 'En el mismo escrito van las excepciones; no admite reconvención (art. 216). El pedido de proceso ampliado se hace en este plazo y lo suspende (art. 211).'],
    ['contestacion-ampliado', 'Contestar demanda, proceso ampliado', 15, D, 'art. 234'],
    ['plazo-ordinario', 'Otros plazos del proceso ordinario', 3, 'la notificación', 'art. 219'],
    ['contestacion-reconvencion', 'Contestar la reconvención, proceso ampliado', 15, T, 'art. 236'],
    ['traslado-documentos', 'Contestar el traslado de documentos, proceso ampliado', 5, T, 'art. 236'],
    ['traslado-ordinario', 'Contestar un traslado o una vista, proceso ordinario', 3, T, 'art. 83'],
    ['traslado-ampliado', 'Contestar un traslado o una vista, proceso ampliado', 5, T, 'art. 83'],
    ['incidente', 'Contestar un incidente', 5, T, 'art. 110', 'En el proceso ordinario controlá si el juzgado aplica los 3 días del art. 219.'],
    ['nulidad', 'Incidente de nulidad', 5, 'el conocimiento del acto', 'art. 100', 'En el proceso ordinario controlá si el juzgado aplica los 3 días del art. 219.'],
    ['oficios', 'Acreditar el diligenciamiento de los oficios', 3, 'la notificación de la apertura a prueba', 'art. 182'],
    ['aclaratoria', 'Aclaratoria', 3, R, 'art. 138'],
    ['reposicion', 'Recurso de reposición', 3, R, 'art. 141'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición', 3, T, 'art. 142'],
    ['apelacion', 'Recurso de apelación', 3, R, 'art. 146', 'Para el proceso ampliado el artículo da 5 días, pero al final repite que se interpone dentro de los 3. Se tomó el menor.'],
    ['queja-ordinario', 'Queja por apelación denegada, proceso ordinario', 3, 'la notificación de la denegatoria', 'art. 155'],
    ['queja-ampliado', 'Queja por apelación denegada, proceso ampliado', 5, 'la notificación de la denegatoria', 'art. 155'],
    ['inaplicabilidad', 'Recurso de inaplicabilidad de ley', 5, S, 'art. 158'],
    ['intimacion-pago', 'Pagar u oponer el cumplimiento en la ejecución', 10, 'la notificación de la intimación', 'art. 244', 'La única defensa admitida es haber cumplido la sentencia.'],
  ]),
};

/** Los tres de Tierra del Fuego, con la misma forma que los demás. */
const TDF: Regimen[] = (Object.keys(NOMBRE_FUERO) as Fuero[]).map((fuero) => ({
  id: fuero,
  jurisdiccion: 'tdf',
  nombre: NOMBRE_FUERO[fuero],
  tipoDias: TIPO_DIAS_FUERO[fuero],
  ...COMPUTO[fuero],
  avisos: [],
  reglas: reglasDelFuero(fuero),
}));

export const REGIMENES: Regimen[] = [...TDF, NACION, CABA_CONTENCIOSO, CABA_CONSUMO, PBA, CORDOBA, MENDOZA];

/**
 * Regímenes que se ofrecen en cada jurisdicción. En la Ciudad, lo civil y
 * comercial tramita ante la justicia nacional: rigen su código y su calendario.
 */
export function regimenesDe(j: JurisdiccionConPlazos): Regimen[] {
  const propios = REGIMENES.filter((r) => r.jurisdiccion === j);
  return j === 'caba' ? [NACION, ...propios] : propios;
}

/** Una regla de cualquier jurisdicción, con el régimen que dice cómo se cuenta. */
export function buscarPlazo(id: string): { regla: ReglaRegimen; regimen: Regimen } | null {
  for (const regimen of REGIMENES) {
    const regla = regimen.reglas.find((r) => r.id === id);
    if (regla) return { regla, regimen };
  }
  return null;
}

/** Texto de norma que se guarda en el vencimiento, para cualquier régimen. */
export function normaDelRegimen(regimen: Regimen, regla: Pick<Regla, 'fuente'>): string {
  return `${regla.fuente.norma}. Cómputo: ${regimen.computo.norma}`;
}

/** Lo que no está cargado en cada jurisdicción, para decirlo en la pantalla. */
export const FALTA_CARGAR: Record<JurisdiccionConPlazos, string | null> = {
  tdf: null,
  nacion: 'No están cargados los plazos del fuero laboral, de la seguridad social ni del procedimiento administrativo nacional.',
  caba: 'Lo civil y comercial de la Ciudad tramita ante la justicia nacional: por eso rige el código nacional. No están cargados el fuero laboral ni el recurso de inconstitucionalidad y la queja ante el Tribunal Superior (Ley 402).',
  pba: 'No están cargados los fueros laboral, de familia ni contencioso administrativo.',
  cordoba: 'No están cargados los fueros laboral, de familia ni contencioso administrativo, ni el proceso oral de la Ley 10.555.',
  mendoza: 'No están cargados los fueros laboral, de familia ni procesal administrativo.',
};
