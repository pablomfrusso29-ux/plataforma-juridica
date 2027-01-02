// Matriz de argumentos del tablero: cada argumento con lo que lo sostiene, la
// objeción previsible y la respuesta. Se escribe acá mismo y se guarda solo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { contraargumentosPorTraer, estadoDelArgumento, fuentesDeArgumento, nombreDeArgumento, papelSugerido, sePuedeProponer } from '@/lib/argumentos';
import { nombreConFecha } from '@/lib/citas';
import type { Argumento, CampoSugerido, FuenteProblema, PapelFuente, Problema, TextosArgumento } from '@/lib/tipos';

import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Etiqueta, Selector, TextoSuave, estilos } from './ui';

export type AccionesArgumentos = {
  /** Con `proponer`, la IA completa después el título y el fundamento. */
  onCrear: (textos: Partial<TextosArgumento>[], proponer: boolean) => Promise<void>;
  onProponer: (ids: string[]) => Promise<void>;
  /** «Dejar así»: `quedan` es lo sugerido que falta revisar. */
  onAprobar: (id: string, quedan: CampoSugerido[]) => Promise<void>;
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
  const [proponiendo, setProponiendo] = useState(false);
  /** Cambia cuando llegan propuestas, para que cada fila muestre lo nuevo. */
  const [tanda, setTanda] = useState(0);
  const enColumnas = useWindowDimensions().width >= ANCHO_CUATRO_COLUMNAS;
  const porTraer = contraargumentosPorTraer(p, argumentos);

  const incompletos = argumentos.filter((a) => sePuedeProponer(a, fuentes)).map((a) => a.id);

  async function crear(textos: Partial<TextosArgumento>[], proponer: boolean) {
    setCreando(true);
    setProponiendo(proponer);
    await acciones.onCrear(textos, proponer);
    setCreando(false);
    setProponiendo(false);
    if (proponer) setTanda((n) => n + 1);
  }

  async function proponer() {
    setProponiendo(true);
    await acciones.onProponer(incompletos);
    setProponiendo(false);
    setTanda((n) => n + 1);
  }

  return (
    <View style={{ gap: 12, paddingHorizontal: 20, paddingBottom: 20 }}>
      <TextoSuave>
        Cada argumento con lo que lo sostiene, lo que nos van a contestar y cómo respondemos. Las fuentes se agregan desde su ficha, con
        «Agregar al argumento». Lo que escribís se guarda solo. El título y el fundamento pueden quedar vacíos.
      </TextoSuave>
      {incompletos.length > 0 || proponiendo ? (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <Boton
            titulo="Proponer los títulos y fundamentos que faltan"
            variante="secundario"
            chico
            cargando={proponiendo}
            deshabilitado={creando}
            onPress={proponer}
          />
          <TextoSuave chico>
            {proponiendo
              ? 'La IA está proponiendo el título y el fundamento. Tarda unos segundos.'
              : 'La IA usa solo lo que ya cargaste en cada argumento. No usa el cupo ni cambia lo que escribiste.'}
          </TextoSuave>
        </View>
      ) : null}
      {argumentos.map((a, i) => (
        <FilaArgumento key={a.id} n={i + 1} a={a} fuentes={fuentes} acciones={acciones} enColumnas={enColumnas} tanda={tanda} />
      ))}
      <View style={estilos.fila}>
        <Boton
          titulo="Nuevo argumento"
          variante={argumentos.length === 0 && porTraer.length === 0 ? 'primario' : 'secundario'}
          chico
          cargando={creando}
          onPress={() => crear([{}], false)}
        />
        {porTraer.length > 0 ? (
          <Boton
            titulo={porTraer.length === 1 ? 'Traer el contraargumento del análisis' : `Traer los ${porTraer.length} contraargumentos del análisis`}
            variante="secundario"
            chico
            deshabilitado={creando}
            onPress={() => crear(porTraer, true)}
          />
        ) : null}
      </View>
      {porTraer.length > 0 ? (
        <TextoSuave chico>Cada contraargumento entra como objeción, con la respuesta que propuso la IA. El título y el fundamento vienen sugeridos, para que los revises.</TextoSuave>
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
  tanda,
}: {
  n: number;
  a: Argumento;
  fuentes: FuenteProblema[];
  acciones: AccionesArgumentos;
  enColumnas: boolean;
  tanda: number;
}) {
  const [textos, setTextos] = useState<TextosArgumento>({
    titulo: a.titulo,
    fundamento: a.fundamento,
    objecion: a.objecion,
    respuesta: a.respuesta,
  });
  /** Lo sugerido que se está corrigiendo: deja de figurar sin esperar a que se guarde. */
  const [tocados, setTocados] = useState<CampoSugerido[]>([]);
  const [tandaVista, setTandaVista] = useState(tanda);
  if (tandaVista !== tanda) {
    // Llegaron propuestas: entran solo donde no hay nada escrito.
    setTandaVista(tanda);
    setTextos({ ...textos, titulo: textos.titulo.trim() ? textos.titulo : a.titulo, fundamento: textos.fundamento.trim() ? textos.fundamento : a.fundamento });
    setTocados([]);
  }
  const sugeridos = a.sugeridos.filter((x) => !tocados.includes(x));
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
    if (campo === 'titulo' || campo === 'fundamento') setTocados((t) => (t.includes(campo) ? t : [...t, campo]));
    pendiente.current = { ...pendiente.current, [campo]: texto };
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(guardar, ESPERA_GUARDADO);
  };

  const estado = estadoDelArgumento({ ...a, ...textos, sugeridos }, fuentes);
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
  const avisoSugerido = (nombre: CampoSugerido) =>
    sugeridos.includes(nombre) ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <View>
          <Etiqueta texto="Sugerido por la IA" tono="primario" />
        </View>
        <Boton
          titulo="Dejar así"
          accesible={`Dejar así el ${nombre === 'titulo' ? 'título' : 'fundamento'} del argumento ${n}`}
          variante="suave"
          chico
          onPress={() => acciones.onAprobar(a.id, sugeridos.filter((x) => x !== nombre))}
        />
      </View>
    ) : null;
  const lista = (papel: PapelFuente) => {
    const suyas = fuentesDeArgumento(a, fuentes, papel);
    return (
      <>
        {suyas.map((f) => (
          <FuenteEnArgumento key={f.id} f={f} papel={papel} onPress={() => acciones.onVer(f)} />
        ))}
        {suyas.length === 0 ? <Boton titulo="Buscar una fuente" variante="suave" chico onPress={acciones.onBuscarFuente} /> : null}
      </>
    );
  };

  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: enColumnas ? 'row' : 'column', gap: 16 }}>
        <View style={columna}>
          <Encabezado>Argumento {n}</Encabezado>
          {campo('titulo', 'Título', 'Ej.: La cesantía es nula por falta de sumario')}
          {avisoSugerido('titulo')}
          <Etiqueta texto={estado.texto} tono={estado.listo ? 'ok' : 'urgente'} />
        </View>
        <View style={columna}>
          <Encabezado>Fundamento</Encabezado>
          {campo('fundamento', 'Fundamento', 'Por qué tenemos razón')}
          {avisoSugerido('fundamento')}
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
        {nombreConFecha(f)}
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
              const nombre = nombreDeArgumento(a, i + 1);
              return (
                <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{nombre}</Text>
                  {suya ? (
                    <Boton titulo="Quitar" variante="suave" chico deshabilitado={ocupado} onPress={() => hacer(() => onQuitar(a.id))} />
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
        <Boton titulo="Cerrar" variante="suave" chico onPress={onCerrar} />
      </View>
    </View>
  );
}
