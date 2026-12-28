import { ArmadorPorBloques } from '@/components/escritos/ArmadorPorBloques';
import { DEMANDA_ALIMENTOS } from '@/lib/escritos/demanda-alimentos';

export default function DemandaDeAlimentos() {
  return <ArmadorPorBloques definicion={DEMANDA_ALIMENTOS} />;
}
