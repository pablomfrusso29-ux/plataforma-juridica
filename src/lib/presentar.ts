// «Marcar como presentado»: qué vencimientos y tareas se proponen como cumplidos.
import { tituloSinAclaracion } from './que-hacer';

/** Tareas que la app crea sola al abrir el caso y que se cumplen presentando el escrito. */
const TAREAS_DE_PREPARAR = [
  'Redactar la carta documento (intimación fehaciente)',
  'Presentar el pedido de conciliación',
  'Preparar la demanda',
  'Contestar la demanda (cargar el vencimiento)',
  'Preparar la presentación administrativa',
];

/**
 * Lo que queda tildado al abrir el formulario: solo el vencimiento del paso
 * para el que se redactó el escrito y, con él, la tarea de prepararlo. Ante la
 * duda no tilda nada: dar por cumplido un plazo lo decide el abogado.
 */
export function propuestosParaCerrar(
  paso: string | null,
  pendientes: { vencimientos: { id: string; titulo: string }[]; tareas: { id: string; titulo: string }[] },
): string[] {
  const base = (t: string) => t.trim().replace(/\.$/, '');
  // El paso del escrito lleva también su detalle: «Paso. Detalle».
  const delPaso = (t: string) => {
    const titulo = base(tituloSinAclaracion(t));
    return !!paso && (base(paso) === titulo || paso.startsWith(`${titulo}. `));
  };
  const vencimientos = pendientes.vencimientos.filter((v) => delPaso(v.titulo));
  const tareas = pendientes.tareas.filter((t) => delPaso(t.titulo) || (vencimientos.length > 0 && TAREAS_DE_PREPARAR.includes(t.titulo)));
  return [...vencimientos, ...tareas].map((x) => x.id);
}
