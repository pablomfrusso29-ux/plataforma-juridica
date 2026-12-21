import { Redirect, useLocalSearchParams } from 'expo-router';

import { FichaFuente } from '@/components/FichaFuente';
import { Aviso, Pantalla } from '@/components/ui';

/**
 * Ficha de fuente por tipo e id, los mismos de biblioteca_fuentes y
 * buscar_biblioteca: referencia, norma, articulo, reglamentacion o ccyc.
 */
export default function FichaPorTipo() {
  const { tipo, id, norma } = useLocalSearchParams<{ tipo: string; id: string; norma?: string }>();
  if (tipo === 'referencia') return <FichaFuente id={`r-${id}`} />;
  if (tipo === 'norma') return <Redirect href={{ pathname: '/biblioteca/norma/[id]', params: { id } }} />;
  if (tipo === 'articulo' || tipo === 'reglamentacion') {
    // Se abren dentro de su norma (norma_id de buscar_biblioteca), en ese artículo.
    return norma ? <Redirect href={{ pathname: '/biblioteca/norma/[id]', params: { id: norma, articulo: id } }} /> : null;
  }
  if (tipo === 'ccyc') return <Redirect href={{ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: id } }} />;
  return (
    <Pantalla arriba={false}>
      <Aviso texto="Este tipo de fuente no tiene ficha." />
    </Pantalla>
  );
}
