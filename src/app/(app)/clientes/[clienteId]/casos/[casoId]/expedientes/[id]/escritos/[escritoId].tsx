import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Presentar } from '@/components/Presentar';
import { Seccion } from '@/components/secciones';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Casilla, Pantalla, Rotulo, Selector, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { borrarEscrito, datosDeCaducidad, datosParaEscrito, detalleExpediente, guardarEscrito, obtenerEscrito, obtenerExpediente, presentacionHabitual, redactarRecurso, type Escrito } from '@/lib/datos';
import type { Expediente, Movimiento, Presentacion } from '@/lib/tipos';
import { camposDelLetrado, CON_PATROCINIO } from '@/lib/escritos/bloques';
import { comillasRectas } from '@/lib/comillas';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import {
  admiteApoderado,
  CAMPOS_COMUNES,
  comoResolucion,
  CON_IA,
  conEncabezado,
  MODELOS,
  NORMA_SIN_REGLA,
  OTRO_FUERO,
  plazoPorFuero,
  plazosDelRecurso,
  reglaDelModelo,
  valoresDesdeCedula,
  type Modelo,
} from '@/lib/escritos/modelos';
import { formatoCorto } from '@/lib/fechas';
import { camposUsados, rellenar } from '@/lib/escritos/rellenar';
import { rutaPorBloques } from '@/lib/escritos/por-bloques';
import { useCarga } from '@/lib/useCarga';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

const PRESENTACION = camposDelLetrado({ enExpediente: true }).find((c) => c.clave === 'presentacion')!;

const modeloId = (guardado: string | undefined, pedido: string | undefined) => guardado ?? pedido ?? '';

/** Armar, corregir y descargar un escrito. */
export default function EditorEscrito() {
  const { clienteId, id, escritoId, modelo: modeloParam, regla: reglaParam, notificado, movimiento } = useLocalSearchParams<{
    clienteId: string;
    id: string;
    escritoId: string;
    modelo?: string;
    /** Desde «Llegó una cédula»: el plazo elegido y la fecha de notificación. */
    regla?: string;
    notificado?: string;
    /** Desde el historial: el movimiento que se recurre. */
    movimiento?: string;
  }>();
  const { sesion } = useAuth();
  const esNuevo = escritoId === 'nuevo';

  const { datos, error, cargando } = useCarga(async () => {
    const [expediente, escrito] = await Promise.all([obtenerExpediente(id), esNuevo ? null : obtenerEscrito(escritoId)]);
    const [delExpediente, deCaducidad, presentacion] =
      sesion && esNuevo
        ? await Promise.all([datosParaEscrito(id, sesion.user.id), modeloParam === 'pide-caducidad' ? datosDeCaducidad(id) : {}, presentacionHabitual(clienteId, id)])
        : [{}, {}, CON_PATROCINIO];
    const modeloNuevo = esNuevo ? MODELOS.find((m) => m.id === modeloParam) : undefined;
    const deCedula = modeloNuevo && reglaParam ? valoresDesdeCedula(modeloNuevo, formatoCorto(notificado), reglaParam) : {};
    const comunes: Record<string, string> = { presentacion, ...delExpediente, ...deCaducidad, ...deCedula };
    // La aclaratoria y la reposición arrancan con la última resolución del expediente y el plazo de su fuero.
    let resoluciones: Movimiento[] = [];
    if (expediente && CON_IA.includes(modeloId(escrito?.modelo, modeloParam))) {
      const { movimientos } = await detalleExpediente(id);
      resoluciones = movimientos.filter((m) => ['resolucion', 'providencia', 'cedula'].includes(m.tipo)).slice(0, 4);
      if (modeloNuevo) {
        const campo = modeloNuevo.campos[0].clave;
        const pedido = movimientos.find((m) => m.id === movimiento);
        if (pedido && !resoluciones.includes(pedido)) resoluciones = [pedido, ...resoluciones];
        const cual = pedido ?? resoluciones[0];
        if (!comunes[campo] && cual) comunes[campo] = comoResolucion(cual);
        comunes.regla_id ||= plazoPorFuero(plazosDelRecurso(modeloNuevo.id, expediente.jurisdiccion), expediente.jurisdiccion, expediente.fuero);
      }
    }
    return { expediente, escrito, comunes, resoluciones };
  }, `${id}-${escritoId}-${modeloParam ?? ''}-${reglaParam ?? ''}-${movimiento ?? ''}`);

  const elegido = modeloId(datos?.escrito?.modelo, modeloParam);
  const modelo = MODELOS.find((m) => m.id === elegido);

  if (cargando && !datos) return <Pantalla><Cargando /></Pantalla>;
  if (error) return <Pantalla><Aviso texto={error} /></Pantalla>;
  // Los escritos por bloques tienen su propia pantalla.
  const porBloques = rutaPorBloques(elegido);
  if (porBloques && datos?.escrito) {
    return (
      <Redirect
        href={{
          pathname: porBloques,
          params: { clienteId, casoId: datos.escrito.caso_id, expedienteId: id, escritoId },
        }}
      />
    );
  }
  if (!modelo || !datos?.expediente) return <Pantalla><Aviso texto="No se encontró el modelo o el expediente." /></Pantalla>;

  return (
    <Editor
      key={escritoId}
      clienteId={clienteId}
      modelo={modelo}
      expediente={datos.expediente}
      expedienteId={id}
      escrito={datos.escrito}
      comunes={datos.comunes}
      resoluciones={datos.resoluciones}
    />
  );
}

