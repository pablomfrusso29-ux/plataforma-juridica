/**
 * Caducidad de instancia fuera de Tierra del Fuego. Cada plazo sale del código
 * de esa jurisdicción, leído en la Biblioteca (texto actualizado de SAIJ, diciembre de 2026).
 *
 * Lo que no surge del texto leído no se completa por analogía: devuelve
 * «confirmar» y la pantalla lo muestra sin semáforo.
 */

import type { Instancia, MotivoPausa, ReglaCaducidad, TipoProceso } from './caducidad';
import type { Fuente } from './calendario';
import type { JurisdiccionConPlazos } from './jurisdicciones';

export type Provincia = Exclude<JurisdiccionConPlazos, 'tdf'>;

const NACION = 'https://www.argentina.gob.ar/normativa/nacional/ley-17454-16547/actualizacion';
const provincial = (tramo: string) => {
  const [ley, codigo] = tramo.split('/');
  return `https://www.argentina.gob.ar/normativa/provincial/ley-${ley}-123456789-0abc-defg-${codigo}/actualizacion`;
};

const ley = (nombre: string, url: string) => (articulo: string): Fuente => ({ norma: `${nombre}, ${articulo}`, url, oficial: true });

/** El código procesal de cada jurisdicción. */
const CODIGO: Record<Provincia, (articulo: string) => Fuente> = {
  nacion: ley('CPCCN', NACION),
  pba: ley('CPCC (PBA), Decreto-Ley 7425/68', provincial('7425/524-7000bvorpyel')),
  caba: ley('Ley 189 (CABA)', provincial('189/981-0000xvorpyel')),
  cordoba: ley('Ley 8465 (Córdoba)', provincial('8465/564-8000ovorpyel')),
  mendoza: ley('Ley 9001 (Mendoza)', provincial('9001/100-9000mvorpyel')),
};

/** SAIJ publica la 12.008 con la numeración corrida: se cita y se enlaza el texto oficial. */
const ccaPba = ley('Ley 12.008 (PBA)', 'https://normas.gba.gob.ar/documentos/bqjMwcn6.html');
const laboralPba = ley('Ley 15.057 (PBA)', provincial('15057/750-5100bvorpyel'));
const amparoCaba = ley('Ley 2145 (CABA)', provincial('2145/541-2000xvorpyel'));
const laboralCaba = ley('Ley 6790 (CABA)', provincial('6790/097-6000xvorpyel'));
const contenciosoCordoba = ley('Ley 7182 (Córdoba)', provincial('7182/281-7000ovorpyel'));
const amparoCordoba = ley('Ley 4915 (Córdoba)', provincial('4915/519-4000ovorpyel'));
const laboralCordoba = ley('Ley 7987 (Córdoba)', provincial('7987/789-7000ovorpyel'));
const contenciosoMendoza = ley('Ley 3918 (Mendoza)', provincial('3918/819-3000mvorpyel'));
const laboralMendoza = ley('Ley 2144 (Mendoza)', provincial('2144/441-2000mvorpyel'));

const PLAZO: Record<number, string> = { 1: 'un mes', 3: 'tres meses', 6: 'seis meses', 12: 'un año' };
const meses = (cantidad: 1 | 3 | 6 | 12, fuente: Fuente, notas: string[] = []): ReglaCaducidad => ({
  corre: true,
  cantidad,
  unidad: 'meses',
  plazo: PLAZO[cantidad],
  fuente,
  notas,
});
const noCorre = (motivo: string, fuente: Fuente): ReglaCaducidad => ({ corre: false, motivo, fuente });
const confirmar = (motivo: string, fuente: Fuente | null = null): ReglaCaducidad => ({ corre: 'confirmar', motivo, fuente });

const EN_EJECUCION = 'En la ejecución de sentencia no hay caducidad.';
export const EN_EJECUCION_SALVO_AJENOS =
  'En la ejecución de sentencia no hay caducidad, salvo en los incidentes que no guarden relación estricta con la ejecución forzada.';
const EN_EJECUCION_SALVO_INCIDENTES = 'En la ejecución de sentencia no hay caducidad, salvo en los incidentes.';
const EN_VOLUNTARIOS = 'En los procesos sucesorios y voluntarios no hay caducidad.';

