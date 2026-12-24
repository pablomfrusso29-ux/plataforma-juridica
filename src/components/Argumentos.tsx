// Matriz de argumentos del tablero: cada argumento con lo que lo sostiene, la
// objeción previsible y la respuesta. Se escribe acá mismo y se guarda solo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { contraargumentosPorTraer, estadoDelArgumento, fuentesDeArgumento, papelSugerido } from '@/lib/argumentos';
import { nombreCorto } from '@/lib/citas';
import type { Argumento, FuenteProblema, PapelFuente, Problema, TextosArgumento } from '@/lib/tipos';

import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Etiqueta, Selector, TextoSuave, estilos } from './ui';

export type AccionesArgumentos = {
  onCrear: (textos: Partial<TextosArgumento>[]) => Promise<void>;
  onGuardar: (id: string, cambios: Partial<TextosArgumento>) => Promise<void>;
  onBorrar: (id: string) => Promise<void>;
  /** Abre el documento de la fuente. */
  onVer: (f: FuenteProblema) => void;
  /** Va a la lista de fuentes, para agregar una. */
  onBuscarFuente: () => void;
};

/** Desde este ancho de ventana entran las cuatro columnas junto al menú. */
const ANCHO_CUATRO_COLUMNAS = 1200;
const ESPERA_GUARDADO = 800;

export function MatrizArgumentos({
  p,
  argumentos,
  fuentes,
  acciones,
}: {
  p: Problema;
  argumentos: Argumento[];
  fuentes: FuenteProblema[];
  acciones: AccionesArgumentos;
}) {
  const [creando, setCreando] = useState(false);
  const enColumnas = useWindowDimensions().width >= ANCHO_CUATRO_COLUMNAS;
  const porTraer = contraargumentosPorTraer(p, argumentos);

  async function crear(textos: Partial<TextosArgumento>[]) {
    setCreando(true);
    await acciones.onCrear(textos);
    setCreando(false);
  }

  return (
    <View style={{ gap: 12, paddingHorizontal: 20, paddingBottom: 20 }}>
      <TextoSuave>
        Cada argumento con lo que lo sostiene, lo que nos van a contestar y cómo respondemos. Las fuentes se agregan desde su ficha, con
        «Agregar al argumento». Lo que escribís se guarda solo.
      </TextoSuave>
      {argumentos.map((a, i) => (
        <FilaArgumento key={a.id} n={i + 1} a={a} fuentes={fuentes} acciones={acciones} enColumnas={enColumnas} />
      ))}
      <View style={estilos.fila}>
        <Boton
          titulo="Nuevo argumento"
          variante={argumentos.length === 0 && porTraer.length === 0 ? 'primario' : 'secundario'}
          chico
          cargando={creando}
          onPress={() => crear([{}])}
        />
        {porTraer.length > 0 ? (
          <Boton
            titulo={porTraer.length === 1 ? 'Traer el contraargumento del análisis' : `Traer los ${porTraer.length} contraargumentos del análisis`}
            variante="secundario"
            chico
            deshabilitado={creando}
            onPress={() => crear(porTraer)}
          />
        ) : null}
      </View>
      {porTraer.length > 0 ? (
        <TextoSuave chico>Cada contraargumento entra como objeción, con la respuesta que propuso la IA. El argumento lo escribís vos.</TextoSuave>
      ) : null}
    </View>
  );
}

