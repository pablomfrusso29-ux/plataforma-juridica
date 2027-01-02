// «Antes de firmar»: lo que hay que arreglar en el texto y lo que tiene que
// confirmar el abogado. Cada aviso se da por resuelto y deja de contar.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { BotonSuave, Item } from '@/components/secciones';
import { Boton, TextoSuave } from '@/components/ui';
import { repartirAvisos, textoDelAviso } from '@/lib/avisos-del-escrito';

import { Caja, Negrita, Parrafo } from './piezas';

const A_LA_VISTA = 5;

export function AvisosDelEscrito({
  avisos,
  resueltos,
  quedanMarcas,
  onResolver,
  onCorregir,
  children,
}: {
  avisos: string[];
  resueltos: string[];
  /** Si el texto todavía tiene datos marcados para completar. */
  quedanMarcas: boolean;
  /** Falta si la base todavía no los guarda: ahí solo se leen. */
  onResolver?: (aviso: string, resuelto: boolean) => void;
  /** Falta si el texto ya se está corrigiendo. */
  onCorregir?: () => void;
  /** Un arreglo que hace la app sola. */
  children?: ReactNode;
}) {
  const [todos, setTodos] = useState(false);
  const [verResueltos, setVerResueltos] = useState(false);
  const r = repartirAvisos(avisos, resueltos);
  if (avisos.length === 0) return null;
  const confirmar = todos ? r.paraConfirmar : r.paraConfirmar.slice(0, A_LA_VISTA);

  const aviso = (x: string) => {
    const texto = textoDelAviso(x, quedanMarcas);
    return (
      <Item key={x}>
        <Parrafo>{texto}</Parrafo>
        {onResolver ? (
          <View style={{ flexDirection: 'row' }}>
            <BotonSuave texto="Ya está" accesible={`Dar por resuelto: ${texto}`} onPress={() => onResolver(x, true)} />
          </View>
        ) : null}
      </Item>
    );
  };

  const yaResueltos = r.resueltos.length ? (
    <>
      <View style={{ flexDirection: 'row' }}>
        <BotonSuave texto={verResueltos ? 'Ocultar los resueltos' : r.resueltos.length === 1 ? 'Ver el que resolviste' : `Ver los ${r.resueltos.length} que resolviste`} onPress={() => setVerResueltos(!verResueltos)} />
      </View>
      {verResueltos
        ? r.resueltos.map((x) => (
            <Item key={x}>
              <TextoSuave>{textoDelAviso(x, quedanMarcas)}</TextoSuave>
              {onResolver ? (
                <View style={{ flexDirection: 'row' }}>
                  <BotonSuave texto="Volver a ponerlo" accesible={`Volver a poner: ${textoDelAviso(x, quedanMarcas)}`} onPress={() => onResolver(x, false)} />
                </View>
              ) : null}
            </Item>
          ))
        : null}
    </>
  ) : null;

  if (r.enElTexto.length + r.paraConfirmar.length === 0) {
    return (
      <Caja titulo="No queda ningún aviso" detalle="Que la app no avise algo no quiere decir que esté bien.">
        {yaResueltos}
      </Caja>
    );
  }
  return (
    <Caja titulo="Antes de firmar" detalle={`Primero lo más grave.${onResolver ? ' Cuando resuelvas uno, tocá «Ya está» y deja de contar.' : ''} Que la app no avise algo no quiere decir que esté bien.`} tono="amarillo">
      {r.enElTexto.length > 0 ? (
        <>
          <Parrafo>
            <Negrita>Para revisar en el texto ({r.enElTexto.length})</Negrita>
          </Parrafo>
          {onCorregir ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Corregir el texto" variante="secundario" chico onPress={onCorregir} />
            </View>
          ) : null}
          {r.enElTexto.map(aviso)}
        </>
      ) : null}
      {children}
      {r.paraConfirmar.length > 0 ? (
        <>
          <Parrafo>
            <Negrita>Para confirmar o decidir vos ({r.paraConfirmar.length})</Negrita>
          </Parrafo>
          {confirmar.map(aviso)}
          {r.paraConfirmar.length > A_LA_VISTA ? <BotonSuave texto={todos ? 'Ver menos' : `Ver los ${r.paraConfirmar.length}`} onPress={() => setTodos(!todos)} /> : null}
        </>
      ) : null}
      {yaResueltos}
    </Caja>
  );
}
