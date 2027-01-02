// Paso 5: el escrito que redactó la IA. Se lee con las citas a un toque, se
// completa lo que falta, se corrige y se baja. Cuando sale, queda a la espera de
// lo que pase, y con eso se vuelve a evaluar.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Pestanas } from '@/components/Pestanas';
import { PanelDocumento } from '@/components/CitaVerificable';
import { DatoEnElTexto, PanelDeDatos, type ManejoDeDatos, type Marcas } from '@/components/escritos/DatosQueFaltan';
import { LeerEscrito } from '@/components/LeerEscrito';
import { Presentar } from '@/components/Presentar';
import { Enlace, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { leerEscrito } from '@/lib/argumentos';
import { conResuelto, repartirAvisos, resueltosDe, type AvisosResueltos } from '@/lib/avisos-del-escrito';
import { nombreConFecha } from '@/lib/citas';
import { comillasRectas } from '@/lib/comillas';
import { acortarCitas, citasEnOrden, citadasEnElTexto, sinCitasDe } from '@/lib/citas-cortas';
import { conPedidoNuevo, eleccionGuardada, LARGO_PEDIDO, llevaExtension, type Eleccion } from '@/lib/como-se-hace';
import { conDuracionContada, controlarEscrito } from '@/lib/control-escrito';
import { avisoSinRevisar } from '@/lib/tipos-revisados';
import { borrarEscritoProblema, datosGuardados, datosParaCompletar, guardarAvisosResueltos, guardarDatoDelEscrito, guardarDecisionesDeLectura, guardarDecisionesDelDialogo, guardarEscritoProblema, hablarConLaIA, obtenerEscritoProblema } from '@/lib/datos';
import { avisosDeLoCompletado, paraAjustar, pedidoDeAjuste } from '@/lib/escritos/ajustar';
import { DONDE_SE_CARGA, NOMBRE_DATO, pendientesDelTexto, ponerDato, propuestaPara } from '@/lib/escritos/completar';
import { avisoDeFallosSinUsar, fallosSinUsar } from '../../../supabase/functions/_shared/fallos-a-favor';
import { AVISO_DE_TESTIGOS, esDeTestigo, loGuardado, type DatosGuardados } from '@/lib/escritos/datos-guardados';
import { comoQuedaElCambio, resolverCambios } from '@/lib/escritos/cambios';
import { completarEscrito } from '@/lib/escritos/texto-final';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import { datoSiguiente } from '@/lib/escritos/lugar-del-dato';
import { hoyISO } from '@/lib/fechas';
import type { EstadoDelEscrito } from '@/lib/guia-del-paso';
import type { Liquidacion } from '@/lib/liquidacion';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { enContraParaAvisar } from '@/lib/pedido-escrito';
import { AVISO_PROYECTO } from '@/lib/redaccion';
import { GASTOS, gastoDeEscrito } from '@/lib/saldoIA';
import type { FuenteProblema, LecturaDelEscrito, MensajeDialogo, Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto } from '@/lib/useSaldoIA';

import { avisoDeIncompleto, esAvisoDeIncompleto, partesQueFaltan } from '../../../supabase/functions/_shared/completo';
import { fueLeida } from '../../../supabase/functions/_shared/fuente-leida';
import { deshacerCambio, loQueQuedoViejo, parrafosDe, puntoDe, type Cambio } from '../../../supabase/functions/_shared/dialogo';

import { pedidoDeCorreccion } from '../../../supabase/functions/_shared/lectura-critica';

import { AvisosDelEscrito } from './AvisosDelEscrito';
import { Charla, Desplazable, HojaDeCharla, useDialogo } from './Dialogo';
import { LecturaCritica, useLecturaCritica } from './LecturaCritica';
import { Seccion } from './Guia';
import { Caja, Negrita, Parrafo } from './piezas';

const AVISOS_A_LA_VISTA = 5;
/** Lo que entra en un mensaje de la charla, con lugar para que el abogado agregue algo. */
const LARGO_CORRECCIONES = 4500;

/** Lo que se ve al costado del escrito. */
type Pestana = 'completar' | 'revisar' | 'lectura' | 'hablar';

export function Escrito({
  escritoId,
  parte,
  onParte,
  onEstado,
  p,
  fuentes,
  clienteId,
  egreso,
  liquidacion,
  provincia,
  onVolverARedactar,
  onBorrado,
  onQuePaso,
  recargarCaso,
}: {
  escritoId: string;
  /** La parte de la guía que eligió el abogado. Null: la que corresponde según lo que falta. */
  parte: string | null;
  onParte: (id: string) => void;
  /** Cuánto falta, para la guía y la barra de abajo. */
  onEstado: (e: EstadoDelEscrito) => void;
  p: Problema;
  fuentes: FuenteProblema[];
  clienteId: string;
  /** En lo laboral, para controlar lo que pide el escrito. */
  egreso?: string;
  liquidacion?: Liquidacion | null;
  provincia: Jurisdiccion;
  onVolverARedactar: (pedido: { tipo: string; paso: string | null; eleccion: Eleccion }) => Promise<void>;
  onBorrado: () => void;
  onQuePaso: (texto: string) => Promise<void>;
  recargarCaso: () => Promise<void>;
}) {
  const { sesion } = useAuth();
  const ancha = useEscritorio();
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEscritoProblema(escritoId), escritoId);
  // Lo ya cargado del cliente y de la cuenta se completa acá, sin pasar por la IA.
  const { datos: cargados } = useCarga(async () => (sesion ? datosParaCompletar(clienteId, p.caso_id, sesion.user.id) : null), `${clienteId}-${p.caso_id}`);
  /** Lo que se completó en los otros escritos del problema. */
  const { datos: deOtros } = useCarga(() => datosGuardados(p.id), p.id);
  const [recienGuardados, setRecienGuardados] = useState<DatosGuardados | null>(null);
  const guardados = recienGuardados ?? deOtros ?? {};
  const [texto, setTexto] = useState<string | null>(null);
  const [modo, setModo] = useState<'leer' | 'editar'>('leer');
  const [vista, setVista] = useState<FuenteProblema | null>(null);
  /** Lo recién resuelto, mientras se guarda. */
  const [resueltosAhora, setResueltosAhora] = useState<AvisosResueltos | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const dialogo = useDialogo(p.id, escritoId);
  /** El dato que se está completando. `vez` cambia al elegirlo desde el texto, para llevar la lista hasta él. */
  const [dato, setDato] = useState<{ pendiente: string; parrafo: number | null; vez: number } | null>(null);
  const [borradores, setBorradores] = useState<Record<string, string>>({});
  const [guardandoDato, setGuardandoDato] = useState<string | null>(null);
  const marcas = useRef<Marcas>(new Map());
  /** El renglón del punto del que se habla; null: todo el escrito. */
  const [marcado, setMarcado] = useState<number | null>(null);
  const { height } = useWindowDimensions();
  const lectura = useLecturaCritica(escritoId);
  /** Lo que se está por mandar a la charla, y los puntos de la lectura crítica que lleva. */
  const [mensaje, setMensaje] = useState('');
  const [lleva, setLleva] = useState<{ lectura: LecturaDelEscrito; indices: number[] } | null>(null);
  const [ajustando, setAjustando] = useState(false);
  const [irA, setIrA] = useState<{ parrafo: number; vez: number } | null>(null);

  // Mientras el servidor redacta, consultar cada 4 segundos.
  useEffect(() => {
    if (e?.estado !== 'generando') return;
    const t = setInterval(recargar, 4000);
    return () => clearInterval(t);
  }, [e?.estado, recargar]);

  if (cargando && !e) return <Cargando />;
  if (error || !e) return <Aviso texto={error ?? 'El escrito no existe o no tenés acceso.'} />;

  async function hacer(f: () => Promise<unknown>, listo?: string) {
    setErrorAccion(null);
    setAviso(null);
    try {
      await f();
      if (listo) setAviso(listo);
    } catch (x) {
      setErrorAccion(x instanceof Error ? x.message : String(x));
    }
  }

  const borrar = () =>
    hacer(async () => {
      await borrarEscritoProblema(escritoId);
      onBorrado();
    });

  if (e.estado === 'generando') {
    return (
      <Caja titulo={`Redactando: ${e.titulo}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} size="large" />
          <View style={{ flex: 1 }}>
            <Parrafo>La IA lo escribe con los hechos que validaste y las normas y fallos del análisis. Tarda de uno a cuatro minutos. Podés salir: sigue sola.</Parrafo>
          </View>
        </View>
      </Caja>
    );
  }
  const presentado = !!e.presentado_el;
  if (e.estado === 'error') {
    return (
      <Caja titulo="No se pudo redactar" tono="amarillo">
        <Parrafo>{e.error ?? 'Se cortó antes de terminar.'}</Parrafo>
        <View style={estilos.fila}>
          <Boton titulo="Probar de nuevo" chico onPress={() => onVolverARedactar({ tipo: e.tipo, paso: e.paso, eleccion: eleccionGuardada(e.indicaciones) })} />
          <BotonBorrar titulo="Borrar" onConfirmar={borrar} />
        </View>
      </Caja>
    );
  }

  const citadas = fuentes.filter((f) => e.fuentes_ids.includes(f.id));
  const enContra = enContraParaAvisar(fuentes.filter(fueLeida), e.tipo);
  // Lo presentado se muestra tal como salió.
  const redactado = presentado ? (e.texto ?? '') : acortarCitas(e.texto ?? '', citadas);
  /** Con lo de la ficha y lo que ya se completó en otro escrito. */
  const completar = (t: string) => completarEscrito(e, t, cargados || {}, guardados);
  const completado = presentado ? { texto: redactado, completadas: 0, puestos: 0, sinCargar: [] } : completar(texto ?? redactado);
  // Mientras se escribe no se toca el texto: cambiaría debajo del cursor.
  const actual = texto ?? completado.texto;
  const conCambios = actual !== (e.texto ?? '');
  const faltan = pendientesDelTexto(actual);
  // El servidor avisa aparte las citas que no pudo verificar.
  const sinVerificar = e.faltantes.filter((x) => x.startsWith('La IA marcó una cita') || x.startsWith('Revisá los argumentos'));
  // Los escritos de antes pueden citar lo que la IA no leyó.
  const sinLeer = citadasEnElTexto(actual, citadas.filter((f) => !fueLeida(f) && !f.cotejada_el));
  const contada = presentado ? null : conDuracionContada(actual);
  const sinRevisar = presentado ? null : avisoSinRevisar(p, e.tipo, provincia);
  const incompleto = avisoDeIncompleto(partesQueFaltan(actual, e.tipo));
  const delTexto = controlarEscrito(actual, { problema: p, tipo: e.tipo, hoy: hoyISO(), egreso, liquidacion, cliente: cargados });
  if (!presentado) {
    delTexto.push(...avisosDeLoCompletado(guardados));
    if (pendientesDelTexto(texto ?? redactado).some((x) => esDeTestigo(x) && !faltan.includes(x))) delTexto.push(AVISO_DE_TESTIGOS);
  }
  // Un fallo a favor que no se usó se nombra: lo suma o lo deja el abogado.
  const elegido = eleccionGuardada(e.indicaciones);
  if (!presentado && elegido.fallos && llevaExtension(e.tipo)) delTexto.push(...avisoDeFallosSinUsar(fallosSinUsar(fuentes.filter(fueLeida), elegido.reclamos?.van ?? null, e.fuentes_ids, actual, e.faltantes)));
  const revisar = [
    ...(incompleto ? [incompleto] : []),
    ...delTexto,
    // Vienen del más grave al menos grave.
    // El de incompleto se rehace arriba, sobre el texto de ahora.
    ...e.faltantes.filter((x) => !sinVerificar.includes(x) && !esAvisoDeIncompleto(x)),
  ];
  // Lo corregido a mano y sin guardar, contra lo que estaba: avisa dónde quedó el dato viejo.
  const viejos = texto === null || presentado ? [] : loQueQuedoViejo(completar(redactado).texto, texto);
  const conResueltos = { redactado_at: e.redactado_at, avisos_resueltos: resueltosAhora ?? e.avisos_resueltos };
  const resueltos = resueltosDe(conResueltos);
  const pendientes = repartirAvisos([...revisar, ...sinVerificar], resueltos);
  const cuantosAvisos = pendientes.enElTexto.length + pendientes.paraConfirmar.length + sinLeer.length;
  const deUnaVez = completado.sinCargar;
  const porRenglon = ancha ? 80 : 34;
  const renglones = actual.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porRenglon)), 0);

  async function guardar(nuevo = actual) {
    await guardarEscritoProblema(escritoId, { texto: nuevo });
    await recargar();
    setTexto(null);
  }

  const resolver = (aviso: string, resuelto: boolean) => {
    const nuevos = conResuelto(conResueltos, aviso, resuelto);
    setResueltosAhora(nuevos);
    hacer(async () => {
      try {
        await guardarAvisosResueltos(escritoId, nuevos);
      } catch (x) {
        setResueltosAhora(null);
        await recargar();
        throw x;
      }
    });
  };

  // --- Los datos que faltan ---
  const porCompletar = !presentado && faltan.length > 0;
  // La lista que acompaña la lectura necesita las dos columnas; si no, cada dato se completa debajo de su párrafo.
  const conPanel = ancha && Platform.OS === 'web';
  const turnos = dialogo.turnos ?? [];
  const porDecidir = turnos[turnos.length - 1]?.cambios.filter((_, i) => !turnos[turnos.length - 1].decisiones[String(i)]).length ?? 0;
  const pestanas: { id: Pestana; titulo: string; cuenta?: number }[] = presentado
    ? []
    : [
        // En el celular cada pestaña ocupa la pantalla: la del escrito está siempre.
        ...(porCompletar ? [{ id: 'completar' as const, titulo: 'Completar datos', cuenta: faltan.length }] : ancha ? [] : [{ id: 'completar' as const, titulo: 'El escrito' }]),
        { id: 'revisar', titulo: 'Avisos', cuenta: cuantosAvisos },
        ...(lectura.disponible && actual.trim() ? [{ id: 'lectura' as const, titulo: 'Lectura crítica' }] : []),
        ...(dialogo.turnos && actual.trim() ? [{ id: 'hablar' as const, titulo: dialogo.pensando ? 'La IA está contestando…' : 'Hablar con la IA', cuenta: porDecidir }] : []),
      ];
  const costado: Pestana = pestanas.find((x) => x.id === parte)?.id ?? (parte === 'salir' ? pestanas[0]?.id : null) ?? pestanas.find((x) => x.id === 'hablar' && (dialogo.pensando || porDecidir > 0))?.id ?? (porCompletar ? pestanas[0]?.id : null) ?? 'revisar';
  const sinDecidir = !presentado && porDecidir > 0;
  const setCostado = (id: Pestana) => onParte(id);
  const irAlDato = (pendiente: string | null, parrafo: number | null = null) => setDato((antes) => (pendiente ? { pendiente, parrafo, vez: (antes?.vez ?? 0) + 1 } : null));
  const manejo: ManejoDeDatos = {
    borradores,
    onBorrador: (pendiente, valor) => setBorradores((b) => ({ ...b, [pendiente]: valor })),
    propuesta: (pendiente) => propuestaPara(pendiente, cargados || {}) || loGuardado(pendiente, guardados),
    deOtroEscrito: (pendiente) => !propuestaPara(pendiente, cargados || {}) && !!loGuardado(pendiente, guardados),
    guardando: guardandoDato,
    onCompletar: async (pendiente, seguir) => {
      const valor = (borradores[pendiente] ?? manejo.propuesta(pendiente)).trim();
      if (!valor || guardandoDato) return;
      setGuardandoDato(pendiente);
      let bien = false;
      await hacer(async () => {
        await guardar(ponerDato(actual, pendiente, valor));
        setRecienGuardados(await guardarDatoDelEscrito(p.id, pendiente, valor));
        bien = true;
      });
      setGuardandoDato(null);
      if (!bien) return;
      setBorradores(({ [pendiente]: _, ...otros }) => otros);
      irAlDato(seguir ? datoSiguiente(faltan, pendiente) : null);
    },
    onSiguiente: faltan.length > 1 ? (pendiente) => irAlDato(datoSiguiente(faltan, pendiente)) : undefined,
  };

  // --- La charla ---
  const conCharla = !presentado && !!dialogo.turnos && !!actual.trim();
  const parrafos = parrafosDe(actual);
  const punto = marcado === null ? null : puntoDe(actual, marcado);
  const marcados = new Set(punto?.parrafos.map((x) => Number(x.numero) - 1));
  const ultimoMensaje = dialogo.turnos?.[dialogo.turnos.length - 1];
  // Lo que citan los cambios de la charla está en el escrito si alguno se aceptó.
  const propuestas = (dialogo.turnos ?? []).flatMap((m) => m.cambios.flatMap((c, i) => (c.fuentes ?? []).map((id) => ({ id, si: m.decisiones[String(i)] === 'aceptado' }))));
  const enElTexto = citadas.filter((f) => !propuestas.some((x) => x.id === f.id) || propuestas.some((x) => x.id === f.id && x.si));
  const aLaLista = enElTexto.filter((f) => fueLeida(f) || f.cotejada_el || sinLeer.includes(f));
  const comoQueda = (c: Cambio): Cambio => comoQuedaElCambio(c, e, citadas, actual, cargados || {}, guardados);
  // Contra el texto de antes de aceptar lo último que propuso, y recién cuando se decidió todo.
  const quedaronViejos = (() => {
    if (texto !== null || !ultimoMensaje?.cambios.length || ultimoMensaje.cambios.some((_, i) => !ultimoMensaje.decisiones[String(i)])) return [];
    const aceptados = ultimoMensaje.cambios.filter((_, i) => ultimoMensaje.decisiones[String(i)] === 'aceptado');
    const antes = [...aceptados].reverse().reduce<string | null>((t, c) => (t === null ? null : deshacerCambio(t, comoQueda(c))), actual);
    const descartados = new Set(ultimoMensaje.cambios.filter((c) => !aceptados.includes(c)).map((c) => comillasRectas(c.antes)));
    return antes === null || !aceptados.length ? [] : loQueQuedoViejo(antes, actual, { sumado: true }).filter((v) => !descartados.has(v.parrafo));
  })();

  /** Los cambios aceptados se hacen acá y se guardan juntos, con la decisión de cada uno. */
  async function aplicar(m: MensajeDialogo, indices: number[], deshacer: boolean): Promise<number[]> {
    const { texto: nuevo, decisiones, sinLugar } = resolverCambios(actual, m, indices, deshacer, comoQueda);
    if (sinLugar.length < indices.length) {
      await guardar(nuevo);
      await guardarDecisionesDelDialogo(m.id, decisiones);
    }
    return sinLugar;
  }

  const charla = conCharla ? (
    <Charla
      problemaId={p.id}
      escritoId={escritoId}
      dialogo={dialogo}
      texto={actual}
      punto={punto && { titulo: punto.titulo, linea: marcado!, citadas: [...new Set(leerEscrito(punto.parrafos.map((x) => x.texto).join('\n'), citadas).flatMap((x) => x.trozos.flatMap((t) => (t.fuente ? [t.fuente.id] : []))))] }}
      onQuitarPunto={() => setMarcado(null)}
      lugar={(c) => {
        const renglon = actual.split('\n').indexOf(comillasRectas(c.antes));
        return renglon < 0 ? null : (puntoDe(actual, renglon)?.titulo ?? null);
      }}
      comoQueda={comoQueda}
      antesDeHablar={async () => {
        if (conCambios) await guardar();
      }}
      onAplicar={aplicar}
      onDatos={async () => {
        await recargarCaso();
        await recargar();
      }}
      onVerFallo={(id) => {
        const f = fuentes.find((x) => x.id === id);
        if (f) setVista(f);
        return !!f;
      }}
      rehacer={{
        boton: 'Escribirlo de nuevo',
        gasto: gastoDeEscrito(e.tipo, e.titulo, p.materia),
        onPress: (pedido) => onVolverARedactar({ tipo: e.tipo, paso: e.paso, eleccion: conPedidoNuevo(eleccionGuardada(e.indicaciones), pedido) }),
      }}
      viejos={quedaronViejos}
      borrador={{
        texto: mensaje,
        cambiar: (t) => {
          setMensaje(t);
          if (!t.trim()) setLleva(null);
        },
        onEnviado: async () => {
          if (!lleva) return;
          await guardarDecisionesDeLectura(lleva.lectura.id, { ...lleva.lectura.decisiones, ...Object.fromEntries(lleva.indices.map((i) => [String(i), 'pedido' as const])) });
          await lectura.recargar();
        },
      }}
    />
  ) : null;

  // --- Lo que completó y el escrito todavía no usa ---
  // En uno recién redactado la IA ya leyó lo que se contestó antes.
  const sinUsar = conCharla && !dialogo.pensando && e.editado_at ? paraAjustar(guardados, turnos.filter((t) => t.estado !== 'error').map((t) => t.pedido)) : [];
  const ajustar = sinUsar.length ? (
    <Caja
      titulo="Que el escrito use lo que completaste"
      detalle={`${sinUsar.length === 1 ? 'Hay 1 dato que puede cambiar el escrito' : `Hay ${sinUsar.length} datos que pueden cambiar el escrito`}, y la app solo los pegó. La IA corrige esas oraciones y los usa en los argumentos y la prueba. Vos aceptás o descartás cada cambio. Gasta cerca de ${GASTOS.ajuste.creditos.toLocaleString('es-AR')} créditos.${faltan.length ? ' Si vas a completar otros, hacelo antes y mandalos juntos.' : ''}`}
      tono="elegido">
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Ajustar el escrito"
          variante={faltan.length ? 'secundario' : 'primario'}
          cargando={ajustando}
          onPress={() =>
            hacer(async () => {
              if (!(await confirmarGasto(GASTOS.ajuste))) return;
              setAjustando(true);
              try {
                if (conCambios) await guardar();
                await hablarConLaIA({ problemaId: p.id, escritoId, pedido: pedidoDeAjuste(sinUsar) });
                dialogo.seMando();
                await dialogo.recargar();
                setMarcado(null);
                setCostado('hablar');
              } finally {
                setAjustando(false);
              }
            })
          }
        />
      </View>
    </Caja>
  ) : null;

  const lecturaCritica = !presentado && actual.trim() ? (
            <LecturaCritica
              escritoId={escritoId}
              lectura={lectura}
              avisos={[...revisar, ...sinVerificar]}
              antesDeLeer={async () => {
                if (conCambios) await guardar();
              }}
              parrafoDe={(t) => {
                const i = parrafos.findIndex((x) => x.texto.trim() === t);
                return i < 0 ? null : i;
              }}
              onVer={(parrafo) => {
                setModo('leer');
                // En el celular el texto está en la otra pestaña.
                if (!ancha) setCostado('completar');
                setIrA((antes) => ({ parrafo, vez: (antes?.vez ?? 0) + 1 }));
              }}
              onCorregir={
                conCharla
                  ? (deCual, indices) => {
                      const { pedido, van } = pedidoDeCorreccion(deCual.puntos, indices, LARGO_CORRECCIONES);
                      // Lo que ya había escrito no se pierde.
                      setMensaje((antes) => (antes.trim() && !lleva ? `${pedido}\n\n${antes}` : pedido));
                      setLleva({ lectura: deCual, indices: van });
                      setMarcado(null);
                      setCostado('hablar');
                    }
                  : undefined
              }
            />
          ) : null;

  const cargarUnaVez = !presentado && deUnaVez.length > 0 ? (
            <Caja titulo="Cargalos una sola vez" detalle={`Te falta cargar: ${deUnaVez.map((d) => NOMBRE_DATO[d]).join(', ')}. Después se completan solos en todos los escritos.`}>
              <View style={estilos.fila}>
                {deUnaVez.some((d) => DONDE_SE_CARGA[d] === 'cuenta') ? <Boton titulo="Mis datos" variante="secundario" chico onPress={() => router.push('/cuenta')} /> : null}
                {deUnaVez.some((d) => DONDE_SE_CARGA[d] === 'cliente') ? (
                  <Boton titulo="Datos del cliente" variante="secundario" chico onPress={() => router.push({ pathname: '/clientes/[clienteId]/editar', params: { clienteId } })} />
                ) : null}
              </View>
            </Caja>
          ) : null;

  const bajar = (formato: 'word' | 'pdf') =>
    hacer(async () => {
      if (conCambios && !presentado) await guardar();
      await (formato === 'word' ? descargarWord(e!.titulo, '', citasEnOrden(actual), !e!.presentado_el) : descargarPdf(e!.titulo, '', citasEnOrden(actual)));
    }, 'Descargado');

  const paraBajar = (
    <Seccion de="salir">
      <Caja>
        {sinDecidir ? (
          <>
            <Aviso texto={porDecidir === 1 ? 'La IA propuso 1 cambio que no aceptaste ni descartaste. Si lo bajás ahora, sale sin ese cambio.' : `La IA propuso ${porDecidir} cambios que no aceptaste ni descartaste. Si lo bajás ahora, sale sin esos cambios.`} />
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo={porDecidir === 1 ? 'Ver el cambio' : 'Ver los cambios'} onPress={() => setCostado('hablar')} />
            </View>
          </>
        ) : null}
        <View style={[estilos.fila, { alignItems: 'flex-start' }]}>
          <Boton titulo="Copiar" variante="secundario" onPress={() => hacer(() => Clipboard.setStringAsync(citasEnOrden(actual)), 'Copiado')} />
          <Boton titulo="PDF" variante="secundario" onPress={() => bajar('pdf')} />
          {/* Mientras falte algo, el botón destacado es el de la barra de abajo. */}
          <Boton titulo="Descargar Word (.docx)" variante={presentado || (!porCompletar && !sinDecidir && parte === 'salir') ? 'primario' : 'secundario'} onPress={() => bajar('word')} />
          {aviso ? <TextoSuave>{aviso}</TextoSuave> : null}
        </View>
        <Presentar
          origen="proyecto"
          escrito={e}
          clienteId={clienteId}
          casoId={p.caso_id}
          consultaId={p.consulta_id}
          paso={e.paso}
          faltan={faltan.length}
          variante="exito"
          antes={async () => {
            if (conCambios) await guardar();
          }}
          onCambio={async () => {
            await recargar();
            await recargarCaso();
          }}
        />
      </Caja>
    </Seccion>
  );

  const hoja = (
    <Caja>
      <View style={[estilos.fila, { justifyContent: 'space-between', alignItems: 'center' }]}>
        <Selector
          opciones={[
            { valor: 'leer', etiqueta: 'Leer' },
            { valor: 'editar', etiqueta: 'Corregir' },
          ]}
          valor={presentado ? 'leer' : modo}
          onCambio={(v) => v && !presentado && setModo(v)}
        />
        {conCambios && !presentado ? <Boton titulo="Guardar cambios" variante="secundario" chico onPress={() => hacer(() => guardar(), 'Guardado')} /> : null}
      </View>
      {texto === null && completado.completadas > 0 ? (
        <TextoSuave>
          {completado.completadas === 1 ? 'Se completó 1 dato' : `Se completaron ${completado.completadas} datos`} con lo que ya tenías cargado del cliente y de tu cuenta.
        </TextoSuave>
      ) : null}
      {texto === null && completado.puestos > 0 ? (
        <TextoSuave>
          {completado.puestos === 1 ? 'Se puso 1 dato' : `Se pusieron ${completado.puestos} datos`} que ya habías completado en otro escrito de este caso.
        </TextoSuave>
      ) : null}
      {presentado || modo === 'leer' ? (
        <LeerEscrito texto={actual} citadas={citadas} argumentos={e.argumentos} onVer={setVista}
          marcados={marcados}
          irA={irA}
          falta={
            porCompletar
              ? {
                  activo: dato,
                  onTocar: (pendiente, parrafo) => {
                    if (conPanel) setCostado('completar');
                    irAlDato(pendiente, parrafo);
                  },
                  onMarca: conPanel
                    ? (clave, pendiente, nodo) => {
                        if (nodo) marcas.current.set(clave, { pendiente, nodo: nodo as HTMLElement });
                        else marcas.current.delete(clave);
                      }
                    : undefined,
                  campo: dato && !conPanel ? <DatoEnElTexto key={`${dato.pendiente}-${dato.vez}`} pendiente={dato.pendiente} manejo={manejo} onCerrar={() => irAlDato(null)} /> : undefined,
                }
              : undefined
          }
          onHablar={
            // En la computadora aparecen al hablar con la IA: si no, el escrito se lee limpio.
            conCharla && (!ancha || costado === 'hablar')
              ? (i) => {
                  setMarcado(parrafos[i]?.linea ?? null);
                  setCostado('hablar');
                }
              : undefined
          }
        />
      ) : (
        <TextInput
          value={actual}
          onChangeText={setTexto}
          multiline
          accessibilityLabel="Texto del escrito"
          style={{
            minHeight: Math.max(420, renglones * 25 + 60),
            borderWidth: 1,
            borderColor: color.bordeFuerte,
            borderRadius: radio.chico,
            padding: 18,
            fontSize: 16,
            lineHeight: 25,
            color: color.texto,
            backgroundColor: color.superficie,
            textAlignVertical: 'top',
          }}
        />
      )}
    </Caja>
  );

  return (
    <>
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {presentado ? <Seccion de="novedad"><QuePaso onListo={onQuePaso} /></Seccion> : null}
      <AvisarEstado escritoId={escritoId} faltan={faltan.length} porDecidir={porDecidir} avisos={cuantosAvisos} lectura={!lectura.disponible || !actual.trim() ? null : lectura.leyendo ? 'leyendo' : lectura.lista ? 'hecha' : 'sin-hacer'} presentado={presentado} onEstado={onEstado} />
      <Seccion de={['completar', 'revisar', 'lectura', 'hablar']}>
        <Caja titulo={e.titulo} detalle={presentado ? undefined : e.modelo ? AVISO_PROYECTO.replace('del tablero', 'del análisis') : undefined}>
          {pestanas.length > 1 ? <Pestanas items={pestanas} valor={costado} onCambio={setCostado} /> : null}
        </Caja>
      </Seccion>
      <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>
        {ancha ? <View style={{ flex: 1.9, minWidth: 0 }}>{hoja}</View> : null}
        <View style={{ flex: ancha ? (costado === 'hablar' || (costado === 'lectura' && lectura.lista) ? 1.25 : 1) : undefined, minWidth: 0, gap: 16 }}>
          {costado === 'completar' || costado === 'revisar' ? ajustar : null}
          {costado === 'completar' ? cargarUnaVez : null}
          {costado === 'completar' && !conPanel ? (
            porCompletar ? (
              <Caja detalle="Están en amarillo en el texto. Tocá uno y lo completás ahí mismo, con el párrafo a la vista." titulo={faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${faltan.length} datos`}>
                <View style={{ flexDirection: 'row' }}>
                  <Boton
                    titulo={faltan.length === 1 ? 'Completarlo' : 'Completar de a uno'}
                    variante="secundario"
                    chico
                    onPress={() => {
                      setModo('leer');
                      irAlDato(faltan[0]);
                    }}
                  />
                </View>
              </Caja>
            ) : null
          ) : costado === 'completar' ? (
            <View style={{ position: 'sticky', top: 0 } as object}>
              <PanelDeDatos
                faltan={faltan}
                marcas={() => marcas.current}
                activo={dato}
                onActivo={(pendiente) => setDato((antes) => (antes?.pendiente === pendiente ? antes : { pendiente, parrafo: null, vez: antes?.vez ?? 0 }))}
                manejo={manejo}
                alto={Math.max(420, height - 190)}
                leyendo={modo === 'leer'}
              />
            </View>
          ) : charla && ancha && costado === 'hablar' ? (
            // En la web acompaña al escrito mientras se lo recorre.
            <View style={Platform.OS === 'web' ? ({ position: 'sticky', top: 0 } as object) : undefined}>
              <Desplazable estilo={{ maxHeight: Math.max(420, height - 190), backgroundColor: color.superficie, borderRadius: radio.medio, borderWidth: 1, borderColor: color.borde }}>
                {charla}
              </Desplazable>
            </View>
          ) : costado === 'lectura' ? (
            lecturaCritica
          ) : costado === 'hablar' ? null : (
            <>
          {viejos.length > 0 ? (
            <Caja
              titulo={viejos.length === 1 ? 'Queda 1 párrafo con el dato anterior' : `Quedan ${viejos.length} párrafos con el dato anterior`}
              detalle="Cambiaste un monto o una fecha que también está en otra parte. Fijate si va igual. Lo busca la app y no gasta créditos."
              tono="amarillo"
            >
              {viejos.slice(0, AVISOS_A_LA_VISTA).map((v) => (
                <Parrafo key={v.parrafo}>
                  <Negrita>{v.dato}</Negrita> en «{v.parrafo.length > 140 ? `${v.parrafo.slice(0, 140)}…` : v.parrafo}»
                </Parrafo>
              ))}
              {viejos.length > AVISOS_A_LA_VISTA ? <TextoSuave>Y {viejos.length - AVISOS_A_LA_VISTA} más.</TextoSuave> : null}
            </Caja>
          ) : null}
          {sinRevisar ? <Aviso tono="primario" texto={sinRevisar} /> : null}
          {!presentado ? (
            <AvisosDelEscrito
              avisos={[...revisar, ...sinVerificar]}
              resueltos={resueltos}
              quedanMarcas={faltan.length > 0}
              onResolver={e.avisos_resueltos ? resolver : undefined}
              onCorregir={
                modo === 'leer'
                  ? () => {
                      setModo('editar');
                      // En el celular el texto está en la otra pestaña.
                      if (!ancha) setCostado('completar');
                    }
                  : undefined
              }>
              {contada ? (
                <View style={{ flexDirection: 'row' }}>
                  <Boton titulo={`Poner ${contada.anios}`} variante="secundario" chico onPress={() => hacer(() => guardar(contada.texto), 'Corregido')} />
                </View>
              ) : null}
            </AvisosDelEscrito>
          ) : null}
          {!presentado && sinLeer.length > 0 ? (
            <Caja titulo={sinLeer.length === 1 ? 'Cita 1 fuente que la IA no leyó' : `Cita ${sinLeer.length} fuentes que la IA no leyó`} detalle="La app tiene solo el enlace, así que no sabe si dicen lo que se afirma. Leelas, o sacá las citas: el resto del texto queda igual." tono="amarillo">
              {sinLeer.map((f) => (
                <Item key={f.id}>
                  <Enlace texto={nombreConFecha(f)} onPress={() => setVista(f)} />
                </Item>
              ))}
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo={sinLeer.length === 1 ? 'Sacar esta cita' : 'Sacar estas citas'} variante="secundario" chico onPress={() => hacer(() => guardar(sinCitasDe(actual, sinLeer)), 'Citas quitadas')} />
              </View>
            </Caja>
          ) : null}
          {cargarUnaVez}
          {enContra.length > 0 ? (
            <Caja titulo={`En contra, solo para vos (${enContra.length})`} detalle="La otra parte puede citarlos. No van en lo que se redacta desde ahora." tono="amarillo">
              {enContra.map((f) => (
                <Item key={f.id}>
                  <Enlace texto={nombreConFecha(f)} onPress={() => setVista(f)} />
                  <TextoSuave>{f.por_que}</TextoSuave>
                  {!presentado && enElTexto.includes(f) ? <TextoSuave>Este escrito todavía lo cita. Para sacarlo, volvé a redactarlo o borralo con «Corregir».</TextoSuave> : null}
                </Item>
              ))}
            </Caja>
          ) : null}
          <Caja titulo={`Normas y fallos citados (${aLaLista.length})`}>
            {aLaLista.length === 0 ? <TextoSuave>El escrito no cita ninguna fuente del análisis. Revisalo antes de usarlo.</TextoSuave> : null}
            {aLaLista.map((f) => (
              <Item key={f.id}>
                <Enlace texto={nombreConFecha(f)} onPress={() => setVista(f)} />
              </Item>
            ))}
          </Caja>
          {!presentado ? <PedirCambios conCharla={conCharla} onPedir={(nuevo) => hacer(() => onVolverARedactar({ tipo: e.tipo, paso: e.paso, eleccion: conPedidoNuevo(eleccionGuardada(e.indicaciones), nuevo) }))} /> : null}
          {!presentado ? <BotonBorrar titulo="Borrar este escrito" onConfirmar={borrar} /> : null}
            </>
          )}
        </View>
        {/* En el celular, cada pestaña sola: el texto va en la primera. */}
        {!ancha && (presentado || costado === 'completar' || costado === 'hablar') ? hoja : null}
      </View>
      {paraBajar}
      {charla && !ancha ? (
        <HojaDeCharla titulo="Volver al escrito" abierta={costado === 'hablar'} onCerrar={() => setCostado('completar')}>
          {charla}
        </HojaDeCharla>
      ) : null}
      <Modal visible={!!vista} animationType="slide" onRequestClose={() => setVista(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
          {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Volver al escrito" /> : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

/** Le cuenta a la pantalla del caso cuánto falta, cada vez que cambia. */
function AvisarEstado({ onEstado, escritoId, faltan, porDecidir, avisos, lectura, presentado }: EstadoDelEscrito & { onEstado: (e: EstadoDelEscrito) => void }) {
  useEffect(() => onEstado({ escritoId, faltan, porDecidir, avisos, lectura, presentado }), [onEstado, escritoId, faltan, porDecidir, avisos, lectura, presentado]);
  return null;
}

/** Lo que no conforma se le pide a la IA, que lo vuelve a escribir entero. */
function PedirCambios({ conCharla, onPedir }: { conCharla: boolean; onPedir: (indicaciones: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  return (
    <Caja
      titulo={conCharla ? 'Escribirlo todo de nuevo' : '¿Le cambiarías algo?'}
      detalle={conCharla ? 'Para otro enfoque u otro tono. Este queda guardado. Si es una parte o un dato, hablá con la IA: cambia solo eso y gasta menos.' : 'Decile a la IA qué y lo escribe de nuevo. Este queda guardado.'}>
      <Campo etiqueta="Qué cambiar" value={texto} onChangeText={setTexto} multiline maxLength={LARGO_PEDIDO} placeholder="Por ejemplo: pedir también los salarios caídos y un tono más firme." />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Escribirlo de nuevo"
          variante="secundario"
          chico
          cargando={pidiendo}
          deshabilitado={!texto.trim()}
          onPress={async () => {
            setPidiendo(true);
            await onPedir(texto.trim());
            setPidiendo(false);
          }}
        />
      </View>
    </Caja>
  );
}

/** Después de presentar: lo que pasó entra como un dato del caso y se vuelve a evaluar. */
function QuePaso({ onListo }: { onListo: (texto: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <Caja titulo="¿Qué pasó?" tono="elegido">
      <Parrafo>
        El escrito ya salió. <Negrita>Cuando haya una novedad, contala acá</Negrita> y la IA vuelve a evaluar qué conviene hacer.
      </Parrafo>
      <Campo etiqueta="La novedad, con su fecha" value={texto} onChangeText={setTexto} multiline maxLength={5000} placeholder="Por ejemplo: el 10/02 contestaron que rechazan el reclamo por extemporáneo." />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Evaluar de nuevo"
          cargando={enviando}
          deshabilitado={!texto.trim()}
          onPress={async () => {
            setEnviando(true);
            await onListo(texto.trim());
            setEnviando(false);
          }}
        />
      </View>
    </Caja>
  );
}
