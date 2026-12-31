// Los argumentos que se muestran primero en «Evaluar». Salen de las fuentes a
// favor que el análisis ya verificó: van arriba las que el propio análisis usa
// en la estrategia y para contestarle a la otra parte. No se redacta nada nuevo.
import type { FuenteProblema, Problema } from './tipos';

type Analizado = Pick<Problema, 'por_que_camino' | 'estrategia' | 'contraargumentos'>;

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cómo se la nombra en el análisis: el fallo por su parte actora, la norma por su artículo. */
function patron(f: Pick<FuenteProblema, 'clase' | 'cita' | 'titulo'>): RegExp | null {
  if (f.clase === 'Fallos') {
    const parte = f.titulo.split(/\s+c\/|\s+s\/|,/)[0].trim();
    return parte.length > 3 ? new RegExp(escapar(parte), 'i') : null;
  }
  const articulo = /\barts?\.\s*(\d+(?:\.\d+)*)/i.exec(f.cita)?.[1];
  return articulo ? new RegExp(`\\barts?\\.\\s*${escapar(articulo)}(?!\\d)`, 'i') : null;
}

export function mejoresArgumentos(p: Analizado, fuentes: FuenteProblema[], cuantos = 3): FuenteProblema[] {
  const textos = [
    p.por_que_camino ?? '',
    ...p.estrategia.map((x) => (typeof x === 'string' ? x : `${x.paso ?? ''} ${x.detalle ?? ''}`)),
    ...p.contraargumentos.map((c) => c.respuesta ?? ''),
  ];
  const peso = (f: FuenteProblema) => {
    const r = patron(f);
    return (
      (r ? textos.filter((t) => r.test(t)).length : 0) +
      (/caso más parecido/i.test(f.por_que) ? 2 : 0) +
      (/es la base del/i.test(f.por_que) ? 1 : 0) +
      (f.decision === 'aceptada' || f.en_argumento ? 3 : 0)
    );
  };
  return fuentes
    .filter((f) => f.posicion === 'a_favor' && f.decision !== 'descartada' && !!f.pasaje?.trim())
    .map((f) => ({ f, peso: peso(f) }))
    .sort((a, b) => b.peso - a.peso || a.f.orden - b.f.orden)
    .slice(0, cuantos)
    .map((x) => x.f);
}