function FilaArgumento({
  n,
  a,
  fuentes,
  acciones,
  enColumnas,
}: {
  n: number;
  a: Argumento;
  fuentes: FuenteProblema[];
  acciones: AccionesArgumentos;
  enColumnas: boolean;
}) {
  const [textos, setTextos] = useState<TextosArgumento>({
    titulo: a.titulo,
    fundamento: a.fundamento,
    objecion: a.objecion,
    respuesta: a.respuesta,
  });
  const [guardado, setGuardado] = useState<'guardando' | 'guardado' | { error: string } | null>(null);
  const pendiente = useRef<Partial<TextosArgumento>>({});
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guardarFuera = useRef(acciones.onGuardar);
  useEffect(() => {
    guardarFuera.current = acciones.onGuardar;
  });

  const guardar = useCallback(async () => {
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = null;
    const cambios = pendiente.current;
    if (Object.keys(cambios).length === 0) return;
    pendiente.current = {};
    setGuardado('guardando');
    try {
      await guardarFuera.current(a.id, cambios);
      setGuardado('guardado');
    } catch (e) {
      // Lo que se haya escrito mientras tanto vale más que lo que no se pudo guardar.
      pendiente.current = { ...cambios, ...pendiente.current };
      setGuardado({ error: e instanceof Error ? e.message : String(e) });
    }
  }, [a.id]);

  // Al salir de la pantalla no se pierde lo último que se escribió.
  useEffect(() => () => void guardar(), [guardar]);

  const escribir = (campo: keyof TextosArgumento) => (texto: string) => {
    setTextos((t) => ({ ...t, [campo]: texto }));
    pendiente.current = { ...pendiente.current, [campo]: texto };
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(guardar, ESPERA_GUARDADO);
  };

  const estado = estadoDelArgumento({ ...a, ...textos }, fuentes);
  const columna = enColumnas ? { flex: 1, minWidth: 0, gap: 8 } : { gap: 8 };
  const campo = (nombre: keyof TextosArgumento, etiqueta: string, ejemplo: string) => (
    <TextInput
      accessibilityLabel={`${etiqueta} del argumento ${n}`}
      value={textos[nombre]}
      onChangeText={escribir(nombre)}
      onBlur={guardar}
      multiline
      maxLength={nombre === 'titulo' ? 300 : 10000}
      placeholder={ejemplo}
      placeholderTextColor={color.textoAyuda}
      style={[
        estilos.campo,
        {
          fontWeight: nombre === 'titulo' ? '700' : '400',
          lineHeight: 22,
          textAlignVertical: 'top',
          minHeight: 24 + 22 * renglones(textos[nombre], enColumnas ? 26 : 38, nombre === 'titulo' ? 2 : 4),
        },
      ]}
    />
  );
  const lista = (papel: PapelFuente) => {
    const suyas = fuentesDeArgumento(a, fuentes, papel);
    return (
      <>
        {suyas.map((f) => (
          <FuenteEnArgumento key={f.id} f={f} papel={papel} onPress={() => acciones.onVer(f)} />
        ))}
        {suyas.length === 0 ? <Boton titulo="Buscar una fuente" variante="texto" chico onPress={acciones.onBuscarFuente} /> : null}
      </>
    );
  };

  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: enColumnas ? 'row' : 'column', gap: 16 }}>
        <View style={columna}>
          <Encabezado>Argumento {n}</Encabezado>
          {campo('titulo', 'Título', 'Ej.: La cesantía es nula por falta de sumario')}
          <Etiqueta texto={estado.texto} tono={estado.listo ? 'ok' : 'urgente'} />
        </View>
        <View style={columna}>
          <Encabezado>Fundamento</Encabezado>
          {campo('fundamento', 'Fundamento', 'Por qué tenemos razón')}
          {lista('fundamento')}
        </View>
        <View style={columna}>
          <Encabezado>Objeción</Encabezado>
          {campo('objecion', 'Objeción', 'Lo que nos van a contestar')}
          {lista('objecion')}
        </View>
        <View style={columna}>
          <Encabezado>Respuesta</Encabezado>
          {campo('respuesta', 'Respuesta', 'Cómo respondemos')}
        </View>
      </View>
      {guardado && typeof guardado === 'object' ? (
        <View style={{ gap: 8 }}>
          <Aviso texto={`No se guardó lo último que escribiste: ${guardado.error}`} />
          <Boton titulo="Guardar de nuevo" variante="secundario" chico onPress={guardar} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View accessibilityLiveRegion="polite">
          {guardado === 'guardando' ? <TextoSuave chico>Guardando…</TextoSuave> : null}
          {guardado === 'guardado' ? <TextoSuave chico>Guardado</TextoSuave> : null}
        </View>
        <BotonBorrar
          titulo="Borrar argumento"
          onConfirmar={async () => {
            if (reloj.current) clearTimeout(reloj.current);
            pendiente.current = {};
            await acciones.onBorrar(a.id);
          }}
        />
      </View>
    </View>
  );
}

