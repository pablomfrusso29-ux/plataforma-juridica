/**
 * Plazos de fondo: los que fija el Código Civil y Comercial para iniciar un
 * reclamo, iguales en todo el país. Corren aunque no haya juicio, así que van
 * aparte del plazo procesal: un caso puede tener los dos.
 *
 * La IA elige el plazo y copia las fechas del relato; la cuenta y la norma las
 * pone este archivo, que usan la app y el servidor. Los textos de los arts. 6,
 * 442, 523, 525, 2567 y 2569 se leyeron el 1/1/2027 en el texto actualizado de
 * la Ley 26.994 (argentina.gob.ar).
 */

const URL = 'https://www.argentina.gob.ar/normativa/nacional/ley-26994-235975/actualizacion';
const ccyc = (articulo: string) => ({ norma: `Código Civil y Comercial (Ley 26.994), ${articulo}`, url: URL, oficial: true });

export type ReglaDeFondo = {
  id: string;
  /** El reclamo, en corto. */
  nombre: string;
  /** A qué reclamo corresponde: sigue a «Plazo para». */
  reclamo: string;
  /** Cuándo elegirla. Lo lee solo la IA. */
  cuando: string;
  meses: number;
  /** Desde qué hecho corre. */
  desde: string;
  fuente: { norma: string; url: string; oficial: boolean };
  nota: string;
};

const SIN_PAUSA = 'Es un plazo de caducidad: no se suspende ni se interrumpe, salvo que una ley diga lo contrario (art. 2567). No cuentes con que negociar o ir a mediación lo frene si no encontraste esa norma.';

export const COMPUTO_DE_FONDO = ccyc('art. 6');

export const REGLAS_DE_FONDO: ReglaDeFondo[] = [
  {
    id: 'fondo-compensacion-convivencia',
    nombre: 'Compensación económica',
    reclamo: 'reclamar la compensación económica',
    cuando: 'Compensación económica entre convivientes, si la convivencia ya terminó. Corre desde el cese (art. 523 CCyC: entre otras causas, la separación, el acuerdo, la voluntad de uno notificada fehacientemente o la muerte).',
    meses: 6,
    desde: 'el cese de la convivencia',
    fuente: ccyc('art. 525'),
    nota: `${SIN_PAUSA} Corre desde cualquiera de las causas de cese del art. 523.`,
  },
  {
    id: 'fondo-compensacion-divorcio',
    nombre: 'Compensación económica',
    reclamo: 'reclamar la compensación económica',
    cuando: 'Compensación económica entre cónyuges, solo si ya hay sentencia de divorcio. Corre desde que se dictó la sentencia, no desde la separación.',
    meses: 6,
    desde: 'la sentencia de divorcio',
    fuente: ccyc('art. 442'),
    nota: `${SIN_PAUSA} Corre desde que se dictó la sentencia, no desde la separación de hecho.`,
  },
];

export type FechaDeInicio = {
  /** AAAA-MM-DD. */
  fecha: string;
  /** De dónde sale: quién lo dice o qué papel. */
  segun: string;
  /** No es segura: aproximada, discutida o calculada por lo que se dijo. */
  dudosa: boolean;
};

