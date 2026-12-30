// El recordatorio de un saldo o el aviso de un cobro: se abre WhatsApp con el
// mensaje escrito y lo manda el abogado. En un caso de violencia, o si
// acordaron otro medio, primero pasa por el cuidado al contactar.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Aviso, Boton, Campo, Cargando, estilos, TextoSuave } from '@/components/ui';
import { cuidadosDelCliente } from '@/lib/avisosCliente';
import { paraContactar } from '@/lib/datos';
import { enlaceDeWhatsApp, numeroDeWhatsApp } from '@/lib/mensajeCliente';
import { useCarga } from '@/lib/useCarga';

import { CuidadoAlContactar } from './CuidadoAlContactar';

export function MensajeDePago({ cliente, inicial, onCerrar }: { cliente: { id: string; telefono: string | null }; inicial: string; onCerrar: () => void }) {
  const { datos, error, recargar } = useCarga(() => paraContactar(cliente.id), cliente.id);
  const [texto, setTexto] = useState(inicial);
  const [copiado, setCopiado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);

  if (!datos && !error) return <Cargando />;
  const cuidados = datos && !error ? cuidadosDelCliente(datos.casos, datos.sinCaso) : null;
  const url = enlaceDeWhatsApp(cliente.telefono, texto.trim());
  if (!cuidados || cuidados.porAcordar.length || cuidados.acordados.length || cuidados.consulta) {
    return <CuidadoAlContactar url={url} cuidados={cuidados} error={error} recargar={recargar} onCerrar={onCerrar} />;
  }
  const vacio = !texto.trim();
  return (
    <View style={{ gap: 10 }}>
      <Campo
        etiqueta="Podés corregirlo antes de mandarlo"
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          setCopiado(false);
        }}
        multiline
        style={{ minHeight: 160 }}
      />
      {numeroDeWhatsApp(cliente.telefono) ? null : <TextoSuave>No tiene un teléfono que WhatsApp reconozca: vas a elegir el contacto ahí.</TextoSuave>}
      {falla ? <Aviso texto={falla} /> : null}
      <View style={estilos.fila}>
        <Boton
          titulo="Abrir WhatsApp"
          variante="exito"
          icono="whatsapp"
          chico
          deshabilitado={vacio}
          onPress={() => Linking.openURL(url).catch(() => setFalla('No se pudo abrir WhatsApp. Copiá el mensaje y mandalo desde ahí.'))}
        />
        <Boton
          titulo={copiado ? 'Copiado' : 'Copiar'}
          variante="secundario"
          chico
          deshabilitado={vacio}
          onPress={() =>
            Clipboard.setStringAsync(texto.trim())
              .then(() => setCopiado(true))
              .catch(() => setFalla('No se pudo copiar. Seleccioná el texto y copialo a mano.'))
          }
        />
        <Boton titulo="Cerrar" variante="texto" chico onPress={onCerrar} />
      </View>
    </View>
  );
}
