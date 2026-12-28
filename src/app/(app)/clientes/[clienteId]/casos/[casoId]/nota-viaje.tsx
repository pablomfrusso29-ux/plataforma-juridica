import { ArmadorPorBloques } from '@/components/escritos/ArmadorPorBloques';
import { NOTA_VIAJE } from '@/lib/escritos/autorizacion-viaje';

export default function NotaDeViaje() {
  return <ArmadorPorBloques definicion={NOTA_VIAJE} />;
}
