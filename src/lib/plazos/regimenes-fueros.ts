/**
 * Regímenes de los fueros laboral, de familia y contencioso administrativo, y de
 * la vía administrativa, fuera de Tierra del Fuego.
 *
 * Cada plazo se leyó el 29 y el 30/12/2026 en el texto de SAIJ, en
 * argentina.gob.ar (Nación y provincias), de la Juristeca del Consejo de la
 * Magistratura (Ciudad) o de normas.gba.gob.ar (Ley 12.008 de Buenos Aires: el
 * texto de SAIJ tiene corrida la numeración). Lo que la ley fija en horas o
 * meses, o deja al juez, no se carga: se dice en `avisos`. Los plazos que corren
 * para la Administración tampoco: no vence nada del abogado.
 */

import { armar, ASUETOS, cba, cpccn, D, mza, pba, R, S, SAIJ, T, type Regimen } from './armar';
import type { Fuente } from './calendario';

const ley = (norma: string, url: string) => (articulo: string): Fuente => ({ norma: `${norma}, ${articulo}`, url, oficial: true });
const saij = (norma: string, id: string) => ley(norma, `${SAIJ}/ley-${id}/actualizacion`);

const lnt = ley('Ley 18.345', 'https://www.argentina.gob.ar/normativa/nacional/ley-18345-45628/actualizacion');
const lpaCaba = ley('Procedimiento administrativo CABA (DNU 1510/97)', 'https://juristeca.jusbaires.gob.ar/compilacion-normativa-juristeca/decreto-1510/');
const lpaPba = saij('Procedimiento administrativo Buenos Aires (Decreto-Ley 7647/70)', '7647-123456789-0abc-defg-746-7000bvorpyel');
const ccaPba = ley('CCA Buenos Aires (Ley 12.008)', 'https://normas.gba.gob.ar/documentos/bqjMwcn6.html');
const labPba = saij('Procedimiento laboral Buenos Aires (Ley 15.057)', '15057-123456789-0abc-defg-750-5100bvorpyel');
const lpaCba = saij('Procedimiento administrativo Córdoba (Ley 5350)', '5350-123456789-0abc-defg-053-5000ovorpyel');
export const ccaCba = saij('Contencioso administrativo Córdoba (Ley 7182)', '7182-123456789-0abc-defg-281-7000ovorpyel');
const labCba = saij('Código Procesal del Trabajo Córdoba (Ley 7987)', '7987-123456789-0abc-defg-789-7000ovorpyel');
const famCba = saij('Procedimiento de familia Córdoba (Ley 10.305)', '10305-123456789-0abc-defg-503-0100ovorpyel');
const lpaMza = saij('Procedimiento administrativo Mendoza (Ley 9003)', '9003-123456789-0abc-defg-300-9000mvorpyel');
export const ccaMza = saij('Código Procesal Administrativo Mendoza (Ley 3918)', '3918-123456789-0abc-defg-819-3000mvorpyel');
const labMza = saij('Código Procesal Laboral Mendoza (Ley 2144)', '2144-123456789-0abc-defg-441-2000mvorpyel');
const famMza = saij('Código Procesal de Familia Mendoza (Ley 9120)', '9120-123456789-0abc-defg-021-9000mvorpyel');

const supletorio = (f: Fuente, ley: string): Fuente => ({ ...f, norma: `${f.norma}, aplicable por el ${ley}` });

const A = 'la notificación del acto';
const PRUEBA = 'la notificación de la vista de la prueba';
const DENEGATORIA = 'la notificación de la denegatoria';

const NACION_LABORAL: Regimen = {
  id: 'nac-laboral',
  jurisdiccion: 'nacion',
  nombre: 'Laboral, justicia nacional del trabajo (Ley 18.345)',
  tipoDias: 'habiles_judiciales',
  computo: lnt('art. 53'),
  gracia: { ...cpccn('art. 124'), norma: 'CPCCN (Ley 17.454), art. 124, aplicable por el art. 155 de la Ley 18.345', detalle: 'dentro de las dos primeras horas del despacho' },
  avisos: [
    'Sirve para los juicios de la justicia nacional del trabajo. La Ciudad está por abrir su propio fuero laboral, con otro código (Ley 6790 de la Ciudad): si la demanda se presentó ahí, no uses estos plazos.',
    'Si el demandado vive fuera de la Ciudad, el plazo para contestar se amplía un día cada 100 km (art. 68): no está sumado.',
    ASUETOS,
  ],
  reglas: [
    ...armar('nac-lab', lnt, [
    ['contestacion', 'Contestar demanda laboral', 10, D, 'art. 68', 'En el mismo escrito van las excepciones y la prueba.'],
    ['subsanar', 'Subsanar los defectos de la demanda laboral', 3, 'la notificación de la intimación', 'art. 67', 'Si no se subsana, se tiene por no presentada.'],
    ['traslado-responde', 'Contestar el traslado del responde y sus documentos, laboral', 3, T, 'art. 71'],
    ['contestacion-reconvencion', 'Contestar la reconvención y ofrecer prueba, laboral', 10, T, 'art. 75'],
    ['traslado', 'Contestar un traslado o una vista, laboral', 3, T, 'art. 54'],
    ['hechos-nuevos', 'Denunciar hechos nuevos, laboral', 3, 'la notificación de la audiencia del art. 94', 'art. 78'],
    ['documentos', 'Reconocer o negar documentos agregados después, laboral', 3, 'la notificación de la intimación', 'art. 82'],
    ['nulidad', 'Plantear la nulidad de un acto, laboral', 3, 'el conocimiento del acto', 'art. 59'],
    ['idoneidad-testigo', 'Alegar sobre la idoneidad de un testigo, laboral', 3, 'la audiencia en que declaró', 'art. 90'],
    ['recusar-perito', 'Recusar al perito, laboral', 3, 'la designación', 'art. 91'],
    ['pericia', 'Contestar la vista de la pericia, laboral', 3, 'la notificación de la vista', 'art. 93', 'El juez puede fijar un plazo mayor.'],
    ['alegato', 'Alegato, laboral', 10, 'la notificación que pone los autos para alegar', 'art. 94'],
    ['aclaratoria', 'Aclaratoria, laboral', 3, R, 'art. 99'],
    ['apelacion-sentencia', 'Apelar la sentencia definitiva o una cautelar y expresar agravios, laboral', 6, R, 'art. 116', 'Se funda en el mismo plazo: si no, queda desierto.'],
    ['apelacion-interlocutoria', 'Apelar una interlocutoria o providencia simple, laboral', 3, R, 'art. 117', 'Se interpone sin fundar. Se funda al apelar la sentencia definitiva.'],
    ['contestar-agravios', 'Contestar agravios, laboral', 3, T, 'art. 119'],
    ['queja', 'Queja por apelación denegada, laboral', 3, DENEGATORIA, 'art. 129', 'Vale para la sentencia definitiva y las cautelares. Las apelaciones diferidas tienen su propia forma (art. 111).'],
    ['queja-diferida', 'Recurrir la denegatoria de una apelación diferida, laboral', 3, DENEGATORIA, 'art. 111', 'Alcanza con manifestarlo en el expediente. Se funda junto con la apelación de la sentencia definitiva.'],
    ['ejecutivo-excepciones', 'Excepciones en el juicio ejecutivo laboral', 3, 'la notificación de la citación', 'art. 140'],
    ]),
    ...armar('nac-lab', (a) => supletorio(cpccn(a), 'art. 155 de la Ley 18.345'), [
      ['reposicion', 'Recurso de reposición, laboral', 3, R, 'art. 239', 'Procede contra providencias simples (art. 238). Si se dictó en una audiencia, se plantea ahí mismo.'],
      ['contestar-reposicion', 'Contestar el traslado de la reposición, laboral', 3, T, 'art. 240'],
      ['extraordinario', 'Recurso extraordinario federal, laboral', 10, S, 'art. 257', 'Va fundado como pide el art. 15 de la Ley 48.'],
      ['contestar-extraordinario', 'Contestar el recurso extraordinario federal, laboral', 10, T, 'art. 257'],
    ]),
    ...armar('nac-lab', cpccn, [['queja-csjn', 'Queja ante la Corte Suprema, laboral', 5, DENEGATORIA, 'arts. 285 y 282', 'Sumá la ampliación por distancia si corresponde.']]),
  ],
};

