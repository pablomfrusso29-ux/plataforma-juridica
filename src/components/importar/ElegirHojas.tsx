// Qué trae cada hoja del libro. La app lo propone; el abogado lo cambia.
import { Aviso, Fila, Lista, Selector, TextoSuave } from '@/components/ui';
import { elegirClase, NOMBRE_CLASE, type Clase } from '@/lib/importar/libro';
import type { Hoja } from '@/lib/importar/planilla';

const OPCIONES = (Object.keys(NOMBRE_CLASE) as Clase[]).map((valor) => ({ valor, etiqueta: NOMBRE_CLASE[valor] }));

export function ElegirHojas({ hojas, clases, onClases }: { hojas: Hoja[]; clases: Clase[]; onClases: (c: Clase[]) => void }) {
  return (
    <>
      <TextoSuave>Las causas salen de una sola hoja. El historial puede estar en una hoja aparte o en una por causa: se cargan todas juntas.</TextoSuave>
      {clases.every((c) => c === 'no') ? <Aviso texto="No reconocí ninguna hoja con causas ni con historial. Decime cuál es." /> : null}
      <Lista titulo="¿Qué hay en cada hoja?">
        {hojas.map((h, k) => (
          <Fila key={h.nombre}>
            <Selector<Clase> etiqueta={`${h.nombre} (${h.filas.length === 1 ? '1 fila' : `${h.filas.length.toLocaleString('es-AR')} filas`})`} opciones={OPCIONES} valor={clases[k]} onCambio={(c) => c && onClases(elegirClase(clases, k, c))} />
          </Fila>
        ))}
      </Lista>
    </>
  );
}
