import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { listarCasosAbiertos, type CasoConCliente } from '@/lib/datos';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';

import { color } from './tema';
import { Aviso, Boton, Campo, Cargando, TextoSuave, estilos } from './ui';

/** Elige uno de los casos abiertos del abogado y una nota opcional. */
export function ElegirCaso({
  yaVinculados,
  onVincular,
  onCancelar,
}: {
  yaVinculados: string[];
  onVincular: (casoId: string, nota: string | null) => Promise<void>;
  onCancelar: () => void;
}) {
  const { datos: casos, error } = useCarga(listarCasosAbiertos);
  const [busqueda, setBusqueda] = useState('');
  const [elegido, setElegido] = useState<CasoConCliente | null>(null);
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  const q = normalizar(busqueda);
  const lista = (casos ?? [])
    .filter((c) => !yaVinculados.includes(c.id))
    .filter((c) => !q || normalizar(`${c.titulo} ${c.clientes?.nombre ?? ''}`).includes(q))
    .slice(0, 8);

  if (elegido) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{elegido.titulo}</Text>
        {elegido.clientes ? <TextoSuave chico>{elegido.clientes.nombre}</TextoSuave> : null}
        <Campo
          etiqueta="Para qué sirve en este caso (opcional)"
          value={nota}
          onChangeText={setNota}
          multiline
          placeholder="Ej.: fija el plazo para demandar tras el silencio"
        />
        {errorGuardar ? <Aviso texto={errorGuardar} /> : null}
        <View style={estilos.fila}>
          <Boton
            titulo="Vincular"
            chico
            cargando={guardando}
            onPress={async () => {
              setGuardando(true);
              setErrorGuardar(null);
              try {
                await onVincular(elegido.id, nota.trim() || null);
              } catch (e) {
                setErrorGuardar(e instanceof Error ? e.message : String(e));
              } finally {
                setGuardando(false);
              }
            }}
          />
          <Boton titulo="Elegir otro" variante="texto" chico onPress={() => setElegido(null)} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Campo etiqueta="Buscar caso" value={busqueda} onChangeText={setBusqueda} placeholder="Título del caso o cliente" />
      {error ? <Aviso texto={error} /> : null}
      {!casos && !error ? <Cargando /> : null}
      {casos && lista.length === 0 ? <TextoSuave>No hay casos abiertos que coincidan.</TextoSuave> : null}
      {lista.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="button"
          onPress={() => setElegido(c)}
          style={({ pressed }) => [{ paddingVertical: 10 }, pressed && { opacity: 0.6 }]}>
          <Text style={{ fontSize: 15, color: color.texto }}>{c.titulo}</Text>
          {c.clientes ? <TextoSuave chico>{c.clientes.nombre}</TextoSuave> : null}
        </Pressable>
      ))}
      <Boton titulo="Cancelar" variante="texto" chico onPress={onCancelar} />
    </View>
  );
}
