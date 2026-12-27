// Paso 2: lo que la app entendió de la entrevista. El abogado confirma, corrige
// o descarta cada problema; al confirmarlo se abre su caso.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Bloque, EtiquetasProblema } from '@/components/TarjetaProblema';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, estilos, useEscritorio } from '@/components/ui';
import { corregirProblema } from '@/lib/datos';
import type { Problema } from '@/lib/tipos';

export function TarjetaConfirmar({
  p,
  unico,
  onConfirmar,
  onDescartar,
  onRestaurar,
  onVerCaso,
  recargar,
}: {
  p: Problema;
  /** Con uno solo se confirma con el botón de abajo. */
  unico: boolean;
  onConfirmar: () => Promise<void>;
  onDescartar: () => Promise<void>;
  onRestaurar: () => Promise<void>;
  onVerCaso: (casoId: string) => void;
  recargar: () => Promise<void>;
}) {
  const ancha = useEscritorio();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const propuesto = p.estado === 'propuesto';
  const columna = { flexGrow: 1, flexShrink: 1, flexBasis: ancha ? '40%' : '100%' } as const;

  return (
    <View
      style={{
        gap: 16,
        padding: ancha ? 20 : 16,
        borderRadius: radio.medio,
        borderWidth: propuesto ? 2 : 1,
        borderColor: propuesto ? color.primario : color.borde,
        backgroundColor: color.superficie,
      }}>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" selectable style={{ fontSize: 21, lineHeight: 28, fontWeight: '700', color: color.texto }}>
          {p.titulo}
        </Text>
        <EtiquetasProblema p={p} />
      </View>
      {p.estado === 'descartado' ? (
        <View style={estilos.fila}>
          <Boton titulo="Volver a proponer" variante="secundario" chico onPress={onRestaurar} />
        </View>
      ) : corrigiendo ? (
        <Correccion
          p={p}
          onCerrar={() => setCorrigiendo(false)}
          onGuardado={async () => {
            await recargar();
            setCorrigiendo(false);
          }}
        />
      ) : (
        <>
          <Bloque titulo="Qué pasó" texto={p.hechos} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, columnGap: 28 }}>
            {[
              { titulo: 'Qué quiere el cliente', texto: p.pretension },
              { titulo: 'Contra quién', texto: p.contraparte },
              { titulo: 'Qué plazo puede correr', texto: p.plazos },
              { titulo: 'Por qué este camino', texto: p.por_que_camino },
            ].map((b) =>
              b.texto?.trim() ? (
                <View key={b.titulo} style={columna}>
                  <Bloque titulo={b.titulo} texto={b.texto} />
                </View>
              ) : null,
            )}
          </View>
          <View style={estilos.fila}>
            {propuesto && !unico ? (
              <Boton
                titulo="Confirmar"
                accesible={`Confirmar: ${p.titulo}`}
                chico
                cargando={confirmando}
                onPress={async () => {
                  setConfirmando(true);
                  await onConfirmar();
                  setConfirmando(false);
                }}
              />
            ) : null}
            <Boton titulo="Corregir" accesible={`Corregir: ${p.titulo}`} variante="secundario" chico onPress={() => setCorrigiendo(true)} />
            {propuesto ? <Boton titulo="Descartar" accesible={`Descartar: ${p.titulo}`} variante="texto" chico onPress={onDescartar} /> : null}
            {p.caso_id ? <Boton titulo="Ver el caso" variante="texto" chico onPress={() => onVerCaso(p.caso_id!)} /> : null}
          </View>
        </>
      )}
    </View>
  );
}

function Correccion({ p, onCerrar, onGuardado }: { p: Problema; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const [titulo, setTitulo] = useState(p.titulo);
  const [hechos, setHechos] = useState(p.hechos ?? '');
  const [pretension, setPretension] = useState(p.pretension ?? '');
  const [contraparte, setContraparte] = useState(p.contraparte ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await corregirProblema(p.id, {
        titulo: titulo.trim(),
        hechos: hechos.trim() || null,
        pretension: pretension.trim() || null,
        contraparte: contraparte.trim() || null,
      });
      await onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Campo etiqueta="Problema jurídico" value={titulo} onChangeText={setTitulo} />
      <Campo etiqueta="Qué pasó" value={hechos} onChangeText={setHechos} multiline style={{ minHeight: 160 }} />
      <Campo etiqueta="Qué quiere el cliente" value={pretension} onChangeText={setPretension} multiline />
      <Campo etiqueta="Contra quién" value={contraparte} onChangeText={setContraparte} />
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        <Boton titulo="Guardar" chico cargando={guardando} deshabilitado={!titulo.trim()} onPress={guardar} />
        <Boton titulo="Cancelar" variante="texto" chico deshabilitado={guardando} onPress={onCerrar} />
      </View>
    </View>
  );
}
