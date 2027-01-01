import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Buscador } from '@/components/Buscador';
import { BotonSuave } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Cargando, Etiqueta, TextoSuave } from '@/components/ui';
import { buscarEnNorma, citaDeArticulo, nombreDeArticulo } from '@/lib/articulosDeNorma';
import { articulosDeNorma, type Articulo, type Ficha } from '@/lib/biblioteca';

import { CopiarCita } from './CopiarCita';
import { miles } from './Filtros';

const LARGO = 320;
const TANDA = 20;

/** Los primeros artículos y un buscador. El resto se pide recién al buscar o al ver más. */
export function ArticulosDeNorma({ f, cantidad }: { f: Ficha; cantidad: number }) {
  const [busqueda, setBusqueda] = useState('');
  const [todos, setTodos] = useState<Articulo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cuantos, setCuantos] = useState(f.articulos.length);
  const pedido = useRef(false);

  const pedirTodos = () => {
    if (pedido.current) return;
    pedido.current = true;
    setError(null);
    articulosDeNorma(f.id.slice(2)).then(setTodos, (e: Error) => {
      pedido.current = false;
      setError(e.message);
    });
  };
  const buscar = (t: string) => {
    setBusqueda(t);
    setCuantos(f.articulos.length);
    if (t.trim()) pedirTodos();
  };

  const buscando = !!busqueda.trim();
  const esperando = !todos && !error && (buscando || cuantos > f.articulos.length);
  // El preámbulo o el encabezado (orden 0) no están entre los primeros, pero sí al buscar.
  const lista = buscando ? (todos ? buscarEnNorma(todos, busqueda) : []) : (todos?.filter((a) => a.orden > 0) ?? f.articulos);
  const total = todos ? lista.length : cantidad;
  const visibles = lista.slice(0, cuantos);

  if (cantidad === 0) return <TextoSuave>Todavía no está cargado el texto de los artículos.</TextoSuave>;
  return (
    <View style={{ gap: 10 }}>
      {cantidad > f.articulos.length ? (
        <View style={{ flexDirection: 'row' }}>
          <Buscador etiqueta="Buscar un artículo en esta norma" valor={busqueda} onCambio={buscar} ejemplo="Número o palabra" />
        </View>
      ) : null}
      {error ? <Aviso texto={`No se pudo cargar el articulado: ${error}`} /> : null}
      {buscando && todos ? (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: color.textoSuave }}>
          {total === 0 ? 'Ningún artículo coincide.' : `${miles(total)} ${total === 1 ? 'artículo' : 'artículos'}`}
        </Text>
      ) : null}
      {visibles.map((a) => (
        <TarjetaDeArticulo key={a.id} a={a} f={f} />
      ))}
      {esperando ? <Cargando /> : null}
      {!esperando && (buscando ? todos : true) && total > visibles.length ? (
        <BotonSuave
          texto={`Ver más (${miles(total - visibles.length)})`}
          onPress={() => {
            setCuantos(cuantos + TANDA);
            pedirTodos();
          }}
        />
      ) : null}
    </View>
  );
}

function TarjetaDeArticulo({ a, f }: { a: Articulo; f: Ficha }) {
  const [entero, setEntero] = useState(false);
  const nombre = nombreDeArticulo(a);
  const texto = a.texto_vigente?.trim() || 'Sin texto cargado.';
  const largo = texto.length > LARGO;
  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: 10, padding: 12, gap: 6, backgroundColor: color.superficie }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Abrir ${nombre} en la norma completa`}
          onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: f.id, articulo: a.id } })}
          style={({ pressed }) => [{ flex: 1, minHeight: 32, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
          <Text style={{ fontSize: 14, lineHeight: 19, fontWeight: '700', color: color.primario }}>
            {nombre}
            {a.epigrafe ? ` · ${a.epigrafe}` : ''}
          </Text>
        </Pressable>
        <CopiarCita cita={citaDeArticulo(a, f.titulo)} de={nombre} />
      </View>
      {a.derogado ? <Etiqueta texto="Derogado" tono="peligro" /> : null}
      <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.neutroTexto }}>
        {entero || !largo ? texto : `${texto.slice(0, Math.max(texto.lastIndexOf(' ', LARGO), LARGO / 2))}…`}
      </Text>
      {largo ? (
        <View>
          <BotonSuave texto={entero ? 'Ver menos' : 'Leer completo'} accesible={`${entero ? 'Ver menos de' : 'Leer completo'} ${nombre}`} onPress={() => setEntero(!entero)} />
        </View>
      ) : null}
    </View>
  );
}
