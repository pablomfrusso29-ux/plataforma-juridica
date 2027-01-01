// «Importar causas»: el abogado sube su planilla, dice qué trae cada hoja y cada
// columna, revisa y recién ahí se cargan juntas las causas y su historial. La planilla se lee en el dispositivo: no pasa
// por la IA ni se guarda. Cada importación se puede deshacer.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { FilaDeFiltros, Opcion, Opciones } from '@/components/cliente/Opciones';
import { Enlace } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Columnas, Fila, Lista, Pantalla, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { listarClientes } from '@/lib/datos';
import { formatoCorto, fechaDeInstante, hoyISO } from '@/lib/fechas';
import { MAX_CAUSAS, NADA_RESUELTO, type Resuelto } from '@/lib/importar/causas';
import { deshacerImportacion, importarPlanilla, listarImportaciones, yaCargado, type Importacion } from '@/lib/importar/datos';
import { MAX_MOVIMIENTOS, NADA_RESUELTO_HISTORIAL, reconocerHistorial, unirConCausas, type ResueltoHistorial } from '@/lib/importar/historial';
import { afueraDe, causasDeLaHoja, clasesDe, porColumnas, reconocerCausas, revisarLibro, type Clase, type Libro, type ParaCargar, type YaTodo } from '@/lib/importar/libro';
import { bajarModelo } from '@/lib/importar/modelo';
import { leerPlanilla, MAX_BYTES_PLANILLA, type Hoja } from '@/lib/importar/planilla';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

import { ColumnasHistorial } from './ColumnasHistorial';
import { ElegirColumnas, faltaEnCausas } from './ElegirColumnas';
import { ElegirHojas } from './ElegirHojas';
import { RevisarCausas } from './RevisarCausas';
import { RevisarHistorial } from './RevisarHistorial';

const TITULO = 'Importar causas';
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
const clientes = (n: number) => (n === 1 ? '1 cliente nuevo' : `${n.toLocaleString('es-AR')} clientes nuevos`);

