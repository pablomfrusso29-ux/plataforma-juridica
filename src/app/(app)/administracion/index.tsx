import { TarjetaPanel } from '@/components/administracion/TarjetaPanel';
import { Aviso, Pantalla, TextoSuave } from '@/components/ui';
import { estadoDelRespaldo, ultimoRespaldo, useEsAdministrador, useVePanel } from '@/lib/administracion';
import { useCarga } from '@/lib/useCarga';

/** Panel de administración: una tarjeta por tarea, con su estado a la vista. */
export default function Administracion() {
  const vePanel = useVePanel();
  const administrador = useEsAdministrador();
  if (!vePanel) {
    return (
      <Pantalla titulo="Administración">
        <Aviso texto="Este panel es solo para quienes administran la app." />
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Administración">
      <TextoSuave>Elegí qué querés hacer.</TextoSuave>
      {administrador ? <TarjetaRespaldo /> : null}
    </Pantalla>
  );
}

function TarjetaRespaldo() {
  const { datos, error, cargando } = useCarga(ultimoRespaldo);
  return (
    <TarjetaPanel
      titulo="Respaldo"
      paraQue="Guardá una copia de toda la app en un disco tuyo, cerrada con clave."
      estado={cargando && !datos ? null : error ? { texto: 'No se pudo ver el último respaldo', tono: 'neutro' } : estadoDelRespaldo(datos?.terminado_at ?? null)}
      icono={{ ios: 'externaldrive', android: 'save', web: 'save' }}
      href="/administracion/respaldo"
    />
  );
}
