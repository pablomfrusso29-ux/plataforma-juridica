import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Presentar } from '@/components/Presentar';
import { Seccion } from '@/components/secciones';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { borrarEscrito, datosDeCaducidad, datosParaEscrito, guardarEscrito, obtenerEscrito, obtenerExpediente, type Escrito } from '@/lib/datos';
import type { Expediente, Presentacion } from '@/lib/tipos';
import { MODELO_DEMANDA } from '@/lib/escritos/demanda-alimentos';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import { CAMPOS_COMUNES, MODELOS, NORMA_SIN_REGLA, reglaDelModelo, valoresDesdeCedula, type Modelo } from '@/lib/escritos/modelos';
import { formatoCorto } from '@/lib/fechas';
import { camposUsados, rellenar } from '@/lib/escritos/rellenar';
import { useCarga } from '@/lib/useCarga';

/** Armar, corregir y descargar un escrito. */
export default function EditorEscrito() {
  const { clienteId, id, escritoId, modelo: modeloParam, regla: reglaParam, notificado } = useLocalSearchParams<{
    clienteId: string;
    id: string;
    escritoId: string;
    modelo?: string;
    /** Desde «Llegó una cédula»: el plazo elegido y la fecha de notificación. */
    regla?: string;
    notificado?: string;
  }>();
  const { sesion } = useAuth();
  const esNuevo = escritoId === 'nuevo';

  const { datos, error, cargando } = useCarga(async () => {
    const [expediente, escrito] = await Promise.all([obtenerExpediente(id), esNuevo ? null : obtenerEscrito(escritoId)]);
    const [delExpediente, deCaducidad] =
      sesion && esNuevo
        ? await Promise.all([datosParaEscrito(id, sesion.user.id), modeloParam === 'pide-caducidad' ? datosDeCaducidad(id) : {}])
        : [{}, {}];
    const modeloNuevo = esNuevo ? MODELOS.find((m) => m.id === modeloParam) : undefined;
    const deCedula = modeloNuevo && reglaParam ? valoresDesdeCedula(modeloNuevo, formatoCorto(notificado), reglaParam) : {};
    const comunes: Record<string, string> = { ...delExpediente, ...deCaducidad, ...deCedula };
    return { expediente, escrito, comunes };
  }, `${id}-${escritoId}-${modeloParam ?? ''}-${reglaParam ?? ''}`);

  const modeloId = datos?.escrito?.modelo ?? modeloParam;
  const modelo = MODELOS.find((m) => m.id === modeloId);

  if (cargando && !datos) return <Pantalla><Cargando /></Pantalla>;
  if (error) return <Pantalla><Aviso texto={error} /></Pantalla>;
  // La demanda por bloques tiene su propia pantalla.
  if (modeloId === MODELO_DEMANDA && datos?.escrito) {
    return (
      <Redirect
        href={{
          pathname: '/clientes/[clienteId]/casos/[casoId]/demanda-alimentos',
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
}: {
  clienteId: string;
  modelo: Modelo;
  expediente: Expediente;
  expedienteId: string;
  escrito: Escrito | null;
  comunes: Record<string, string>;
}) {
  const [valores, setValores] = useState<Record<string, string>>(escrito?.valores ?? comunes);
  const [titulo, setTitulo] = useState(escrito?.titulo ?? modelo.titulo);
  const [sumilla, setSumilla] = useState(escrito?.sumilla ?? '');
  const [cuerpo, setCuerpo] = useState(escrito?.cuerpo ?? '');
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

  function armar() {
    const r = rellenar(modelo, valores, etiquetas);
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
          {campos.map((c) => (
            <Campo
              key={c.clave}
              etiqueta={c.etiqueta}
              ayuda={c.ayuda}
              multiline={c.largo}
              value={valores[c.clave] ?? ''}
              onChangeText={(t) => setValores((v) => ({ ...v, [c.clave]: t }))}
            />
          ))}
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={cuerpo ? 'Volver a armar el texto' : 'Armar el texto'} chico onPress={armar} />
          </View>
          {cuerpo ? <TextoSuave chico>Volver a armar reemplaza los cambios que hiciste en el texto.</TextoSuave> : null}
        </Seccion>
      )}

      {cuerpo ? (
        <Seccion titulo={presentado ? 'Texto presentado' : '2. Texto'}>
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