export type PlazoDeFondoGuardado = {
  regla_id: string;
  /** A quién se le vence: si reclama la otra parte, no es un vencimiento del cliente. */
  corre_para: 'cliente' | 'contraria';
  fechas: FechaDeInicio[];
};

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaReal = (f: string) => ES_FECHA.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`)) && new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) === f;

/** De fecha a fecha; si en el mes del vencimiento no existe ese día, el último del mes (art. 6 CCyC). */
export function sumarMesesDeFechaAFecha(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

export type PlazoDeFondo = {
  regla: ReglaDeFondo;
  corre_para: PlazoDeFondoGuardado['corre_para'];
  /** Un vencimiento por cada fecha posible, primero el más próximo: el más prudente. */
  vencimientos: (FechaDeInicio & { vence: string })[];
};

/** Lee lo guardado y hace la cuenta con cada fecha. Lo que no reconoce, lo saltea. */
export function plazosDeFondo(guardados: unknown): PlazoDeFondo[] {
  if (!Array.isArray(guardados)) return [];
  return (guardados as PlazoDeFondoGuardado[]).flatMap((g) => {
    const regla = REGLAS_DE_FONDO.find((r) => r.id === g?.regla_id);
    if (!regla) return [];
    const vencimientos = (Array.isArray(g.fechas) ? g.fechas : [])
      .filter((f) => fechaReal(f.fecha))
      .map((f) => ({ ...f, vence: sumarMesesDeFechaAFecha(f.fecha, regla.meses) }))
      .sort((x, y) => x.fecha.localeCompare(y.fecha));
    return [{ regla, corre_para: g.corre_para === 'contraria' ? ('contraria' as const) : ('cliente' as const), vencimientos }];
  });
}

/** Lo que devolvió la IA, listo para guardar: reglas que existen, una vez cada una, y fechas reales sin repetir. */
export function fondoParaGuardar(salida: unknown, limpiar: (t: string) => string = (t) => t): PlazoDeFondoGuardado[] {
  if (!Array.isArray(salida)) return [];
  return (salida as PlazoDeFondoGuardado[])
    .filter((g, i, xs) => REGLAS_DE_FONDO.some((r) => r.id === g.regla_id) && xs.findIndex((x) => x.regla_id === g.regla_id) === i)
    .map((g) => ({
      regla_id: g.regla_id,
      corre_para: g.corre_para === 'contraria' ? 'contraria' : 'cliente',
      fechas: (g.fechas ?? [])
        .filter((f, i, xs) => fechaReal(f.fecha) && xs.findIndex((x) => x.fecha === f.fecha) === i)
        .map((f) => ({ fecha: f.fecha, segun: limpiar(f.segun ?? '').trim(), dudosa: !!f.dudosa })),
    }));
}

/** 2027-03-09 → 09/03/2027. */
export const fechaCorta = (iso: string) => iso.split('-').reverse().join('/');

/** El plazo con sus cuentas ya hechas, para que lo lea la IA en los pedidos que siguen. */
export function fondoParaLaIA(guardados: unknown): string {
  return plazosDeFondo(guardados)
    .map(({ regla, corre_para, vencimientos }) => {
      const quien = corre_para === 'contraria' ? ' (le corre a la otra parte)' : '';
      const cuentas = vencimientos.map((v) => `contado desde el ${fechaCorta(v.fecha)}${v.segun ? ` (${v.segun})` : ''} vence el ${fechaCorta(v.vence)}`);
      return `Plazo para ${regla.reclamo}${quien}: ${regla.meses} meses desde ${regla.desde}, ${regla.fuente.norma}. ${cuentas.length ? `${cuentas.join('; ')}.` : 'Falta la fecha desde la que corre.'}`;
    })
    .join('\n');
}

/** Los plazos de fondo que se le ofrecen a la IA. */
export const BLOQUE_DE_FONDO = `<plazos_de_fondo>\n${REGLAS_DE_FONDO.map((r) => `${r.id}: ${r.cuando}`).join('\n')}\n</plazos_de_fondo>`;

export const INSTRUCCIONES_DE_FONDO = `En de_fondo van los plazos de <plazos_de_fondo> que están corriendo o pueden haber vencido, aunque el paso de ahora sea otro y aunque también haya un plazo procesal. Si ninguno aplica o ese reclamo ya se demandó en término, lista vacía. En cada uno: regla_id; corre_para, "cliente" si el reclamo es del cliente y "contraria" si lo puede hacer la otra parte; y fechas, todas las fechas posibles del hecho desde el que corre:
   - fecha: AAAA-MM-DD, del relato, las respuestas o los papeles. Si se sabe solo el mes o es aproximada («a mediados de marzo», «hace unos cuatro meses», contados desde la fecha de la consulta), el primer día que puede ser. No la inventes: si no hay ningún dato para ubicarla, fechas vacía.
   - segun: en menos de quince palabras, quién lo dice o qué papel, por su rol, y si es aproximada.
   - dudosa: true si es aproximada, si alguien la discute o si hay otra versión.
   Si hay versiones distintas, una entrada por cada una: no elijas. La app calcula el vencimiento con cada fecha: no lo calcules vos ni digas que hay que controlarlo a mano.
   No confundas estos plazos con otros que duran lo mismo. Los seis meses para demandar desde la interpelación al que debe alimentos son de los alimentos, no de la compensación económica. Cada vez que nombres un plazo, en cualquier campo, decí a qué reclamo corresponde.`;

/**
 * Saca del texto para el abogado la parte que habla de cómo trabaja la app
 * («Ninguna regla de la lista…: »). Los análisis ya guardados pueden traerla.
 */
export function sinReglasInternas(texto: string | null | undefined): string | null {
  const limpio = (texto ?? '')
    .replace(/(^|[.!?]\s+)(?:no hay|ning[uú]n[ao]?)\b[^.:;]*?\b(?:de la lista|de las listas|reglas? cargadas?|reglas? de plazos)\b[^.:;]*(?:[.:;]\s*|$)/gi, '$1')
    .trim();
  return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : null;
}
