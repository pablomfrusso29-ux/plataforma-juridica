// El camino corto: una pregunta por pantalla, un solo botón destacado y, en la
// computadora, el escrito armándose al costado. Qué pantalla toca lo decide
// `lib/camino-corto.ts`. Lo que no está acá se abre con «Todo el caso».
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { TarjetaConfirmar } from '@/components/consulta/PasoProblema';
import { Icono, type NombreIcono } from '@/components/Icono';
import { DecidirDefensa } from '@/components/recorrido/Defensas';
import { CargarRelato } from '@/components/recorrido/Entrevista';
import { Diferencia, TITULO_DE } from '@/components/recorrido/Dialogo';
import { Opciones, type Camino } from '@/components/recorrido/Evaluar';
import { LosPapeles } from '@/components/recorrido/LosPapeles';
import { ProvinciaDelCaso } from '@/components/recorrido/ProvinciaDelCaso';
import { controlar, dudaDeLaOpcion } from '@/components/recorrido/Respuesta';
import { EstadoDelArmado } from '@/components/Tablero';
import { color, noche } from '@/components/tema';
import { Aviso, Boton, Selector, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { comoDecirHijos, conPuntos, enFrase, ETAPAS, etapaDe, lugarDeLaPregunta, pantallaActual, pantallasDelCamino, pasoDelEscrito, preguntaLoQueGana, preguntasDelCamino } from '@/lib/camino-corto';
import { avanceDelTablero, errorDelTablero } from '@/lib/tablero';
import { separarPreguntas } from '@/lib/caso';
import { citasEnOrden } from '@/lib/citas-cortas';
import type { RepartoDeReclamos } from '@/lib/como-se-hace';
import { datosGuardados, datosParaCompletar, guardarDatoDelEscrito, guardarDecisionesDelDialogo, guardarEscritoProblema, guardarRespuestas, hablarConLaIA, listarDialogo, obtenerEscritoProblema, type DatosTablero } from '@/lib/datos';
import { antesDeDemandar, esCarta, ETAPAS_CARTA } from '@/lib/despues-de-la-carta';
import { avisosDeLoCompletado, ayudaDelDato, paraAjustar, pedidoDeAjuste } from '@/lib/escritos/ajustar';
import { comoQuedaElCambio, resolverCambios } from '@/lib/escritos/cambios';
import { pendientesDelTexto, ponerDato, propuestaPara } from '@/lib/escritos/completar';
import { loGuardado } from '@/lib/escritos/datos-guardados';
import { descargarWord } from '@/lib/escritos/exportar';
import { loQueSeDijo } from '@/lib/escritos/lo-que-se-dijo';
import { textoParaBajar } from '@/lib/escritos/texto-final';
import { avisosDeMontos, cuotaQueYaPaga, estimar, ESTIMADO_VACIO, guardarEstimado, hayElegidos, leerEstimado, montosDe, PREGUNTA_ESTIMADO, type DatosEstimado, type Monto, type QueReclama } from '@/lib/estimado';
import { hoyISO } from '@/lib/fechas';
import { esPreguntaDeGastos } from '@/lib/gastos-del-hijo';
import { pesos, SIN_REVISAR } from '@/lib/liquidacion';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { ordenarQueHacer, pasosEnOrden } from '@/lib/que-hacer';
import { documentosPendientes, estaConfirmado } from '@/lib/recorrido';
import type { TipoRedaccion } from '@/lib/redaccion';
import type { EstadoFaltaSaber } from '@/lib/respuestas';
import { escritosALaVista } from '@/lib/reclamos';
import { GASTOS, gastoDeAnalisis, gastoDeDatos, gastoDeEscrito } from '@/lib/saldoIA';
import { avisoSinRevisar } from '@/lib/tipos-revisados';
import type { DocumentoConsulta, Entrevista, EscritoProblema, MensajeDialogo, Problema, RespuestaProblema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto } from '@/lib/useSaldoIA';

import type { DefensaDelCaso } from '../../../supabase/functions/_shared/defensas';
import { fueLeida } from '../../../supabase/functions/_shared/fuente-leida';
import type { Papeles } from '../../../supabase/functions/_shared/papeles';
import { claseDe, opcionesDe } from '../../../supabase/functions/_shared/preguntas';
import { leerReclamos } from '../../../supabase/functions/_shared/reclamos';
import { partirRespuesta, unirRespuesta } from '../../../supabase/functions/_shared/revision';

import { HojaEnVivo, PapelDelCliente, type ParteDeLaHoja } from './HojaEnVivo';
import { PapelesDelCaso } from './PapelesDelCaso';
import { Bloque, DeFondo, Girando, Plata, Plegado, Pregunta, Renglon, estilos, useLetra, type Destacado, type Vista } from './piezas';
import { ElTextoEntero, useDespuesDeLaCarta } from './useDespuesDeLaCarta';
import { useHojaDelCliente } from './useHojaDelCliente';

const creditos = (n: number) => `Usa ${n.toLocaleString('es-AR')} ${n === 1 ? 'crédito' : 'créditos'}.`;
const numeroDe = (t: string) => Number(t.replace(/\D/g, '')) || null;
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

export type PasoDeTodo = 1 | 2 | 3 | 4 | 5;

/** El alto para que el relato se lea entero, hasta un tope. */
const altoDelRelato = (texto: string, porRenglon: number) => {
  const renglones = texto.split('\n').reduce((a, r) => a + Math.max(1, Math.ceil(r.length / porRenglon)), 0);
  return Math.min(420, Math.max(190, (renglones + 1) * 27 + 28));
};

export function CaminoCorto({
  datos,
  clienteId,
  ahora,
  papeles,
  texto,
  contado,
  onTexto,
  onGuardarTexto,
  hayMaterial,
  audiosPendientes,
  analizando,
  onLeer,
  activos,
  p,
  juntos,
  onJuntos,
  onDescartar,
  onConfirmar,
  provincia,
  onProvincia,
  inicioJuicio,
  saber,
  listo,
  armando,
  pidiendo,
  onReintentar,
  que,
  guardada,
  liquidacion,
  camino,
  salen,
  redaccion,
  onCamino,
  onElegirOpcion,
  porDecidir,
  onDecidirDefensa,
  faltaDecidir,
  sinUsar,
  actualizando,
  onActualizar,
  sinDecidir,
  puntosDelEscrito,
  onRedactar,
  onOtroProblema,
  onPedirPapeles,
  avanzando,
  error,
  recargar,
  onTodo,
  onSalir,
}: {
  datos: DatosTablero & { audios: Entrevista[]; documentos: DocumentoConsulta[]; delExpediente: Jurisdiccion | null };
  clienteId: string;
  ahora: number;
  papeles: Papeles;
  texto: string;
  /** El relato y lo que se dijo en los audios. */
  contado: string;
  onTexto: (t: string) => void;
  onGuardarTexto: () => Promise<unknown>;
  hayMaterial: boolean;
  audiosPendientes: boolean;
  analizando: boolean;
  onLeer: () => void;
  activos: Problema[];
  p: Problema | null;
  juntos: boolean;
  onJuntos: (si: boolean) => void;
  onDescartar: (id: string) => Promise<unknown>;
  /** Valida los problemas y pide el análisis. */
  onConfirmar: () => void;
  provincia: Jurisdiccion;
  onProvincia: (j: Jurisdiccion) => Promise<unknown>;
  inicioJuicio: string;
  saber: EstadoFaltaSaber | null;
  listo: boolean;
  armando: boolean;
  pidiendo: boolean;
  onReintentar: () => void;
  /** Qué montos se pueden estimar y los datos guardados. */
  que: QueReclama | null;
  guardada: RespuestaProblema | null;
  /** La liquidación laboral o lo que se arriesga, si el caso lo lleva. */
  liquidacion: { titulo: string; contenido: ReactNode; hecha: boolean; /** Lo que da la cuenta. */ total: number | null } | null;
  camino: Camino | null;
  /** Las dos demandas, si salen dos. */
  salen: RepartoDeReclamos[] | null;
  redaccion: TipoRedaccion | null;
  onCamino: (c: Camino) => void;
  onElegirOpcion: (paso: string, opcion: string | null) => void;
  porDecidir: DefensaDelCaso[];
  onDecidirDefensa: (titulo: string, va: boolean) => Promise<unknown>;
  faltaDecidir: boolean;
  /** Respuestas que la conclusión todavía no usó. */
  sinUsar: number;
  actualizando: boolean;
  onActualizar: () => void;
  /** Puntos de la revisión sin decidir. */
  sinDecidir: number;
  /** Los que tienen algo para elegir (lo que contestó «No lo sé» ya va marcado), para decidirlos antes de redactar: una fecha sin decidir deja en blanco la fecha y todos los montos. */
  puntosDelEscrito: ReactNode;
  onRedactar: () => void;
  onOtroProblema: (id: string) => void;
  onPedirPapeles: () => void;
  avanzando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  /** Abre los cinco pasos, con todo. */
  onTodo: (paso?: PasoDeTodo, escritoId?: string) => void;
  onSalir: () => void;
}) {
  const ancha = useEscritorio();
  const { width } = useWindowDimensions();
  const conHoja = width >= 1100;
  const letra = useLetra();
  const { sesion } = useAuth();
  const desplazable = useRef<ScrollViewInstance>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  /** Lo que se dejó sin contestar en esta visita. */
  const [saltadas, setSaltadas] = useState<string[]>([]);
  const [vistas, setVistas] = useState<string[]>([]);
  const [borrador, setBorrador] = useState<Record<string, string>>({});
  const [forma, setForma] = useState<'escribir' | 'audio' | 'papeles'>('escribir');
  const [corrigiendo, setCorrigiendo] = useState(false);
  /** Está contestando los datos que faltan, de a uno. */
  const [completando, setCompletando] = useState(false);
  /** Lo que se dejó para después con los escritos ya hechos. */
  const [sinDato, setSinDato] = useState<string[]>([]);
  const [sinAjustar, setSinAjustar] = useState(false);
  const [directo, setDirecto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [bajado, setBajado] = useState(false);
  const [trasLaCarta, setTrasLaCarta] = useState(false);

  // --- Cómo está el caso ---
  const hoy = hoyISO();
  const nombreCliente = datos.cliente?.nombre ?? 'tu cliente';
  const contraparte = p?.contraparte?.trim() || 'la otra parte';
  const hijos = comoDecirHijos(p);
  const respuestas = (datos.respuestas ?? []).filter((r) => r.problema_id === p?.id);
  const d: DatosEstimado = guardada ? leerEstimado(guardada.respuesta) : ESTIMADO_VACIO;
  const contexto = { hoy, inicioJuicio, jurisdiccion: provincia, pagaHoy: p ? cuotaQueYaPaga(p, respuestas) : null };
  const estimado = que ? estimar(d, que, contexto) : null;
  const confirmado = !!p && estaConfirmado(p) && (!!p.tablero_estado || armando);
  const todos = p ? escritosALaVista(datos.escritos.filter((e) => e.problema_id === p.id), null) : [];
  // La carta ya mandada se sigue hasta que haya otro escrito más nuevo; después no estorba.
  const mandada = todos[0] && esCarta(todos[0]) && todos[0].presentado_el ? todos[0] : null;
  const sinMandadas = todos.filter((e) => !(esCarta(e) && e.presentado_el));
  const escritos = mandada ? [mandada] : sinMandadas.length ? sinMandadas : todos;
  const unaCarta = escritos.length === 1 && esCarta(escritos[0]) && escritos[0].estado === 'listo' ? escritos[0] : null;
  /** Ya contestaron la carta, o no, y toca el escrito que sigue. */
  const tocaOtro = !!unaCarta && trasLaCarta;
  const fuentes = datos.fuentes.filter((f) => f.problema_id === p?.id);
  const conPlata = !!que?.alimentos;
  const pantallas = pantallasDelCamino({
    hayProblemas: activos.length > 0 && !analizando,
    confirmado,
    gana: conPlata ? { hecha: d.ingreso_otro !== null || tocaOtro || saltadas.includes('gana') } : null,
    gasta: conPlata ? { hecha: d.gastos !== null || tocaOtro || saltadas.includes('gasta') } : null,
    preguntas: p && saber ? preguntasDelCamino(p, saber, vistas, conPlata).map((x) => ({ ...x, hecha: x.hecha || tocaOtro })) : [],
    listo,
    montos: que && datos.respuestas ? { hecha: hayElegidos(d.elegidos) || saltadas.includes('montos'), sinAnalisis: true } : liquidacion ? { hecha: saltadas.includes('montos'), sinAnalisis: false } : null,
    hayEscritos: escritos.length > 0 && !tocaOtro,
  });
  const actual = pantallaActual(pantallas, elegida);
  const lugar = pantallas.indexOf(actual);
  const redactando = escritos.some((e) => e.estado === 'generando');

  // Los escritos ya listos, con su texto, para leerlos, completarlos y bajarlos.
  const claveDeEscritos = escritos.map((e) => `${e.id}${e.estado}${e.redactado_at}`).join();
  const { datos: bajables, error: errorDeEscritos, recargar: recargarEscritos } = useCarga(async () => {
    const listos = escritos.filter((e) => e.estado === 'listo');
    if (!p || !sesion || listos.length === 0) return null;
    const [textos, cargados, guardados, charlas] = await Promise.all([
      Promise.all(listos.map((e) => obtenerEscritoProblema(e.id))),
      datosParaCompletar(clienteId, p.caso_id, sesion.user.id),
      datosGuardados(p.id),
      // Sin la charla, el escrito se completa y se baja igual.
      Promise.all(listos.map((e) => listarDialogo(p.id, e.id).catch(() => null))),
    ]);
    const charlaDe = new Map(listos.map((e, i) => [e.id, charlas[i]]));
    return {
      cargados,
      guardados,
      lista: textos.filter((e): e is EscritoProblema => !!e?.texto).map((e) => ({ escrito: e, texto: textoParaBajar(e, fuentes, cargados, guardados), charla: charlaDe.get(e.id) ?? null })),
    };
  }, claveDeEscritos);
  const faltan = [...new Set((bajables?.lista ?? []).filter((x) => !x.escrito.presentado_el).flatMap((x) => pendientesDelTexto(x.texto)))];

  // Lo que completó y cada escrito todavía no usa, y los cambios que ya propuso la IA.
  const deLaCharla = (bajables?.lista ?? []).filter((x) => x.charla && !x.escrito.presentado_el);
  const enMarcha = (t: MensajeDialogo) => t.estado === 'pensando' && ahora - Date.parse(t.created_at) < 5 * 60_000;
  const porAjustar = deLaCharla.flatMap((x) => {
    const renglones = x.escrito.editado_at ? paraAjustar(bajables!.guardados, x.charla!.filter((t) => t.estado === 'listo' || enMarcha(t)).map((t) => t.pedido)) : [];
    return renglones.length ? [{ ...x, renglones }] : [];
  });
  const ajustando = deLaCharla.some((x) => x.charla!.some(enMarcha));
  useEffect(() => {
    if (!ajustando) return;
    const t = setInterval(recargarEscritos, 4000);
    return () => clearInterval(t);
  }, [ajustando, recargarEscritos]);
  const conPropuestas = deLaCharla.flatMap((x) => {
    const ultimo = x.charla![x.charla!.length - 1];
    const indices = ultimo?.estado === 'listo' ? ultimo.cambios.flatMap((_, i) => (ultimo.decisiones[String(i)] ? [] : [i])) : [];
    return indices.length ? [{ ...x, mensaje: ultimo, indices }] : [];
  });
  const porElegir = conPropuestas.reduce((n, x) => n + x.indices.length, 0);
  const sinPedir = faltan.filter((x) => !sinDato.includes(x));
  const paso = pasoDelEscrito({ ajustando, porDecidir: porElegir, faltan, porAjustar: porAjustar.length }, { directo, sinDato, sinAjustar });
  /** El dato que se está preguntando. */
  const dato = completando && paso === 'completar' ? sinPedir[0] : null;

  const carta = useDespuesDeLaCarta({
    escrito: unaCarta && !dato && (unaCarta.presentado_el || paso === 'bajar') ? unaCarta : null,
    texto: bajables?.lista[0]?.texto ?? null,
    p,
    consultaId: datos.consulta.id,
    nombreCliente,
    provincia,
    respuestas,
    reclamado: liquidacion?.total ?? null,
    recargar: async () => {
      await recargar();
      await recargarEscritos();
    },
    onBajar: () => bajar(),
    onEscritoQueSigue: (c) => {
      onCamino(c);
      setElegida(null);
      setTrasLaCarta(true);
    },
    onTodo,
    onSalir,
  });

  const paraElCliente = useHojaDelCliente({
    p,
    fila: datos.hojas?.find((h) => h.problema_id === p?.id) ?? null,
    puede: listo && !!datos.hojas,
    sola: escritos.length === 0,
    ahora,
    hoy,
    camino,
    telefono: datos.cliente?.telefono ?? null,
    total: liquidacion?.total ?? null,
    recargar,
    onCamino,
    onElegirOpcion,
    onComunicacion: onPedirPapeles,
  });

  // Cada pantalla arranca desde arriba.
  const clave = `${actual.id}-${dato}-${paso}-${porElegir}-${redactando}-${carta.paso}-${paraElCliente.paso}`;
  useEffect(() => {
    desplazable.current?.scrollTo({ y: 0, animated: false });
  }, [clave]);

  // --- Lo que se hace en cada pantalla ---
  async function hacer(f: () => Promise<unknown>): Promise<boolean> {
    setGuardando(true);
    setFallo(null);
    try {
      await f();
      return true;
    } catch (e) {
      setFallo(mensajeDe(e));
      return false;
    } finally {
      setGuardando(false);
    }
  }
  const sigue = (salta?: string) => {
    if (salta) setSaltadas((ya) => [...new Set([...ya, salta])]);
    setElegida(null);
  };
  const volver = () => {
    setFallo(null);
    if (actual.tipo === 'plan' && paraElCliente.paso) return paraElCliente.volver();
    if (actual.tipo === 'listo' && dato) return setCompletando(false);
    if (actual.tipo === 'listo' && carta.paso && carta.volver()) return;
    if (actual.tipo === 'listo' && directo) return setDirecto(false);
    if (tocaOtro && (actual.tipo === 'montos' || (actual.tipo === 'plan' && !pantallas.some((x) => x.tipo === 'montos')))) {
      setElegida(null);
      return setTrasLaCarta(false);
    }
    const antes = pantallas.slice(0, lugar).reverse().find((x) => x.tipo !== 'analizando');
    if (antes) setElegida(antes.id);
    else onSalir();
  };

  /** Guarda un número de la cuota y, si el caso lo preguntaba, lo da por contestado. */
  async function guardarPlata(cual: 'gana' | 'gasta', valor: number) {
    if (!p) return;
    const nuevo = { ...d, ...(cual === 'gana' ? { ingreso_otro: valor } : { gastos: valor, rubros: valor === d.gastos ? d.rubros : {} }) };
    const preguntada = separarPreguntas(p.preguntas).find((q) => (cual === 'gana' ? preguntaLoQueGana(q, p.contraparte) : esPreguntaDeGastos(q)));
    // Cambió la base de la cuenta: los montos se vuelven a proponer.
    const sinMontos = { ...nuevo, elegidos: valor === (cual === 'gana' ? d.ingreso_otro : d.gastos) ? d.elegidos : ESTIMADO_VACIO.elegidos };
    await guardarRespuestas(p.id, [
      { pregunta: PREGUNTA_ESTIMADO, respuesta: guardarEstimado(sinMontos), origen: 'cliente', duda: null },
      ...(preguntada ? [{ pregunta: preguntada, respuesta: `${pesos(valor)} por mes, en total.`, origen: 'cliente' as const }] : []),
    ]);
    setSaltadas((ya) => ya.filter((x) => x !== 'montos' && x !== cual));
    setBorrador({});
    await recargar();
  }

  async function guardarRespuesta(pregunta: string, respuesta: string | null) {
    if (!p) return;
    const opciones = opcionesDe(p.clases_preguntas ?? [], pregunta);
    const ya = respuestas.find((r) => r.pregunta === pregunta);
    if (respuesta === null) await guardarRespuestas(p.id, [{ pregunta, respuesta: '', origen: null, sin_dato: true }]);
    else if (respuesta !== ya?.respuesta) await guardarRespuestas(p.id, [{ pregunta, respuesta, origen: 'cliente', duda: dudaDeLaOpcion(respuesta, opciones) }]);
    setVistas((v) => (v.includes(pregunta) ? v : [...v, pregunta]));
    await recargar();
    // Lo que no coincide con un papel se mira después, sin frenar.
    if (respuesta !== null && respuesta !== ya?.respuesta) controlar(p.id, pregunta, respuesta, opciones).then((c) => c && recargar());
  }

  const montoDe = (m: Monto) => borrador[m] ?? (estimado ? conPuntos(String(montosDe(estimado, d.elegidos)[m] ?? '')) : '');
  const aElegir = (estimado?.estimaciones ?? []).filter((x) => x.rango || x.monto === 'cuota' || x.monto === 'compensacion');
  const elegidos = { ...ESTIMADO_VACIO.elegidos, ...Object.fromEntries(aElegir.map((x) => [x.monto, numeroDe(montoDe(x.monto))])) };

  const bajar = () =>
    hacer(async () => {
      for (const x of bajables?.lista ?? []) await descargarWord(x.escrito.titulo, '', citasEnOrden(x.texto), !x.escrito.presentado_el);
      setBajado(true);
    });

  const completar = (pendiente: string, valor: string) =>
    hacer(async () => {
      if (!p || !bajables) return;
      for (const x of bajables.lista) {
        if (x.escrito.presentado_el || !pendientesDelTexto(x.texto).includes(pendiente)) continue;
        await guardarEscritoProblema(x.escrito.id, { texto: ponerDato(x.texto, pendiente, valor) });
      }
      await guardarDatoDelEscrito(p.id, pendiente, valor);
      setBorrador({});
      await recargarEscritos();
    });

  const ajustar = () =>
    hacer(async () => {
      if (!p || !(await confirmarGasto({ ...GASTOS.ajuste, creditos: GASTOS.ajuste.creditos * porAjustar.length }))) return;
      for (const x of porAjustar) {
        // La IA lee lo guardado: tiene que ser lo mismo que se ve.
        if (x.texto !== x.escrito.texto) await guardarEscritoProblema(x.escrito.id, { texto: x.texto });
        await hablarConLaIA({ problemaId: p.id, escritoId: x.escrito.id, pedido: pedidoDeAjuste(x.renglones) });
      }
      await recargarEscritos();
    });

  /** Acepta o descarta los cambios de un escrito y guarda la decisión de cada uno. */
  const decidir = (x: (typeof conPropuestas)[number], indices: number[], aceptar: boolean) =>
    hacer(async () => {
      if (!aceptar) {
        await guardarDecisionesDelDialogo(x.mensaje.id, { ...x.mensaje.decisiones, ...Object.fromEntries(indices.map((i) => [String(i), 'descartado' as const])) });
        return recargarEscritos();
      }
      const citadas = fuentes.filter((f) => x.escrito.fuentes_ids.includes(f.id));
      const r = resolverCambios(x.texto, x.mensaje, indices, false, (c) => comoQuedaElCambio(c, x.escrito, citadas, x.texto, bajables!.cargados, bajables!.guardados));
      if (r.sinLugar.length < indices.length) {
        await guardarEscritoProblema(x.escrito.id, { texto: r.texto });
        await guardarDecisionesDelDialogo(x.mensaje.id, r.decisiones);
        await recargarEscritos();
      }
      if (r.sinLugar.length) throw new Error(r.sinLugar.length === 1 ? 'Esa parte del escrito ya cambió y no se pudo reemplazar. Dejala como está, o cambiala al leer el escrito.' : `${r.sinLugar.length} no se pudieron hacer: esas partes del escrito ya cambiaron.`);
    });

  // --- Las pantallas ---
  const deFondo = confirmado && !actual.hecha ? <DeFondo listo={listo} /> : null;

  function relato(): Vista {
    if (analizando) return { cuerpo: <><Pregunta ayuda="Saco los hechos y los problemas. Tarda menos de un minuto.">Estoy leyendo el caso</Pregunta><Girando texto="Esta pantalla sigue sola." /></>, principal: null };
    const nota = audiosPendientes ? 'Esperá a que el audio pase a texto.' : hayMaterial ? creditos(gastoDeDatos(datos.documentos.length).creditos) : 'Contá algo o subí un papel para seguir.';
    const errorDeLectura = datos.consulta.analisis_estado === 'error' ? datos.consulta.analisis_error : datos.consulta.analisis_estado === 'generando' ? 'La lectura se cortó. Podés pedirla de nuevo.' : datos.consulta.analisis_estado === 'listo' && activos.length === 0 ? 'No surgió ningún problema jurídico. Sumá más datos y probá de nuevo.' : null;
    return {
      cuerpo: (
        <>
          <Pregunta ayuda="Contalo con tus palabras. No hace falta que esté ordenado.">¿Qué te contó tu cliente?</Pregunta>
          {errorDeLectura ? <Aviso texto={errorDeLectura} /> : null}
          {forma === 'audio' ? (
            <CargarRelato consulta={datos.consulta} audios={datos.audios} texto={texto} onTexto={onTexto} onGuardarTexto={onGuardarTexto} recargar={recargar} />
          ) : forma === 'papeles' ? (
            <LosPapeles consultaId={datos.consulta.id} documentos={datos.documentos} papeles={papeles} leido={activos.length > 0} recargar={recargar} />
          ) : (
            <TextInput accessibilityLabel="El relato" value={texto} onChangeText={onTexto} onBlur={onGuardarTexto} multiline placeholder="Qué pasó, cuándo, con quién y qué quiere lograr." placeholderTextColor={color.textoAyuda} style={[estilos.campo, { minHeight: altoDelRelato(texto, ancha ? 62 : 34) }]} />
          )}
          <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 12 }}>
            {(
              [
                ['escribir', 'editar', 'Escribirlo', null],
                ['audio', 'microfono', 'Grabar o subir audio', datos.audios.length ? `${datos.audios.length} cargados` : null],
                ['papeles', 'adjunto', 'Subir papeles', datos.documentos.length ? `${datos.documentos.length} cargados` : null],
              ] as const
            )
              .filter(([id]) => id !== forma)
              .map(([id, icono, titulo, detalle]) => (
                <View key={id} style={ancha ? { flex: 1 } : undefined}>
                  <Renglon icono={icono} titulo={titulo} detalle={detalle} onPress={() => setForma(id)} />
                </View>
              ))}
          </View>
        </>
      ),
      principal: activos.length > 0 ? { titulo: 'Seguir', onPress: () => sigue() } : { titulo: 'Leer el caso', cargando: avanzando, deshabilitado: !hayMaterial || audiosPendientes, onPress: onLeer },
      otro: activos.length > 0 ? { titulo: 'Leerlo de nuevo', onPress: onLeer } : null,
      nota,
    };
  }

  function entendi(): Vista {
    const analisis = juntos ? gastoDeAnalisis([activos[0]?.materia]) : gastoDeAnalisis(activos.map((x) => x.materia));
    return {
      cuerpo: (
        <>
          <Pregunta ayuda={activos.length > 1 ? `Encontré ${activos.length} problemas.` : null}>¿Lo entendí bien?</Pregunta>
          {corrigiendo
            ? activos.map((x) => <TarjetaConfirmar key={x.id} p={x} onDescartar={async () => void (await onDescartar(x.id))} onRestaurar={async () => {}} recargar={recargar} />)
            : activos.map((x) => (
                <Bloque key={x.id} titulo={x.titulo}>
                  {x.hechos ? <Text selectable style={estilos.texto}>{x.hechos}</Text> : null}
                  {x.pretension ? (
                    <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 12, backgroundColor: color.superficie }}>
                      <Icono nombre="bien" tam={22} tinta={color.okFuerte} />
                      <Text selectable style={[estilos.texto, { flex: 1 }]}>
                        <Text style={{ fontWeight: '700' }}>Lo que quiere: </Text>
                        {x.pretension}
                      </Text>
                    </View>
                  ) : null}
                </Bloque>
              ))}
          {corrigiendo ? null : <PapelesDelCaso consultaId={datos.consulta.id} problemas={activos} documentos={datos.documentos} recargar={recargar} />}
          {activos.length > 1 ? (
            <Selector
              etiqueta="¿Cómo los trabajamos?"
              opciones={[
                { valor: 'juntos', etiqueta: 'Juntos' },
                { valor: 'separados', etiqueta: 'Cada uno por separado' },
              ]}
              valor={juntos ? 'juntos' : 'separados'}
              onCambio={(v) => v && onJuntos(v === 'juntos')}
            />
          ) : null}
          <ProvinciaDelCaso consulta={datos.consulta} delExpediente={datos.delExpediente} onCambio={onProvincia} />
        </>
      ),
      principal: confirmado ? { titulo: 'Seguir', onPress: () => sigue() } : { titulo: 'Sí, es así', cargando: avanzando || pidiendo, onPress: onConfirmar },
      otro: { titulo: corrigiendo ? 'Terminar de corregir' : 'Corregir', onPress: () => setCorrigiendo(!corrigiendo) },
      nota: confirmado ? null : `Al confirmar busco normas y fallos. ${creditos(analisis.creditos)}`,
    };
  }

  function plata(cual: 'gana' | 'gasta'): Vista {
    const cargado = cual === 'gana' ? d.ingreso_otro : d.gastos;
    const valor = borrador[cual] ?? (cargado ? conPuntos(String(Math.round(cargado))) : '');
    const n = numeroDe(valor);
    const guardar = () => n && hacer(() => guardarPlata(cual, n)).then((bien) => bien && sigue());
    return {
      cuerpo: (
        <>
          {deFondo}
          <Pregunta ayuda={cual === 'gana' ? 'Sirve para calcular la cuota. Alcanza con lo que te contaron: en la demanda va como una estimación.' : 'Comida, escuela, ropa, salud y lo demás. Alcanza con el total.'}>
            {cual === 'gana' ? `¿Cuánto gana ${contraparte} por mes?` : `¿Cuánto cuesta${hijos === 'los hijos' ? 'n' : ''} ${hijos} por mes?`}
          </Pregunta>
          <Plata key={cual} solo etiqueta={cual === 'gana' ? 'Lo que gana por mes, en pesos' : 'Lo que cuestan por mes, en pesos'} valor={valor} onCambio={(t) => setBorrador({ ...borrador, [cual]: t })} onListo={guardar} />
        </>
      ),
      principal: { titulo: 'Seguir', cargando: guardando, deshabilitado: !n, onPress: guardar },
      otro: { titulo: 'No lo sé', onPress: () => sigue(cual) },
      nota: lugarDeLaPregunta(pantallas, cual),
    };
  }

  function pregunta(q: string): Vista {
    const clase = claseDe(p?.clases_preguntas ?? [], q);
    const opciones = opcionesDe(p?.clases_preguntas ?? [], q);
    const ya = respuestas.find((r) => r.pregunta === q);
    const valor = borrador[q] ?? ya?.respuesta ?? '';
    const { opcion, detalle } = partirRespuesta(valor, opciones);
    const poner = (t: string) => setBorrador({ ...borrador, [q]: t });
    const seguir = (t: string | null) => hacer(() => guardarRespuesta(q, t)).then((bien) => bien && sigue());
    return {
      cuerpo: (
        <>
          {deFondo}
          <Pregunta ayuda={clase?.porque}>{q}</Pregunta>
          {clase?.decide ? (
            <Text style={estilos.texto}>
              <Text style={{ fontWeight: '700' }}>Qué cambia: </Text>
              {clase.decide}
            </Text>
          ) : null}
          {opciones.length ? (
            <View style={{ gap: 10 }}>
              {opciones.map((o) => (
                <Renglon key={o.texto} titulo={o.texto} elegido={opcion?.texto === o.texto} onPress={() => poner(unirRespuesta(o.texto, detalle))} />
              ))}
            </View>
          ) : null}
          <TextInput accessibilityLabel={opciones.length ? `Detalle: ${q}` : q} value={detalle} onChangeText={(t) => poner(unirRespuesta(opcion?.texto ?? null, t))} multiline maxLength={4800} placeholder={opciones.length ? 'Algo para agregar (optativo)' : 'Escribí la respuesta'} placeholderTextColor={color.textoAyuda} style={[estilos.campo, { minHeight: opciones.length ? 64 : 120 }]} />
        </>
      ),
      principal: { titulo: 'Seguir', cargando: guardando, deshabilitado: !valor.trim(), onPress: () => void seguir(valor.trim()) },
      otro: { titulo: 'No lo sé', onPress: () => void seguir(null) },
      nota: lugarDeLaPregunta(pantallas, actual.id),
    };
  }

  function montos(): Vista {
    if (!que || !estimado) return { cuerpo: <><Pregunta>{liquidacion?.titulo ?? 'Los montos'}</Pregunta>{liquidacion?.contenido}</>, principal: { titulo: 'Seguir', onPress: () => sigue('montos') }, nota: liquidacion?.hecha ? null : 'Podés seguir sin cargarla.' };
    const leido = guardada?.duda?.startsWith(SIN_REVISAR);
    const avisos = avisosDeMontos(d, elegidos, estimado);
    return {
      cuerpo: (
        <>
          {deFondo}
          <Pregunta>¿Cuánto pedimos?</Pregunta>
          {leido ? (
            <Bloque>
              <Text style={estilos.texto}>
                Lo leí en el caso: {[d.ingreso_otro ? `${contraparte} gana ${pesos(d.ingreso_otro)}` : '', d.gastos ? `${hijos} cuesta${hijos === 'los hijos' ? 'n' : ''} ${pesos(d.gastos)} por mes` : ''].filter(Boolean).join(' y ') || 'algunos datos'}. Revisalo antes de seguir.
              </Text>
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo="Corregirlo" variante="secundario" chico onPress={() => setElegida('gana')} />
              </View>
            </Bloque>
          ) : null}
          {aElegir.map((x) => (
            <Bloque key={x.monto} titulo={x.titulo}>
              <Plata chico etiqueta={`Voy a pedir: ${x.titulo}`} valor={montoDe(x.monto)} onCambio={(t) => setBorrador({ ...borrador, [x.monto]: t })} />
              <Text style={estilos.nota}>
                {x.rango
                  ? `${x.propuesto !== null && montoDe(x.monto) === conPuntos(String(x.propuesto)) ? (x.yaPaga ? 'Es lo que ya paga: pedir menos perjudica a tu cliente. ' : 'Es lo que te propongo. ') : ''}La cuenta va de ${pesos(x.rango[0])} a ${pesos(x.rango[1])}.`
                  : `Para proponerte un número falta ${x.falta.join(' y ')}. Podés dejarlo vacío: queda marcado en el escrito.`}
              </Text>
            </Bloque>
          ))}
          {avisos.map((a) => (
            <Aviso key={a} texto={a} />
          ))}
          <Plegado titulo="Ver cómo sale la cuenta">
            {aElegir.map((x) => (
              <Bloque key={x.monto} titulo={x.titulo}>
                {x.cuentas.map((c) => (
                  <View key={c.titulo} style={{ gap: 2 }}>
                    <Text style={[estilos.texto, { fontWeight: '600' }]}>{c.titulo}</Text>
                    {c.filas.map((f) => (
                      <Text key={f.nombre} style={estilos.texto}>
                        {f.nombre}: {pesos(f.monto)}
                      </Text>
                    ))}
                    {c.nota ? <Text style={estilos.nota}>{c.nota}</Text> : null}
                  </View>
                ))}
                <Text style={estilos.nota}>{x.norma}</Text>
                {x.fallos.map((f) => (
                  <Pressable key={f.url} accessibilityRole="link" onPress={() => Linking.openURL(f.url)}>
                    <Text style={[estilos.nota, { color: color.primario, textDecorationLine: 'underline' }]}>{f.nombre}</Text>
                  </Pressable>
                ))}
              </Bloque>
            ))}
          </Plegado>
        </>
      ),
      principal: {
        titulo: hayElegidos(elegidos) ? 'Seguir con estos montos' : 'Seguir sin montos',
        cargando: guardando,
        onPress: () => {
          if (!hayElegidos(elegidos)) return sigue('montos');
          hacer(async () => {
            await guardarRespuestas(p!.id, [{ pregunta: PREGUNTA_ESTIMADO, respuesta: guardarEstimado({ ...d, elegidos }), origen: 'cliente', duda: null }]);
            setBorrador({});
            await recargar();
          }).then((bien) => bien && sigue());
        },
      },
      nota: 'Los podés cambiar después.',
    };
  }

  function analizandoVista(): Vista {
    return {
      cuerpo: (
        <>
          <Pregunta ayuda="Ya no tenés nada más para contestar. Cuando termine, te digo qué conviene presentar.">Estoy buscando normas y fallos</Pregunta>
          {p && (errorDelTablero(p, ahora) || avanceDelTablero(p, ahora)) ? <EstadoDelArmado p={p} ahora={ahora} pidiendo={pidiendo} onReintentar={onReintentar} /> : <Girando texto="Esta pantalla sigue sola." />}
        </>
      ),
      principal: null,
    };
  }

  function plan(): Vista {
    if (!p) return { cuerpo: null, principal: null };
    const reclamos = leerReclamos(p.reclamos)?.lista ?? [];
    const conviene = (n: string) => reclamos.find((r) => r.nombre === n)?.conviene;
    const base = fuentes.filter((f) => f.posicion !== 'en_contra' && fueLeida(f)).slice(0, 5);
    const sinElegir = pasosEnOrden(ordenarQueHacer(p, hoy)).map((x) => x.paso).filter((x) => x.opciones.length > 0 && !x.elegida);
    const gasto = camino && redaccion ? gastoDeEscrito(camino.escrito, redaccion.titulo, p.materia, salen?.length) : null;
    const puedeUna = !!salen && !!camino;
    const sinRevisar = camino ? avisoSinRevisar(p, camino.escrito, provincia) : null;
    const hechos = tocaOtro ? 0 : escritos.length;
    const antes = tocaOtro && camino?.escrito === 'demanda' ? antesDeDemandar(p, hoy) : null;
    if (paraElCliente.espera && !hechos) return paraElCliente.espera;
    if (paraElCliente.vista) return paraElCliente.vista;

    const cuesta = gasto ? creditos(gasto.creditos) : '';
    // Lo que hay que saber o decidir antes de redactar, con la hoja o sin ella.
    const avisos = (
      <>
        {sinRevisar ? <Aviso tono="primario" texto={sinRevisar} /> : null}
        {antes ? <Aviso texto={`Antes de la demanda, el análisis pide: ${antes.charAt(0).toLowerCase()}${antes.slice(1).replace(/\.$/, '')}.`} /> : null}
        {salen && paraElCliente.hoja ? <Text style={estilos.texto}>Salen dos demandas: los alimentos van aparte porque no se acumulan a otra pretensión (CCyC, art. 543).</Text> : null}
        {salen ? (
          <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 14 }}>
            {salen.map((s, i) => (
              <View key={s.van.join()} style={ancha ? { flex: 1 } : undefined}>
                <Bloque titulo={`${i + 1}. ${enFrase(s.van)}`}>
                  {s.van.map((n) => (conviene(n) ? <Text key={n} style={estilos.nota}>{conviene(n)}</Text> : null))}
                </Bloque>
              </View>
            ))}
          </View>
        ) : null}
      </>
    );
    // Si los caminos de la hoja son esas opciones, se eligen ahí.
    const enLaHoja = paraElCliente.hoja?.caminos.some((c) => c.accion?.opcion && sinElegir[0]?.opciones.some((o) => o.titulo === c.accion!.opcion));
    const decisiones = (
      <>
        {!redaccion && !enLaHoja ? sinElegir.slice(0, 1).map((x) => <Opciones key={x.paso} paso={x} onElegir={(o) => onElegirOpcion(x.paso, o)} />) : null}
        {!redaccion && sinElegir.length === 0 ? <Renglon icono="carpeta" titulo="Ver lo que conviene hacer" detalle="El análisis no propuso un escrito" accion="Abrir" onPress={() => onTodo(4)} /> : null}
        {porDecidir.map((x) => (
          <Bloque key={x.titulo}>
            <DecidirDefensa defensa={x} onDecidir={onDecidirDefensa} />
          </Bloque>
        ))}
        {redaccion ? puntosDelEscrito : null}
      </>
    );
    const alFinal = (
      <>
        {sinUsar > 0 ? <Renglon icono="reiterar" titulo="Revisar el consejo con lo que contestaste" detalle={`Optativo: el escrito ya usa tus respuestas. ${creditos(GASTOS.conclusion.creditos)}`} accion="Revisar" ocupado={actualizando} onPress={onActualizar} /> : null}
        <View>
          {base.length ? (
            <Plegado titulo="Ver en qué se basa">
              <Bloque>
                {base.map((f) => (
                  <View key={f.id}>
                    <Text selectable style={[estilos.texto, { fontWeight: '600' }]}>{f.cita}</Text>
                    {f.por_que ? <Text selectable style={estilos.nota}>{f.por_que}</Text> : null}
                  </View>
                ))}
                <Renglon titulo="Ver todo el análisis" accion="Abrir" onPress={() => onTodo(4)} />
              </Bloque>
            </Plegado>
          ) : null}
          {camino ? (
            <Plegado titulo="Prefiero hacer otra cosa">
              <View style={{ gap: 10 }}>
                {hechos && paraElCliente.hoja && redaccion ? <Renglon titulo="Redactar de nuevo" detalle={cuesta} onPress={() => { setElegida(null); onRedactar(); }} /> : null}
                {puedeUna ? <Renglon titulo="Una sola demanda, con todo" detalle="El juez puede pedir que separes los alimentos" onPress={() => onCamino({ ...camino, unoSolo: true })} /> : null}
                {camino.unoSolo ? <Renglon titulo="Dos demandas" detalle="Los alimentos, aparte" onPress={() => onCamino({ ...camino, unoSolo: undefined })} /> : null}
                {p.lado !== 'administracion' && camino.escrito !== 'carta-documento' && !tocaOtro ? <Renglon titulo="Primero, una carta documento" onPress={() => onCamino({ escrito: 'carta-documento', paso: 'Carta documento o telegrama' })} /> : null}
                <Renglon titulo="Ver todos los caminos" accion="Abrir" onPress={() => onTodo(4)} />
              </View>
            </Plegado>
          ) : null}
        </View>
      </>
    );
    const puntos = sinDecidir ? `${sinDecidir === 1 ? 'Queda 1 punto' : `Quedan ${sinDecidir} puntos`} sin decidir: ${sinDecidir === 1 ? 'va marcado' : 'van marcados'} en el escrito.` : '';
    if (paraElCliente.hoja) {
      return paraElCliente.laTuya({
        antes: <>{avisos}{decisiones}</>,
        despues: alFinal,
        otro: hechos ? { titulo: 'Seguir', onPress: () => sigue() } : paraElCliente.sinEscrito ? null : redaccion && !faltaDecidir && !actualizando ? { titulo: salen ? 'Redactar las dos' : 'Redactar el escrito', onPress: onRedactar } : null,
        nota: faltaDecidir ? 'Decidí arriba si planteás la defensa.' : hechos ? 'La hoja no usa créditos.' : paraElCliente.sinEscrito ? 'Este camino no lleva un escrito.' : redaccion ? [cuesta && `${salen ? 'Las dos demandas' : redaccion.titulo}: u${cuesta.slice(1)}`, puntos].filter(Boolean).join(' ') : 'Elegí un camino para redactar.',
      });
    }
    return {
      cuerpo: (
        <>
          <Pregunta ayuda={salen ? 'Los alimentos van aparte porque no se acumulan a otra pretensión (CCyC, art. 543).' : camino && redaccion ? camino.paso : 'Hay más de un camino y la decisión es tuya.'}>
            {salen ? 'Conviene presentar dos demandas' : redaccion ? `Conviene preparar: ${redaccion.titulo.charAt(0).toLowerCase()}${redaccion.titulo.slice(1)}` : '¿Cómo seguimos?'}
          </Pregunta>
          {avisos}
          {decisiones}
          {p.riesgos[0] ? (
            <View style={{ flexDirection: 'row', gap: 12, padding: 18, borderRadius: 14, backgroundColor: color.urgenteSuave }}>
              <Icono nombre="alerta" tam={22} tinta={color.urgente} />
              <Text selectable style={[estilos.texto, { flex: 1, color: color.urgente }]}>
                <Text style={{ fontWeight: '700' }}>Lo más flojo: </Text>
                {p.riesgos[0]}
              </Text>
            </View>
          ) : null}
          {paraElCliente.pedirla}
          {alFinal}
        </>
      ),
      principal: hechos
        ? { titulo: 'Seguir', onPress: () => sigue() }
        : { titulo: salen ? 'Redactar las dos' : 'Redactar', cargando: avanzando, deshabilitado: !redaccion || faltaDecidir || actualizando, onPress: onRedactar },
      otro: hechos && redaccion ? { titulo: 'Redactar de nuevo', onPress: () => { setElegida(null); onRedactar(); } } : null,
      nota: faltaDecidir ? 'Decidí arriba si planteás la defensa.' : [cuesta, puntos].filter(Boolean).join(' '),
    };
  }

  function listoVista(): Vista {
    const varios = escritos.length > 1;
    const conError = escritos.find((e) => e.estado === 'error');
    if (redactando) return { cuerpo: <><Pregunta ayuda="Tarda de uno a cuatro minutos. Podés salir: sigue sola.">{varios ? 'Estoy redactando tus escritos' : 'Estoy redactando'}</Pregunta><Girando texto="Esta pantalla sigue sola." /></>, principal: null };
    const presentados = escritos.length > 0 && escritos.every((e) => !!e.presentado_el);
    const cargandoEscritos = !bajables && !errorDeEscritos && escritos.some((e) => e.estado === 'listo');
    if (cargandoEscritos) return { cuerpo: <Girando texto="Abriendo los escritos." />, principal: null };
    const leer = (
      <View style={{ gap: 10 }}>
        {escritos.map((e) => (
          <Renglon key={e.id} icono="documento" titulo={e.titulo} hecho={!!e.presentado_el} accion={e.estado === 'error' ? 'Abrir' : 'Leer'} onPress={() => onTodo(5, e.id)} />
        ))}
      </View>
    );
    const avisoDeError = conError ? <Aviso texto={`No se pudo redactar «${conError.titulo}». Abrilo para probar de nuevo.`} /> : null;
    const losEscritos = varios ? 'los escritos' : 'el escrito';
    const asiComoEsta = { titulo: 'Bajar así', onPress: () => void bajar().then((bien) => bien && setDirecto(true)) };

    if (!presentados && dato) {
      const propuesta = bajables ? propuestaPara(dato, bajables.cargados) || loGuardado(dato, bajables.guardados) : '';
      const valor = borrador[dato] ?? propuesta;
      const dicho = propuesta ? [] : loQueSeDijo(dato, contado);
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={ayudaDelDato(dato) ?? 'Lo escribís una vez y se pone en todos los escritos del caso.'}>{`${dato.charAt(0).toUpperCase()}${dato.slice(1)}`}</Pregunta>
            <TextInput key={dato} accessibilityLabel={dato} value={valor} onChangeText={(t) => setBorrador({ [dato]: t })} autoFocus={ancha} style={[estilos.campo, { fontSize: 20 }]} />
            {dicho.length ? (
              <Bloque titulo="Lo que se dijo en la entrevista">
                {dicho.map((x) => (
                  <Text key={x} style={estilos.texto}>{`«${x}»`}</Text>
                ))}
              </Bloque>
            ) : null}
          </>
        ),
        // Al completarlo sale de la lista y queda el que sigue.
        principal: { titulo: 'Seguir', cargando: guardando, deshabilitado: !valor.trim(), onPress: () => void completar(dato, valor.trim()) },
        otro: { titulo: 'No lo tengo', onPress: () => { setBorrador({}); setSinDato([...sinDato, dato]); } },
        nota: sinPedir.length === 1 ? 'Es el último' : `Faltan ${sinPedir.length} datos`,
      };
    }

    if (!presentados && paso === 'completar') {
      const uno = sinPedir.length === 1;
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={`${uno ? 'Lo contestás' : 'Te los pregunto de a uno'} y después bajás ${losEscritos}.`}>{uno ? 'Falta 1 dato' : `Faltan ${sinPedir.length} datos`}</Pregunta>
            <Bloque>
              {sinPedir.slice(0, 6).map((x) => (
                <Text key={x} style={estilos.texto}>{`${x.charAt(0).toUpperCase()}${x.slice(1)}`}</Text>
              ))}
              {sinPedir.length > 6 ? <Text style={estilos.nota}>{`Y ${sinPedir.length - 6} más.`}</Text> : null}
            </Bloque>
            {avisoDeError}
            <Plegado titulo={varios ? 'Leer los escritos' : 'Leer el escrito'}>{leer}</Plegado>
          </>
        ),
        principal: { titulo: uno ? 'Completarlo' : `Completar los ${sinPedir.length}`, onPress: () => setCompletando(true) },
        otro: asiComoEsta,
        nota: 'No usa créditos.',
      };
    }

    if (!presentados && paso === 'ajustando') {
      return {
        cuerpo: (
          <>
            <Pregunta ayuda="Corrijo las oraciones y uso tus respuestas en los argumentos. Después me decís qué cambios van.">{`Estoy ajustando ${losEscritos}`}</Pregunta>
            <Girando texto="Tarda cerca de un minuto. Esta pantalla sigue sola." />
          </>
        ),
        principal: null,
      };
    }

    if (!presentados && paso === 'ajustar') {
      const fallido = porAjustar.map((x) => x.charla![x.charla!.length - 1]).find((m) => m && m.estado !== 'listo' && !enMarcha(m));
      return {
        cuerpo: (
          <>
            <Pregunta ayuda="Ahora tus respuestas están pegadas tal como las escribiste. La IA corrige esas oraciones y las usa en los argumentos. Vos decidís cada cambio.">{`¿Ajusto ${losEscritos} a lo que contestaste?`}</Pregunta>
            {fallido ? <Aviso texto={fallido.error ?? 'El ajuste se cortó. Podés pedirlo de nuevo.'} /> : null}
            {avisoDeError}
            <Plegado titulo={varios ? 'Leer los escritos' : 'Leer el escrito'}>{leer}</Plegado>
          </>
        ),
        principal: { titulo: 'Sí, ajustar', cargando: guardando, onPress: () => void ajustar() },
        otro: { titulo: 'Seguir sin ajustar', onPress: () => setSinAjustar(true) },
        nota: creditos(GASTOS.ajuste.creditos * porAjustar.length),
      };
    }

    if (!presentados && paso === 'decidir') {
      const x = conPropuestas[0];
      const i = x.indices[0];
      const c = comoQuedaElCambio(x.mensaje.cambios[i], x.escrito, fuentes.filter((f) => x.escrito.fuentes_ids.includes(f.id)), x.texto, bajables!.cargados, bajables!.guardados);
      const empieza = Object.keys(x.mensaje.decisiones).length === 0;
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={varios ? x.escrito.titulo : undefined}>¿Hago este cambio?</Pregunta>
            {empieza && (x.mensaje.respuesta || x.mensaje.contradicciones.length) ? <LoQueDijo m={x.mensaje} /> : null}
            <Bloque titulo={TITULO_DE[c.accion]}>
              <Text style={estilos.nota}>{c.motivo}</Text>
              <Diferencia c={c} />
            </Bloque>
            {x.indices.length > 1 ? (
              <Plegado titulo={`Quedan ${x.indices.length} en este escrito`}>
                <View style={{ gap: 10 }}>
                  <Renglon titulo="Hacerlos todos" detalle="Los leés en el escrito, antes de firmar" ocupado={guardando} onPress={() => void decidir(x, x.indices, true)} />
                  <Renglon titulo="No hacer ninguno" ocupado={guardando} onPress={() => void decidir(x, x.indices, false)} />
                  <Renglon titulo="Verlos en el escrito" accion="Abrir" onPress={() => onTodo(5, x.escrito.id)} />
                </View>
              </Plegado>
            ) : null}
          </>
        ),
        principal: { titulo: 'Sí, hacelo', cargando: guardando, onPress: () => void decidir(x, [i], true) },
        otro: { titulo: 'Dejarlo como está', onPress: () => void decidir(x, [i], false) },
        nota: porElegir === 1 ? 'Es el último. No usa créditos.' : `Faltan ${porElegir}. No usa créditos.`,
      };
    }

    if (carta.vista) return carta.vista;

    const porPedir = p ? documentosPendientes(p).length : 0;
    const sinRevisar = p && !presentados && escritos.some((e) => e.tipo === 'demanda') ? avisoSinRevisar(p, 'demanda', provincia) : null;
    const otros = activos.filter((x) => x.id !== p?.id && !datos.escritos.some((e) => e.problema_id === x.id));
    const porAclarar = [...new Set(deLaCharla.flatMap((x) => x.charla![x.charla!.length - 1]?.contradicciones ?? []))];
    return {
      cuerpo: (
        <>
          <Pregunta ayuda={presentados ? 'Cuando haya una novedad, contala y te digo cómo sigue.' : faltan.length ? `${faltan.length === 1 ? 'Queda 1 dato' : `Quedan ${faltan.length} datos`} sin completar: ${faltan.length === 1 ? 'va marcado' : 'van marcados'} en amarillo.` : carta.titulo ? 'Leelo entero antes de mandarlo.' : 'Leelo entero antes de firmar.'}>
            {carta.titulo ? carta.titulo : presentados ? 'Ya está presentado' : bajado ? (varios ? (escritos.length === 2 ? 'Bajaste los dos Word' : 'Bajaste los Word') : 'Bajaste el Word') : varios ? (escritos.length === 2 ? 'Tus dos escritos están para bajar' : 'Tus escritos están para bajar') : 'Tu escrito está para bajar'}
          </Pregunta>
          {errorDeEscritos ? <Aviso texto={errorDeEscritos} /> : null}
          {sinRevisar ? <Aviso tono="primario" texto={sinRevisar} /> : null}
          {avisoDeError}
          {carta.titulo ? (conHoja || !bajables?.lista[0] ? null : <ElTextoEntero texto={bajables.lista[0].texto} abierto />) : leer}
          {carta.comoSigue}
          {presentados ? null : avisosDeLoCompletado(bajables?.guardados ?? {}).map((a) => <Aviso key={a} texto={a} />)}
          {presentados ? null : porAclarar.length ? <LoQueDijo m={{ contradicciones: porAclarar, respuesta: null }} /> : null}
          {presentados ? (
            <Renglon icono="novedades" titulo="Contar qué pasó" accion="Abrir" onPress={() => onTodo(5, escritos[0].id)} />
          ) : (
            <Plegado titulo="Otras cosas que podés hacer">
              <View style={{ gap: 10 }}>
                {faltan.length || porElegir || porAjustar.length ? <Renglon icono="editar" titulo="Terminar lo que quedó sin hacer" detalle="Datos, ajustes o cambios sin decidir" onPress={() => { setDirecto(false); setSinDato([]); setSinAjustar(false); setBajado(false); }} /> : null}
                {paraElCliente.hoja && !p?.mensaje_cliente_at ? <Renglon icono="mensaje" titulo={`Mandarle la hoja a ${nombreCliente}`} detalle="Qué se puede hacer, qué tiene que traer y qué no hace falta" accion="Abrir" onPress={() => { setElegida('plan'); paraElCliente.ir('revisar'); }} /> : porPedir || p?.mensaje_cliente_at ? <Renglon icono="mensaje" hecho={!!p?.mensaje_cliente_at} titulo={p?.mensaje_cliente_at ? 'Ya le pediste los papeles' : `Pedirle ${porPedir} ${porPedir === 1 ? 'papel' : 'papeles'} a ${nombreCliente}`} detalle={p?.mensaje_cliente_at ? 'Cuando conteste, cargalo acá' : 'En un solo mensaje, ya escrito'} accion="Abrir" onPress={() => (p?.mensaje_cliente_at ? onTodo(3) : onPedirPapeles())} /> : null}
                {carta.titulo ? <Renglon icono="editar" titulo="Cambiar algo del texto" accion="Abrir" onPress={() => onTodo(5, escritos[0].id)} /> : null}
                <Renglon icono="ia" titulo="Buscar por dónde lo atacarían" detalle="Avisos y lectura crítica, dentro del escrito" accion="Abrir" onPress={() => onTodo(5, escritos[0]?.id)} />
              </View>
            </Plegado>
          )}
          {todos.filter((e) => esCarta(e) && e.presentado_el && !escritos.includes(e)).map((e) => (
            <Renglon key={e.id} icono="documento" titulo={e.titulo} detalle="Ya se mandó" accion="Leer" onPress={() => onTodo(5, e.id)} />
          ))}
          {otros.map((x) => (
            <Renglon key={x.id} icono="judicial" titulo={`Seguir con: ${x.titulo}`} accion="Seguir" onPress={() => onOtroProblema(x.id)} />
          ))}
        </>
      ),
      principal: { titulo: varios ? (escritos.length === 2 ? 'Bajar los dos Word' : 'Bajar los Word') : 'Bajar el Word', icono: 'bajar', cargando: guardando, deshabilitado: !bajables?.lista.length, onPress: () => void bajar().then((bien) => bien && carta.titulo && carta.ir('mandaste')) },
      otro: carta.titulo ? { titulo: 'Ya lo mandé', onPress: () => carta.ir('mandaste') } : presentados || !bajado ? null : { titulo: 'Marcar como presentado', onPress: () => onTodo(5, escritos[0].id) },
      nota: porElegir ? 'Los cambios que no decidiste no van en el Word.' : 'No usa créditos.',
    };
  }

  const vista: Vista =
    actual.tipo === 'relato' ? relato()
    : actual.tipo === 'entendi' ? entendi()
    : actual.tipo === 'gana' || actual.tipo === 'gasta' ? plata(actual.tipo)
    : actual.tipo === 'pregunta' ? pregunta(actual.pregunta!)
    : actual.tipo === 'montos' ? montos()
    : actual.tipo === 'analizando' ? analizandoVista()
    : actual.tipo === 'plan' ? plan()
    : listoVista();

  // --- La hoja del costado ---
  const nuevo = (ids: string[]) => ids.includes(pantallas[lugar - 1]?.id ?? '');
  // El escrito del que se está hablando.
  const primero = (paso === 'decidir' && conPropuestas[0]) || bajables?.lista[0];
  const partesDeLaHoja: ParteDeLaHoja[] = [
    { trozos: p ? [{ texto: `${nombreCliente}, por derecho propio, me presento y digo:`, nuevo: actual.tipo === 'entendi' }] : null, barras: [100, 72] },
    {
      titulo: 'Objeto',
      trozos: p?.pretension ? [{ texto: p.pretension, nuevo: actual.tipo === 'entendi' }, ...(d.elegidos.cuota ? [{ texto: ` Pido una cuota de ${pesos(d.elegidos.cuota)} por mes.`, nuevo: nuevo(['montos']) }] : []), ...(d.elegidos.compensacion ? [{ texto: ` La compensación se estima en ${pesos(d.elegidos.compensacion)}.`, nuevo: nuevo(['montos']) }] : [])] : null,
      barras: [100, 70],
    },
    {
      titulo: 'Hechos',
      trozos: p?.hechos ? [{ texto: p.hechos, nuevo: actual.tipo === 'entendi' }, ...(d.ingreso_otro ? [{ texto: ` Se estima que ${contraparte} gana ${pesos(d.ingreso_otro)} por mes.`, nuevo: nuevo(['gana']) }] : []), ...(d.gastos ? [{ texto: ` Los gastos ${hijos === 'los hijos' ? 'de los hijos' : hijos === 'la hija' ? 'de la hija' : 'del hijo'} son de ${pesos(d.gastos)} por mes.`, nuevo: nuevo(['gasta']) }] : [])] : null,
      barras: [100, 94, 100, 48],
    },
    { titulo: 'Derecho', trozos: listo && fuentes.length ? [{ texto: `${fuentes.filter((f) => f.posicion !== 'en_contra' && fueLeida(f)).slice(0, 4).map((f) => f.cita).join('; ')}.`, nuevo: actual.tipo === 'plan' }] : null, barras: [100, 88, 62] },
    { titulo: 'Prueba', trozos: null, barras: [100, 80, 92, 40] },
  ];
  const encabezado = p ? (listo && redaccion ? redaccion.titulo : p.titulo) : null;

  // Con una carta, las etapas son las de mandarla y esperar la respuesta.
  const enLaCarta = actual.tipo === 'listo' && !!unaCarta;
  const etapas: readonly string[] = enLaCarta ? ETAPAS_CARTA : ETAPAS;
  const etapa = enLaCarta ? carta.etapa : etapaDe(actual.tipo);
  const margen = ancha ? 40 : 18;
  const pastilla = (icono: NombreIcono, titulo: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={titulo} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: ancha ? 16 : 12, borderRadius: 999, borderWidth: 1, borderColor: '#DBE3EE', backgroundColor: pressed ? color.primarioSuave : color.superficie })}>
      <Icono nombre={icono} tam={18} tinta={color.textoSuave} />
      {ancha ? <Text style={{ fontSize: 15, fontWeight: '600', color: color.textoSuave }}>{titulo}</Text> : null}
    </Pressable>
  );
  const boton = vista.principal;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: color.superficie }}>
      {conHoja ? (
        <View style={[{ width: '38%', maxWidth: 560, padding: 36, paddingBottom: 0, gap: 24, overflow: 'hidden', backgroundColor: noche.fondo }, { [Platform.OS === 'web' ? 'backgroundImage' : 'experimental_backgroundImage']: 'linear-gradient(160deg, #1E3A8A, #0F172A 75%)' } as object]}>
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 14, color: noche.texto }}>{datos.cliente?.nombre}</Text>
            <Text numberOfLines={2} style={[letra.titulo, { fontSize: 24, lineHeight: 29, color: '#FFFFFF' }]}>{datos.consulta.titulo}</Text>
          </View>
          {actual.tipo === 'plan' && paraElCliente.papel ? <PapelDelCliente partes={paraElCliente.papel} /> : <HojaEnVivo encabezado={encabezado} partes={partesDeLaHoja} texto={actual.tipo === 'listo' ? (primero?.texto ?? null) : null} dos={actual.tipo === 'listo' ? escritos.length > 1 : !!salen && actual.tipo === 'plan'} />}
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: margen, paddingTop: ancha ? 20 : 12 }}>
          {pastilla('volver', 'Volver', volver)}
          <View accessibilityLabel={`Etapa ${etapa + 1} de ${etapas.length}: ${etapas[etapa]}`} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: ancha ? 12 : 8 }}>
            {etapas.map((x, i) => (
              <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={[{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < etapa ? color.okFuerte : i === etapa ? color.primario : '#CBD5E1' }, i === etapa && { boxShadow: '0 0 0 5px #DBEAFE' }]} />
                {/* En el celular, cuatro nombres no entran: queda el de ahora. */}
                {ancha || etapas.length < 4 || i === etapa ? <Text style={{ fontSize: ancha ? 15 : 13, fontWeight: i === etapa ? '700' : '400', color: i === etapa ? color.primario : color.textoAyuda }}>{x}</Text> : null}
              </View>
            ))}
          </View>
          {pastilla('carpeta', 'Todo el caso', () => onTodo())}
        </View>
        <ScrollView ref={desplazable} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: ancha ? 'center' : 'flex-start', paddingHorizontal: margen, paddingVertical: 28 }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', gap: 22 }}>
            {error || fallo ? <Aviso texto={(error ?? fallo)!} /> : null}
            {vista.cuerpo}
          </View>
        </ScrollView>
        {boton || vista.otro ? (
          <View style={{ paddingHorizontal: margen, paddingTop: 14, paddingBottom: ancha ? 28 : 14, borderTopWidth: ancha ? 0 : 1, borderTopColor: color.borde }}>
            <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: ancha ? 'row' : 'column-reverse', alignItems: ancha ? 'center' : 'stretch', gap: ancha ? 14 : 8 }}>
              <View style={{ flex: ancha ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0 }}>{vista.nota ? <Text style={estilos.nota}>{vista.nota}</Text> : null}</View>
                {vista.otro ? (
                  <Pressable accessibilityRole="button" disabled={guardando || avanzando} onPress={vista.otro.onPress} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, backgroundColor: pressed ? color.primarioSuave : 'transparent' })}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: color.primario }}>{vista.otro.titulo}</Text>
                  </Pressable>
                ) : null}
              </View>
              {boton ? <BotonGrande {...boton} /> : null}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Lo que la IA avisó al ajustar: qué cambia en el fondo y qué no le cierra. */
