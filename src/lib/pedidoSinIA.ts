// Qué documentos y datos pedir cuando el problema se definió sin IA: una lista
// fija por tema de familia, la misma que después usan los escritos por bloques.
// Lo que el relato ya cuenta no se vuelve a preguntar.
import { RUBROS } from '../../supabase/functions/_shared/estimado';

import { esDeViaje } from './escritos/autorizacion-viaje';
import { esDeAlimentos } from './escritos/demanda-alimentos';
import { esDeCuidado } from './escritos/demanda-cuidado';
import { esDeDivorcio } from './escritos/demanda-divorcio';
import type { Problema } from './tipos';

type Pregunta = {
  texto: string;
  /** Si el relato ya lo dice, no se pregunta. */
  yaDicho?: RegExp;
  /** Cómo se lo pregunta en el mensaje, si va con más detalle. */
  alCliente?: string;
};
type Tema = { es: (c: { titulo: string; materia: string | null }) => boolean; documentos: string[]; preguntas: Pregunta[] };

// Lo que sirve para más de un tema se escribe igual, para que salga una sola vez.
const PARTIDAS = 'Partida de nacimiento de cada hijo o hija';
const DNI = 'DNI propio y de los hijos';
const MEDIACION = 'Constancia de la mediación, si ya la hicieron';
const ESCUELA = 'Constancia de la escuela';
const ALQUILER = 'Contrato de alquiler y recibos, si la vivienda es alquilada';
const DOMICILIO: Pregunta = { texto: '¿Cuál es el domicilio de la otra parte?', yaDicho: /(?:padre|madre|demandad[oa]|progenitor|c[oó]nyuge|contraparte|otra parte)\s+vive en|domicilio de(?:l| la)/i };
const TESTIGOS: Pregunta = { texto: '¿Quiénes pueden declarar como testigos, con nombre y domicilio?' };
const CON_QUIEN: Pregunta = { texto: '¿Con quién viven los hijos y desde cuándo?', yaDicho: /\bvive[n]? con\b/i };

const TEMAS: Tema[] = [
  {
    es: esDeAlimentos,
    documentos: [
      PARTIDAS,
      DNI,
      MEDIACION,
      ALQUILER,
      'Comprobantes de gastos en comida, salud, ropa y actividades',
      ESCUELA,
      'Recibo de sueldo de la otra parte o datos de su trabajo',
      'Mensajes sobre los pagos y comprobantes de lo que aportó, si aportó algo',
      'Sentencia o convenio anterior de alimentos, si existe',
      'Carta documento con aviso de recibo, si hubo un reclamo',
    ],
    preguntas: [
      CON_QUIEN,
      { texto: '¿Qué aporta la otra parte y desde cuándo?', yaDicho: /\baporta\b|\baport[oó]\b|\bno paga\b/i },
      { texto: '¿En qué trabaja la otra parte y cuánto gana, aproximadamente?', yaDicho: /\btrabaja (?:en|como|de)\b[^]*\bgana\b/i },
      {
        texto: '¿Cuánto se gasta por mes en los hijos?',
        yaDicho: /\bgasta|\bgastos\b/i,
        alCliente: `¿Cuánto se gasta por mes en los hijos en cada cosa: ${RUBROS.map((r) => r.nombre.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1')}? Si no sabés el detalle, decime el total.`,
      },
      { texto: '¿Ya hicieron la mediación y cómo terminó?', yaDicho: /mediaci[oó]n/i },
      { texto: '¿Hay una cuota fijada por un juez o por un convenio?', yaDicho: /cuota fijada|convenio|sentencia/i },
      DOMICILIO,
      TESTIGOS,
    ],
  },
  {
    es: esDeDivorcio,
    documentos: [
      'Partida de matrimonio',
      PARTIDAS,
      DNI,
      'Título de la vivienda, si es propia',
      ALQUILER,
      'Títulos de autos, inmuebles y otros bienes',
      'Comprobantes de las deudas',
      'Recibos de sueldo de los dos',
    ],
    preguntas: [
      { texto: '¿Desde cuándo están separados?', yaDicho: /\bsepar(?:aron|ad[oa]s|ó)\b/i },
      { texto: '¿El otro cónyuge está de acuerdo con el divorcio?', yaDicho: /de acuerdo|com[uú]n acuerdo/i },
      { texto: '¿Cuál fue el último domicilio en común?', yaDicho: /[uú]ltimo domicilio/i },
      { texto: '¿Quién se queda en la vivienda?' },
      { texto: '¿Qué bienes y qué deudas tienen?' },
      DOMICILIO,
    ],
  },
  {
    es: esDeCuidado,
    documentos: [PARTIDAS, DNI, MEDIACION, ESCUELA, 'Turnos y controles médicos', 'Mensajes sobre el cuidado y las visitas', 'Sentencia o convenio anterior sobre el cuidado, si existe'],
    preguntas: [
      CON_QUIEN,
      { texto: '¿Qué días y horarios están con el otro progenitor?' },
      { texto: '¿Quién los lleva a la escuela, al médico y a sus actividades?' },
      { texto: '¿Ya hicieron la mediación y cómo terminó?', yaDicho: /mediaci[oó]n/i },
      DOMICILIO,
      TESTIGOS,
    ],
  },
  {
    es: esDeViaje,
    documentos: [
      PARTIDAS,
      'DNI o pasaporte del hijo o la hija y de quien viaja',
      'Pasajes o reservas, de ida y de vuelta',
      'Mensajes en los que se pidió la autorización al otro progenitor',
      'Algo que muestre el motivo del viaje, como una invitación',
      ESCUELA,
    ],
    preguntas: [
      { texto: '¿A dónde viajan, qué día salen y qué día vuelven?' },
      { texto: '¿Con quién viaja el hijo o la hija?' },
      { texto: '¿El otro progenitor se negó, no contestó o no se sabe dónde está?', yaDicho: /se neg[oó]|no contest[oó]|no se sabe d[oó]nde/i },
      DOMICILIO,
    ],
  },
];

type Base = Pick<Problema, 'titulo' | 'materia' | 'hechos' | 'pretension' | 'documentos' | 'preguntas' | 'preguntas_cliente'> & { sin_ia?: boolean };

/** Completa lo que hay que pedir en un problema definido sin IA. Lo que ya tenga cargado no se toca. */
export function conPedidoSinIA<T extends Base>(p: T): T {
  if (!p.sin_ia || (p.documentos?.trim() && p.preguntas?.trim())) return p;
  const temas = TEMAS.filter((t) => t.es({ titulo: p.titulo, materia: p.materia }));
  if (temas.length === 0) return p;
  const relato = `${p.hechos ?? ''}\n${p.pretension ?? ''}`;
  const documentos = [...new Set(temas.flatMap((t) => t.documentos))];
  // Una misma pregunta puede estar en dos temas.
  const preguntas = [...new Map(temas.flatMap((t) => t.preguntas).map((q) => [q.texto, q])).values()].filter((q) => !q.yaDicho?.test(relato));
  const propias = !p.preguntas?.trim();
  return {
    ...p,
    documentos: p.documentos?.trim() ? p.documentos : `Hay que pedirle: ${documentos.join('; ')}.`,
    preguntas: propias ? preguntas.map((q) => q.texto).join('\n') || null : p.preguntas,
    // Ya están escritas para el cliente: el mensaje se arma sin pasar por la IA.
    preguntas_cliente: propias && !p.preguntas_cliente?.length ? preguntas.map((q) => ({ pregunta: q.texto, texto: q.alCliente ?? q.texto })) : p.preguntas_cliente,
  };
}