/** En la web el campo no crece solo: se calcula el alto por renglones. */
function renglones(texto: string, porRenglon: number, minimo: number): number {
  return Math.max(
    minimo,
    texto.split('\n').reduce((t, l) => t + Math.max(1, Math.ceil(l.length / porRenglon)), 0),
  );
}

function Encabezado({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 14, fontWeight: '700', color: color.textoSuave }}>{children}</Text>;
}

function FuenteEnArgumento({ f, papel, onPress }: { f: FuenteProblema; papel: PapelFuente; onPress: () => void }) {
  const enContra = papel === 'objecion';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Muestra el documento"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        gap: 2,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderRadius: radio.chico,
        borderColor: enContra ? color.urgenteBorde : color.primarioBorde,
        backgroundColor: enContra ? color.superficie : color.primarioSuave,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Text style={{ fontSize: 14, lineHeight: 19, fontWeight: '600', color: enContra ? color.urgente : color.primario }}>
        {nombreCorto(f.titulo).corto}
      </Text>
      <Text style={{ fontSize: 13, fontWeight: '600', color: f.cotejada_el ? color.ok : color.urgente }}>
        {f.cotejada_el ? 'Cotejada' : 'Sin cotejar'}
      </Text>
    </Pressable>
  );
}

/** Elige a qué argumento va la fuente abierta, y de qué lado. */
export function ElegirArgumento({
  f,
  argumentos,
  onAgregar,
  onQuitar,
  onCerrar,
}: {
  f: FuenteProblema;
  argumentos: Argumento[];
  /** Con `argumentoId` null crea uno nuevo con ese título. */
  onAgregar: (argumentoId: string | null, papel: PapelFuente, titulo: string) => Promise<void>;
  onQuitar: (argumentoId: string) => Promise<void>;
  onCerrar: () => void;
}) {
  const [papel, setPapel] = useState<PapelFuente>(papelSugerido(f));
  const [titulo, setTitulo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    await accion();
    setOcupado(false);
  };
  return (
    <View style={{ gap: 12, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
      <Selector
        etiqueta="Esta fuente sirve como"
        opciones={[
          { valor: 'fundamento', etiqueta: 'Fundamento' },
          { valor: 'objecion', etiqueta: 'Objeción' },
        ]}
        valor={papel}
        onCambio={(v) => v && setPapel(v)}
      />
      {argumentos.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={estilos.etiqueta}>¿En qué argumento?</Text>
          {/* Con muchos argumentos, la lista se desplaza para no tapar el documento. */}
          <ScrollView style={{ maxHeight: 200 }} contentContainerStyle={{ gap: 6 }}>
            {argumentos.map((a, i) => {
              const suya = a.argumento_fuentes.find((x) => x.fuente_id === f.id);
              const nombre = a.titulo.trim() || `Argumento ${i + 1} (sin título)`;
              return (
                <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{nombre}</Text>
                  {suya ? (
                    <Boton titulo="Quitar" variante="texto" chico deshabilitado={ocupado} onPress={() => hacer(() => onQuitar(a.id))} />
                  ) : (
                    <Boton titulo="Agregar" variante="secundario" chico deshabilitado={ocupado} onPress={() => hacer(() => onAgregar(a.id, papel, ''))} />
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
      <Campo
        etiqueta={argumentos.length > 0 ? 'O en uno nuevo' : 'Escribí el argumento'}
        accessibilityLabel="Título del argumento nuevo"
        value={titulo}
        onChangeText={setTitulo}
        maxLength={300}
        placeholder="Ej.: La cesantía es nula por falta de sumario"
      />
      <View style={estilos.fila}>
        <Boton
          titulo="Crear y agregar"
          chico
          cargando={ocupado}
          deshabilitado={!titulo.trim()}
          onPress={() => hacer(() => onAgregar(null, papel, titulo.trim()))}
        />
        <Boton titulo="Cerrar" variante="texto" chico onPress={onCerrar} />
      </View>
    </View>
  );
}
