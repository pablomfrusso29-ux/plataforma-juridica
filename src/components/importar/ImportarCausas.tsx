// «Importar causas»: el abogado sube su planilla, dice qué es cada columna,
// revisa y recién ahí se carga. La planilla se lee en el dispositivo: no pasa
// por la IA ni se guarda. Cada importación se puede deshacer.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Columnas, Fila, Lista, Pantalla, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { formatoCorto, fechaDeInstante, hoyISO } from '@/lib/fechas';
import { MAX_CAUSAS, NADA_RESUELTO, paraCargar, revisar, type Resuelto, type YaCargado } from '@/lib/importar/causas';
import { reconocer, type Reconocida } from '@/lib/importar/columnas';
import { deshacerImportacion, importarCausas, listarImportaciones, yaCargado, type Importacion } from '@/lib/importar/datos';
import { bajarModelo } from '@/lib/importar/modelo';
import { leerPlanilla, MAX_BYTES_PLANILLA, type Hoja } from '@/lib/importar/planilla';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

import { ElegirColumnas } from './ElegirColumnas';
import { RevisarCausas } from './RevisarCausas';

const TITULO = 'Importar causas';
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
const casos = (n: number) => (n === 1 ? '1 caso' : `${n.toLocaleString('es-AR')} casos`);
const clientes = (n: number) => (n === 1 ? '1 cliente nuevo' : `${n.toLocaleString('es-AR')} clientes nuevos`);

