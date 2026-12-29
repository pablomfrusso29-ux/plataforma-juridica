// «Empezar un caso»: se elige el cliente, si todavía no se sabe, y se abre el
// recorrido en la entrevista. Todo lo demás se carga ahí.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { listarClientes } from '@/lib/datos';
import { empezarCaso } from '@/lib/empezar-caso';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';

export default function EmpezarUnCaso() {
  const { clienteId, casoId } = useLocalSearchParams<{ clienteId?: string; casoId?: string }>();
  const { datos: clientes, error, cargando } = useCarga(async () => (clienteId ? [] : listarClientes()), clienteId ?? '');
  const [busqueda, setBusqueda] = useState('');
  const [abriendo, setAbriendo] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const directo = useRef(false);

  async function abrir(id: string, caso: string | null = null) {
    setAbriendo(true);
    setErrorAccion(null);
    try {
      await empezarCaso(id, caso, true);
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
      setAbriendo(false);
    }
  }

  // Con el cliente ya elegido no hay nada que preguntar.
  useEffect(() => {
    if (!clienteId || directo.current) return;
    directo.current = true;
    empezarCaso(clienteId, casoId || null, true).catch((e) => setErrorAccion(e instanceof Error ? e.message : String(e)));
  }, [clienteId, casoId]);

  const q = normalizar(busqueda);
  const lista = (clientes ?? []).filter((c) => !q || normalizar(c.nombre).includes(q)).slice(0, 12);
  const falla = errorAccion ?? error;
  return (
    <Pantalla arriba={false} titulo="Empezar un caso">
      <Stack.Screen options={{ title: 'Empezar un caso' }} />
      {falla ? <Aviso texto={falla} /> : null}
      {(clienteId && !falla) || (cargando && !clientes) || abriendo ? <Cargando /> : null}
      {!clienteId && clientes && !abriendo ? (
        <Seccion titulo="¿De qué cliente es?">
          <Campo etiqueta="Buscar cliente" value={busqueda} onChangeText={setBusqueda} placeholder="Nombre o razón social" />
          {lista.map((c) => (
            <Pressable key={c.id} accessibilityRole="button" onPress={() => abrir(c.id)} style={({ pressed }) => [{ paddingVertical: 12 }, pressed && { opacity: 0.6 }]}>
              <Text style={{ fontSize: 16, color: color.primario, fontWeight: '600' }}>{c.nombre}</Text>
            </Pressable>
          ))}
          {lista.length === 0 ? <TextoSuave>No hay clientes que coincidan.</TextoSuave> : null}
          <Boton titulo="Es un cliente nuevo" variante="secundario" chico onPress={() => router.push({ pathname: '/clientes/nuevo', params: { empezar: '1' } })} />
        </Seccion>
      ) : null}
    </Pantalla>
  );
}