/** Identifica el pedido, para que un segundo toque o un corte no cargue dos veces. */
function idNuevo() {
  const h = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  h[12] = '4';
  h[16] = '89ab'[Math.floor(Math.random() * 4)];
  return h.join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

type Abierta = { id: string; archivo: string; hojas: Hoja[]; clases: Clase[]; libro: Libro };
type Hecha = { id: string; partes: string[]; afuera: string[]; /** Los clientes que no estaban y se crearon; sin id si no se pudo volver a leer. */ creados: { id?: string; nombre: string; causas: number }[] };
type Paso = 'hojas' | 'columnas' | 'revisar';

const contar = (n: number, uno: string, varios: string) => (n ? `${n.toLocaleString('es-AR')} ${n === 1 ? uno : varios}` : null);
const enTexto = (p: string[]) => (p.length > 1 ? `${p.slice(0, -1).join(', ')} y ${p[p.length - 1]}` : (p[0] ?? ''));
/** «65 causas, 249 movimientos y 50 enlaces» */
const partesDe = (d: ParaCargar) =>
  [contar(d.causas.length, 'causa', 'causas'), contar(d.movimientos.length, 'movimiento', 'movimientos'), contar(d.enlaces.length, 'enlace', 'enlaces')].filter((x) => x !== null);

function armarLibro(hojas: Hoja[], clases: Clase[], ya: YaTodo): Libro {
  const k = clases.findIndex((c) => c === 'causas' || c === 'ambas');
  const causas = k < 0 ? null : { nombre: hojas[k].nombre, ...reconocerCausas(hojas[k], clases[k]) };
  const todas = [...ya.causas, ...(causas ? causasDeLaHoja(causas) : [])];
  return {
    causas,
    historial: hojas.flatMap((h, i) => (clases[i] === 'historial' || clases[i] === 'ambas' ? [{ nombre: h.nombre, r: unirConCausas(reconocerHistorial(h.filas), todas) }] : [])),
  };
}

export function ImportarCausas() {
  const importaciones = useCarga(listarImportaciones);
  const mia = useMiJurisdiccion();
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [ya, setYa] = useState<YaTodo | null>(null);
  const [elegida, setElegida] = useState<Jurisdiccion | null>(null);
  const [clienteUnico, setClienteUnico] = useState('');
  const [resuelto, setResuelto] = useState<Resuelto>(NADA_RESUELTO);
  const [resueltoH, setResueltoH] = useState<ResueltoHistorial>(NADA_RESUELTO_HISTORIAL);
  const [ids] = useState(() => new Map<string, string>());
  const [paso, setPaso] = useState<Paso>('columnas');
  /** Dentro del paso: las causas o qué hojas de historial. */
  const [solapa, setSolapa] = useState(0);
  const [hecha, setHecha] = useState<Hecha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const jurisdiccion = elegida ?? mia;
  const armar = (cargado: YaTodo) =>
    abierta &&
    revisarLibro(abierta.libro, { archivo: abierta.archivo, jurisdiccion, clienteUnico, hoy: hoyISO() }, cargado, { causas: resuelto, historial: resueltoH }, (n) => {
      // El mismo id en cada vuelta: el historial apunta a él.
      const k = `${abierta.id} ${n}`;
      if (!ids.has(k)) ids.set(k, idNuevo());
      return ids.get(k)!;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const revision = useMemo(() => (ya && paso === 'revisar' ? armar(ya) : null), [abierta, ya, paso, jurisdiccion, clienteUnico, resuelto, resueltoH]);

  async function hacer(f: () => Promise<void>) {
    setError(null);
    setOcupado(true);
    try {
      await f();
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }

  function olvidar() {
    setResuelto(NADA_RESUELTO);
    setResueltoH(NADA_RESUELTO_HISTORIAL);
  }
  function irA(p: Paso) {
    setError(null);
    setSolapa(0);
    setPaso(p);
  }
  function cambiarLibro(libro: Libro) {
    if (!abierta) return;
    setAbierta({ ...abierta, libro });
    // Las correcciones eran sobre las columnas de antes.
    olvidar();
  }

  async function elegir() {
    // El tipo que informa cada teléfono para un CSV cambia: se controla el contenido al leerlo.
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    await hacer(async () => {
      if ((a.size ?? 0) > MAX_BYTES_PLANILLA) throw new Error('La planilla pesa más de 10 MB. Dejá solo las hojas que vas a importar.');
      const hojas = leerPlanilla(new Uint8Array(await (await fetch(a.uri)).arrayBuffer()), a.name);
      const cargado = await yaCargado();
      setYa(cargado);
      const clases = clasesDe(hojas);
      setAbierta({ id: idNuevo(), archivo: a.name, hojas, clases, libro: armarLibro(hojas, clases, cargado) });
      olvidar();
      setClienteUnico('');
      irA(hojas.length > 1 ? 'hojas' : 'columnas');
    });
  }

  function cargar() {
    if (!abierta || !revision) return;
    void hacer(async () => {
      // Otro del estudio pudo cargar algo mientras se revisaba.
      const actual = await yaCargado();
      const ahora = armar(actual)!;
      const datos = ahora.paraCargar;
      if (partesDe(datos).join() !== partesDe(revision.paraCargar).join()) {
        setYa(actual);
        throw new Error('Mientras revisabas cambió lo que hay cargado en la app. Fijate de nuevo cuáles quedaron para revisar.');
      }
      await importarPlanilla(abierta.id, abierta.archivo, datos);
      const nuevos = datos.clientes.filter((c) => !c.id);
      const antes = new Set(actual.clientes.map((c) => c.id));
      // La carga ya está hecha: si esta lectura falla, se muestran sin enlace.
      const despues = nuevos.length ? await listarClientes().catch(() => []) : [];
      setHecha({
        id: abierta.id,
        partes: [...partesDe(datos), ...(nuevos.length ? [clientes(nuevos.length)] : [])],
        creados: nuevos.map((c) => ({ id: despues.find((x) => x.nombre === c.nombre && !antes.has(x.id))?.id, nombre: c.nombre, causas: datos.causas.filter((k) => k.cliente === c.clave).length })),
        afuera: afueraDe(ahora),
      });
      setAbierta(null);
      void importaciones.recargar();
    });
  }

  const [quedaron, setQuedaron] = useState<number | null>(null);
  const deshacer = (id: string) =>
    hacer(async () => {
      setQuedaron(await deshacerImportacion(id));
      setHecha(null);
      await importaciones.recargar();
    });

  if (hecha) {
    return (
      <Pantalla titulo={TITULO} vista="hecha">
        {error ? <Aviso texto={error} /> : null}
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>Listo: se cargaron {enTexto(hecha.partes)}</Subtitulo>
          <TextoSuave>
            En Expedientes, los juicios sin la fecha del último impulso aparecen sin semáforo hasta que la completes.
          </TextoSuave>
          {hecha.afuera.length ? <Aviso texto={`No entraron: ${enTexto(hecha.afuera)}. Podés volver a subir la misma planilla: lo que ya está no se repite.`} /> : null}
          {hecha.creados.length ? (
            <View>
              <TextoSuave>{hecha.creados.length === 1 ? 'Este cliente no estaba y se creó con sus causas:' : 'Estos clientes no estaban y se crearon con sus causas:'}</TextoSuave>
              {hecha.creados.slice(0, 8).map((c, i) => {
                const texto = `${c.nombre}: ${contar(c.causas, 'causa', 'causas')}`;
                return c.id ? <Enlace key={i} texto={texto} onPress={() => router.navigate({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id! } })} /> : <TextoSuave key={i}>{texto}</TextoSuave>;
              })}
              {hecha.creados.length > 8 ? <TextoSuave chico>Y {(hecha.creados.length - 8).toLocaleString('es-AR')} más. Están todos en Clientes, pestaña «Clientes».</TextoSuave> : null}
            </View>
          ) : null}
          <Boton titulo="Ver Expedientes" icono="judicial" onPress={() => router.navigate('/expedientes')} />
          <Boton titulo="Ver Clientes" variante="secundario" onPress={() => router.navigate('/clientes')} />
          <BotonBorrar titulo="Deshacer la importación" onConfirmar={() => deshacer(hecha.id)} />
        </Tarjeta>
      </Pantalla>
    );
  }

  if (abierta) {
    const { libro, hojas, clases } = abierta;
    const grupos = porColumnas(libro.historial);
    const filasH = libro.historial.reduce((n, h) => n + h.r.filas.length, 0);
    const datos = revision?.paraCargar;
    const partes = datos ? partesDe(datos) : [];
    const afuera = revision ? afueraDe(revision) : [];
    const sinLeer = hojas.flatMap((h, i) => (clases[i] === 'no' && h.filas.length > 1 ? [`«${h.nombre}»`] : []));
    const falta =
      paso === 'hojas'
        ? null
        : ((libro.causas && faltaEnCausas(libro.causas, MAX_CAUSAS)) ??
          ((datos ? datos.movimientos.length : filasH) > MAX_MOVIMIENTOS ? `Hay más de ${MAX_MOVIMIENTOS.toLocaleString('es-AR')} movimientos. Dividila en dos planillas.` : null));
    const solapas =
      paso === 'columnas'
        ? [...(libro.causas ? ['Causas'] : []), ...grupos.map((g) => (g.length === 1 ? `Historial: ${g[0].nombre}` : `Historial: ${g.length} hojas`))]
        : [...(revision?.causas ? [`Causas (${revision.causas.causas.length.toLocaleString('es-AR')})`] : []), ...(revision?.historial ? [`Historial (${revision.historial.filas.length.toLocaleString('es-AR')})`] : [])];
    const actual = Math.min(solapa, Math.max(0, solapas.length - 1));
    const enCausas = actual === 0 && !!libro.causas;
    const grupo = grupos[actual - (libro.causas ? 1 : 0)];
    return (
      <Pantalla titulo={TITULO} doble vista={paso}>
        {error ? <Aviso texto={error} /> : null}
        <Tarjeta style={{ gap: 10 }}>
          <TextoSuave>
            {abierta.archivo} · {paso === 'hojas' ? 'Hojas' : paso === 'columnas' ? 'Columnas' : 'Revisión: no se carga nada hasta que confirmás'}
          </TextoSuave>
          {paso === 'revisar' && partes.length ? <Subtitulo>Para cargar: {enTexto(partes)}</Subtitulo> : null}
          {paso === 'revisar' && (afuera.length || sinLeer.length) ? <Aviso texto={[afuera.length && `Quedan afuera: ${enTexto(afuera)}.`, sinLeer.length && `Hojas que no se leen: ${enTexto(sinLeer)}.`].filter(Boolean).join(' ')} /> : null}
          {falta && paso === 'revisar' ? <Aviso texto={falta} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            {paso === 'hojas' ? <Boton titulo="Seguir" deshabilitado={clases.every((c) => c === 'no')} onPress={() => irA('columnas')} /> : null}
            {paso === 'columnas' ? <Boton titulo="Revisar antes de cargar" deshabilitado={!!falta} onPress={() => irA('revisar')} /> : null}
            {paso === 'revisar' ? <Boton titulo={partes.length ? 'Cargar lo que está listo' : 'Nada listo para cargar'} cargando={ocupado} deshabilitado={!partes.length || !!falta} onPress={cargar} /> : null}
            {paso === 'revisar' ? <Boton titulo="Volver a las columnas" variante="texto" deshabilitado={ocupado} onPress={() => irA('columnas')} /> : null}
            {paso === 'columnas' && hojas.length > 1 ? <Boton titulo="Volver a las hojas" variante="texto" onPress={() => irA('hojas')} /> : null}
            {paso !== 'revisar' ? <Boton titulo="Elegir otra planilla" variante="texto" onPress={() => setAbierta(null)} /> : null}
          </View>
        </Tarjeta>
        {paso !== 'hojas' && solapas.length > 1 ? (
          <FilaDeFiltros>
            <Opciones titulo="Ver">
              {solapas.map((t, k) => (
                <Opcion key={t} texto={t} activa={k === actual} onPress={() => setSolapa(k)} />
              ))}
            </Opciones>
          </FilaDeFiltros>
        ) : null}
        {paso === 'hojas' ? (
          <ElegirHojas
            hojas={hojas}
            clases={clases}
            onClases={(c) => {
              if (ya) setAbierta({ ...abierta, clases: c, libro: armarLibro(hojas, c, ya) });
              olvidar();
            }}
          />
        ) : paso === 'columnas' ? (
          enCausas ? (
            <ElegirColumnas
              titulo={libro.causas!.nombre}
              reconocida={libro.causas!}
              onMapa={(mapa) => cambiarLibro({ ...libro, causas: { ...libro.causas!, mapa } })}
              jurisdiccion={jurisdiccion}
              onJurisdiccion={setElegida}
              clienteUnico={clienteUnico}
              onClienteUnico={setClienteUnico}
              maximo={MAX_CAUSAS}
            />
          ) : grupo ? (
            <ColumnasHistorial
              key={actual}
              hojas={grupo}
              onColumnas={(columnas) => cambiarLibro({ ...libro, historial: libro.historial.map((h) => (grupo.some((g) => g.nombre === h.nombre) ? { ...h, r: { ...h.r, columnas } } : h)) })}
            />
          ) : null
        ) : !revision ? (
          <Cargando />
        ) : enCausas && revision.causas ? (
          <RevisarCausas revision={revision.causas} filas={libro.causas!.filas} resuelto={resuelto} onResuelto={setResuelto} />
        ) : revision.historial ? (
          <RevisarHistorial revision={revision.historial} causas={revision.historial.causas} resuelto={resueltoH} onResuelto={setResueltoH} onColumnas={() => { irA('columnas'); setSolapa(libro.causas ? 1 : 0); }} />
        ) : (
          <TextoSuave>No hay nada para revisar.</TextoSuave>
        )}
      </Pantalla>
    );
  }

  const sinMigracion = importaciones.datos === null && !importaciones.cargando && !importaciones.error;
  return (
    <Pantalla titulo={TITULO} doble vista="subir">
      {error ? <Aviso texto={error} /> : null}
      {importaciones.error ? <Aviso texto={importaciones.error} /> : null}
      {quedaron === null ? null : (
        <Aviso
          tono="primario"
          texto={quedaron === 0 ? 'La importación se deshizo: no quedó nada de lo que había cargado.' : `La importación se deshizo, salvo ${quedaron === 1 ? 'un dato' : `${quedaron} datos`} que ya habías trabajado.`}
        />
      )}
      <Columnas
        izquierda={
          <Tarjeta style={{ gap: 12 }}>
            <Subtitulo>Subí tu planilla</Subtitulo>
            <TextoSuave>Excel (.xlsx) o CSV, tal como la tenés o como la exporta tu sistema. Puede traer el historial y los enlaces al portal de cada causa.</TextoSuave>
            {sinMigracion ? <Aviso texto="Todavía no se puede importar: falta actualizar la base." /> : null}
            <Boton titulo="Elegir la planilla" icono="adjunto" cargando={ocupado} deshabilitado={sinMigracion} onPress={elegir} />
            <TextoSuave>¿No tenés una? Bajá la planilla modelo y completala.</TextoSuave>
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Bajar la planilla modelo" variante="secundario" chico onPress={() => bajarModelo().catch((e) => setError(mensaje(e)))} />
            </View>
          </Tarjeta>
        }
        derecha={
          <>
            <Tarjeta style={{ gap: 6 }}>
              <Subtitulo>Qué va a pasar</Subtitulo>
              <TextoSuave>1. La app reconoce qué trae cada hoja y cada columna. Si se equivoca, lo corregís, y elegís qué entra.</TextoSuave>
              <TextoSuave>2. Ves qué está listo, qué falta, qué hay que revisar y qué ya tenías cargado.</TextoSuave>
              <TextoSuave>3. Confirmás y se cargan juntos los clientes, las causas y su historial. Se puede deshacer.</TextoSuave>
              <TextoSuave chico>La planilla se lee en tu dispositivo: no pasa por la IA, no gasta créditos y no se guarda.</TextoSuave>
            </Tarjeta>
            {importaciones.datos?.length ? (
              <Lista titulo="Tus importaciones">
                {importaciones.datos.map((i) => (
                  <FilaImportacion key={i.id} i={i} onDeshacer={() => deshacer(i.id)} />
                ))}
              </Lista>
            ) : null}
          </>
        }
      />
    </Pantalla>
  );
}

function FilaImportacion({ i, onDeshacer }: { i: Importacion; onDeshacer: () => Promise<void> }) {
  return (
    <Fila>
      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{i.archivo}</Text>
      <TextoSuave chico>
        {[
          formatoCorto(fechaDeInstante(i.created_at)),
          contar(i.casos, 'caso', 'casos'),
          i.clientes ? clientes(i.clientes) : null,
          contar(i.movimientos, 'movimiento', 'movimientos'),
          contar(i.vencimientos, 'fecha en la agenda', 'fechas en la agenda'),
          contar(i.enlaces.length, 'enlace', 'enlaces'),
        ]
          .filter(Boolean)
          .join(' · ')}
      </TextoSuave>
      {i.deshecha_el ? (
        <TextoSuave chico>Deshecha{i.quedaron ? `, salvo lo que ya habías trabajado` : ''}.</TextoSuave>
      ) : (
        <>
          <BotonBorrar titulo="Deshacer" onConfirmar={onDeshacer} />
          <TextoSuave chico>Borra lo que cargó, salvo lo que ya trabajaste.</TextoSuave>
        </>
      )}
    </Fila>
  );
}