const CABA_ADMINISTRATIVO: Regimen = {
  id: 'caba-administrativo',
  jurisdiccion: 'caba',
  nombre: 'Procedimiento administrativo de la Ciudad (DNU 1510/97)',
  tipoDias: 'habiles_administrativos',
  computo: lpaCaba('art. 22 inc. e'),
  gracia: { ...lpaCaba('art. 45'), detalle: 'dentro de las dos primeras horas del horario de atención de la oficina' },
  avisos: [
    'Pedir vista del expediente para recurrir suspende el plazo mientras dure la vista (art. 99): no está descontado.',
    'Si la notificación no indicó los recursos y el plazo, no te hace perder el derecho (art. 62): controlalo antes de dar por vencido el plazo.',
  ],
  reglas: armar('caba-adm', lpaCaba, [
    ['reconsideracion', 'Recurso de reconsideración, Ciudad', 10, A, 'art. 107', 'Contra un acto definitivo lleva implícito el jerárquico en subsidio (art. 111).'],
    ['jerarquico', 'Recurso jerárquico, Ciudad', 15, A, 'art. 113', 'Se presenta ante la autoridad que dictó el acto. Resuelto, agota la vía administrativa.'],
    ['ampliar-jerarquico', 'Mejorar o ampliar los fundamentos del jerárquico en subsidio, Ciudad', 5, 'la recepción de las actuaciones por el superior', 'art. 111'],
    ['aclaratoria', 'Aclaratoria de un acto administrativo, Ciudad', 5, A, 'art. 125'],
    ['revision', 'Pedido de revisión de un acto firme, Ciudad', 30, 'el hallazgo del documento o la comprobación del hecho', 'art. 122'],
    ['alegato', 'Alegato en el expediente administrativo, Ciudad', 10, PRUEBA, 'art. 82'],
    ['alegato-recurso', 'Alegato sobre la prueba de un recurso administrativo, Ciudad', 5, PRUEBA, 'art. 102'],
    ['traslado', 'Contestar un traslado, vista o intimación administrativa sin plazo fijado, Ciudad', 10, 'la notificación', 'art. 22 inc. e ap. 4'],
  ], 'habiles_administrativos'),
};

const PBA_ADMINISTRATIVO: Regimen = {
  id: 'pba-administrativo',
  jurisdiccion: 'pba',
  nombre: 'Procedimiento administrativo (Decreto-Ley 7647/70)',
  tipoDias: 'habiles_administrativos',
  computo: lpaPba('art. 68'),
  gracia: { ...lpaPba('art. 69'), detalle: 'dentro de las cuatro primeras horas del horario de atención' },
  avisos: [
    'La aclaratoria (art. 116) y la mejora de fundamentos del jerárquico en subsidio (art. 91) vencen a las 48 horas: la app no calcula plazos en horas.',
    'Rige para la Administración provincial. En un municipio controlá qué ordenanza de procedimiento administrativo se aplica.',
  ],
  reglas: armar('pba-adm', lpaPba, [
    ['revocatoria', 'Recurso de revocatoria, administrativo', 10, A, 'art. 89', 'Se presenta fundado. Lleva implícito el jerárquico en subsidio en los casos del art. 92 (art. 91).'],
    ['jerarquico', 'Recurso jerárquico, administrativo', 10, A, 'art. 92'],
    ['apelacion', 'Apelación ante el Poder Ejecutivo contra un ente autárquico', 10, A, 'arts. 94 y 92'],
    ['jerarquico-multa', 'Recurso jerárquico contra una multa por falta en el procedimiento', 3, 'la notificación de la multa', 'art. 9'],
    ['alegato', 'Alegato en el expediente administrativo', 10, PRUEBA, 'art. 56'],
    ['citacion', 'Cumplir una citación o intimación administrativa sin plazo fijado', 10, 'la notificación', 'art. 76'],
  ], 'habiles_administrativos'),
};

