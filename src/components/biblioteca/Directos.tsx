import { router } from 'expo-router';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Tarjeta, TextoSuave } from '@/components/ui';
import { buscarArticulo, type ItemBiblioteca } from '@/lib/biblioteca';
import { coincideCon, TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import { ULTIMO_ARTICULO } from '@/lib/ccyc';
import { useCarga } from '@/lib/useCarga';

/** Normas en las que se busca un artículo cuando se escribe su número. */
const NORMAS_POR_ARTICULO = 6;

/** Los artículos que se nombran por su número: «art. 245 contrato de trabajo». */
export function Directos({ palabras, articulo, normas }: { palabras: string[]; articulo: string; normas: ItemBiblioteca[] }) {
  const ids = palabras.length > 0 ? normas.slice(0, NORMAS_POR_ARTICULO).map((n) => n.id.slice(2)) : [];
  const { datos } = useCarga(() => buscarArticulo(articulo, ids), `${articulo}|${ids.join()}`);
  const enCcyc = coincideCon(palabras, [TITULO_CCYC]) && Number(articulo) <= ULTIMO_ARTICULO;
  const hallados = ids.flatMap((id) => (datos ?? []).filter((a) => a.norma_id === id));
  return (
    <>
      {enCcyc ? (
        <Tarjeta onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo } })}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            Art. {articulo} · {TITULO_CCYC}
          </Text>
          <TextoSuave chico>Con el comentario de Infojus.</TextoSuave>
        </Tarjeta>
      ) : null}
      {hallados.map((a) => (
        <Tarjeta key={a.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${a.norma_id}`, articulo: a.id } })}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            Art. {a.numero} · {normas.find((n) => n.id === `n-${a.norma_id}`)?.titulo}
          </Text>
          {a.epigrafe ? <TextoSuave chico>{a.epigrafe}</TextoSuave> : null}
        </Tarjeta>
      ))}
    </>
  );
}
