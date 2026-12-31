import { useState } from 'react';

import { Campo, Selector } from '@/components/ui';
import { leerCaratula, mismoNombre, tipoDeCliente, tituloDeCaso } from '@/lib/cedula/expediente';
import type { DestinoDeCedula, expedientesYCasos } from '@/lib/datos';
import type { Jurisdiccion } from '@/lib/portales/portales';
import type { TipoExpediente } from '@/lib/tipos';

const NUEVO = 'nuevo';
const OTRO = 'otro';
const ABIERTO = 'abierto';

export type CargadoEnLaApp = Awaited<ReturnType<typeof expedientesYCasos>>;

/**
 * Datos de un expediente que se crea junto con la cédula, con su caso y su
 * cliente. Propone lo que sale de la carátula y de lo que ya está cargado.
 */
export function useExpedienteNuevo(
  datos: CargadoEnLaApp | null,
  {
    inicial,
    casoFijo,
    sinTipo,
    jurisdiccion,
  }: {
    inicial: { caratula: string; numero: string; organismo: string; tipo: TipoExpediente; /** A quién va dirigida la cédula. */ destinatario?: string };
    casoFijo?: string;
    /** El tipo ya lo eligió la pantalla que lo usa. */
    sinTipo?: boolean;
    jurisdiccion: Jurisdiccion;
  },
) {
  const [caratula, setCaratula] = useState(inicial.caratula);
  const [numero, setNumero] = useState(inicial.numero);
  const [organismo, setOrganismo] = useState(inicial.organismo);
  const [tipoElegido, setTipo] = useState<TipoExpediente | null>(null);
  const [quienElegido, setQuien] = useState<string | null>(null);
  const [nombreOtro, setNombreOtro] = useState('');
  const [casoElegido, setCaso] = useState<string | null>(null);
  const [tituloCaso, setTituloCaso] = useState<string | null>(null);

  const clientes = datos?.clientes ?? [];
  const casos = (datos?.casos ?? []).filter((c) => c.etapa !== 'cerrado');
  const tipo = tipoElegido ?? inicial.tipo;
  const { partes } = leerCaratula(caratula);
  const clienteDe = (nombre: string) => clientes.find((c) => mismoNombre(c.nombre, nombre)) ?? null;
  // Si una sola de las partes ya es cliente, es a quien representa. Si no, a quien le llegó la cédula.
  const conocidas = partes.filter((p) => clienteDe(p.nombre));
  const notificadas = partes.filter((p) => inicial.destinatario && mismoNombre(p.nombre, inicial.destinatario));
  const quien = quienElegido ?? (conocidas.length === 1 ? conocidas[0].nombre : notificadas.length === 1 && !conocidas.length ? notificadas[0].nombre : null);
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
    const c = datos?.casos.find((x) => x.id === casoId);
    const nombre = clientes.find((x) => x.id === c?.cliente_id)?.nombre;
    return (nombre && partes.find((p) => mismoNombre(p.nombre, nombre))?.rol) || null;
  }

  const falta = !caratula.trim()
    ? 'Falta la carátula.'
    : !casoId
      ? 'Falta decir a quién representás o en qué caso va.'
      : casoNuevo && !titulo.trim()
        ? 'Falta el título del caso.'
        : null;

  const destino = (): DestinoDeCedula => ({
    expediente: {
      caratula: caratula.trim(),
      numero: numero.trim() || null,
      organismo: organismo.trim() || null,
      tipo,
      rol_cliente: rolDelCliente(),
      jurisdiccion,
    },
    caso: casoNuevo
      ? {
          titulo: titulo.trim(),
          contraparte: (parte?.rol && partes.find((p) => p !== parte)?.nombre) || null,
          cliente: cliente ? cliente.id : { nombre: nombreCliente, tipo: tipoDeCliente(nombreCliente) },
        }
      : casoId!,
  });

  const campos = (
    <>
      <Campo etiqueta="Carátula" value={caratula} onChangeText={setCaratula} multiline />
      <Campo etiqueta="Número de expediente" value={numero} onChangeText={setNumero} />
      <Campo etiqueta="Tribunal u organismo" value={organismo} onChangeText={setOrganismo} />
      {sinTipo ? null : (
        <Selector
          etiqueta="Tipo de expediente"
          opciones={[
            { valor: 'judicial', etiqueta: 'Judicial' },
            { valor: 'administrativo', etiqueta: 'Administrativo' },
          ]}
          valor={tipo}
          onCambio={setTipo}
        />
      )}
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
                    quien === ABIERTO ? `${clientes.find((x) => x.id === c.cliente_id)?.nombre ?? 'Cliente'} · ${c.titulo}` : c.titulo,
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
  );

  return { campos, falta, destino, caratula, rol: rolDelCliente() };
}