const PBA_CONTENCIOSO: Regimen = {
  id: 'pba-contencioso',
  jurisdiccion: 'pba',
  nombre: 'Contencioso administrativo (Ley 12.008)',
  tipoDias: 'habiles_judiciales',
  computo: { ...pba('art. 156'), norma: 'CPCC Buenos Aires (Decreto-Ley 7425/68), art. 156, aplicable por el art. 77 de la Ley 12.008' },
  gracia: {
    ...pba('art. 124'),
    norma: 'CPCC Buenos Aires (Decreto-Ley 7425/68), art. 124, aplicable por el art. 77 de la Ley 12.008',
    detalle: 'dentro de las cuatro primeras horas del despacho',
  },
  avisos: [
    'Si la notificación fue electrónica, se tiene por cumplida el martes o viernes inmediato posterior a que quedó disponible, o el siguiente hábil (Acuerdo SCBA 4013, Anexo I, art. 13).',
    'Los artículos son los del texto oficial de la Provincia. En SAIJ, y en la Biblioteca, están corridos un número: el art. 18 figura como 17.',
    ASUETOS,
  ],
  reglas: [
    ...armar('pba-ca', ccaPba, [
    ['demanda', 'Demandar a la Administración, proceso ordinario', 90, 'la notificación del acto que agota la vía administrativa', 'art. 18', 'Es perentorio. El artículo no aclara que sean días hábiles: se cuentan así por la regla general del CPCC. No lo dejes para el final.'],
    ['demanda-sumario', 'Demandar por el proceso sumario de ilegitimidad', 60, 'la notificación del acto que agota la vía administrativa', 'art. 69'],
    ['demanda-empleo', 'Demandar contra una sanción disciplinaria a un agente público, sumario', 60, 'la notificación del acto que agota la vía administrativa', 'art. 72'],
    ['colegios', 'Recurso contra una resolución de un colegio profesional', 15, 'la notificación de la resolución', 'art. 74', 'Se presenta ante el órgano que dictó el acto.'],
    ['ampliar-demanda', 'Ampliar o transformar la demanda', 15, 'la notificación de que se recibió el expediente administrativo', 'art. 32'],
    ['excepciones', 'Oponer excepciones previas, contencioso', 15, D, 'art. 34', 'Suspende el plazo para contestar la demanda. En el sumario de ilegitimidad van con la contestación (art. 69).'],
    ['traslado-excepciones', 'Contestar las excepciones previas, contencioso', 5, T, 'art. 34'],
    ['contestacion', 'Contestar demanda, proceso ordinario contencioso', 45, D, 'art. 38'],
    ['contestacion-sumario', 'Contestar demanda, sumario de ilegitimidad', 20, D, 'art. 69'],
    ['contestacion-reconvencion', 'Contestar la reconvención, contencioso', 30, T, 'art. 39'],
    ['contestacion-tras-excepciones', 'Contestar la demanda después de que rechazan las excepciones, contencioso', 30, R, 'art. 36'],
    ['pericia', 'Contestar el traslado de la pericia, contencioso', 10, 'la notificación del traslado del dictamen', 'art. 77 inc. 2'],
    ['liquidacion', 'Observar la liquidación, contencioso', 10, T, 'art. 77 inc. 2'],
    ['documentos', 'Contestar el traslado de documentos de la reconvención, contencioso', 5, T, 'art. 40'],
    ['alegato', 'Alegato, proceso ordinario contencioso', 10, 'la notificación que pone los autos para alegar', 'art. 48', 'El plazo es común: controlá desde qué última notificación corre.'],
    ['alegato-sumario', 'Alegato, sumario de ilegitimidad', 5, 'la notificación de la vista para alegar', 'art. 69', 'El plazo es común: controlá desde qué última notificación corre.'],
    ['aclaratoria', 'Aclaratoria, contencioso', 5, S, 'art. 52'],
    ['reposicion', 'Recurso de reposición, contencioso', 3, R, 'art. 53'],
    ['apelacion-sentencia', 'Apelar la sentencia definitiva, contencioso', 10, S, 'art. 56', 'Se presenta fundado.'],
    ['apelacion', 'Apelar otras resoluciones, contencioso', 5, R, 'art. 56', 'Se presenta fundado.'],
    ['contestar-apelacion-sentencia', 'Contestar la apelación de la sentencia definitiva, contencioso', 10, T, 'arts. 58 y 56'],
    ['contestar-apelacion', 'Contestar la apelación de otras resoluciones, contencioso', 5, T, 'arts. 58 y 56'],
    ]),
    ...armar('pba-ca', (a) => supletorio(pba(a), 'art. 77 de la Ley 12.008'), [
      ['traslado', 'Contestar un traslado o una vista sin plazo fijado, contencioso', 5, T, 'art. 150'],
      ['incidente', 'Contestar un incidente, contencioso', 5, T, 'art. 180'],
      ['contestar-reposicion', 'Contestar el traslado de la reposición, contencioso', 3, T, 'art. 240'],
      ['queja', 'Queja por apelación denegada, contencioso', 5, DENEGATORIA, 'art. 275'],
    ]),
    ...armar('pba-ca', (a) => supletorio(pba(a), 'art. 60 de la Ley 12.008'), [
      ['inaplicabilidad', 'Recurso de inaplicabilidad de ley o doctrina legal, contencioso', 10, S, 'art. 279', 'Controlá el monto mínimo del art. 278 y el depósito previo del art. 280.'],
      ['nulidad-extraordinaria', 'Recurso extraordinario de nulidad, contencioso', 10, S, 'arts. 297 y 279'],
      ['inconstitucionalidad', 'Recurso extraordinario de inconstitucionalidad, contencioso', 10, S, 'arts. 300 y 279'],
      ['queja-scba', 'Queja ante la Suprema Corte, contencioso', 5, DENEGATORIA, 'art. 292'],
    ]),
  ],
};

const PBA_LABORAL: Regimen = {
  id: 'pba-laboral',
  jurisdiccion: 'pba',
  nombre: 'Laboral (Ley 15.057)',
  tipoDias: 'habiles_judiciales',
  computo: labPba('art. 17'),
  gracia: {
    ...pba('art. 124'),
    norma: 'CPCC Buenos Aires (Decreto-Ley 7425/68), art. 124, aplicable por el art. 89 de la Ley 15.057',
    detalle: 'dentro de las cuatro primeras horas del despacho',
  },
  avisos: [
    'La Suprema Corte aplica solo una parte de la Ley 15.057 mientras no haya cámaras del trabajo (Resolución SCBA 1840/24). La apelación (arts. 71 a 81) no rige todavía: contra la sentencia del tribunal del trabajo van los recursos extraordinarios.',
    'Si la notificación fue electrónica, se tiene por cumplida el martes o viernes inmediato posterior a que quedó disponible, o el siguiente hábil (art. 16).',
    'La ampliación por distancia para contestar la demanda (art. 33) no está sumada: es de un día cada 200 km, o fracción no menor a 100.',
    ASUETOS,
  ],
  reglas: [
    ...armar('pba-lab', labPba, [
      ['contestacion', 'Contestar demanda laboral', 10, D, 'art. 33', 'En el mismo escrito van las excepciones, la prescripción, la reconvención y toda la prueba (art. 34).'],
      ['subsanar', 'Subsanar los defectos de la demanda laboral', 5, 'la notificación de la intimación', 'art. 32', 'Si no se subsana, se tiene por no presentada.'],
      ['traslado-responde', 'Contestar el traslado de la contestación o de las excepciones, laboral', 5, T, 'art. 34'],
      ['contestacion-reconvencion', 'Contestar la reconvención y ofrecer prueba, laboral', 10, T, 'art. 34'],
      ['pericia', 'Pedir explicaciones o impugnar la pericia, laboral', 5, T, 'art. 44', 'El juez puede fijar un plazo mayor. Si no se contesta, se pierde el derecho a impugnarla.'],
      ['nulidad', 'Plantear la nulidad de un acto, laboral', 5, 'el conocimiento del acto', 'art. 14'],
      ['hechos-nuevos', 'Denunciar hechos nuevos, laboral', 5, 'la notificación de la audiencia de vista de causa', 'art. 52'],
      ['liquidacion', 'Observar la liquidación, laboral', 5, 'la notificación de la liquidación', 'art. 59', 'No interrumpe el plazo para recurrir la sentencia.'],
      ['aclaratoria', 'Aclaratoria, laboral', 3, S, 'art. 68', 'No suspende el plazo de los demás recursos.'],
      ['reposicion', 'Recurso de revocatoria, laboral', 3, R, 'art. 70', 'Si la providencia se dictó en una audiencia en la que estabas, se plantea ahí mismo.'],
      ['contestar-reposicion', 'Contestar el traslado de la revocatoria, laboral', 3, T, 'art. 70'],
    ]),
    ...armar('pba-lab', (a) => ({ ...pba(a), norma: `CPCC Buenos Aires (Decreto-Ley 7425/68), ${a}, aplicable por el art. 89 de la Ley 15.057` }), [
      ['inaplicabilidad', 'Recurso de inaplicabilidad de ley, laboral', 10, S, 'art. 279', 'Controlá el monto mínimo, de 500 jus por actor, y sus excepciones (Ley 15.057, art. 82).'],
      ['nulidad-extraordinaria', 'Recurso extraordinario de nulidad, laboral', 10, S, 'arts. 297 y 279'],
      ['inconstitucionalidad', 'Recurso extraordinario de inconstitucionalidad, laboral', 10, S, 'arts. 300 y 279'],
      ['queja-scba', 'Queja ante la Suprema Corte, laboral', 5, DENEGATORIA, 'art. 292', 'Sumá la ampliación por distancia si corresponde.'],
    ]),
  ],
};

