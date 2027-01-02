// Empezar un caso o un contrato desde Hoy: se elige el cliente y después qué se
// empieza. Desde un caso ya abierto (`clienteId`) va directo a la entrevista, y
// con algo compartido desde WhatsApp (`mando`), directo a cargarlo.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { OpcionesParaEmpezar } from '@/components/cliente/QueEmpezar';
import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { listarClientes } from '@/lib/datos';
import { empezarCaso } from '@/lib/empezar-caso';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';

export default function Empezar() {
  const { clienteId, casoId, mando, elegido } = useLocalSearchParams<{ clienteId?: string; casoId?: string; mando?: string; elegido?: string }>();
  const { datos: clientes, error, cargando } = useCarga(async () => (clienteId ? [] : listarClientes()), clienteId ?? '');
  const [busqueda, setBusqueda] = useState('');
  const [suyo, setSuyo] = useState<string | null>(elegido ?? null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const directo = useRef(false);

  // Con el caso ya elegido no hay nada que preguntar.
  useEffect(() => {
    if (!clienteId || directo.current) return;
    directo.current = true;
    empezarCaso(clienteId, casoId || null, true).catch((e) => setErrorAccion(e instanceof Error ? e.message : String(e)));
  }, [clienteId, casoId]);

  const elegir = (id: string) => (mando ? router.replace({ pathname: '/clientes/[clienteId]/lo-que-mando', params: { clienteId: id } }) : setSuyo(id));

  const q = normalizar(busqueda);
  const lista = (clientes ?? []).filter((c) => !q || normalizar(c.nombre).includes(q)).slice(0, 12);
  const cliente = clientes?.find((c) => c.id === suyo);
  const falla = errorAccion ?? error;
  const titulo = clienteId ? 'Empezar un caso' : mando ? 'Lo que te mandó' : 'Empezar caso o contrato';
  return (
    <Pantalla arriba={false} titulo={titulo}>
      <Stack.Screen options={{ title: titulo }} />
      {falla ? <Aviso texto={falla} /> : null}
      {(clienteId && !falla) || (cargando && !clientes) ? <Cargando /> : null}
      {cliente ? (
        <Seccion titulo={cliente.nombre}>
          <OpcionesParaEmpezar clienteId={cliente.id} reemplazar />
          <Boton titulo="Elegir otro cliente" variante="suave" chico onPress={() => setSuyo(null)} />
        </Seccion>
      ) : null}
      {!clienteId && clientes && !cliente ? (
        <Seccion titulo="¿De qué cliente es?">
          <Campo etiqueta="Buscar cliente" value={busqueda} onChangeText={setBusqueda} placeholder="Nombre o razón social" />
          {lista.map((c) => (
            <Pressable key={c.id} accessibilityRole="button" onPress={() => elegir(c.id)} style={({ pressed }) => [{ paddingVertical: 12 }, pressed && { opacity: 0.6 }]}>
              <Text style={{ fontSize: 16, color: color.primario, fontWeight: '600' }}>{c.nombre}</Text>
            </Pressable>
          ))}
          {lista.length === 0 ? <TextoSuave>No hay clientes que coincidan.</TextoSuave> : null}
          <Boton titulo="Es un cliente nuevo" variante="secundario" chico onPress={() => router.push({ pathname: '/clientes/nuevo', params: { empezar: mando ? 'mando' : '1' } })} />
        </Seccion>
      ) : null}
    </Pantalla>
  );
}