function LoQueDijo({ m }: { m: Pick<MensajeDialogo, 'contradicciones' | 'respuesta'> }) {
  return (
    <Bloque titulo={m.contradicciones.length ? 'Para aclarar antes de firmar' : 'Lo que cambia'}>
      {m.contradicciones.map((x) => (
        <Text key={x} selectable style={estilos.texto}>{x}</Text>
      ))}
      {m.respuesta ? <Text selectable style={m.contradicciones.length ? estilos.nota : estilos.texto}>{m.respuesta}</Text> : null}
    </Bloque>
  );
}

function BotonGrande({ titulo, icono, cargando, deshabilitado, onPress }: Destacado) {
  const inactivo = !!deshabilitado || !!cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: !!cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 28, borderRadius: 14, backgroundColor: hovered && !inactivo ? '#1D4ED8' : color.primario },
        deshabilitado && !cargando ? { backgroundColor: '#CBD5E1' } : { boxShadow: '0 10px 24px rgba(30, 58, 138, 0.28)' },
        pressed && { opacity: 0.85 },
      ]}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: deshabilitado && !cargando ? color.textoSuave : '#FFFFFF' }}>{cargando ? 'Un momento…' : titulo}</Text>
      {cargando || !icono ? null : <Icono nombre={icono} tam={20} tinta={deshabilitado ? color.textoSuave : '#FFFFFF'} />}
    </Pressable>
  );
}
