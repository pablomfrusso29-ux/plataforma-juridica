import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';

import { Desplegable, Enlace, Item, Seccion } from '@/components/secciones';
import { ChipVoz } from '@/components/SelectorVoces';
import { color, fuenteTitulo } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Etiqueta, Pantalla, TextoSuave, estilos } from '@/components/ui';
import {
  actualizarFuente,
  borrarFuente,
  desvincularFuente,
  listarCasosAbiertos,
  obtenerFuente,
  vincularFuente,
  type CasoConCliente,
} from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { normalizar } from '@/lib/tesauro';
import { NOMBRE_TIPO_FUENTE } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function FichaFuente() {
  const { fuenteId } = useLocalSearchParams<{ fuenteId: string }>();
  const { datos: f, error, cargando, recargar } = useCarga(() => obtenerFuente(fuenteId), fuenteId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  async function accion(fn: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await fn();
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  if (cargando && !f) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !f) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'La fuente no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const datosFicha: [string, string | null][] = [
    [f.tipo === 'doctrina' ? 'Autor' : 'Tribunal u organismo', f.organismo],
    ['Jurisdicción', f.jurisdiccion],
    ['Número o identificador', f.identificador],
    ['Fecha', f.fecha ? formatoCorto(f.fecha) : null],
  ];

  return (
    <Pantalla arriba={false}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_TIPO_FUENTE[f.tipo]} />
          {f.verificada ? <Etiqueta texto="Cotejada" tono="ok" /> : <Etiqueta texto="Sin cotejar" />}
        </View>
        <Text selectable style={{ fontFamily: fuenteTitulo, fontSize: 24, lineHeight: 29, color: color.texto }}>
          {f.titulo}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(f.url).catch(() => setErrorAccion('No se pudo abrir el enlace.'))}>
          <Text style={{ fontSize: 15, color: color.primario, textDecorationLine: 'underline' }}>Abrir la fuente</Text>
          <TextoSuave chico>{f.url}</TextoSuave>
        </Pressable>
      </View>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Seccion titulo="Cotejo">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Switch
            value={f.verificada}
            onValueChange={(v) => accion(() => actualizarFuente(f.id, { verificada: v }))}
            trackColor={{ true: color.ok, false: color.bordeFuerte }}
            accessibilityLabel="Cotejada en la fuente oficial"
          />
          <Text style={{ flex: 1, fontSize: 15, color: color.texto }}>
            {f.verificada ? 'La cotejaste con la fuente oficial' : 'Todavía no la cotejaste'}
          </Text>
        </View>
        <TextoSuave chico>
          Abrí el enlace, leé el texto y confirmá que la cita y el sumario son correctos antes de usarla en un escrito.
        </TextoSuave>
      </Seccion>

      <Seccion titulo="Datos">
        {datosFicha.some(([, v]) => v) ? (
          datosFicha
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View key={k} style={{ gap: 2 }}>
                <TextoSuave chico>{k}</TextoSuave>
                <Text selectable style={{ fontSize: 15, color: color.texto }}>
                  {v}
                </Text>
              </View>
            ))
        ) : (
          <TextoSuave>Sin datos cargados. Podés completarlos desde «Editar».</TextoSuave>
        )}
        {f.voces.length > 0 ? (
          <View style={{ gap: 6 }}>
            <TextoSuave chico>Voces</TextoSuave>
            <View style={estilos.fila}>
              {f.voces.map((v) => (
                <ChipVoz key={v} voz={v} />
              ))}
            </View>
          </View>
        ) : null}
      </Seccion>

      {f.sumario ? (
        <Seccion titulo="Sumario">
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {f.sumario}
          </Text>
        </Seccion>
      ) : null}

      {f.texto ? (
        <Seccion titulo="Texto o pasaje">
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {f.texto}
          </Text>
        </Seccion>
      ) : null}

      <Seccion titulo="Casos donde la usás">
        {f.caso_fuentes.length === 0 ? <TextoSuave>Todavía no la vinculaste a ningún caso.</TextoSuave> : null}
        {f.caso_fuentes.map((cf) => (
          <Item key={cf.id}>
            {cf.casos ? (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  router.navigate({
                    pathname: '/clientes/[clienteId]/casos/[casoId]',
                    params: { clienteId: cf.casos!.cliente_id, casoId: cf.casos!.id },
                  })
                }>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{cf.casos.titulo}</Text>
                {cf.casos.clientes ? <TextoSuave chico>{cf.casos.clientes.nombre}</TextoSuave> : null}
              </Pressable>
            ) : null}
            {cf.nota ? <Text style={{ fontSize: 14, color: color.texto }}>{cf.nota}</Text> : null}
            <BotonBorrar titulo="Quitar del caso" onConfirmar={() => accion(() => desvincularFuente(cf.id))} />
          </Item>
        ))}
        <Desplegable titulo="Vincular a un caso">
          {(cerrar) => (
            <FormVincular
              yaVinculados={f.caso_fuentes.map((cf) => cf.casos?.id).filter((x): x is string => !!x)}
              onVincular={async (casoId, nota) => {
                await vincularFuente(f.id, casoId, nota);
                await recargar();
                cerrar();
              }}
              onCancelar={cerrar}
            />
          )}
        </Desplegable>
      </Seccion>

      <View style={[estilos.fila, { marginTop: 8 }]}>
        <Enlace
          texto="Editar"
          onPress={() => router.push({ pathname: '/biblioteca/[fuenteId]/editar', params: { fuenteId: f.id } })}
        />
        <BotonBorrar
          titulo="Borrar de la biblioteca"
          onConfirmar={async () => {
            await borrarFuente(f.id);
            router.back();
          }}
        />
      </View>
    </Pantalla>
  );
}

function FormVincular({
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
