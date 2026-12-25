import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Selector, Tarjeta, TextoSuave } from '@/components/ui';
import {
  expedienteDeLectura,
  leerCaratula,
  mismoNombre,
  mismoNumero,
  movimientoDeCedula,
  tipoDeCliente,
  tituloDeCaso,
} from '@/lib/cedula/expediente';
import type { LecturaCedula } from '@/lib/cedula/lectura';
import { cargarCedula, expedientesYCasos, type VencimientoCalculado } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import type { TipoExpediente } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

const NUEVO = 'nuevo';
const OTRO = 'otro';
const ABIERTO = 'abierto';

/**
 * Lo que se leyó de la cédula queda cargado de una vez: el expediente (el que ya
 * está con ese número, o uno nuevo), la notificación y su vencimiento.
 */
export function GuardarCedula({
  lectura,
  fecha,
  vencimiento,
  falta,
  casoFijo,
  expedienteFijo,
  alSoloVencimiento,
}: {
  lectura: LecturaCedula;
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
  const [caratula, setCaratula] = useState(leido.caratula);
  const [numero, setNumero] = useState(leido.numero);
  const [organismo, setOrganismo] = useState(leido.organismo);
  const [tipoElegido, setTipo] = useState<TipoExpediente | null>(null);
  const [quienElegido, setQuien] = useState<string | null>(null);
  const [nombreOtro, setNombreOtro] = useState('');
  const [casoElegido, setCaso] = useState<string | null>(null);
  const [tituloCaso, setTituloCaso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<(Awaited<ReturnType<typeof cargarCedula>> & { texto: string }) | null>(null);

  if (!datos) return <Tarjeta>{errorCarga ? <Aviso texto={errorCarga} /> : <Cargando />}</Tarjeta>;

  const { clientes } = datos;
  const casos = datos.casos.filter((c) => c.etapa !== 'cerrado');
  const expedientes = datos.expedientes.filter((e) => !casoFijo || e.caso_id === casoFijo);
  const hallados = expedienteFijo
    ? expedientes.filter((e) => e.id === expedienteFijo)
    : expedientes.filter((e) => mismoNumero(leido.numero, e.numero));
  // Con más de uno del mismo número (juzgados distintos), elige el abogado.
  const destino = destinoElegido ?? (hallados.length === 0 ? NUEVO : hallados.length === 1 ? hallados[0].id : null);
  const esNuevo = destino === NUEVO;
  const tipo = tipoElegido ?? leido.tipo;
  const distinto =
    expedienteFijo && leido.numero && hallados[0]?.numero && !mismoNumero(leido.numero, hallados[0].numero)
      ? `La cédula dice «${leido.numero}» y este expediente tiene cargado «${hallados[0].numero}». Fijate que sea el mismo.`
      : null;

  const { partes } = leerCaratula(caratula);
  const clienteDe = (nombre: string) => clientes.find((c) => mismoNombre(c.nombre, nombre)) ?? null;
  // Si una sola de las partes ya es cliente, es a quien representa.
  const conocidas = partes.filter((p) => clienteDe(p.nombre));
  const quien = quienElegido ?? (conocidas.length === 1 ? conocidas[0].nombre : null);
  const parte = partes.find((p) => p.nombre === quien) ?? null;
  const nombreCliente = quien === OTRO ? nombreOtro.trim() : (parte?.nombre ?? '');
  const cliente = nombreCliente ? clienteDe(nombreCliente) : null;
  const casosDelCliente = cliente ? casos.filter((c) => c.cliente_id === cliente.id) : [];
  const listaCasos = quien === ABIERTO ? casos : casosDelCliente;
  const casoValido = casoElegido === NUEVO || listaCasos.some((c) => c.id === casoElegido) ? casoElegido : null;
  const casoId = casoFijo ?? (quien === ABIERTO || listaCasos.length > 0 ? casoValido : nombreCliente ? NUEVO : null);
  const casoNuevo = casoId === NUEVO;
  const titulo = tituloCaso ?? tituloDeCaso(caratula);

  function rolDelCliente() {
    if (parte) return parte.rol;
    const c = datos!.casos.find((x) => x.id === casoId);
    const nombre = clientes.find((x) => x.id === c?.cliente_id)?.nombre;
    return (nombre && partes.find((p) => mismoNombre(p.nombre, nombre))?.rol) || null;
  }

  const pendiente = !destino
    ? 'Elegí en qué expediente va.'
    : esNuevo && !caratula.trim()
      ? 'Falta la carátula.'
      : esNuevo && !casoId
        ? 'Falta decir a quién representás o en qué caso va.'
        : esNuevo && casoNuevo && !titulo.trim()
          ? 'Falta el título del caso.'
          : !fecha
            ? 'Falta la fecha de notificación.'
            : falta;

  async function guardar() {
    if (!fecha || !destino) return;
    setGuardando(true);
    setError(null);
    try {
      const guardado = await cargarCedula({
        fecha,
        ...movimientoDeCedula(lectura),
        vencimiento,
        destino: esNuevo
          ? {
              expediente: {
                caratula: caratula.trim(),
                numero: numero.trim() || null,
                organismo: organismo.trim() || null,
                tipo,
                rol_cliente: rolDelCliente(),
              },
              caso: casoNuevo
                ? {
                    titulo: titulo.trim(),
                    contraparte: (parte?.rol && partes.find((p) => p !== parte)?.nombre) || null,
                    cliente: cliente ? cliente.id : { nombre: nombreCliente, tipo: tipoDeCliente(nombreCliente) },
                  }
                : casoId!,
            }
          : destino,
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

      {esNuevo ? (
        <>
          <Campo etiqueta="Carátula" value={caratula} onChangeText={setCaratula} multiline />
          <Campo etiqueta="Número de expediente" value={numero} onChangeText={setNumero} />
          <Campo etiqueta="Tribunal u organismo" value={organismo} onChangeText={setOrganismo} />
          <Selector
            etiqueta="Tipo de expediente"
            opciones={[
              { valor: 'judicial', etiqueta: 'Judicial' },
              { valor: 'administrativo', etiqueta: 'Administrativo' },
            ]}
            valor={tipo}
            onCambio={setTipo}
          />
          {casoFijo ? null : (
            <>
              <Selector
                etiqueta="¿A quién representás?"
                opciones={[
                  ...partes.map((p) => ({
                    valor: p.nombre,
                    etiqueta: clienteDe(p.nombre) ? `${p.nombre} (ya es cliente)` : p.nombre,
                  })),
                  { valor: OTRO, etiqueta: 'Otro cliente' },
                  ...(casos.length > 0 ? [{ valor: ABIERTO, etiqueta: 'Elegir un caso abierto' }] : []),
                ]}
                valor={quien}
                onCambio={setQuien}
              />
              {quien === OTRO ? (
                <Campo
                  etiqueta="Nombre del cliente"
                  value={nombreOtro}
                  onChangeText={setNombreOtro}
                  ayuda={cliente ? `Ya está cargado como «${cliente.nombre}».` : undefined}
                />
              ) : null}
              {listaCasos.length > 0 ? (
                <Selector
                  etiqueta="¿En qué caso va?"
                  opciones={[
                    ...listaCasos.map((c) => ({
                      valor: c.id,
                      etiqueta:
                        quien === ABIERTO
                          ? `${clientes.find((x) => x.id === c.cliente_id)?.nombre ?? 'Cliente'} · ${c.titulo}`
                          : c.titulo,
                    })),
                    ...(quien === ABIERTO ? [] : [{ valor: NUEVO, etiqueta: 'Caso nuevo' }]),
                  ]}
                  valor={casoValido}
                  onCambio={setCaso}
                />
              ) : null}
              {casoNuevo ? <Campo etiqueta="Título del caso" value={titulo} onChangeText={setTituloCaso} /> : null}
            </>
          )}
        </>
      ) : null}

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
