// Respaldo físico, en la web: tres pasos y la copia queda cifrada en el disco
// que elija el administrador. La clave no sale del navegador.
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Etiqueta, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { tamano } from '@/lib/administracion';
import { fechaDeInstante, formatoCorto, hoyISO } from '@/lib/fechas';
import { armarRespaldo, type Avance } from '@/lib/respaldo/armar';
import { crearClave, problemaDeClave } from '@/lib/respaldo/clave';
import { comprobarRespaldo, type Comprobacion } from '@/lib/respaldo/comprobar';
import { abrirRespaldo, servidorDe, type Conexion } from '@/lib/respaldo/servidor';
import { supabase } from '@/lib/supabase';

/** Lo que usamos de la API para guardar en un lugar elegido (Chrome y Edge). */
type Manija = {
  createWritable(): Promise<WritableStream<Uint8Array>>;
  getFile(): Promise<File>;
  remove?: () => Promise<void>;
};
type Selector = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<Manija>;
const selector = () => (window as unknown as { showSaveFilePicker?: Selector }).showSaveFilePicker;

const conexion = (senal?: AbortSignal): Conexion => ({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  clavePublica: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
  token: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('Tu sesión venció. Volvé a ingresar.');
    return data.session.access_token;
  },
  senal,
});

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Hecho = Comprobacion & { nombre: string; bytes: number; descargado: boolean };
type Paso =
  | { en: 'clave' }
  | { en: 'guardar'; permiso: string }
  | { en: 'copiando'; avance: Avance }
  | { en: 'listo'; hecho: Hecho };

export function Respaldo() {
  return (
    <>
      <HacerRespaldo />
      <ComprobarGuardado />
    </>
  );
}