/** Identifica el pedido, para que un segundo toque o un corte no cargue dos veces. */
function idNuevo() {
  const h = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  h[12] = '4';
  h[16] = '89ab'[Math.floor(Math.random() * 4)];
  return h.join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

type Abierta = { id: string; archivo: string; hojas: Hoja[]; hoja: number; reconocida: Reconocida };
type Hecha = { id: string; casos: number; clientes: number; sinCargar: number };

export function ImportarCausas() {
  const importaciones = useCarga(listarImportaciones);
  const mia = useMiJurisdiccion();
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [ya, setYa] = useState<YaCargado | null>(null);
  const [elegida, setElegida] = useState<Jurisdiccion | null>(null);
  const [clienteUnico, setClienteUnico] = useState('');
  const [resuelto, setResuelto] = useState<Resuelto>(NADA_RESUELTO);
  const [paso, setPaso] = useState<'columnas' | 'revisar'>('columnas');
  const [hecha, setHecha] = useState<Hecha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const jurisdiccion = elegida ?? mia;
  const armar = (cargado: YaCargado) =>
    abierta && revisar(abierta.reconocida.filas, { ...abierta.reconocida, archivo: abierta.archivo, jurisdiccion, clienteUnico, hoy: hoyISO() }, cargado, resuelto);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const revision = useMemo(() => (ya && paso === 'revisar' ? armar(ya) : null), [abierta, ya, paso, jurisdiccion, clienteUnico, resuelto]);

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

  function abrirHoja(archivo: string, hojas: Hoja[], hoja: number) {
    setAbierta({ id: idNuevo(), archivo, hojas, hoja, reconocida: reconocer(hojas[hoja].filas) });
    setResuelto(NADA_RESUELTO);
    setClienteUnico('');
    setPaso('columnas');
  }

  async function elegir() {
    // El tipo que informa cada teléfono para un CSV cambia: se controla el contenido al leerlo.
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    await hacer(async () => {
      if ((a.size ?? 0) > MAX_BYTES_PLANILLA) throw new Error('La planilla pesa más de 10 MB. Dejá solo la hoja con las causas.');
      const hojas = leerPlanilla(new Uint8Array(await (await fetch(a.uri)).arrayBuffer()), a.name);
      setYa(await yaCargado());
      abrirHoja(a.name, hojas, 0);
    });
  }

  function cargar() {
    if (!abierta || !revision) return;
    void hacer(async () => {
      // Otro del estudio pudo cargar algo mientras se revisaba.
      const actual = await yaCargado();
      const ahora = armar(actual)!;
      const datos = paraCargar(ahora);
      if (datos.causas.length !== paraCargar(revision).causas.length) {
        setYa(actual);
        throw new Error('Mientras revisabas cambió lo que hay cargado en la app. Fijate de nuevo cuáles quedaron para revisar.');
      }
      await importarCausas(abierta.id, abierta.archivo, datos);
      setHecha({
        id: abierta.id,
        casos: datos.causas.length,
        clientes: datos.clientes.filter((c) => !c.id).length,
        sinCargar: ahora.causas.filter((c) => c.estado === 'revisar').length,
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
          <Subtitulo>Listo: se {hecha.casos === 1 ? 'cargó' : 'cargaron'} {casos(hecha.casos)}</Subtitulo>
          <TextoSuave>
            {hecha.clientes > 0 ? `Con ${clientes(hecha.clientes)}. ` : ''}En Expedientes, los juicios sin la fecha del último impulso aparecen sin semáforo hasta que la completes.
          </TextoSuave>
          {hecha.sinCargar > 0 ? <Aviso texto={`Quedaron ${hecha.sinCargar} sin cargar porque les falta resolver algo. Si las corregís en la planilla y la volvés a subir, las que ya están no se repiten.`} /> : null}
          <Boton titulo="Ver Expedientes" icono="judicial" onPress={() => router.navigate('/expedientes')} />
          <Boton titulo="Ver Clientes" variante="secundario" onPress={() => router.navigate('/clientes')} />
          <BotonBorrar titulo="Deshacer la importación" onConfirmar={() => deshacer(hecha.id)} />
        </Tarjeta>
      </Pantalla>
    );
  }

  if (abierta) {
    const { reconocida } = abierta;
    return (
      <Pantalla titulo={TITULO} doble vista={paso}>
        {paso === 'columnas' ? (
          <ElegirColumnas
            archivo={abierta.archivo}
            hojas={abierta.hojas}
            hoja={abierta.hoja}
            onHoja={(k) => abrirHoja(abierta.archivo, abierta.hojas, k)}
            reconocida={reconocida}
            onMapa={(mapa) => {
              setAbierta({ ...abierta, reconocida: { ...reconocida, mapa } });
              // Las correcciones eran sobre las columnas de antes.
              setResuelto(NADA_RESUELTO);
            }}
            jurisdiccion={jurisdiccion}
            onJurisdiccion={setElegida}
            clienteUnico={clienteUnico}
            onClienteUnico={setClienteUnico}
            maximo={MAX_CAUSAS}
            onSeguir={() => setPaso('revisar')}
            onOtra={() => setAbierta(null)}
          />
        ) : revision ? (
          <RevisarCausas
            revision={revision}
            filas={reconocida.filas}
            resuelto={resuelto}
            onResuelto={setResuelto}
            error={error}
            cargando={ocupado}
            onVolver={() => {
              setError(null);
              setPaso('columnas');
            }}
            onCargar={cargar}
          />
        ) : (
          <Cargando />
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
          texto={quedaron === 0 ? 'La importación se deshizo: no quedó nada de lo que había cargado.' : `La importación se deshizo, salvo ${casos(quedaron)} donde ya se había trabajado.`}
        />
      )}
      <Columnas
        izquierda={
          <Tarjeta style={{ gap: 12 }}>
            <Subtitulo>Subí tu planilla</Subtitulo>
            <TextoSuave>Excel (.xlsx) o CSV, con las columnas que ya usás. Lo único obligatorio es el cliente y la carátula.</TextoSuave>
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
              <TextoSuave>1. La app reconoce qué es cada columna. Si se equivoca, lo corregís.</TextoSuave>
              <TextoSuave>2. Ves qué está listo, qué falta, qué hay que revisar y qué ya tenías cargado.</TextoSuave>
              <TextoSuave>3. Confirmás y se cargan los clientes, los casos y los expedientes. Se puede deshacer.</TextoSuave>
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
        {formatoCorto(fechaDeInstante(i.created_at))} · {casos(i.casos)}
        {i.clientes ? ` · ${clientes(i.clientes)}` : ''}
      </TextoSuave>
      {i.deshecha_el ? (
        <TextoSuave chico>Deshecha{i.quedaron ? `, salvo ${casos(i.quedaron)} donde ya se había trabajado` : ''}.</TextoSuave>
      ) : (
        <>
          <BotonBorrar titulo="Deshacer" onConfirmar={onDeshacer} />
          <TextoSuave chico>Borra lo que cargó, salvo los casos donde ya trabajaste.</TextoSuave>
        </>
      )}
    </Fila>
  );
}
