// «Marcar como presentado» en un escrito: fecha, expediente, constancia y qué
// queda cumplido. Una vez presentado, muestra la fecha y cómo volver atrás.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { datosParaPresentar, presentarEscrito, quitarPresentacion, type ArchivoAdjunto, type DatosParaPresentar, type OrigenEscrito } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { propuestosParaCerrar } from '@/lib/presentar';
import type { Presentacion } from '@/lib/tipos';

import { Icono } from '@/components/Icono';
import { comoAdjunto, SelectorImpulso } from './Movimientos';
import { BotonSuave } from './secciones';
import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Casilla, Rotulo, Selector, TextoSuave } from './ui';

const SIN_EXPEDIENTE = 'sin-expediente';

export function Presentar({
  origen,
  escrito,
  clienteId,
  casoId,
  consultaId = null,
  expedienteId = null,
  paso = null,
  faltan,
  boton = 'Marcar como presentado',
  variante = 'secundario',
  antes,
  onCambio,
}: {
  origen: OrigenEscrito;
  escrito: { id: string } & Presentacion;
  clienteId: string;
  /** Null si el problema todavía no tiene caso. */
  casoId: string | null;
  consultaId?: string | null;
  /** El expediente desde el que se armó, si se armó desde uno. */
  expedienteId?: string | null;
  /** El paso de la estrategia que cumple. */
  paso?: string | null;
  /** Cuántas marcas «[completar: …]» quedan en el texto. */
  faltan: number;
  boton?: string;
  variante?: 'secundario' | 'exito';
  /** Guarda lo que falte del texto antes de marcarlo. */
  antes: () => Promise<void>;
  onCambio: () => Promise<void>;
}) {
  const [datos, setDatos] = useState<DatosParaPresentar | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function abrir() {
    setAbriendo(true);
    setError(null);
    try {
      setDatos(await datosParaPresentar(casoId!));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAbriendo(false);
    }
  }

  // Sin la migración la columna no viene.
  if (escrito.presentado_el === undefined) return null;
  if (escrito.presentado_el) {
    return (
      <View style={{ gap: 6, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.ok }}><Icono nombre="bien" tam={18} tinta={color.okFuerte} /> Presentado el {formatoCorto(escrito.presentado_el)}</Text>
        <TextoSuave chico>
          {escrito.presentado_en ? 'Está en Actuaciones como «Escrito propio». ' : ''}
          El texto queda como lo presentaste. Si quitás la marca, {escrito.presentado_en ? 'se borra ese movimiento con su constancia y ' : ''}
          podés volver a editarlo; lo que quedó cumplido se cambia en «Tareas y plazos».
        </TextoSuave>
        {casoId ? <BotonSuave texto="Avisarle al cliente" onPress={() => router.push({ pathname: '/avisar', params: { caso: casoId } })} /> : null}
        {error ? <Aviso texto={error} /> : null}
        <BotonBorrar
          titulo="Quitar la marca"
          onConfirmar={async () => {
            setError(null);
            try {
              await quitarPresentacion(origen, escrito.id, escrito.presentado_en);
              await onCambio();
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    );
  }
  if (!casoId) return <TextoSuave chico>Para marcarlo como presentado, primero abrí el caso desde el análisis.</TextoSuave>;
  if (!datos) {
    return (
      <View style={{ gap: 6, alignItems: 'flex-start' }}>
        <Boton titulo={boton} variante={variante} chico cargando={abriendo} onPress={abrir} />
        {error ? <Aviso texto={error} /> : null}
      </View>
    );
  }
  return (
    <Formulario
      datos={datos}
      expedienteId={expedienteId}
      propuestos={propuestosParaCerrar(paso, datos)}
      conDocumentos={!!consultaId}
      faltan={faltan}
      onNuevoExpediente={() => {
        // Al volver se abre de nuevo, ya con el expediente cargado.
        setDatos(null);
        router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/nuevo', params: { clienteId, casoId } });
      }}
      onCancelar={() => setDatos(null)}
      onConfirmar={async (p) => {
        await antes();
        await presentarEscrito({ origen, escritoId: escrito.id, consultaId, ...p });
        await onCambio();
        setDatos(null);
      }}
    />
  );
}

type DatosDelFormulario = Omit<Parameters<typeof presentarEscrito>[0], 'origen' | 'escritoId' | 'consultaId'>;

function Formulario({
  datos,
  expedienteId,
  propuestos,
  conDocumentos,
  faltan,
  onNuevoExpediente,
  onCancelar,
  onConfirmar,
}: {
  datos: DatosParaPresentar;
  expedienteId: string | null;
  propuestos: string[];
  /** Sin expediente, si hay dónde guardar la constancia. */
  conDocumentos: boolean;
  faltan: number;
  onNuevoExpediente: () => void;
  onCancelar: () => void;
  onConfirmar: (p: DatosDelFormulario) => Promise<void>;
}) {
  const { sesion } = useAuth();
  const { expedientes, vencimientos, tareas } = datos;
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  // Con varios expedientes se pregunta: no se supone en cuál se presentó.
  const [elegido, setElegido] = useState<string | null>(
    expedienteId ?? (expedientes.length === 0 ? SIN_EXPEDIENTE : expedientes.length === 1 ? expedientes[0].id : null),
  );
  const [impulsa, setImpulsa] = useState<boolean | null>(null);
  const [constancia, setConstancia] = useState<ArchivoAdjunto | null>(null);
  const [cerrar, setCerrar] = useState<string[]>(propuestos);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exp = expedientes.find((e) => e.id === elegido) ?? null;
  const pendientes = [
    ...vencimientos.map((v) => ({ id: v.id, texto: `${v.titulo} · vence el ${formatoCorto(v.fecha)}` })),
    ...tareas.map((t) => ({ id: t.id, texto: t.titulo })),
  ];

  async function confirmar() {
    const iso = leerFecha(fecha);
    if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
    if (iso > hoyISO()) return setError('La fecha de presentación no puede ser posterior a hoy.');
    if (!elegido) return setError('Elegí en qué expediente lo presentaste.');
    if (!sesion) return setError('La sesión venció. Volvé a ingresar.');
    setError(null);
    setGuardando(true);
    try {
      await onConfirmar({
        userId: sesion.user.id,
        fecha: iso,
        expedienteId: exp?.id ?? null,
        impulsa: exp?.tipo === 'judicial' ? impulsa : null,
        constancia: exp || conDocumentos ? constancia : null,
        vencimientos: vencimientos.filter((v) => cerrar.includes(v.id)).map((v) => v.id),
        tareas: tareas.filter((t) => cerrar.includes(t.id)).map((t) => t.id),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
      <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
        Marcar como presentado
      </Text>
      {faltan > 0 ? (
        <Aviso texto={faltan === 1 ? 'Queda 1 dato por completar en el texto.' : `Quedan ${faltan} datos por completar en el texto.`} />
      ) : null}
      <Campo
        etiqueta="Fecha de presentación"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      {expedientes.length > 0 ? (
        <Selector
          etiqueta="¿En qué expediente?"
          opciones={[
            ...expedientes.map((e) => ({ valor: e.id, etiqueta: e.numero ? `${e.numero} · ${e.caratula}` : e.caratula })),
            { valor: SIN_EXPEDIENTE, etiqueta: 'En otro que no está cargado' },
          ]}
          valor={elegido}
          onCambio={(v) => v && setElegido(v)}
        />
      ) : null}
      {elegido === SIN_EXPEDIENTE ? (
        <View style={{ gap: 4 }}>
          <TextoSuave chico>
            {expedientes.length === 0 ? 'El caso no tiene expediente cargado. ' : ''}Podés marcarlo igual, o cargar antes el expediente para que quede entre sus movimientos.
          </TextoSuave>
          <BotonSuave texto="+ Agregar expediente" onPress={onNuevoExpediente} />
        </View>
      ) : null}
      {exp?.tipo === 'judicial' ? <SelectorImpulso valor={impulsa} onCambio={setImpulsa} /> : null}
      {exp || conDocumentos ? (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <Rotulo>Constancia o escrito firmado (opcional)</Rotulo>
          <Boton
            titulo={constancia ? 'Cambiar archivo' : 'Adjuntar PDF o foto'}
            variante="secundario"
            chico
            onPress={async () => {
              const r = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'image/jpeg', 'image/png'],
                copyToCacheDirectory: true,
                multiple: false,
              });
              if (!r.canceled && r.assets[0]) setConstancia(comoAdjunto(r.assets[0]));
            }}
          />
          {constancia ? <TextoSuave chico>{constancia.name}</TextoSuave> : null}
        </View>
      ) : null}
      {pendientes.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Rotulo>¿Qué queda cumplido?</Rotulo>
          {pendientes.map((x) => (
            <Casilla
              key={x.id}
              texto={x.texto}
              marcada={cerrar.includes(x.id)}
              onCambio={(v) => setCerrar(v ? [...cerrar, x.id] : cerrar.filter((y) => y !== x.id))}
            />
          ))}
        </View>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Boton titulo="Confirmar presentación" chico cargando={guardando} onPress={confirmar} />
        <Boton titulo="Cancelar" variante="suave" chico deshabilitado={guardando} onPress={onCancelar} />
      </View>
    </View>
  );
}
