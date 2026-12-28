import { ArmadorPorBloques } from '@/components/escritos/ArmadorPorBloques';
import { CUOTAS_IMPAGAS } from '@/lib/escritos/cuotas-impagas';

export default function CuotasImpagas() {
  return <ArmadorPorBloques definicion={CUOTAS_IMPAGAS} />;
}