const PBA_FAMILIA: Regimen = {
  id: 'pba-familia',
  jurisdiccion: 'pba',
  nombre: 'Familia (Decreto-Ley 7425/68, Libro VIII)',
  tipoDias: 'habiles_judiciales',
  computo: pba('art. 156'),
  gracia: { ...pba('art. 124'), detalle: 'dentro de las cuatro primeras horas del despacho' },
  avisos: [
    'Lo que no tiene trámite especial va por el juicio sumario (art. 838), pero el juez puede cambiar el tipo de proceso: controlá cuál fijó en tu expediente.',
    'En el juicio de alimentos no hay plazo para contestar: el demandado se defiende en la audiencia del art. 636 (art. 640).',
    'Si la notificación fue electrónica, se tiene por cumplida el martes o viernes inmediato posterior a que quedó disponible, o el siguiente hábil (Acuerdo SCBA 4013, Anexo I, art. 13).',
    ASUETOS,
  ],
  reglas: armar('pba-fam', pba, [
    ['contestacion', 'Contestar demanda de familia', 10, D, 'arts. 838 y 484', 'En el mismo escrito va toda la prueba.'],
    ['adecuar', 'Adecuar la presentación al cambio de tipo de proceso, familia', 10, 'la notificación de la intimación', 'art. 838'],
    ['ampliar-prueba', 'Ampliar la prueba por hechos nuevos de la contestación, familia', 5, 'la notificación de la providencia que tiene por contestada la demanda', 'arts. 838 y 484'],
    ['contestacion-reconvencion', 'Contestar la reconvención, familia', 10, T, 'arts. 838 y 485'],
    ['incidente', 'Contestar un incidente, familia', 5, T, 'arts. 853 y 180'],
    ['pericia', 'Pedir explicaciones sobre la pericia, familia', 5, 'la notificación del traslado del dictamen', 'arts. 844, 473 y 150', 'El perito da las explicaciones en la vista de la causa (art. 844). El art. 473 no fija los días del traslado: rige el plazo general del art. 150.'],
    ['liquidacion', 'Observar la liquidación, familia', 5, T, 'arts. 853 y 501'],
    ['incidente-alimentos', 'Contestar un pedido de aumento, reducción o cese de alimentos', 5, T, 'arts. 647 y 180'],
    ['alimentos-pago', 'Pagar los alimentos fijados antes del embargo', 5, 'la intimación de pago', 'art. 645'],
    ['traslado', 'Contestar un traslado o una vista sin plazo fijado, familia', 5, T, 'arts. 853 y 150'],
    ['nulidad', 'Incidente de nulidad, familia', 5, 'el conocimiento del acto', 'arts. 853 y 170'],
    ['aclaratoria', 'Aclaratoria, familia', 3, R, 'arts. 853 y 166 inc. 2', 'No suspende el plazo para apelar.'],
    ['reposicion', 'Recurso de reposición, familia', 3, R, 'arts. 852 y 239'],
    ['contestar-reposicion', 'Contestar el traslado de la reposición, familia', 3, T, 'arts. 852 y 240'],
    ['apelacion', 'Recurso de apelación, familia', 5, R, 'arts. 852 y 244', 'Si la sentencia concede los alimentos, la apelación no frena el pago (art. 644).'],
    ['memorial', 'Memorial, apelación concedida en relación, familia', 5, 'la notificación de la providencia que concede el recurso', 'arts. 852 y 246'],
    ['contestar-memorial', 'Contestar el memorial, familia', 5, T, 'arts. 852 y 246'],
    ['agravios', 'Expresar agravios, familia', 5, 'la notificación de la providencia de Cámara', 'arts. 838 y 254', 'Es el plazo del juicio sumario, que es la regla en familia. Si el juez le dio trámite ordinario, son 10 días (art. 254).'],
    ['contestar-agravios', 'Contestar agravios, familia', 5, T, 'arts. 838 y 260', 'Es el plazo del juicio sumario, que es la regla en familia. Si el juez le dio trámite ordinario, son 10 días (art. 260).'],
    ['aclaratoria-camara', 'Aclaratoria en Cámara, familia', 5, S, 'art. 267'],
    ['inaplicabilidad', 'Recurso de inaplicabilidad de ley o doctrina legal, familia', 10, S, 'art. 279', 'Controlá el monto mínimo del art. 278 y el depósito previo del art. 280.'],
    ['nulidad-extraordinaria', 'Recurso extraordinario de nulidad, familia', 10, S, 'arts. 297 y 279'],
    ['inconstitucionalidad', 'Recurso extraordinario de inconstitucionalidad, familia', 10, S, 'arts. 300 y 279'],
    ['queja-scba', 'Queja ante la Suprema Corte, familia', 5, DENEGATORIA, 'art. 292'],
    ['queja', 'Queja por apelación denegada, familia', 5, DENEGATORIA, 'arts. 852 y 275'],
  ]),
};