const REGLAS: Record<Provincia, (tipo: TipoProceso, instancia: Instancia) => ReglaCaducidad> = {
  nacion(tipo, instancia) {
    const c = CODIGO.nacion;
    if (tipo === 'laboral') return confirmar('Falta leer la caducidad en el procedimiento laboral nacional (Ley 18.345).');
    if (tipo === 'amparo') return confirmar('Falta leer la caducidad en el amparo nacional (Ley 16.986).');
    if (instancia === 'incidente_caducidad') return meses(1, c('art. 310, inc. 4'));
    if (instancia === 'incidente') return meses(3, c('art. 310, inc. 2'));
    if (tipo === 'ejecucion_sentencia') return noCorre(EN_EJECUCION_SALVO_AJENOS, c('art. 313, inc. 1'));
    if (tipo === 'voluntario') return noCorre(EN_VOLUNTARIOS, c('art. 313, inc. 2'));
    if (instancia === 'recurso') return meses(3, c('art. 310, inc. 2'));
    if (tipo === 'ordinario' || tipo === 'contencioso') return meses(6, c('art. 310, inc. 1'));
    if (tipo === 'sumario' || tipo === 'contencioso_sumario') {
      return confirmar('El artículo no menciona el juicio sumario. Si tramita como ordinario o sumarísimo, elegí ese tipo.', c('art. 310'));
    }
    return meses(3, c('art. 310, inc. 2'));
  },

  pba(tipo, instancia) {
    const c = CODIGO.pba;
    if (tipo === 'laboral') {
      return confirmar('La Ley 15.057 prevé seis meses, o tres en los sumarísimos, con intimación previa. Falta confirmar si ya rige en tu tribunal.', laboralPba('art. 11'));
    }
    if (tipo === 'amparo' || tipo === 'ejecucion_fiscal') return confirmar('Falta confirmar qué plazo de caducidad se aplica a este proceso en la Provincia.');
    if (tipo.startsWith('contencioso')) {
      if (instancia !== 'primera') return confirmar('El artículo no aclara el plazo en los recursos y los incidentes.', ccaPba('art. 62'));
      return tipo === 'contencioso' ? meses(6, ccaPba('art. 62')) : meses(3, ccaPba('art. 62'));
    }
    if (instancia === 'incidente' || instancia === 'incidente_caducidad') return confirmar('El artículo no menciona los incidentes.', c('art. 310'));
    if (tipo === 'ejecucion_sentencia') return noCorre(EN_EJECUCION, c('art. 313, inc. 1'));
    if (tipo === 'voluntario') return noCorre('En los procesos sucesorios y voluntarios no hay caducidad, salvo que se suscite controversia.', c('art. 313, inc. 2'));
    if (tipo === 'ejecucion_especial') return confirmar('El artículo menciona el juicio ejecutivo, no las ejecuciones especiales.', c('art. 310, inc. 3'));
    if (tipo !== 'ordinario') return meses(3, c('art. 310, inc. 3'));
    if (instancia === 'recurso') return meses(3, c('art. 310, inc. 2'));
    return meses(6, c('art. 310, inc. 1'), ['Si tramita en la justicia de paz, el plazo es de tres meses (art. 310, inc. 2).']);
  },

  caba(tipo, instancia) {
    const c = CODIGO.caba;
    if (tipo === 'laboral') {
      return confirmar('La Ley 6790 prevé seis meses, con intimación previa de diez días. Falta confirmar si ya rige.', laboralCaba('art. 36'));
    }
    if (tipo === 'amparo') {
      return { corre: true, cantidad: 30, unidad: 'dias', plazo: '30 días', fuente: amparoCaba('art. 23'), notas: ['Si es un amparo colectivo, el plazo es de 60 días (art. 23).'] };
    }
    if (instancia === 'incidente_caducidad') return meses(1, c('art. 262, inc. 1'));
    if (instancia === 'incidente') return meses(3, c('art. 262, inc. 2'));
    if (tipo === 'ejecucion_sentencia') return noCorre(EN_EJECUCION_SALVO_AJENOS, c('art. 265, inc. 1'));
    if (tipo === 'voluntario') return confirmar('El código de la Ciudad no menciona los procesos sucesorios ni los voluntarios. Si tramita en la justicia nacional, cambiá la jurisdicción a Nación.', c('art. 265'));
    return instancia === 'recurso' ? meses(3, c('art. 262, inc. 2')) : meses(6, c('art. 262, inc. 1'));
  },

  cordoba(tipo, instancia) {
    const c = CODIGO.cordoba;
    if (tipo === 'laboral') return confirmar('En el fuero laboral impulsa el tribunal. Falta confirmar si igual puede haber perención.', laboralCordoba('art. 15'));
    if (tipo === 'amparo') {
      return confirmar('La ley prevé tres meses en los amparos contra el Estado. Falta confirmar cómo se cuenta la feria y qué pasa en los demás.', amparoCordoba('art. 17 bis'));
    }
    if (tipo === 'ejecucion_fiscal') return confirmar('Falta confirmar qué plazo de perención se aplica a la ejecución fiscal provincial.');
    if (tipo.startsWith('contencioso')) {
      if (instancia !== 'primera') return confirmar('El artículo no aclara el plazo en los recursos y los incidentes.', contenciosoCordoba('art. 55'));
      return meses(12, contenciosoCordoba('art. 55'));
    }
    if (instancia === 'incidente_caducidad') return meses(1, c('art. 339, inc. 4'));
    if (instancia === 'incidente') return meses(6, c('art. 339, inc. 2'));
    if (tipo === 'ejecucion_sentencia') return noCorre(EN_EJECUCION_SALVO_INCIDENTES, c('art. 342, inc. 1'));
    if (tipo === 'voluntario') return noCorre(EN_VOLUNTARIOS, c('art. 342, inc. 2'));
    return instancia === 'recurso' ? meses(6, c('art. 339, inc. 2')) : meses(12, c('art. 339, inc. 1'));
  },

  mendoza(tipo, instancia) {
    const c = CODIGO.mendoza;
    const incidente = instancia === 'incidente' || instancia === 'incidente_caducidad';
    if (tipo === 'amparo' || tipo === 'ejecucion_fiscal') return confirmar('Falta confirmar qué plazo de caducidad se aplica a este proceso en Mendoza.');
    if (tipo.startsWith('contencioso')) {
      if (incidente) return confirmar('La ley no aclara el plazo en los incidentes.', contenciosoMendoza('art. 31'));
      return instancia === 'recurso' ? meses(3, contenciosoMendoza('art. 32')) : meses(6, contenciosoMendoza('art. 31'));
    }
    if (tipo === 'laboral') {
      const f = laboralMendoza('art. 19 bis');
      if (instancia === 'recurso') return noCorre('Una vez admitida la prueba ya no hay caducidad.', f);
      return meses(12, f, ['Antes de tramitar el pedido se notifica al trabajador, que tiene diez días hábiles para instar el proceso (art. 19 bis).']);
    }
    if (incidente) return meses(6, c('art. 78.III'));
    if (instancia === 'recurso') return noCorre('En segunda instancia no hay caducidad.', c('art. 78.II'));
    if (tipo === 'ejecucion_sentencia') return noCorre(EN_EJECUCION_SALVO_INCIDENTES, c('art. 78.II'));
    if (tipo === 'voluntario') return confirmar('El artículo no menciona los procesos sucesorios ni los voluntarios.', c('art. 78'));
    const monitorio = tipo === 'ejecutivo' || tipo === 'ejecucion_especial';
    return meses(6, c('art. 78.I'), [
      monitorio
        ? 'Si es monitorio, puede caducar hasta que se notifica la sentencia monitoria. Después, solo la oposición (art. 78.II).'
        : 'En los procesos de familia no hay caducidad, salvo los patrimoniales entre personas capaces (Ley 9120, arts. 3, inc. h, y 4).',
    ]);
  },
};

