// Lo que se agenda cuando un acto fija varios plazos: todos juntos, el que vence
// antes primero, con las tareas y el escrito de los que cumple el estudio.
import { calcularPlazo } from '../plazos';
import { buscarPlazo, normaDelRegimen, type Regimen } from '../plazos/regimenes';
import { anterior, diasDeBorrador, respuestasDe, tiposDe, ubicarRegla, type Proceso, type VencimientoPropuesto } from './flujo';
import { enOrden, manana, type PlazoAgendable } from './plazos-leidos';
import { tiposDelRegimen, ubicarEnRegimen } from './provincias';

export type PlanDePlazos = {
  vencimientos: (VencimientoPropuesto & Pick<PlazoAgendable, 'id' | 'parte' | 'cuenta' | 'desde' | 'resultado' | 'regla' | 'avisos'>)[];
  tareas: { titulo: string; fecha: string }[];
  escrito: { modelo: string; regla: string; notificado: string } | null;
};

/** La respuesta que ya está prevista para ese plazo: trae el escrito y los otros plazos que corren a la vez. */
function prevista(p: PlazoAgendable, proceso: Proceso, regimen: Regimen) {
  if (!p.regla || p.parte !== 'mia') return null;
  const tdf = regimen.jurisdiccion === 'tdf';
  const u = tdf ? ubicarRegla(proceso, p.regla.id) : ubicarEnRegimen(regimen.id, p.regla.id);
  if (!u || u.respuesta < 0) return null;
  const tipo = (tdf ? tiposDe(proceso) : (tiposDelRegimen(regimen.id) ?? [])).find((t) => t.id === u.tipoId)!;
  const respuesta = (tdf ? respuestasDe(tipo, proceso) : tipo.respuestas)[u.respuesta];
  return { extras: respuesta.extras ?? [], modelo: respuesta.opciones[u.opcion].modelo ?? null };
}

export function planDePlazos(l: PlazoAgendable[], porAveriguar: string[], c: { proceso: Proceso; regimen: Regimen | null; hoy: string }): PlanDePlazos {
  const { regimen, hoy } = c;
  const conPrevista = enOrden(l).map((p) => ({ p, x: regimen ? prevista(p, c.proceso, regimen) : null }));
  const extras: PlazoAgendable[] = conPrevista.flatMap(({ p, x }) =>
    (x?.extras ?? []).flatMap((e) => {
      const h = buscarPlazo(e.reglaId);
      if (!h || !p.desde || e.desde === 'audiencia' || l.some((o) => o.regla?.id === e.reglaId)) return [];
      const resultado = calcularPlazo({ notificacion: p.desde, dias: h.regla.dias, regimen: h.regimen, tipoDias: h.regla.tipoDias });
      return [{
        id: `${p.id}-${e.reglaId}`, titulo: e.titulo, fecha: resultado.vencimiento, parte: 'mia' as const, plazo_dias: h.regla.dias, tipo_dias: h.regla.tipoDias,
        norma: normaDelRegimen(h.regimen, h.regla), cuenta: `${h.regla.dias} días, dentro del plazo de «${p.titulo}».`, desde: p.desde, resultado, regla: h.regla, avisos: [],
      }];
    }),
  );
  const mias = conPrevista.filter(({ p }) => p.parte === 'mia').map(({ p }) => p);
  const yaVencio = (f: string) => (f < hoy ? hoy : f);
  const conEscrito = conPrevista.find(({ x }) => x?.modelo);
  return {
    vencimientos: enOrden([...l, ...extras]),
    tareas: [
      ...(mias.length ? [{ titulo: 'Mandarle al cliente lo que llegó y pedirle respuesta', fecha: manana(hoy, mias[0].fecha, regimen) }] : []),
      ...mias.flatMap((p) => (p.plazo_dias && p.tipo_dias ? [{ titulo: `Tener listo: ${p.titulo}`.slice(0, 200), fecha: yaVencio(anterior(p.fecha, diasDeBorrador(p.plazo_dias), p.tipo_dias, regimen?.jurisdiccion)) }] : [])),
      ...porAveriguar.map((titulo) => ({ titulo, fecha: manana(hoy, null, regimen) })),
    ],
    escrito: conEscrito ? { modelo: conEscrito.x!.modelo!, regla: conEscrito.p.regla!.id, notificado: conEscrito.p.desde! } : null,
  };
}