const CORDOBA_ADMINISTRATIVO: Regimen = {
  id: 'cba-administrativo',
  jurisdiccion: 'cordoba',
  nombre: 'Procedimiento administrativo (Ley 5350)',
  tipoDias: 'habiles_administrativos',
  computo: lpaCba('art. 61'),
  gracia: { ...lpaCba('art. 64'), detalle: 'dentro de las dos primeras horas de oficina' },
  avisos: ['El vencimiento hace perder el derecho a presentarse después (art. 64).'],
  reglas: armar('cba-adm', lpaCba, [
    ['reconsideracion', 'Recurso de reconsideración, administrativo', 10, A, 'art. 80', 'Se presenta fundado. Conviene interponer el jerárquico en subsidio en el mismo escrito (art. 83).'],
    ['jerarquico', 'Recurso jerárquico, administrativo', 10, 'la notificación del rechazo de la reconsideración', 'art. 83', 'Va en subsidio de la reconsideración o en este plazo. Si no hubo respuesta, corre desde el rechazo por silencio.'],
    ['alzada', 'Recurso de alzada contra un ente autárquico', 10, 'la notificación del rechazo de la reconsideración', 'art. 84', 'Antes hay que pedir la reconsideración.'],
    ['queja', 'Queja ante el Poder Ejecutivo por un recurso administrativo denegado', 10, DENEGATORIA, 'art. 86'],
    ['revision-contradiccion', 'Pedido de revisión por contradicción del acto', 10, A, 'art. 89 inc. a'],
    ['revision', 'Pedido de revisión por documentos o hechos descubiertos después', 20, 'el hallazgo del documento o la comprobación del hecho', 'art. 89 incs. b, c y d'],
    ['aclaratoria', 'Aclaratoria de un acto administrativo', 5, A, 'art. 111', 'No suspende ni interrumpe el plazo para recurrir.'],
    ['alegato', 'Alegato en el expediente administrativo', 5, PRUEBA, 'art. 48'],
    ['traslado', 'Contestar un traslado, vista o intimación administrativa sin plazo fijado', 5, 'la notificación', 'art. 66'],
  ], 'habiles_administrativos'),
};

const CORDOBA_CONTENCIOSO: Regimen = {
  id: 'cba-contencioso',
  jurisdiccion: 'cordoba',
  nombre: 'Contencioso administrativo (Ley 7182)',
  tipoDias: 'habiles_judiciales',
  computo: supletorio(cba('arts. 45 y 46'), 'art. 13 de la Ley 7182'),
  gracia: { ...supletorio(cba('art. 53'), 'art. 13 de la Ley 7182'), detalle: 'dentro de las dos primeras horas de oficina' },
  avisos: [
    'Si la Administración no contestó, hay que pedir pronto despacho y rigen otros plazos, en meses, que la app no calcula (art. 7).',
    'El plazo para comparecer lo fija el tribunal, con un máximo de diez días (art. 20): usá «Otro plazo».',
    'Si la notificación fue por cédula electrónica, se tiene por hecha vencidos tres días hábiles desde que quedó disponible: poné ese día (Acuerdo Reglamentario TSJ 1103).',
    ASUETOS,
  ],
  reglas: [
    ...armar('cba-ca', ccaCba, [
    ['demanda', 'Demandar a la Administración', 30, 'la notificación del acto que agota la vía administrativa', 'art. 8'],
    ['contestacion', 'Contestar demanda, contencioso', 18, 'la notificación del traslado de la demanda', 'art. 23', 'Corre después de comparecer.'],
    ['traslado-excepciones', 'Contestar las excepciones previas, contencioso', 5, T, 'art. 27'],
    ['alegato', 'Alegato, contencioso', 9, T, 'art. 35', 'Los traslados son sucesivos: el del demandado empieza después del del actor.'],
    ['aclaratoria', 'Aclaratoria, contencioso', 3, S, 'art. 40', 'Suspende el plazo para recurrir la sentencia.'],
    ['casacion', 'Recurso de casación, contencioso', 10, S, 'art. 45'],
    ['comparecer-tsj', 'Comparecer ante el Tribunal Superior, contencioso', 3, 'la recepción de los autos en el Tribunal Superior', 'art. 46', 'Si el recurrente no comparece, el recurso queda desierto (art. 47).'],
    ['informe-tsj', 'Informe sobre el recurso ante el Tribunal Superior, contencioso', 9, T, 'art. 47'],
    ]),
    ...armar('cba-ca', (a) => supletorio(cba(a), 'art. 13 de la Ley 7182'), [
      ['traslado', 'Contestar un traslado o una vista sin plazo fijado, contencioso', 3, T, 'art. 171'],
      ['perito-control', 'Informe del perito de control, contencioso', 5, 'la notificación de la agregación del dictamen', 'art. 278'],
      ['reposicion', 'Recurso de reposición, contencioso', 3, R, 'art. 359', 'Procede contra providencias dictadas sin sustanciación (Ley 7182, art. 42).'],
      ['contestar-reposicion', 'Contestar el traslado de la reposición, contencioso', 3, T, 'art. 359'],
      ['apelacion', 'Recurso de apelación, contencioso', 5, R, 'art. 366', 'Procede solo si la Provincia es parte y en los casos del art. 43 de la Ley 7182.'],
      ['recurso-directo', 'Recurso directo (queja), contencioso', 10, DENEGATORIA, 'art. 402'],
    ]),
  ],
};

const CORDOBA_LABORAL: Regimen = {
  id: 'cba-laboral',
  jurisdiccion: 'cordoba',
  nombre: 'Laboral (Ley 7987)',
  tipoDias: 'habiles_judiciales',
  computo: labCba('art. 19'),
  gracia: { ...labCba('art. 19'), detalle: 'dentro de las dos primeras horas de oficina' },
  avisos: [
    'En el juicio común no hay plazo en días para contestar: la demanda se contesta en la audiencia de conciliación, si no hay acuerdo (arts. 47 y 51). Agendá la fecha de esa audiencia.',
    'Si la notificación fue por cédula electrónica, se tiene por hecha vencidos tres días hábiles desde que quedó disponible: poné ese día (Acuerdo Reglamentario TSJ 1103).',
    ASUETOS,
  ],
  reglas: armar('cba-lab', labCba, [
    ['contestacion-abreviado', 'Contestar demanda, procedimiento laboral abreviado', 6, D, 'art. 83 quater', 'En el mismo escrito van las excepciones y la prueba. No admite reconvención.'],
    ['traslado-abreviado', 'Contestar excepciones y ampliar la prueba, laboral abreviado', 3, T, 'art. 83 quater'],
    ['apelacion-abreviado', 'Apelar la sentencia del procedimiento laboral abreviado', 5, S, 'art. 83 septies', 'Se presenta fundado. En el abreviado solo se apela la sentencia.'],
    ['contestar-agravios-abreviado', 'Contestar agravios o adherir, laboral abreviado', 5, T, 'art. 83 septies'],
    ['contestacion-reconvencion', 'Contestar la reconvención, laboral', 3, T, 'art. 51'],
    ['ofrecer-prueba', 'Ofrecer la prueba, juicio laboral común', 6, 'la notificación del emplazamiento', 'art. 52'],
    ['incidente', 'Contestar un incidente, laboral', 3, T, 'art. 31'],
    ['nulidad', 'Plantear la nulidad de un acto, laboral', 6, 'el conocimiento del acto', 'art. 34'],
    ['recusacion', 'Recusar al tribunal de sentencia, laboral', 3, 'la notificación del avocamiento', 'art. 56'],
    ['ejecutivo-excepciones', 'Excepciones en el ejecutivo laboral', 3, 'la notificación de la citación de remate', 'art. 71'],
    ['ejecutivo-traslado', 'Contestar las excepciones del ejecutivo laboral', 3, T, 'art. 73'],
    ['multa-administrativa', 'Apelar una sanción de la autoridad del trabajo', 10, R, 'art. 81', 'Se presenta fundado ante el organismo que la dictó.'],
    ['reposicion', 'Recurso de reposición, laboral', 3, R, 'art. 92', 'Si la providencia se dictó en una audiencia, se resuelve ahí mismo.'],
    ['contestar-reposicion', 'Contestar la vista de la reposición, laboral', 3, 'la notificación de la vista', 'art. 92'],
    ['apelacion', 'Recurso de apelación, laboral', 5, R, 'art. 95', 'Se presenta fundado. Procede contra resoluciones del juez de conciliación (art. 94).'],
    ['contestar-agravios', 'Contestar agravios o adherir, laboral', 5, 'la notificación del emplazamiento', 'art. 96'],
    ['casacion', 'Recurso de casación, laboral', 10, S, 'art. 100'],
    ['recurso-directo', 'Recurso directo ante un tribunal de la misma circunscripción, laboral', 5, DENEGATORIA, 'art. 110'],
    ['recurso-directo-distinta', 'Recurso directo ante un tribunal de otra circunscripción, laboral', 10, DENEGATORIA, 'art. 110'],
  ]),
};

