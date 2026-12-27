/**
 * Feriados locales y ferias judiciales fuera de Tierra del Fuego, leídos el
 * 23 y el 27/12/2026.
 *
 * Mismo criterio que el resto del motor: lo que se leyó en la fuente oficial es
 * inhábil; lo que solo se encontró en una fuente secundaria queda como
 * `no_laborable`, es decir, se cuenta como hábil y se avisa.
 *
 * Mantenimiento anual: feria de invierno (`INVIERNO`) y asuetos de fin de año.
 */

import type { DiaEspecial, Feria, Fuente } from './calendario';
import { domingoDePascua, fecha, sumar } from './fechas';
import type { JurisdiccionConPlazos } from './jurisdicciones';

type Otra = Exclude<JurisdiccionConPlazos, 'tdf'>;

const PAPA = 'https://www.boletinoficial.gob.ar/detalleAviso/primera/348022/20260928';
const VISITA = 'Visita del Papa León XIV';
const SAIJ = 'https://www.argentina.gob.ar/normativa/provincial';

/** Feria de enero, que rige todos los años. */
const ENERO: Record<Otra, { fuente: Fuente; aviso?: string }> = {
  nacion: {
    fuente: {
      norma: 'Reglamento para la Justicia Nacional, art. 2; Acordada CSJN 30/2026',
      url: 'https://www.boletinoficial.gob.ar/detalleAviso/primera/349336/20261020',
      oficial: true,
    },
  },
  caba: {
    fuente: {
      norma: 'Reglamento del Consejo de la Magistratura (Res. CM 152/1999), art. 1.4 (falta cotejar)',
      url: 'https://lexargo.com.ar/calendario-judicial/caba',
      oficial: false,
    },
    aviso:
      'La feria de enero de la justicia de la Ciudad se tomó del 1 al 31 de una fuente no oficial: no encontramos publicada la resolución de este año. Controlala antes de confiar en el vencimiento.',
  },
  pba: {
    fuente: {
      norma: 'Decreto-Ley 7951/72 (PBA), art. 1',
      url: 'https://normas.gba.gob.ar/documentos/71L1qSkJ.html',
      oficial: true,
    },
  },
  cordoba: {
    fuente: {
      norma: 'Ley 8435 (Córdoba), art. 113',
      url: `${SAIJ}/ley-8435-123456789-0abc-defg-534-8000ovorpyel/actualizacion`,
      oficial: true,
    },
  },
  mendoza: {
    fuente: {
      norma: 'Ley 9001 (Mendoza), art. 60.II',
      url: `${SAIJ}/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion`,
      oficial: true,
    },
  },
};

/** Ferias de invierno: se fijan cada año. */
const INVIERNO: Record<Otra, Omit<Feria, 'nombre'>[]> = {
  nacion: [
    {
      desde: '2026-07-20',
      hasta: '2026-07-31',
      fuente: {
        norma: 'Acordada CSJN 11/2026',
        url: 'https://new.cpacf.org.ar/noticia/6758/feria-judicial-de-invierno-2026',
        oficial: false,
      },
    },
  ],
  caba: [
    {
      desde: '2026-07-20',
      hasta: '2026-07-31',
      fuente: {
        norma: 'Resolución de Presidencia CM CABA 717/2026',
        url: 'https://consejo.jusbaires.gob.ar/documento/download?id=5316FA58F9B42A7EF7F096D5D6443663',
        oficial: true,
      },
    },
  ],
  pba: [
    {
      desde: '2026-07-20',
      hasta: '2026-07-31',
      fuente: {
        norma: 'Acuerdo SCBA 4229',
        url: 'https://www.scba.gov.ar/institucional/nota.asp?id=59013&veradjuntos=no',
        oficial: true,
      },
    },
  ],
  cordoba: [
    {
      desde: '2026-07-06',
      hasta: '2026-07-17',
      fuente: {
        norma: 'Receso de invierno 2026 del Poder Judicial de Córdoba (falta cotejar el acuerdo)',
        url: 'https://ninolegal.com/dias-habiles-judiciales/cordoba',
        oficial: false,
      },
      aviso:
        'El receso de invierno 2026 de Córdoba (6 al 17 de julio) salió de una fuente no oficial. En la Capital y otras sedes habría llegado al 20 de julio: controlalo.',
    },
  ],
  mendoza: [
    {
      desde: '2026-07-13',
      hasta: '2026-07-24',
      fuente: {
        norma: 'Acordada SCJ Mendoza 32.621',
        url: 'https://colabogmza.com.ar/acordada-32-621-dispone-fechas-de-la-feria-judicial-de-julio/',
        oficial: false,
      },
    },
  ],
};

export function feriasDeOtraJurisdiccion(j: Otra, a: number): Feria[] {
  return [
    { desde: fecha(a, 1, 1), hasta: fecha(a, 1, 31), nombre: `Feria judicial de enero de ${a}`, ...ENERO[j] },
    ...INVIERNO[j].filter((f) => f.desde.startsWith(`${a}-`)).map((f) => ({ ...f, nombre: `Feria judicial de invierno ${a}` })),
  ];
}