export const reglaProvincial = (j: Provincia, tipo: TipoProceso, instancia: Instancia) => REGLAS[j](tipo, instancia);

/**
 * En Mendoza la primera instancia solo caduca hasta que el juez se pronuncia
 * sobre la prueba o declara la cuestión de puro derecho. Nulo donde no rige.
 */
export function topeDePrueba(j: JurisdiccionConPlazos, tipo: TipoProceso, instancia: Instancia): Fuente | null {
  if (j !== 'mendoza' || instancia !== 'primera' || tipo.startsWith('contencioso') || tipo === 'amparo' || tipo === 'ejecucion_fiscal') return null;
  return tipo === 'laboral' ? laboralMendoza('art. 19 bis') : CODIGO.mendoza('art. 78.II');
}

/** De dónde sale que ese tiempo no se cuenta; nulo si el código leído no lo prevé. */
const PAUSAS: Record<Provincia, Record<MotivoPausa, string | null>> = {
  nacion: { suspension: 'art. 311', tribunal: 'art. 313, inc. 3', sentencia: 'art. 313, inc. 4', mediacion: null },
  pba: { suspension: 'art. 311', tribunal: 'art. 313, inc. 3', sentencia: 'art. 313, inc. 3', mediacion: null },
  caba: { suspension: 'art. 263', tribunal: 'art. 265, inc. 2', sentencia: 'art. 265, inc. 3', mediacion: null },
  cordoba: { suspension: 'art. 340', tribunal: 'art. 342, inc. 3', sentencia: 'art. 342, inc. 3', mediacion: null },
  mendoza: { suspension: 'art. 79.II', tribunal: 'art. 79.II', sentencia: 'art. 79.II', mediacion: null },
};
export function pausaProvincial(j: Provincia, motivo: MotivoPausa): Fuente | null {
  const articulo = PAUSAS[j][motivo];
  return articulo ? CODIGO[j](articulo) : null;
}