const CORDOBA_FAMILIA: Regimen = {
  id: 'cba-familia',
  jurisdiccion: 'cordoba',
  nombre: 'Familia (Ley 10.305)',
  tipoDias: 'habiles_judiciales',
  computo: supletorio(cba('arts. 45 y 46'), 'art. 177 de la Ley 10.305'),
  gracia: { ...supletorio(cba('art. 53'), 'art. 177 de la Ley 10.305'), detalle: 'dentro de las dos primeras horas de oficina' },
  avisos: [
    'Lo que no se notifica a domicilio queda notificado los martes y viernes, o el siguiente hábil (art. 42).',
    'Si la notificación fue por cédula electrónica, se tiene por hecha vencidos tres días hábiles desde que quedó disponible: poné ese día (Acuerdo Reglamentario TSJ 1103).',
    ASUETOS,
  ],
  reglas: [
    ...armar('cba-fam', famCba, [
    ['contestacion', 'Contestar demanda, juicio común de familia', 6, D, 'art. 77', 'En el mismo escrito van las excepciones, la reconvención y toda la prueba.'],
    ['traslado-responde', 'Contestar excepciones o reconvención, familia', 6, T, 'art. 77'],
    ['alimentos', 'Contestar la demanda de alimentos o de régimen de comunicación', 3, T, 'arts. 89 y 99 inc. 2', 'Tramita como incidente: al contestar se ofrece toda la prueba.'],
    ['incidente', 'Contestar un incidente, familia', 3, T, 'art. 99 inc. 2'],
    ['divorcio', 'Contestar el pedido de divorcio y presentar propuesta', 10, T, 'art. 95'],
    ['divorcio-propuesta', 'Contestar la propuesta reguladora del otro cónyuge, divorcio', 5, T, 'art. 95'],
    ['hechos-nuevos', 'Contestar la vista de hechos nuevos, familia', 3, 'la notificación de la vista', 'art. 80'],
    ['alegato', 'Alegar sobre el mérito de la prueba, familia', 5, T, 'art. 87', 'Los traslados son sucesivos.'],
    ['cautelar-demanda', 'Promover la acción después de una medida patrimonial previa, familia', 10, 'la traba de la medida', 'art. 74'],
    ['ejecucion-alimentos', 'Pagar en la ejecución de alimentos', 3, 'la notificación del emplazamiento', 'art. 122'],
    ['liquidacion', 'Observar la liquidación u oponer excepciones, familia', 3, 'la notificación de la vista', 'art. 122'],
    ['nulidad', 'Incidente de nulidad, familia', 6, 'el conocimiento del acto', 'art. 105'],
    ['reposicion', 'Recurso de reposición, familia', 3, R, 'art. 135', 'Si la providencia se dictó en una audiencia, se plantea ahí mismo.'],
    ['contestar-reposicion', 'Contestar la vista de la reposición, familia', 3, 'la notificación de la vista', 'art. 136'],
    ['apelacion', 'Recurso de apelación, familia', 10, R, 'art. 144', 'Se presenta fundado.'],
    ['contestar-agravios', 'Contestar agravios o adherir, familia', 10, T, 'art. 146'],
    ['queja', 'Queja por un recurso denegado, familia', 5, DENEGATORIA, 'art. 138'],
    ['casacion', 'Recurso de casación, familia', 10, S, 'art. 153'],
    ['revision', 'Recurso de revisión, familia', 30, 'el conocimiento del fraude o el hallazgo de los documentos', 'art. 169'],
    ]),
    ...armar('cba-fam', (a) => supletorio(cba(a), 'art. 177 de la Ley 10.305'), [
      ['traslado', 'Contestar un traslado o una vista sin plazo fijado, familia', 3, T, 'art. 171'],
      ['perito-control', 'Informe del perito de control, familia', 5, 'la notificación de la agregación del dictamen', 'art. 278'],
      ['aclaratoria', 'Aclaratoria, familia', 3, S, 'art. 336'],
    ]),
  ],
};

const MENDOZA_ADMINISTRATIVO: Regimen = {
  id: 'mza-administrativo',
  jurisdiccion: 'mendoza',
  nombre: 'Procedimiento administrativo (Ley 9003)',
  tipoDias: 'habiles_administrativos',
  computo: lpaMza('art. 154'),
  gracia: { ...lpaMza('art. 154'), detalle: 'hasta las diez de la mañana' },
  avisos: [
    'La feria judicial no suspende estos plazos: solo da el mismo plazo de gracia para lo notificado y vencido en esos días (art. 154).',
    'Si la Administración no contesta, la denegatoria tácita se produce a los 60 días corridos de vencido su plazo para resolver (art. 162), y desde ahí corre el plazo para demandar.',
  ],
  reglas: armar('mza-adm', lpaMza, [
    ['revocatoria', 'Recurso de revocatoria, administrativo', 15, A, 'art. 177'],
    ['jerarquico', 'Recurso jerárquico, administrativo', 15, A, 'art. 179', 'No hace falta pedir antes la revocatoria. Se presenta ante el superior elegido (art. 181).'],
    ['alzada', 'Recurso de alzada contra una entidad descentralizada', 15, A, 'art. 184', 'Es obligatorio y se presenta ante el Poder Ejecutivo.'],
    ['aclaratoria', 'Aclaratoria de un acto administrativo', 15, A, 'arts. 176 y 177', 'Se pide en el plazo de la revocatoria e interrumpe los plazos para recurrir.'],
    ['alegato', 'Alegato en el expediente administrativo', 10, PRUEBA, 'art. 166'],
    ['citacion', 'Cumplir una citación o intimación administrativa sin plazo fijado', 10, 'la notificación', 'art. 160 inc. a'],
  ], 'habiles_administrativos'),
};

