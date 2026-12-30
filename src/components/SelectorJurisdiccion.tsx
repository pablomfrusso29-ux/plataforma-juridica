import { Selector } from '@/components/ui';
import { NOMBRE_JURISDICCION, type Jurisdiccion } from '@/lib/portales/portales';
import { opciones } from '@/lib/tipos';

const NOMBRES: Record<Jurisdiccion, string> = { ...NOMBRE_JURISDICCION, nacion: 'Justicia nacional o federal', otra: 'Otra provincia' };

/** Dónde trabaja el abogado o tramita el caso. */
export function SelectorJurisdiccion({
  etiqueta,
  valor,
  onCambio,
}: {
  etiqueta: string;
  valor: Jurisdiccion | null;
  onCambio: (j: Jurisdiccion) => void;
}) {
  return <Selector etiqueta={etiqueta} opciones={opciones(NOMBRES)} valor={valor} onCambio={(v) => v && v !== valor && onCambio(v)} />;
}