function HacerRespaldo() {
  const [paso, setPaso] = useState<Paso>({ en: 'clave' });
  const [clave, setClave] = useState(crearClave);
  const [propia, setPropia] = useState(false);
  const [anotada, setAnotada] = useState(false);
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const corte = useRef<AbortController | null>(null);

  // Mientras copia: avisa antes de cerrar la pestaña y pide que la pantalla no se apague.
  const copiando = paso.en === 'copiando';
  useEffect(() => {
    if (!copiando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    const despierta = navigator.wakeLock?.request('screen').catch(() => null);
    return () => {
      window.removeEventListener('beforeunload', avisar);
      despierta?.then((d) => d?.release());
    };
  }, [copiando]);
  useEffect(() => () => corte.current?.abort(), []);

  const problema = propia ? problemaDeClave(clave) : null;

  const continuar = async () => {
    if (problema) return setError(problema);
    if (!anotada) return setError('Primero anotá la clave y marcá la casilla: sin ella, la copia no se puede abrir.');
    if (!contrasena) return setError('Escribí la contraseña de tu cuenta.');
    setOcupado(true);
    setError(null);
    try {
      const permiso = await abrirRespaldo(conexion(), contrasena);
      setContrasena('');
      setPaso({ en: 'guardar', permiso });
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  };

  const empezar = async (permiso: string) => {
    setError(null);
    const nombre = `respaldo-plataforma-${hoyISO()}.zip`;
    const elegir = selector();
    let manija: Manija | null = null;
    if (elegir) {
      try {
        manija = await elegir.call(window, {
          suggestedName: nombre,
          types: [{ description: 'Respaldo cifrado', accept: { 'application/zip': ['.zip'] } }],
        });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // cerró el cuadro sin elegir
        return setError('El navegador no dejó guardar en esa carpeta. Elegí otra.');
      }
    }
    const control = new AbortController();
    corte.current = control;
    setPaso({ en: 'copiando', avance: { paso: 'base', hecho: 0, total: 1 } });
    const avisar = (avance: Avance) => setPaso({ en: 'copiando', avance });
    try {
      const servidor = servidorDe(conexion(control.signal), permiso);
      // Sin el selector (Firefox y Safari), se arma en la memoria y se descarga al final.
      const tubo = manija ? null : new TransformStream<Uint8Array, Uint8Array>();
      const enMemoria = tubo ? new Response(tubo.readable).blob() : null;
      enMemoria?.catch(() => {});
      const destino = manija ? await manija.createWritable() : tubo!.writable;
      const r = await armarRespaldo({ servidor, clave, destino, avisar, senal: control.signal });

      // Se vuelve a leer lo que quedó guardado, no lo que se mandó a guardar.
      const archivo: Blob = manija ? await manija.getFile() : await enMemoria!;
      avisar({ paso: 'comprobar', hecho: 0, total: 1 });
      const c = await comprobarRespaldo({ archivo, clave, avisar: (hecho, total) => avisar({ paso: 'comprobar', hecho, total }) });
      if (!manija) descargar(archivo, nombre);
      const { avisos: _, ...totales } = r;
      // La copia ya está bien guardada: si falla solo la anotación, se avisa y nada más.
      await servidor.terminar({ ...totales, comprobado: true }).catch(() => {
        c.avisos.push('La copia está bien, pero no se pudo anotar la fecha en el panel.');
      });
      setPaso({ en: 'listo', hecho: { ...c, nombre: manija ? (archivo as File).name : nombre, bytes: r.bytes, descargado: !manija } });
    } catch (e) {
      // Si no había un archivo antes, no deja uno vacío o a medias en el disco.
      const quedo = await manija?.getFile().catch(() => null);
      if (quedo?.size === 0) await manija?.remove?.().catch(() => {});
      setError(control.signal.aborted ? 'Cancelaste el respaldo. No se guardó ninguna copia.' : `No se terminó el respaldo. ${mensajeDe(e)}`);
      setPaso({ en: 'guardar', permiso });
    } finally {
      corte.current = null;
    }
  };

  if (paso.en === 'copiando') {
    return (
      <Tarjeta style={{ gap: 14 }}>
        <Subtitulo>{TEXTO_AVANCE[paso.avance.paso]}</Subtitulo>
        <Barra {...paso.avance} />
        <TextoSuave>
          {paso.avance.paso === 'archivos'
            ? `${tamano(paso.avance.hecho)} de ${tamano(paso.avance.total)}. `
            : ''}
          Puede tardar unos minutos. No cierres esta pestaña ni desconectes el disco.
        </TextoSuave>
        <Boton titulo="Cancelar" variante="secundario" onPress={() => corte.current?.abort()} />
      </Tarjeta>
    );
  }

  if (paso.en === 'listo') {
    const h = paso.hecho;
    return (
      <Tarjeta style={{ gap: 12, alignItems: 'flex-start' }}>
        <Subtitulo>Listo, tu respaldo está guardado</Subtitulo>
        <Etiqueta texto="Comprobado: se abrió con tu clave y se leyó entero" tono="ok" />
        <TextoSuave>
          {`«${h.nombre}», ${tamano(h.bytes)}: ${h.filas.toLocaleString('es-AR')} registros y ${h.archivos.toLocaleString('es-AR')} archivos.`}
          {h.descargado ? ' Quedó en Descargas: pasalo al disco externo.' : ''}
        </TextoSuave>
        {h.faltantes.length ? (
          <Aviso
            texto={`${h.faltantes.length === 1 ? 'Un archivo no se pudo copiar porque ya no está' : `${h.faltantes.length} archivos no se pudieron copiar porque ya no están`} en el servidor. La lista está en LEEME.txt, dentro del respaldo.`}
          />
        ) : null}
        {h.avisos.length ? <Aviso texto={h.avisos.join('\n')} /> : null}
        <TextoSuave>Desconectá el disco y guardalo lejos de la computadora. Tiene datos de clientes: cuando ya no uses una copia vieja, borrala.</TextoSuave>
        <Boton
          titulo="Hacer otra copia en otro disco"
          variante="secundario"
          onPress={() => {
            setPropia(true);
            setAnotada(true);
            setPaso({ en: 'clave' });
          }}
        />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta style={{ gap: 18, padding: 20 }}>
      <View style={{ gap: 6 }}>
        <Subtitulo>Hacer un respaldo ahora</Subtitulo>
        <TextoSuave>
          Copia clientes, casos, plazos, escritos, documentos, audios, normas y fallos en un solo archivo. Conectá el disco externo antes de
          empezar.
        </TextoSuave>
      </View>

      {paso.en === 'clave' ? (
        <>
          <PasoNumerado n={1} titulo="Anotá la clave de esta copia">
            {propia ? (
              <Campo
                etiqueta="Tu clave"
                value={clave}
                onChangeText={(t) => {
                  setClave(t);
                  setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                spellCheck={false}
                ayuda="Podés usar la misma de un respaldo anterior. Las mayúsculas cuentan."
              />
            ) : (
              <View style={{ backgroundColor: color.neutroSuave, borderRadius: radio.medio, padding: 16 }}>
                <Text selectable style={{ fontFamily: 'monospace', fontSize: 20, lineHeight: 28, fontWeight: '700', color: color.texto }}>
                  {clave}
                </Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              <BotonCopiar texto={clave} />
              <Boton
                titulo={propia ? 'Crear una clave por mí' : 'Quiero usar otra clave'}
                variante="texto"
                chico
                onPress={() => {
                  setClave(propia ? crearClave() : '');
                  setPropia(!propia);
                  setAnotada(false);
                  setError(null);
                }}
              />
            </View>
            <Aviso texto="Sin esta clave nadie puede abrir la copia, tampoco nosotros. La app no la guarda." />
            <Casilla marcada={anotada} onCambio={setAnotada} texto="La anoté en papel o en un lugar seguro, separado del disco" />
          </PasoNumerado>

          <PasoNumerado n={2} titulo="Confirmá que sos vos">
            <Campo
              etiqueta="Contraseña con la que entrás a la app"
              value={contrasena}
              onChangeText={setContrasena}
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={continuar}
            />
          </PasoNumerado>
          {error ? <Aviso texto={error} /> : null}
          <Boton titulo="Continuar" cargando={ocupado} onPress={continuar} />
        </>
      ) : (
        <PasoNumerado n={3} titulo="Elegí dónde guardarla">
          <TextoSuave>
            {selector()
              ? 'Se va a abrir una ventana: elegí el disco externo y tocá Guardar.'
              : 'Este navegador la va a dejar en Descargas y después la pasás al disco. Con Chrome o Edge podés elegir el disco directamente.'}
          </TextoSuave>
          {error ? <Aviso texto={error} /> : null}
          <Boton titulo={selector() ? 'Elegir el disco y empezar' : 'Empezar'} onPress={() => empezar(paso.permiso)} />
        </PasoNumerado>
      )}
    </Tarjeta>
  );
}

/** Para probar cada tanto que una copia vieja sigue sana. No manda nada al servidor. */
function ComprobarGuardado() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [clave, setClave] = useState('');
  const [avance, setAvance] = useState<{ hecho: number; total: number } | null>(null);
  const [resultado, setResultado] = useState<{ texto: string; bien: boolean } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  const comprobar = async () => {
    if (!archivo) return;
    setResultado(null);
    setAvance({ hecho: 0, total: 1 });
    try {
      const c = await comprobarRespaldo({ archivo, clave: clave.trim(), avisar: (hecho, total) => setAvance({ hecho, total }) });
      setResultado({
        bien: true,
        texto: `La copia está sana. Es del ${formatoCorto(fechaDeInstante(c.creado))} y tiene ${c.filas.toLocaleString('es-AR')} registros y ${c.archivos.toLocaleString('es-AR')} archivos.`,
      });
    } catch (e) {
      setResultado({ bien: false, texto: mensajeDe(e) });
    } finally {
      setAvance(null);
    }
  };

  return (
    <Tarjeta style={{ gap: 14, padding: 20 }}>
      <Subtitulo>Comprobar una copia guardada</Subtitulo>
      <TextoSuave>Los discos fallan con el tiempo. Cada tanto, elegí una copia y la app te dice si todavía se puede abrir.</TextoSuave>
      <input
        ref={entrada}
        type="file"
        accept=".zip"
        aria-label="Archivo del respaldo"
        style={{ display: 'none' }}
        onChange={(e) => {
          setArchivo(e.target.files?.[0] ?? null);
          setResultado(null);
        }}
      />
      <Boton titulo={archivo ? archivo.name : 'Elegir el archivo'} variante="secundario" onPress={() => entrada.current?.click()} />
      {archivo ? (
        <>
          <Campo
            etiqueta="Clave de esa copia"
            value={clave}
            onChangeText={setClave}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            onSubmitEditing={comprobar}
          />
          {avance ? <Barra {...avance} /> : null}
          <Boton titulo="Comprobar" cargando={!!avance} deshabilitado={!clave.trim()} onPress={comprobar} />
        </>
      ) : null}
      {resultado ? <Aviso texto={resultado.texto} tono={resultado.bien ? 'primario' : 'urgente'} /> : null}
    </Tarjeta>
  );
}

const TEXTO_AVANCE: Record<Avance['paso'], string> = {
  base: 'Copiando la base de datos…',
  archivos: 'Copiando documentos, audios y fallos…',
  comprobar: 'Comprobando que la copia se pueda abrir…',
};

function PasoNumerado({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: color.primario, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>{n}</Text>
        </View>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: color.texto }}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

function Barra({ hecho, total }: { hecho: number; total: number }) {
  const parte = total > 0 ? Math.min(100, Math.round((hecho / total) * 100)) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      aria-valuenow={parte}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ height: 12, borderRadius: 6, backgroundColor: color.linea, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(parte, 2)}%`, height: 12, backgroundColor: color.primario }} />
    </View>
  );
}

function BotonCopiar({ texto }: { texto: string }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <Boton
      titulo={copiada ? 'Copiada' : 'Copiar la clave'}
      variante="texto"
      chico
      deshabilitado={!texto}
      onPress={async () => {
        await Clipboard.setStringAsync(texto);
        setCopiada(true);
        setTimeout(() => setCopiada(false), 3000);
      }}
    />
  );
}

function descargar(archivo: Blob, nombre: string) {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
