// Lo que aparece al tocar «WhatsApp» o «Llamar» en la ficha cuando el cliente
// tiene un caso de violencia o acordó otra forma de comunicarse.
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { ElegirMedio } from '@/components/AvisarCliente';
import { BotonSuave, Seccion } from '@/components/secciones';
import { Aviso, Boton, Cargando, estilos, TextoSuave } from '@/components/ui';
import { MEDIOS, MENSAJE_NEUTRO, type CasoDelCliente, type cuidadosDelCliente } from '@/lib/avisosCliente';
import { guardarMedioDeAviso } from '@/lib/datos';
import { enlaceDeWhatsApp } from '@/lib/mensajeCliente';

export function CuidadoAlContactar({
  url,
  cuidados,
  error,
  recargar,
  onCerrar,
}: {
  /** Lo que se iba a abrir. */
  url: string;
  /** Nulo mientras no se sabe. */
  cuidados: ReturnType<typeof cuidadosDelCliente<CasoDelCliente>> | null;
  error: string | null;
  recargar: () => Promise<void>;
  onCerrar: () => void;
}) {
  const [cambiando, setCambiando] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const llamar = url.startsWith('tel:');
  const abrir = (u: string) => Linking.openURL(u).catch(() => setFalla('No se pudo abrir desde acá.'));

  const medio = (caso: CasoDelCliente, onCancelar?: () => void) => (
    <ElegirMedio
      caso={caso}
      onGuardar={async (m, detalle) => {
        await guardarMedioDeAviso(caso.id, m, detalle);
        setCambiando(null);
        await recargar();
      }}
      onCancelar={onCancelar}
    />
  );
  const { porAcordar = [], acordados = [], consulta = false } = cuidados ?? {};
  // Llamar está bien si lo único que acordaron es hablar por llamada.
  const seLlama = llamar && acordados.every((c) => c.medio_aviso === 'llamada');
  const sePuede = !!cuidados && porAcordar.length === 0 && (acordados.length === 0 || seLlama);

  return (
    <Seccion titulo={llamar ? 'Antes de llamar' : 'Antes de escribirle'}>
      {error ? <Aviso texto={`No se pudo revisar si es seguro contactarlo: ${error}`} /> : !cuidados ? <Cargando /> : null}
      {error ? (
        <View style={estilos.fila}>
          <Boton titulo="Reintentar" variante="secundario" chico onPress={recargar} />
        </View>
      ) : null}
      {porAcordar.length > 0 || consulta ? (
        <Aviso texto="Parece un caso de violencia familiar: otra persona podría ver o atender el teléfono. Acordá antes un medio seguro, en persona." />
      ) : null}
      {porAcordar.map((c) => (
        <View key={c.id} style={{ gap: 8 }}>
          <TextoSuave>{c.titulo}</TextoSuave>
          {medio(c)}
        </View>
      ))}
      {acordados.map((c) => (
        <View key={c.id} style={{ gap: 8 }}>
          <TextoSuave>
            {c.titulo}. Acordaron: {MEDIOS.find((m) => m.valor === c.medio_aviso)?.titulo.toLowerCase()}
            {c.medio_aviso_detalle ? `, ${c.medio_aviso_detalle}` : ''}.
          </TextoSuave>
          {cambiando === c.id ? (
            medio(c, () => setCambiando(null))
          ) : (
            <>
              {c.medio_aviso === 'otro' && !llamar ? (
                <View style={estilos.fila}>
                  <Boton
                    titulo="Escribirle al otro teléfono"
                    chico
                    onPress={() => abrir(enlaceDeWhatsApp(c.medio_aviso_detalle, MENSAJE_NEUTRO))}
                  />
                </View>
              ) : null}
              <BotonSuave texto="Cambiar cómo comunicarse" onPress={() => setCambiando(c.id)} />
            </>
          )}
        </View>
      ))}
      {consulta ? (
        <TextoSuave>Es una consulta que todavía no es un caso. Cuando lo abras, vas a poder guardar lo que acuerden.</TextoSuave>
      ) : null}
      {falla ? <Aviso texto={falla} /> : null}
      <View style={estilos.fila}>
        {sePuede ? (
          <Boton
            titulo={consulta ? 'Ya lo acordamos: abrir' : llamar ? 'Llamar' : 'Abrir WhatsApp'}
            variante={consulta ? 'secundario' : 'primario'}
            chico
            onPress={() => abrir(url)}
          />
        ) : null}
        <Boton titulo="Cerrar" variante="suave" chico onPress={onCerrar} />
      </View>
    </Seccion>
  );
}
