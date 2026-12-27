import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useExpedienteNuevo } from '@/components/ExpedienteNuevo';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando, Selector, Tarjeta, TextoSuave } from '@/components/ui';
import { expedienteDeLectura, mismoNumero, movimientoDeCedula } from '@/lib/cedula/expediente';
import type { LecturaCedula } from '@/lib/cedula/lectura';
import { cargarCedula, expedientesYCasos, type VencimientoCalculado } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_JURISDICCION, type Jurisdiccion } from '@/lib/portales/portales';
import { useCarga } from '@/lib/useCarga';

const NUEVO = 'nuevo';

/**
 * Lo que se leyó de la cédula queda cargado de una vez: el expediente (el que ya
 * está con ese número, o uno nuevo), la notificación y su vencimiento.
 */
export function GuardarCedula({
  lectura,
  jurisdiccion,
  fecha,
  vencimiento,
  falta,
  casoFijo,
  expedienteFijo,
  alSoloVencimiento,
}: {
  lectura: LecturaCedula;
  /** Con qué reglas se calculó el vencimiento. */
  jurisdiccion: Jurisdiccion;
  /** Fecha de notificación confirmada en pantalla (ISO). */
  fecha: string | null;
  /** Nulo si no se eligió un plazo. */
  vencimiento: VencimientoCalculado | null;
  /** Lo que falta completar del plazo antes de guardar. */
  falta: string | null;
  casoFijo?: string;
  expedienteFijo?: string;
  alSoloVencimiento: () => void;
}) {
  const { datos, error: errorCarga } = useCarga(expedientesYCasos);
  const leido = expedienteDeLectura(lectura);
  const [destinoElegido, setDestino] = useState<string | null>(null);
  const nuevo = useExpedienteNuevo(datos, { inicial: leido, casoFijo });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<(Awaited<ReturnType<typeof cargarCedula>> & { texto: string }) | null>(null);

  if (!datos) return <Tarjeta>{errorCarga ? <Aviso texto={errorCarga} /> : <Cargando />}</Tarjeta>;

  const expedientes = datos.expedientes.filter((e) => !casoFijo || e.caso_id === casoFijo);
  const hallados = expedienteFijo
    ? expedientes.filter((e) => e.id === expedienteFijo)
    : expedientes.filter((e) => mismoNumero(leido.numero, e.numero));
  // Con más de uno del mismo número (juzgados distintos), elige el abogado.
  const destino = destinoElegido ?? (hallados.length === 0 ? NUEVO : hallados.length === 1 ? hallados[0].id : null);
  const esNuevo = destino === NUEVO;
  const distinto =
    expedienteFijo && leido.numero && hallados[0]?.numero && !mismoNumero(leido.numero, hallados[0].numero)
      ? `La cédula dice «${leido.numero}» y este expediente tiene cargado «${hallados[0].numero}». Fijate que sea el mismo.`
      : null;

  // El vencimiento tiene que haberse calculado con las reglas de la jurisdicción del expediente. Los nuevos nacen en Tierra del Fuego.
  const delDestino = esNuevo ? 'tdf' : (hallados.find((e) => e.id === destino)?.jurisdiccion ?? jurisdiccion);
  const deOtra = !!vencimiento && delDestino !== jurisdiccion;
  const pendiente = !destino
    ? 'Elegí en qué expediente va.'
    : deOtra
    ? `El plazo está calculado para ${NOMBRE_JURISDICCION[jurisdiccion]} y el expediente ${esNuevo ? 'nuevo se crea en' : 'es de'} ${NOMBRE_JURISDICCION[delDestino]}. Cambiá la jurisdicción del cálculo o dejá el plazo sin elegir.`
    : ((esNuevo && nuevo.falta) || (!fecha ? 'Falta la fecha de notificación.' : falta));

  async function guardar() {
    if (!fecha || !destino) return;
    setGuardando(true);
    setError(null);
    try {
      const guardado = await cargarCedula({
        fecha,
        ...movimientoDeCedula(lectura),
        vencimiento,
        destino: esNuevo ? nuevo.destino() : destino,
      });
      // El texto queda fijo: si después cambia el plazo en pantalla, lo guardado no cambia.
      setHecho({
        ...guardado,
        texto: `${esNuevo ? 'Expediente creado, con' : 'Quedó anotada'} la cédula del ${formatoCorto(fecha)}${
          vencimiento ? ` y el vencimiento del ${formatoCorto(vencimiento.fecha)}` : ''
        }.`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  if (hecho) {
    return (
      <Tarjeta style={{ gap: 10 }}>
        <Aviso tono="primario" texto={hecho.texto} />
        <Boton
          titulo="Ir al expediente"
          onPress={() =>
            router.push({
              pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
              params: { clienteId: hecho.cliente_id, casoId: hecho.caso_id, id: hecho.expediente_id },
            })
          }
        />
      </Tarjeta>
    );
  }

  const nombreExpediente = (e: (typeof hallados)[number]) =>
    [e.caratula, e.numero, e.estado === 'archivado' ? 'archivado' : null].filter(Boolean).join(' · ');

  return (
    <Tarjeta style={{ gap: 14 }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Guardar la cédula</Text>

      {hallados.length > 0 ? (
        <Selector
          etiqueta={expedienteFijo ? 'Expediente' : 'Ya tenés cargado ese número'}
          opciones={[
            ...hallados.map((e) => ({ valor: e.id, etiqueta: nombreExpediente(e) })),
            { valor: NUEVO, etiqueta: 'Crear uno nuevo' },
          ]}
          valor={destino}
          onCambio={setDestino}
        />
      ) : (
        <TextoSuave>
          {leido.numero
            ? `No tenés cargado el expediente ${leido.numero}. Lo creamos con lo que se leyó: revisalo.`
            : 'No se leyó el número. Creamos el expediente con el resto: revisalo.'}
        </TextoSuave>
      )}
      {distinto && !esNuevo ? <Aviso texto={distinto} /> : null}

      {esNuevo ? nuevo.campos : null}

      {vencimiento || falta ? null : (
        <TextoSuave chico>No elegiste un plazo: se anota la cédula en el expediente, sin vencimiento.</TextoSuave>
      )}
      {pendiente ? <TextoSuave chico>{pendiente}</TextoSuave> : null}
      {error ? <Aviso texto={error} /> : null}
      <Boton
        titulo={
          esNuevo
            ? vencimiento
              ? 'Crear expediente y agendar'
              : 'Crear expediente'
            : vencimiento
              ? 'Anotar y agendar'
              : 'Anotar la cédula'
        }
        cargando={guardando}
        deshabilitado={!!pendiente}
        onPress={guardar}
      />
      {vencimiento ? (
        <Boton titulo="Agendar solo el vencimiento, sin expediente" variante="secundario" chico onPress={alSoloVencimiento} />
      ) : null}
    </Tarjeta>
  );
}