/** Qué conviene saber antes de anotar una suspensión. */
export const AVISO_SUSPENSION: Record<JurisdiccionConPlazos, string> = {
  tdf: 'No se descuenta si para reanudarlo hacía falta un acto de quien tiene que impulsar el proceso (art. 327.2).',
  nacion: 'No se descuenta si para reanudarlo hacía falta un acto de quien tiene que impulsar el proceso (art. 311).',
  pba: 'Se descuenta el tiempo suspendido por acuerdo de las partes o por el juez (art. 311).',
  caba: 'No se descuenta si para reanudarlo hacía falta un acto de quien tiene que impulsar el proceso (art. 263).',
  cordoba: 'Si lo dispuso el tribunal, no se descuenta cuando para reanudarlo hacía falta un acto de quien tiene que impulsar el proceso (art. 340).',
  mendoza: 'Solo vale si se paralizó por fuerza mayor o por una causa ajena a las partes (art. 79.II). Un acuerdo entre las partes no alcanza.',
};

export type TextosCaducidad = {
  /** Cómo se declara, para quien tiene que impulsar. */
  declaracion: string;
  /** Hasta cuándo se puede pedir, para la otra parte. */
  pedido: string;
  /** Qué hacer si la otra parte se movió con el plazo ya cumplido. */
  tardia: string;
  /** Artículo que hace valer la prescripción más corta. */
  prescripcion: string | null;
  /** Artículos que acompañan al del plazo en el escrito. */
  acompanan: string;
  /** Si se cuenta la feria y por qué. */
  feria: string;
};

const SIN_CONSENTIR = 'Pedila antes de consentir cualquier actuación posterior al vencimiento';
const SI_NO_CONSENTISTE = 'Todavía podés pedir la caducidad si no la consentiste';
const SIN_FERIAS = 'No se cuentan las ferias judiciales';

export const TEXTOS: Record<JurisdiccionConPlazos, TextosCaducidad> = {
  tdf: {
    declaracion: 'Antes de declararla de oficio, el juez intima a las partes a instar el trámite en cinco días (art. 332).',
    pedido: `${SIN_CONSENTIR} (art. 331.1).`,
    tardia: `${SI_NO_CONSENTISTE} (art. 331.1).`,
    prescripcion: 'art. 326.3',
    acompanan: '327 y 331.1',
    feria: `${SIN_FERIAS} (art. 327.1).`,
  },
  nacion: {
    declaracion: 'También puede declararse de oficio, sin intimación previa (art. 316).',
    pedido: `${SIN_CONSENTIR} (art. 315).`,
    tardia: `${SI_NO_CONSENTISTE} (art. 315).`,
    prescripcion: 'art. 310, inc. 3',
    acompanan: '311 y 315',
    feria: `${SIN_FERIAS} (art. 311).`,
  },
  pba: {
    declaracion: 'Antes de declararla se intima por cinco días, por única vez (art. 315). También puede declararse de oficio (art. 316).',
    pedido: `${SIN_CONSENTIR} (art. 315).`,
    tardia: `${SI_NO_CONSENTISTE} (art. 315).`,
    prescripcion: 'art. 310, inc. 4',
    acompanan: '311 y 315',
    feria: `${SIN_FERIAS} (art. 311).`,
  },
  caba: {
    declaracion: 'Antes de declararla se intima por cinco días, solo la primera vez (art. 267). También puede declararse de oficio (art. 268).',
    pedido: `${SIN_CONSENTIR} (art. 267).`,
    tardia: `${SI_NO_CONSENTISTE} (art. 267).`,
    prescripcion: null,
    acompanan: '263 y 267',
    feria: `${SIN_FERIAS} (art. 263).`,
  },
  cordoba: {
    declaracion: 'Solo se declara a pedido de parte (art. 339).',
    pedido: 'Solo se declara si la pedís (arts. 339 y 343).',
    tardia: 'Revisá si todavía podés pedir la perención.',
    prescripcion: 'art. 339, inc. 3',
    acompanan: '340 y 343',
    feria: 'La feria de enero se descuenta solo en los plazos de seis meses o menos (art. 340).',
  },
  mendoza: {
    declaracion: 'Solo se declara a pedido de parte (art. 79.IV).',
    pedido: 'Si hay un acto de impulso posterior, tenés cinco días desde que lo conocés para pedirla (art. 79.V).',
    tardia: 'Podés pedir la caducidad dentro de los cinco días de haberla conocido (art. 79.V).',
    prescripcion: null,
    acompanan: '79',
    feria: 'Se cuentan días corridos, también los de feria (art. 79.III).',
  },
};
