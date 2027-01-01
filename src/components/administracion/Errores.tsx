// Las fallas de la app: qué pasó, a cuántos, y el pedido listo para Claude.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Selector, Subtitulo, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { diasEntre, fechaDeInstante, hoyISO } from '@/lib/fechas';
import { aCuantos, esUrgente, instruccion, ordenar, tituloDe, type Falla } from '@/lib/fallasTextos';
import { haceCuanto } from '@/lib/novedadesTextos';
import { resolverFalla } from '@/lib/tableroAdmin';

type Filtro = 'abiertos' | 'urgentes' | 'resueltos';
const POR_VEZ = 20;

export function Errores({ datos, error, recargar }: { datos: { abiertas: Falla[]; resueltas: Falla[] } | null; error: string | null; recargar: () => Promise<void> }) {
  const [filtro, setFiltro] = useState<Filtro>('abiertos');
  const [cuantos, setCuantos] = useState(POR_VEZ);
  if (error) return <Aviso texto={error} />;
  if (!datos) return <Cargando />;
  const urgentes = datos.abiertas.filter(esUrgente);
  const filas = filtro === 'resueltos' ? datos.resueltas : ordenar(filtro === 'urgentes' ? urgentes : datos.abiertas);
  return (
    <>
      <TextoSuave>La app los anota sola cuando una pantalla no abre, el servidor responde mal o un trabajo de la IA no termina. No guarda datos de clientes ni de casos.</TextoSuave>
      <Selector
        opciones={[
          { valor: 'abiertos', etiqueta: `Abiertos (${datos.abiertas.length})` },
          { valor: 'urgentes', etiqueta: `Urgentes (${urgentes.length})` },
          { valor: 'resueltos', etiqueta: 'Resueltos' },
        ]}
        valor={filtro}
        onCambio={(v) => {
          setFiltro(v ?? 'abiertos');
          setCuantos(POR_VEZ);
        }}
      />
      {filas.length === 0 ? (
        <Tarjeta>
          <Subtitulo>{filtro === 'resueltos' ? 'Todavía no marcaste ninguno como resuelto' : filtro === 'urgentes' ? 'No hay errores urgentes' : 'No hay errores sin resolver'}</Subtitulo>
          <TextoSuave>Se anotan desde que se activó este tablero: los anteriores no están.</TextoSuave>
        </Tarjeta>
      ) : null}
      {filas.slice(0, cuantos).map((f) => (
        <TarjetaFalla key={f.id} falla={f} recargar={recargar} />
      ))}
      {filas.length > cuantos ? <Boton titulo={`Ver más (${filas.length - cuantos})`} variante="secundario" onPress={() => setCuantos(cuantos + POR_VEZ)} /> : null}
    </>
  );
}

function TarjetaFalla({ falla, recargar }: { falla: Falla; recargar: () => Promise<void> }) {
  const [abierta, setAbierta] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const texto = instruccion(falla);
  const cuando = haceCuanto(diasEntre(fechaDeInstante(falla.ultima_vez), hoyISO()));

  async function marcar() {
    setGuardando(true);
    setError(null);
    try {
      await resolverFalla(falla.id, !falla.resuelta_el);
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Tarjeta style={{ gap: 8 }}>
      {falla.resuelta_el || falla.volvio || esUrgente(falla) ? (
        <View style={estilos.fila}>
          {falla.resuelta_el ? <Etiqueta texto="Resuelto" tono="ok" /> : esUrgente(falla) ? <Etiqueta texto="Urgente" tono="urgente" /> : null}
          {falla.volvio ? <Etiqueta texto="Volvió a pasar" tono="urgente" /> : null}
        </View>
      ) : null}
      <Subtitulo>{tituloDe(falla)}</Subtitulo>
      {falla.detalle ? <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{falla.detalle}</Text> : null}
      <TextoSuave>{`${aCuantos(falla)}. La última, ${cuando}.`}</TextoSuave>
      {abierta ? (
        <View style={{ gap: 10, padding: 12, borderRadius: radio.chico, backgroundColor: color.primarioSuave, borderWidth: 1, borderColor: color.primarioBorde }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: color.texto }}>Pedido listo para pasarle a Claude</Text>
          <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto, backgroundColor: color.superficie, padding: 12, borderRadius: radio.chico }}>
            {texto}
          </Text>
          <View style={estilos.fila}>
            <Boton
              titulo={copiada ? 'Copiado' : 'Copiar el pedido'}
              icono={copiada ? 'hecho' : 'copiar'}
              chico
              onPress={async () => {
                await Clipboard.setStringAsync(texto);
                setCopiada(true);
              }}
            />
          </View>
        </View>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        <Boton titulo={abierta ? 'Ocultar el detalle' : 'Ver el detalle'} variante="secundario" chico onPress={() => setAbierta(!abierta)} />
        <Boton titulo={falla.resuelta_el ? 'Volver a abrir' : 'Marcar resuelto'} variante="secundario" chico cargando={guardando} onPress={marcar} />
      </View>
    </Tarjeta>
  );
}
