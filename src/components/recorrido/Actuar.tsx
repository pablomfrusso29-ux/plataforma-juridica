// Paso 5: el escrito que redactó la IA. Se lee con las citas a un toque, se
// completa lo que falta, se corrige y se baja. Cuando sale, queda a la espera de
// lo que pase, y con eso se vuelve a evaluar.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelDocumento } from '@/components/CitaVerificable';
import { DatoEnElTexto, PanelDeDatos, type ManejoDeDatos, type Marcas } from '@/components/escritos/DatosQueFaltan';
import { LeerEscrito } from '@/components/LeerEscrito';
import { Presentar } from '@/components/Presentar';
import { BotonSuave, Enlace, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { leerEscrito } from '@/lib/argumentos';
import { nombreConFecha } from '@/lib/citas';
import { comillasRectas } from '@/lib/comillas';
import { acortarCitas, acortarEnElEscrito, citasEnOrden, citadasEnElTexto, sinCitasDe } from '@/lib/citas-cortas';
import { conPedidoNuevo, eleccionGuardada, LARGO_PEDIDO, llevaExtension, type Eleccion } from '@/lib/como-se-hace';
import { conDuracionContada, controlarEscrito } from '@/lib/control-escrito';
import { borrarEscritoProblema, datosGuardados, datosParaCompletar, guardarDatoDelEscrito, guardarDecisionesDeLectura, guardarDecisionesDelDialogo, guardarEscritoProblema, obtenerEscritoProblema } from '@/lib/datos';
import { comoLlamaAlCliente, completarDatos, DONDE_SE_CARGA, NOMBRE_DATO, pendientesDelTexto, ponerDato, propuestaPara } from '@/lib/escritos/completar';
import { avisoDeFallosSinUsar, fallosSinUsar } from '../../../supabase/functions/_shared/fallos-a-favor';
import { loGuardado, ponerLoGuardado, type DatosGuardados } from '@/lib/escritos/datos-guardados';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import { datoSiguiente } from '@/lib/escritos/lugar-del-dato';
import { hoyISO } from '@/lib/fechas';
import type { Liquidacion } from '@/lib/liquidacion';
import { enContraParaAvisar } from '@/lib/pedido-escrito';
import { AVISO_PROYECTO } from '@/lib/redaccion';
import { gastoDeEscrito } from '@/lib/saldoIA';
import type { FuenteProblema, LecturaDelEscrito, MensajeDialogo, Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { avisoDeIncompleto, esAvisoDeIncompleto, partesQueFaltan } from '../../../supabase/functions/_shared/completo';
import { fueLeida } from '../../../supabase/functions/_shared/fuente-leida';
import { aplicarCambio, deshacerCambio, loQueQuedoViejo, parrafosDe, puntoDe, type Cambio } from '../../../supabase/functions/_shared/dialogo';

import { pedidoDeCorreccion } from '../../../supabase/functions/_shared/lectura-critica';

import { AbrirCharla, Charla, Desplazable, HojaDeCharla, useDialogo } from './Dialogo';
import { LecturaCritica, useLecturaCritica } from './LecturaCritica';
import { Caja, Negrita, Parrafo } from './piezas';

const AVISOS_A_LA_VISTA = 5;
/** Lo que entra en un mensaje de la charla, con lugar para que el abogado agregue algo. */
const LARGO_CORRECCIONES = 4500;

export function Escrito({
  escritoId,
  p,
  fuentes,
  clienteId,
  egreso,
  liquidacion,
  onVolverARedactar,
  onBorrado,
  onQuePaso,
  recargarCaso,
}: {
  escritoId: string;
  p: Problema;
  fuentes: FuenteProblema[];
  clienteId: string;
  /** En lo laboral, para controlar lo que pide el escrito. */
  egreso?: string;
  liquidacion?: Liquidacion | null;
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
  const [todosLosAvisos, setTodosLosAvisos] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const dialogo = useDialogo(p.id, escritoId);
  /** Lo que se eligió ver al costado; sin elegir, primero los datos que faltan. */
  const [costadoElegido, setCostado] = useState<'completar' | 'revisar' | 'hablar' | null>(null);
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
  const completar = (t: string) => {
    const deLaFicha = completarDatos(t, cargados || {}, comoLlamaAlCliente(e));
    return { ...deLaFicha, ...ponerLoGuardado(deLaFicha.texto, guardados) };
  };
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
  const incompleto = avisoDeIncompleto(partesQueFaltan(actual, e.tipo));
  const delTexto = controlarEscrito(actual, { problema: p, tipo: e.tipo, hoy: hoyISO(), egreso, liquidacion, cliente: cargados });
  // Un fallo a favor que no se usó se nombra: lo suma o lo deja el abogado.
  const elegido = eleccionGuardada(e.indicaciones);
  if (!presentado && elegido.fallos && llevaExtension(e.tipo)) delTexto.push(...avisoDeFallosSinUsar(fallosSinUsar(fuentes.filter(fueLeida), elegido.reclamos?.van ?? null, e.fuentes_ids, actual, e.faltantes)));
  // Lo que se contradice se ve siempre, sin tapar lo más grave que avisó la IA.
  const avisosALaVista = delTexto.length + AVISOS_A_LA_VISTA;
  const revisar = [
    ...(incompleto ? [incompleto] : []),
    ...delTexto,
    // Vienen del más grave al menos grave.
    // El de incompleto se rehace arriba, sobre el texto de ahora.
    ...e.faltantes.filter((x) => !sinVerificar.includes(x) && !esAvisoDeIncompleto(x)),
  ];
  // Lo corregido a mano y sin guardar, contra lo que estaba: avisa dónde quedó el dato viejo.
  const viejos = texto === null || presentado ? [] : loQueQuedoViejo(completar(redactado).texto, texto);
  const deUnaVez = completado.sinCargar;
  const porRenglon = ancha ? 80 : 34;
  const renglones = actual.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porRenglon)), 0);

  async function guardar(nuevo = actual) {
    await guardarEscritoProblema(escritoId, { texto: nuevo });
    await recargar();
    setTexto(null);
  }

  // --- Los datos que faltan ---
  const porCompletar = !presentado && faltan.length > 0;
  // La lista que acompaña la lectura necesita las dos columnas; si no, cada dato se completa debajo de su párrafo.
  const conPanel = ancha && Platform.OS === 'web';
  const costado = costadoElegido === 'completar' || !costadoElegido ? (porCompletar && conPanel ? 'completar' : 'revisar') : costadoElegido;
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
  // La app acorta citas y completa datos en todo el escrito: el cambio se busca y se guarda igual a como se va a ver.
  const comoQueda = (c: Cambio): Cambio => ({ ...c, antes: comillasRectas(c.antes), texto: completar(acortarEnElEscrito(c, citadas, actual)).texto });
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
    let nuevo = actual;
    const sinLugar: number[] = [];
    const decisiones = { ...m.decisiones };
    // De abajo para arriba: insertar o borrar no corre a los que faltan.
    for (const i of [...indices].sort((a, b) => m.cambios[b].linea - m.cambios[a].linea || Number(m.cambios[b].accion === 'insertar_despues') - Number(m.cambios[a].accion === 'insertar_despues'))) {
      const con = (deshacer ? deshacerCambio : aplicarCambio)(nuevo, comoQueda(m.cambios[i]));
      if (con === null) {
        sinLugar.push(i);
        continue;
      }
      nuevo = con;
      if (deshacer) delete decisiones[String(i)];
      else decisiones[String(i)] = 'aceptado';
    }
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
      await (formato === 'word' ? descargarWord : descargarPdf)(e!.titulo, '', citasEnOrden(actual));
    }, 'Descargado');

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
            conCharla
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
      {presentado ? <QuePaso onListo={onQuePaso} /> : null}
      <Caja titulo={e.titulo} detalle={presentado ? undefined : e.modelo ? AVISO_PROYECTO.replace('del tablero', 'del análisis') : undefined}>
        <View style={[estilos.fila, { alignItems: 'center' }]}>
          <Boton titulo="Descargar en Word" onPress={() => bajar('word')} />
          <Boton titulo="PDF" variante="secundario" onPress={() => bajar('pdf')} />
          <Boton titulo="Copiar" variante="suave" chico onPress={() => hacer(() => Clipboard.setStringAsync(citasEnOrden(actual)), 'Copiado')} />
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
          boton="Ya lo presenté o lo mandé"
          antes={async () => {
            if (conCambios) await guardar();
          }}
          onCambio={async () => {
            await recargar();
            await recargarCaso();
          }}
        />
      </Caja>
      {charla && !ancha ? <AbrirCharla dialogo={dialogo} onPress={() => setCostado('hablar')} /> : null}
      {porCompletar && !conPanel ? (
        <Caja titulo={faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${faltan.length} datos`} detalle="Están en amarillo en el texto. Tocá uno y lo completás ahí mismo, con el párrafo a la vista.">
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
      ) : null}
      <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>
        <View style={{ flex: ancha ? 1.9 : undefined, minWidth: 0 }}>{hoja}</View>
        <View style={{ flex: ancha ? (costado === 'hablar' || (costado === 'revisar' && lectura.lista && !presentado) ? 1.25 : 1) : undefined, minWidth: 0, gap: 16 }}>
          {ancha && (charla || (porCompletar && conPanel)) ? (
            <Selector
              opciones={[
                ...(porCompletar && conPanel ? [{ valor: 'completar' as const, etiqueta: `Completar (${faltan.length})` }] : []),
                { valor: 'revisar' as const, etiqueta: revisar.length + sinLeer.length ? `Para revisar (${revisar.length + sinLeer.length})` : 'Para revisar' },
                ...(charla ? [{ valor: 'hablar' as const, etiqueta: 'Hablar con la IA' }] : []),
              ]}
              valor={costado}
              onCambio={(v) => v && setCostado(v)}
            />
          ) : null}
          {costado === 'completar' ? cargarUnaVez : null}
          {costado === 'completar' ? (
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
          ) : (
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
          {!presentado && revisar.length > 0 ? (
            <Caja titulo="Antes de firmar" detalle="Primero lo más grave. Lo controla la app. Que no avise algo no quiere decir que esté bien." tono="amarillo">
              {(todosLosAvisos ? revisar : revisar.slice(0, avisosALaVista)).map((x) => (
                <Parrafo key={x}>{x}</Parrafo>
              ))}
              {contada ? (
                <View style={{ flexDirection: 'row' }}>
                  <Boton titulo={`Poner ${contada.anios}`} variante="secundario" chico onPress={() => hacer(() => guardar(contada.texto), 'Corregido')} />
                </View>
              ) : null}
              {revisar.length > avisosALaVista ? <BotonSuave texto={todosLosAvisos ? 'Ver menos' : `Ver los ${revisar.length}`} onPress={() => setTodosLosAvisos(!todosLosAvisos)} /> : null}
            </Caja>
          ) : null}
          {!presentado && actual.trim() ? (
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
          {!presentado && sinVerificar.length > 0 ? (
            <Caja titulo="Citas para controlar" tono="amarillo">
              {sinVerificar.map((x, i) => (
                <Parrafo key={i}>{x}</Parrafo>
              ))}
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
      </View>
      {charla && !ancha ? (
        <HojaDeCharla titulo="Volver al escrito" abierta={costado === 'hablar'} onCerrar={() => setCostado('revisar')}>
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