const GRACIA_MZA = (ley: string) => ({ ...supletorio(mza('art. 61.III'), ley), detalle: 'dentro de las dos primeras horas hábiles, solo para escritos en papel' });
const ELECTRONICOS_MZA =
  'El plazo de gracia no rige para los escritos electrónicos (Ley 9001, art. 61.III): esos se presentan hasta las 24 horas del día del vencimiento (art. 63). Para la cédula electrónica, controlá la fecha según el art. 70 B.';

const MENDOZA_CONTENCIOSO: Regimen = {
  id: 'mza-contencioso',
  jurisdiccion: 'mendoza',
  nombre: 'Procesal administrativo (Ley 3918)',
  tipoDias: 'habiles_judiciales',
  computo: supletorio(mza('art. 63'), 'art. 76 de la Ley 3918'),
  gracia: GRACIA_MZA('art. 76 de la Ley 3918'),
  avisos: [ELECTRONICOS_MZA, ASUETOS],
  reglas: [
    ...armar('mza-ca', ccaMza, [
    ['demanda', 'Promover la acción procesal administrativa (en días corridos)', 30, 'la notificación de la decisión administrativa', 'art. 20', 'Si hubo denegación tácita, corre desde que vencieron los 60 días. La ley no dice que la feria lo suspenda.', 'corridos'],
    ['contestacion', 'Contestar demanda, acción procesal administrativa', 15, D, 'art. 42'],
    ['excepciones', 'Oponer excepciones previas, acción procesal administrativa', 8, D, 'art. 47', 'Suspende el plazo para contestar la demanda.'],
    ['traslado-excepciones', 'Contestar las excepciones previas, acción procesal administrativa', 8, T, 'art. 48'],
    ['traslado-responde', 'Contestar el traslado del responde, acción procesal administrativa', 5, T, 'art. 46'],
    ['puro-derecho', 'Argumentar en derecho cuando no hay prueba, acción procesal administrativa', 10, T, 'art. 55'],
    ['alegato', 'Alegato, acción procesal administrativa', 10, 'la notificación que pone los autos para alegar', 'art. 56'],
    ['nulidad', 'Recurso de nulidad contra la sentencia, acción procesal administrativa', 5, S, 'art. 66'],
    ['contestar-nulidad', 'Contestar el recurso de nulidad, acción procesal administrativa', 5, T, 'art. 66'],
    ]),
    ...armar('mza-ca', (a) => supletorio(mza(a), 'art. 76 de la Ley 3918'), [
      ['traslado', 'Contestar un traslado o una vista sin plazo fijado, acción procesal administrativa', 3, T, 'art. 65'],
      ['incidente', 'Contestar un incidente, acción procesal administrativa', 5, T, 'art. 93.II'],
      ['pericia', 'Observar la pericia, acción procesal administrativa', 5, 'la notificación de la agregación del dictamen', 'art. 183.IV'],
      ['reposicion', 'Recurso de reposición, acción procesal administrativa', 5, R, 'art. 131.III'],
      ['contestar-reposicion', 'Contestar la vista de la reposición, acción procesal administrativa', 3, 'la notificación de la vista', 'art. 131.IV'],
      ['aclaratoria-auto', 'Aclaratoria de un auto, acción procesal administrativa', 1, R, 'art. 132.II'],
      ['liquidacion', 'Observar la liquidación, acción procesal administrativa', 3, 'la notificación de la vista', 'art. 297'],
    ]),
    ...armar('mza-ca', (a) => supletorio(mza(a), 'art. 64 de la Ley 3918'), [
      ['aclaratoria-sentencia', 'Aclaratoria de la sentencia, acción procesal administrativa', 2, S, 'art. 132.II'],
    ]),
  ],
};

const MENDOZA_LABORAL: Regimen = {
  id: 'mza-laboral',
  jurisdiccion: 'mendoza',
  nombre: 'Laboral (Ley 2144)',
  tipoDias: 'habiles_judiciales',
  computo: supletorio(mza('art. 63'), 'art. 108 de la Ley 2144'),
  gracia: GRACIA_MZA('art. 108 de la Ley 2144'),
  avisos: [
    'La ampliación por distancia para contestar la demanda (art. 45) no está sumada: es de un día cada 100 km.',
    'La aclaratoria (art. 78) y la reposición (art. 83) corren desde que se dictó la resolución, no desde que te notificaron: contalas desde esa fecha.',
    ELECTRONICOS_MZA,
    ASUETOS,
  ],
  reglas: [
    ...armar('mza-lab', labMza, [
    ['contestacion', 'Contestar demanda laboral', 8, D, 'art. 45', 'En el mismo escrito van las defensas, las excepciones y la reconvención (art. 46).'],
    ['traslado-responde', 'Ampliar la prueba por hechos nuevos de la contestación, laboral', 3, T, 'art. 47'],
    ['traslado-reconvencion', 'Contestar la reconvención o las excepciones, laboral', 6, T, 'art. 47'],
    ['incidente', 'Contestar un incidente, laboral', 3, T, 'art. 41'],
    ['recusacion', 'Recusar por una causa nueva o desconocida, laboral', 5, 'el conocimiento de la causa', 'art. 14'],
    ['puro-derecho', 'Informar por escrito en la cuestión de puro derecho, laboral', 5, 'que queda firme la resolución que la declara', 'art. 53'],
    ['aclaratoria', 'Aclaratoria de la sentencia, laboral', 2, 'que se dicta la sentencia', 'art. 78'],
    ['reposicion', 'Recurso de reposición, laboral', 2, 'que se dicta la resolución', 'art. 83', 'Se presenta fundado. Si se dictó en una audiencia, se plantea ahí mismo.'],
    ['rebaja-salarial', 'Demandar por rebaja de salario o cambio de condiciones de trabajo', 30, 'la notificación o el cambio', 'art. 91'],
    ['apelacion-administrativa', 'Apelar una resolución de la autoridad laboral administrativa', 10, R, 'art. 84'],
    ['apelacion-multa', 'Apelar una multa de la autoridad laboral administrativa', 3, R, 'art. 104'],
    ['queja-multa', 'Ir directo a la cámara si no conceden la apelación de la multa laboral', 2, DENEGATORIA, 'art. 105'],
    ]),
    ...armar('mza-lab', (a) => supletorio(mza(a), 'art. 88 de la Ley 2144'), [
      ['monitorio-oposicion', 'Oponerse a la sentencia monitoria laboral', 5, 'la notificación de la sentencia monitoria', 'art. 235.I', 'No se puede fundar solo en las cuentas: eso se discute en la liquidación (Ley 2144, art. 88.III).'],
      ['monitorio-traslado', 'Contestar la oposición en el monitorio laboral', 5, T, 'art. 236.I'],
    ]),
    ...armar('mza-lab', (a) => supletorio(mza(a), 'art. 85 de la Ley 2144'), [
      ['extraordinario', 'Recurso extraordinario provincial, laboral', 15, S, 'art. 146.III', 'La sentencia laboral no se apela (Ley 2144, art. 85). No confíes en que la aclaratoria interrumpe el plazo: no lo hace en los casos del mismo artículo.'],
      ['contestar-extraordinario', 'Contestar el recurso extraordinario provincial, laboral', 15, T, 'art. 149.I'],
    ]),
  ],
};