/** Días propios de cada jurisdicción, además de los feriados nacionales. */
export function diasDeOtraJurisdiccion(j: Otra, a: number): DiaEspecial[] {
  const dias: DiaEspecial[] = [];
  const dia = (f: string, nombre: string, tipo: DiaEspecial['tipo'], alcance: DiaEspecial['alcance'], fuente: Fuente) => {
    if (f.startsWith(`${a}-`)) dias.push({ fecha: f, nombre, tipo, alcance, fuente });
  };
  const papa = (articulo: number): Fuente => ({ norma: `Decreto 1103/2026, art. ${articulo}`, url: PAPA, oficial: true });

  // La ley equipara el día a un feriado nacional para el personal judicial de todo el país.
  dia(fecha(a, 11, 16), 'Día del Trabajador Judicial', 'no_laborable', 'judicial', {
    norma: 'Ley 26.674',
    url: 'https://www.ignacioonline.com.ar/ley-26674-declara-el-16-de-noviembre/',
    oficial: false,
  });

  switch (j) {
    case 'nacion': {
      const csjn: Fuente = {
        norma: 'Acordada CSJN 42/2026',
        url: 'https://www.csjn.gov.ar/documentos/descargar?ID=184519',
        oficial: true,
      };
      dia('2026-12-24', 'Feriado judicial', 'feriado', 'judicial', csjn);
      dia('2026-12-31', 'Feriado judicial', 'feriado', 'judicial', csjn);
      // Rigieron solo en esas jurisdicciones: depende de dónde está el juzgado.
      dia('2026-11-10', `${VISITA}, feriado solo en CABA y Córdoba`, 'no_laborable', 'nacional', papa(3));
      dia('2026-11-11', `${VISITA}, feriado solo en la provincia de Buenos Aires`, 'no_laborable', 'nacional', papa(4));
      break;
    }
    case 'caba':
      dia('2026-11-10', VISITA, 'feriado', 'nacional', papa(3));
      // La acordada rige para el Tribunal Superior; del resto no encontramos publicada la resolución.
      for (const f of ['2026-12-24', '2026-12-31']) {
        dia(f, 'Feriado judicial en el Tribunal Superior', 'no_laborable', 'judicial', {
          norma: 'Acordada TSJ CABA 43/2026 (falta cotejar)',
          url: 'https://lexargo.com.ar/calendario-judicial/caba',
          oficial: false,
        });
      }
      break;
    case 'pba': {
      dia('2026-11-11', VISITA, 'feriado', 'nacional', papa(4));
      const scba: Fuente = {
        norma: 'Resolución SCBA (Presidencia) 1799/26',
        url: 'https://www.scba.gov.ar/institucional/nota.asp?id=60738&veradjuntos=no',
        oficial: true,
      };
      dia('2026-12-24', 'Asueto judicial con suspensión de términos', 'feriado', 'judicial', scba);
      dia('2026-12-31', 'Asueto judicial con suspensión de términos', 'feriado', 'judicial', scba);
      break;
    }
    case 'cordoba': {
      dia('2026-11-10', VISITA, 'feriado', 'nacional', papa(3));
      dia(fecha(a, 9, 30), 'San Jerónimo, solo en la ciudad de Córdoba', 'no_laborable', 'provincial', {
        norma: 'Ley 6326 (Córdoba), art. 2',
        url: `${SAIJ}/ley-6326-123456789-0abc-defg-623-6000ovorpyel/actualizacion`,
        oficial: true,
      });
      const finDeAnio: Fuente = {
        norma: 'Calendario judicial de Córdoba, según Info Jurídica (falta cotejar el acuerdo)',
        url: 'https://infojuridica.com.ar/noticias/asuetos-de-fin-de-ano-que-pasara-con-la-actividad-judicial-y-los-plazos-procesales-el-24-y-el-31-de-diciembre',
        oficial: false,
      };
      dia('2026-12-24', 'Día inhábil judicial', 'no_laborable', 'judicial', finDeAnio);
      dia('2026-12-31', 'Día inhábil judicial', 'no_laborable', 'judicial', finDeAnio);
      break;
    }
    case 'mendoza': {
      // Art. 60.II del Código: los no laborables declarados por ley también son inhábiles.
      dia(sumar(domingoDePascua(a), -3), 'Jueves Santo', 'feriado', 'judicial', {
        ...ENERO.mendoza.fuente,
        norma: 'Ley 27.399, art. 1, y Ley 9001 (Mendoza), art. 60.II',
      });
      dia(fecha(a, 7, 25), 'Santiago Apóstol', 'feriado', 'provincial', {
        norma: 'Ley 4081 (Mendoza), art. 1',
        url: `${SAIJ}/ley-4081-123456789-0abc-defg-534-0000mvorpyel/actualizacion`,
        oficial: true,
      });
      const sinAcordada: Fuente = {
        norma: 'no encontramos la acordada de 2026; en 2024 la Suprema Corte los declaró inhábiles',
        url: 'https://colabogmza.com.ar/acordada-declara-inhabiles-el-24-y-31-de-diciembre/',
        oficial: false,
      };
      dia('2026-12-24', 'Posible asueto judicial', 'no_laborable', 'judicial', sinAcordada);
      dia('2026-12-31', 'Posible asueto judicial', 'no_laborable', 'judicial', sinAcordada);
      break;
    }
  }
  return dias;
}
