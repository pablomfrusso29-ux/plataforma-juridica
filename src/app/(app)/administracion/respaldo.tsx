import { Respaldo } from '@/components/administracion/Respaldo';
import { Aviso, Pantalla } from '@/components/ui';
import { useEsAdministrador } from '@/lib/administracion';

export default function PantallaRespaldo() {
  const administrador = useEsAdministrador();
  return (
    <Pantalla arriba={false} titulo="Respaldo">
      {administrador ? <Respaldo /> : <Aviso texto="Solo el administrador puede hacer el respaldo." />}
    </Pantalla>
  );
}