const MENDOZA_FAMILIA: Regimen = {
  id: 'mza-familia',
  jurisdiccion: 'mendoza',
  nombre: 'Familia y violencia familiar (Ley 9120)',
  tipoDias: 'habiles_judiciales',
  computo: supletorio(mza('art. 63'), 'art. 3 inc. i de la Ley 9120'),
  gracia: GRACIA_MZA('art. 3 inc. i de la Ley 9120'),
  avisos: [ELECTRONICOS_MZA, ASUETOS],
  reglas: [
    ...armar('mza-fam', famMza, [
    ['contestacion', 'Contestar demanda, proceso ordinario de familia', 10, D, 'art. 49'],
    ['contestacion-abreviado', 'Contestar demanda, proceso abreviado de familia', 5, D, 'art. 63', 'Va por esta vía, entre otros, el cuidado personal, la comunicación y la filiación (art. 13 inc. 2).'],
    ['alimentos', 'Contestar la demanda de alimentos definitivos', 5, D, 'arts. 163 y 63'],
    ['divorcio', 'Contestar el pedido de divorcio y presentar propuesta', 5, T, 'art. 174'],
    ['contestacion-capacidad', 'Contestar la demanda de restricción de la capacidad', 10, D, 'art. 121'],
    ['contestacion-reconvencion', 'Contestar la reconvención, familia', 10, T, 'art. 52'],
    ['apelacion', 'Recurso de apelación, familia', 5, R, 'art. 38', 'Se interpone sin fundar, salvo los casos con plazo propio.'],
    ['forma-concesion', 'Objetar la forma en que se concedió el recurso, familia', 2, 'la notificación de la concesión', 'art. 42'],
    ['apelacion-ejecucion-alimentos', 'Apelar la sentencia en la ejecución de alimentos', 3, S, 'art. 165'],
    ['apelacion-violencia', 'Apelar una medida de protección por violencia familiar', 3, 'la notificación de la medida', 'art. 93', 'No suspende la medida.'],
    ['apelacion-adoptabilidad', 'Apelar la sentencia de adoptabilidad', 3, S, 'art. 190', 'Se presenta fundado.'],
    ['restitucion-defensas', 'Oponer defensas en la restitución internacional', 5, 'la notificación de la citación', 'art. 213'],
    ['restitucion-oposicion', 'Contestar las defensas en la restitución internacional', 5, T, 'art. 216'],
    ['restitucion-apelacion', 'Apelar en la restitución internacional', 3, R, 'arts. 214 y 220', 'Se presenta fundado.'],
    ['restitucion-traslado', 'Contestar la apelación en la restitución internacional', 3, T, 'art. 220'],
    ]),
    ...armar('mza-fam', (a) => supletorio(mza(a), 'art. 3 inc. i de la Ley 9120'), [
      ['traslado', 'Contestar un traslado o una vista sin plazo fijado, familia', 3, T, 'art. 65'],
      ['incidente', 'Contestar un incidente, familia', 5, T, 'art. 93.II'],
      ['pericia', 'Observar la pericia, familia', 5, 'la notificación de la agregación del dictamen', 'art. 183.IV'],
      ['liquidacion', 'Observar la liquidación, familia', 3, 'la notificación de la vista', 'art. 297'],
      ['monitorio-oposicion', 'Oponerse a la sentencia monitoria por alimentos', 5, 'la notificación de la sentencia monitoria', 'art. 235.I', 'Solo se admiten el pago documentado y la prescripción (Ley 9120, art. 165).'],
      ['monitorio-traslado', 'Contestar la oposición en la ejecución de alimentos', 5, T, 'art. 236.I'],
    ]),
    ...armar('mza-fam', (a) => supletorio(mza(a), 'art. 37 de la Ley 9120'), [
      ['aclaratoria-auto', 'Aclaratoria de un auto, familia', 1, R, 'art. 132.II'],
      ['aclaratoria-sentencia', 'Aclaratoria de la sentencia, familia', 2, S, 'art. 132.II'],
      ['reposicion', 'Recurso de reposición, familia', 5, R, 'art. 131.III'],
      ['contestar-reposicion', 'Contestar la vista de la reposición, familia', 3, 'la notificación de la vista', 'art. 131.IV'],
      ['agravios', 'Expresar agravios, familia', 5, 'la notificación del decreto de Cámara', 'art. 137.I'],
      ['contestar-agravios', 'Contestar agravios, familia', 5, T, 'art. 137.II'],
      ['apelacion-abreviada', 'Fundar o contestar la apelación abreviada, familia', 3, 'la notificación', 'art. 142.I'],
      ['recurso-directo', 'Recurso directo por apelación denegada, familia', 3, DENEGATORIA, 'art. 143.I'],
      ['extraordinario', 'Recurso extraordinario provincial, familia', 15, R, 'art. 146.III', 'No confíes en que la aclaratoria interrumpe el plazo: no lo hace en los casos del mismo artículo.'],
      ['contestar-extraordinario', 'Contestar el recurso extraordinario provincial, familia', 15, T, 'art. 149.I'],
    ]),
  ],
};

export const FUEROS: Regimen[] = [
  NACION_LABORAL,
  CABA_ADMINISTRATIVO,
  PBA_LABORAL,
  PBA_FAMILIA,
  PBA_CONTENCIOSO,
  PBA_ADMINISTRATIVO,
  CORDOBA_LABORAL,
  CORDOBA_FAMILIA,
  CORDOBA_CONTENCIOSO,
  CORDOBA_ADMINISTRATIVO,
  MENDOZA_LABORAL,
  MENDOZA_FAMILIA,
  MENDOZA_CONTENCIOSO,
  MENDOZA_ADMINISTRATIVO,
];