function Editor({
  clienteId,
  modelo,
  expediente,
  expedienteId: id,
  escrito,
  comunes,
  resoluciones,
}: {
  clienteId: string;
  modelo: Modelo;
  expediente: Expediente;
  expedienteId: string;
  escrito: Escrito | null;
  comunes: Record<string, string>;
  /** Las últimas del expediente, para elegir cuál se recurre. */
  resoluciones: Movimiento[];
}) {
  const [valores, setValores] = useState<Record<string, string>>(escrito?.valores ?? comunes);
  const [titulo, setTitulo] = useState(escrito?.titulo ?? modelo.titulo);
  // Lo presentado se muestra tal como salió.
  const recto = escrito?.presentado_el ? String : comillasRectas;
  const [sumilla, setSumilla] = useState(recto(escrito?.sumilla ?? ''));
  const [cuerpo, setCuerpo] = useState(recto(escrito?.cuerpo ?? ''));
  const [guardadoId, setGuardadoId] = useState<string | null>(escrito?.id ?? null);
  const [presentacion, setPresentacion] = useState<Presentacion>({
    // Sin guardar todavía no viene de la base.
    presentado_el: escrito ? escrito.presentado_el : null,
    presentado_en: escrito?.presentado_en ?? null,
  });
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const regla = NORMA_SIN_REGLA[valores.regla_id] ? null : reglaDelModelo(modelo, valores);
  const usados = new Set(camposUsados(modelo));
  const campos = [...CAMPOS_COMUNES, ...modelo.campos].filter((c) => usados.has(c.clave));
  const etiquetas = Object.fromEntries(campos.map((c) => [c.clave, c.etiqueta]));
  const faltan = cuerpo.match(/\[completar: [^\]]+\]/g) ?? [];

  const conIA = CON_IA.includes(modelo.id);
  const [campoResolucion, campoPedido] = modelo.campos;
  const plazos = conIA ? plazosDelRecurso(modelo.id, expediente.jurisdiccion) : [];
  const avisos = (valores.avisos_ia ?? '').split('\n').filter(Boolean);
  const poner = (clave: string, t: string) => setValores((v) => ({ ...v, [clave]: t }));

  async function redactar() {
    const r = await redactarRecurso({
      expediente_id: id,
      tipo: modelo.id,
      regla: valores.regla_id ?? '',
      resolucion: valores[campoResolucion.clave] ?? '',
      pedido: valores[campoPedido.clave] ?? '',
      apelacion: valores.apelacion === 'si',
    });
    const armado = rellenar(conEncabezado(modelo, r), valores, etiquetas);
    setSumilla(armado.sumilla);
    setCuerpo(armado.cuerpo);
    poner('avisos_ia', r.avisos.map((a) => a.replace(/\s+/g, ' ')).join('\n'));
  }

  function armar() {
    const r = rellenar(modelo, valores, etiquetas);
    // Los avisos eran del texto de la IA, que se reemplaza.
    if (valores.avisos_ia) poner('avisos_ia', '');
    setSumilla(r.sumilla);
    setCuerpo(r.cuerpo);
    setMensaje(null);
  }

  async function hacer(nombre: string, f: () => Promise<void>) {
    setErrorAccion(null);
    setMensaje(null);
    setOcupado(nombre);
    try {
      await f();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  async function guardar() {
    const nuevoId = await guardarEscrito({
      id: guardadoId ?? undefined,
      caso_id: expediente.caso_id,
      expediente_id: id,
      modelo: modelo.id,
      titulo: titulo.trim() || modelo.titulo,
      sumilla,
      cuerpo,
      valores,
    });
    setGuardadoId(nuevoId);
    setMensaje('Guardado.');
  }

  const presentado = !!presentacion.presentado_el;

  return (
    <Pantalla>
      <Stack.Screen options={{ title: modelo.titulo }} />
      {regla ? (
        <TextoSuave chico>
          Se funda en {regla.fuente.norma} ({regla.dias} {regla.tipoDias === 'habiles_judiciales' ? 'días hábiles judiciales' : 'días hábiles administrativos'} desde {regla.desde}).
        </TextoSuave>
      ) : null}

      {presentado ? null : (modelo.avisos ?? []).map((a) => <TextoSuave key={a} chico>• {a}</TextoSuave>)}

      {presentado ? null : (
        <Seccion titulo="1. Datos">
          {plazos.length > 1 || (conIA && !valores.regla_id) ? (
            <Selector
              etiqueta="Tribunal o fuero, por la norma que se cita"
              opciones={[...plazos, { valor: OTRO_FUERO, etiqueta: 'Otro' }]}
              valor={valores.regla_id || null}
              onCambio={(v) => v && poner('regla_id', v)}
            />
          ) : null}
          {conIA && valores.regla_id === OTRO_FUERO ? (
            <Aviso texto="No hay una norma cargada para este recurso en esta provincia o fuero. El escrito sale con la marca para que la completes." />
          ) : null}
          {conIA && resoluciones.length > 0 ? (
            <Selector
              etiqueta={`${campoResolucion.etiqueta}: elegila del expediente`}
              opciones={resoluciones.map((m) => ({ valor: m.id, etiqueta: `${formatoCorto(m.fecha)} · ${m.titulo.length > 50 ? `${m.titulo.slice(0, 50)}…` : m.titulo}` }))}
              valor={resoluciones.find((m) => valores[campoResolucion.clave]?.startsWith(comoResolucion(m)))?.id ?? null}
              onCambio={(v) => {
                const m = resoluciones.find((x) => x.id === v);
                if (!m) return;
                // La fecha de notificación que vino de la cédula se conserva.
                const notificada = /, notificada el [\d/]+$/.exec(valores[campoResolucion.clave] ?? '')?.[0] ?? '';
                poner(campoResolucion.clave, comoResolucion(m) + notificada);
              }}
            />
          ) : null}
          {admiteApoderado(modelo) ? (
            <View style={{ gap: 4 }}>
              <Selector
                etiqueta={PRESENTACION.etiqueta}
                opciones={PRESENTACION.opciones!.map((x) => ({ valor: x, etiqueta: x }))}
                valor={valores.presentacion || CON_PATROCINIO}
                onCambio={(v) => v && poner('presentacion', v)}
              />
              <TextoSuave chico>{PRESENTACION.ayuda}</TextoSuave>
            </View>
          ) : null}
          {campos.map((c) => (
            <Campo
              key={c.clave}
              etiqueta={c.etiqueta}
              ayuda={conIA && c === campoResolucion ? 'Fecha y contenido. Si pegás la parte que importa, la IA la puede citar textual.' : c.ayuda}
              multiline={c.largo || (conIA && c === campoResolucion)}
              value={valores[c.clave] ?? ''}
              onChangeText={(t) => poner(c.clave, t)}
            />
          ))}
          {modelo.id === 'reposicion' ? (
            <Casilla marcada={valores.apelacion === 'si'} onCambio={(v) => poner('apelacion', v ? 'si' : '')} texto="Con IA: sumar la apelación en subsidio" />
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {conIA ? (
              <Boton
                titulo={cuerpo ? 'Volver a redactar con IA' : 'Redactar con IA'}
                chico
                cargando={ocupado === 'ia'}
                deshabilitado={!valores.regla_id || !valores[campoPedido.clave]?.trim() || !!ocupado}
                onPress={async () => {
                  if (await confirmarGasto(GASTOS.recursoSimple)) await hacer('ia', redactar);
                }}
              />
            ) : null}
            <Boton
              titulo={conIA ? 'Armar con la plantilla, sin IA' : cuerpo ? 'Volver a armar el texto' : 'Armar el texto'}
              variante={conIA ? 'secundario' : undefined}
              deshabilitado={ocupado === 'ia'}
              chico
              onPress={armar}
            />
          </View>
          {conIA ? (
            <TextoSuave chico>
              {ocupado === 'ia'
                ? 'Redactando. Tarda alrededor de medio minuto: no cierres esta pantalla.'
                : !valores.regla_id
                  ? 'Elegí el tribunal o fuero para redactar con IA.'
                  : !valores[campoPedido.clave]?.trim()
                    ? `Para redactar con IA, completá «${campoPedido.etiqueta}» en dos o tres líneas: la IA lo desarrolla con los datos del expediente.`
                    : 'Usa los datos del expediente y las normas cargadas. No cita fallos. Revisalo antes de presentarlo.'}
            </TextoSuave>
          ) : null}
          {errorAccion && !cuerpo ? <Aviso texto={errorAccion} /> : null}
          {cuerpo ? <TextoSuave chico>Volver a armar o a redactar reemplaza los cambios que hiciste en el texto.</TextoSuave> : null}
        </Seccion>
      )}

      {cuerpo ? (
        <Seccion titulo={presentado ? 'Texto presentado' : '2. Texto'}>
          {avisos.length > 0 && !presentado ? (
            <View style={{ gap: 6 }}>
              <Rotulo>Para controlar antes de presentar (no va en el escrito)</Rotulo>
              {avisos.map((a) => <Aviso key={a} texto={a} />)}
            </View>
          ) : null}
          <Campo etiqueta="Título (para encontrarlo en el expediente)" value={titulo} onChangeText={setTitulo} editable={!presentado} />
          <Campo etiqueta="Sumilla" value={sumilla} onChangeText={setSumilla} editable={!presentado} />
          <Campo etiqueta="Cuerpo" multiline value={cuerpo} onChangeText={setCuerpo} editable={!presentado} style={{ minHeight: 320 }} />
          {faltan.length > 0 && !presentado ? <Aviso texto={`Quedan ${faltan.length} campos por completar en el texto.`} tono="primario" /> : null}
          {errorAccion ? <Aviso texto={errorAccion} /> : null}
          {mensaje ? <TextoSuave>{mensaje}</TextoSuave> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {presentado ? null : <Boton titulo="Guardar" chico cargando={ocupado === 'guardar'} onPress={() => hacer('guardar', guardar)} />}
            <Boton
              titulo="Descargar Word"
              variante="secundario"
              chico
              cargando={ocupado === 'word'}
              onPress={() => hacer('word', () => descargarWord(titulo || modelo.titulo, sumilla, cuerpo))}
            />
            <Boton
              titulo="Descargar PDF"
              variante="secundario"
              chico
              cargando={ocupado === 'pdf'}
              onPress={() => hacer('pdf', () => descargarPdf(titulo || modelo.titulo, sumilla, cuerpo))}
            />
          </View>
          {guardadoId ? (
            <Presentar
              origen="modelo"
              escrito={{ id: guardadoId, ...presentacion }}
              clienteId={clienteId}
              casoId={expediente.caso_id}
              expedienteId={id}
              faltan={faltan.length}
              antes={guardar}
              onCambio={async () => {
                const e = await obtenerEscrito(guardadoId);
                if (e) setPresentacion(e);
                setMensaje(null);
              }}
            />
          ) : (
            <TextoSuave chico>Guardalo para poder marcarlo como presentado.</TextoSuave>
          )}
          {guardadoId ? (
            <BotonBorrar
              titulo="Borrar escrito"
              onConfirmar={async () => {
                await borrarEscrito(guardadoId);
                router.back();
              }}
            />
          ) : null}
        </Seccion>
      ) : null}
    </Pantalla>
  );
}
