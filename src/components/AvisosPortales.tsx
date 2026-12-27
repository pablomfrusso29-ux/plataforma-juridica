// Avisos por correo del PJN y de la MEV que el abogado reenvía a su dirección de
// la app. La app dice qué expedientes nombran; el abogado anota el movimiento.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  agregarMovimiento,
  DOMINIO_AVISOS,
  expedientesYCasos,
  miDireccionDeAvisos,
  misAvisosPortal,
  nuevaDireccionDeAvisos,
  resolverAviso,
} from '@/lib/datos';
import { fechaDeInstante, formatoCorto } from '@/lib/fechas';
import { codigoDeGmail, expedientesNombrados, type AvisoPortal } from '@/lib/portales/avisos';
import { useCarga } from '@/lib/useCarga';

import { CamposMovimiento } from './Movimientos';
import { Seccion } from './secciones';
import { color } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Fila, Lista, Pantalla, Selector, Tarjeta, TextoSuave } from './ui';

const abrir = () => router.push('/avisos-portales');
const ORIGEN = { nacion: 'PJN', pba: 'MEV', verificacion: 'Gmail' } as const;

/** En «Hoy»: solo si hay avisos sin resolver. */
export function AvisosPortalesDeHoy() {
  return DOMINIO_AVISOS ? <Pendientes /> : null;
}

function Pendientes() {
  const { datos, error } = useCarga(misAvisosPortal);
  if (error) return <Aviso texto={`No se pudieron cargar los avisos de los portales: ${error}`} />;
  if (!datos || datos.length === 0) return null;
  return (
    <Lista titulo={`Avisos de los portales (${datos.length})`}>
      {datos.slice(0, 3).map((a) => (
        <Fila key={a.id} onPress={abrir}>
          <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{a.asunto}</Text>
          <TextoSuave chico>{`${ORIGEN[a.portal]} · ${formatoCorto(fechaDeInstante(a.recibido_el))}`}</TextoSuave>
        </Fila>
      ))}
      <Fila>
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Revisar los avisos" variante="secundario" chico onPress={abrir} />
        </View>
      </Fila>
    </Lista>
  );
}

export function AvisosPortales() {
  const { datos, error, recargar } = useCarga(async () => {
    const [avisos, direccion, cargado] = await Promise.all([misAvisosPortal(), miDireccionDeAvisos(), expedientesYCasos()]);
    return { avisos, direccion, expedientes: cargado.expedientes.filter((e) => e.tipo === 'judicial') };
  });

  return (
    <Pantalla titulo="Avisos de los portales" detalle={<TextoSuave>Los avisos por correo del PJN y de la MEV, en tus expedientes.</TextoSuave>}>
      {error ? <Aviso texto={error} /> : null}
      {!datos && !error ? <Cargando /> : null}
      {datos ? (
        <>
          {datos.direccion && datos.avisos.length === 0 ? (
            <Tarjeta>
              <TextoSuave>No hay avisos sin resolver.</TextoSuave>
            </Tarjeta>
          ) : null}
          {datos.avisos.map((a) =>
            a.portal === 'verificacion' ? (
              <Verificacion key={a.id} a={a} alResolver={recargar} />
            ) : (
              <UnAviso key={a.id} a={a} expedientes={datos.expedientes} alResolver={recargar} />
            ),
          )}
          <Direccion direccion={datos.direccion} alCambiar={recargar} />
          <TextoSuave chico>
            Un aviso no es una notificación, puede no llegar y su remitente se puede falsificar. Controlá siempre el expediente en el portal.
          </TextoSuave>
        </>
      ) : null}
    </Pantalla>
  );
}

type ExpedienteCargado = Awaited<ReturnType<typeof expedientesYCasos>>['expedientes'][number];

function UnAviso({ a, expedientes, alResolver }: { a: AvisoPortal; expedientes: ExpedienteCargado[]; alResolver: () => Promise<unknown> }) {
  const nombrados = expedientesNombrados(a, expedientes);
  const [elegido, setElegido] = useState<string | null>(nombrados.length === 1 ? nombrados[0].id : null);
  const [busqueda, setBusqueda] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [anotados, setAnotados] = useState<string[]>([]);
  const [completo, setCompleto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const termino = busqueda.trim().toLowerCase();
  const encontrados = termino
    ? expedientes.filter((e) => e.jurisdiccion === a.portal && `${e.caratula} ${e.numero ?? ''}`.toLowerCase().includes(termino)).slice(0, 5)
    : [];
  const porElegir = [...nombrados, ...encontrados.filter((e) => !nombrados.includes(e))].filter((e) => !anotados.includes(e.id));
  const expediente = expedientes.find((e) => e.id === elegido) ?? null;

  async function resolver() {
    setError(null);
    try {
      await resolverAviso(a.id);
      await alResolver();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Tarjeta style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{a.asunto}</Text>
        <TextoSuave chico>{`${ORIGEN[a.portal]} · recibido el ${formatoCorto(fechaDeInstante(a.recibido_el))}`}</TextoSuave>
      </View>
      <Text selectable numberOfLines={completo ? undefined : 6} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
        {a.texto || 'El correo no trae texto.'}
      </Text>
      {a.texto.length > 300 || a.texto.split('\n').length > 6 ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={completo ? 'Ver menos' : 'Ver el aviso completo'} variante="texto" chico onPress={() => setCompleto(!completo)} />
        </View>
      ) : null}

      {anotados.length > 0 ? (
        <Aviso tono="primario" texto={`Quedó anotado en ${anotados.length === 1 ? 'un expediente' : `${anotados.length} expedientes`}.`} />
      ) : null}
      {porElegir.length > 0 ? (
        <Selector
          etiqueta={nombrados.length > 0 ? 'El aviso nombra' : '¿En qué expediente va?'}
          opciones={porElegir.map((e) => ({ valor: e.id, etiqueta: [e.numero, e.caratula].filter(Boolean).join(' · ') }))}
          valor={elegido}
          onCambio={setElegido}
        />
      ) : nombrados.length === 0 && !termino ? (
        <TextoSuave>No nombra ningún expediente que tengas cargado con ese número en esta jurisdicción.</TextoSuave>
      ) : null}
      {buscando ? (
        <Campo etiqueta="Buscar por número o carátula" value={busqueda} onChangeText={setBusqueda} />
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Buscar otro expediente" variante="texto" chico onPress={() => setBuscando(true)} />
        </View>
      )}

      {expediente ? (
        <CamposMovimiento
          key={expediente.id}
          judicial
          // La fecha queda vacía: la del correo no es la de la actuación.
          inicial={{ tipo: 'otro', titulo: a.asunto, fecha: null, descripcion: '' }}
          textoGuardar="Anotar el movimiento"
          onCancelar={() => setElegido(null)}
          onGuardar={async (m) => {
            await agregarMovimiento({ expediente_id: expediente.id, ...m });
            setAnotados((x) => [...x, expediente.id]);
            setElegido(null);
          }}
        />
      ) : null}

      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row' }}>
        {anotados.length > 0 ? (
          <Boton titulo="Listo, sacar el aviso" chico onPress={resolver} />
        ) : (
          <BotonBorrar titulo="Descartar el aviso" onConfirmar={resolver} />
        )}
      </View>
    </Tarjeta>
  );
}

function Verificacion({ a, alResolver }: { a: AvisoPortal; alResolver: () => Promise<unknown> }) {
  const codigo = codigoDeGmail(a);
  const [error, setError] = useState<string | null>(null);
  return (
    <Tarjeta style={{ gap: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>Código para autorizar el reenvío en Gmail</Text>
      <Text selectable style={{ fontSize: codigo ? 24 : 14, fontWeight: codigo ? '700' : '400', color: color.texto }}>{codigo ?? a.texto}</Text>
      <TextoSuave chico>Si no pediste reenviar tu correo, no lo uses.</TextoSuave>
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Ya lo usé"
          variante="secundario"
          chico
          onPress={async () => {
            try {
              await resolverAviso(a.id);
              await alResolver();
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    </Tarjeta>
  );
}

const PASOS = [
  'En el PJN, marcá como favoritas las causas que querés seguir. Manda un correo cuando tienen movimientos.',
  'En la MEV, poné las causas en un set de búsqueda y activá «¿Quiere recibir avisos por email?». Las de Familia no avisan.',
  'En tu correo, creá un filtro que reenvíe a la dirección de arriba solo lo que llega del PJN (pjn.gov.ar) y de la MEV (mev@scba.gov.ar).',
  'Si usás Gmail, primero te pide un código: va a aparecer en esta pantalla.',
];

function Direccion({ direccion, alCambiar }: { direccion: string | null; alCambiar: () => Promise<unknown> }) {
  const [copiada, setCopiada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cambiar() {
    setOcupado(true);
    setError(null);
    try {
      await nuevaDireccionDeAvisos();
      setCopiada(false);
      await alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Seccion titulo="Tu dirección para reenviar los avisos">
      {error ? <Aviso texto={error} /> : null}
      {direccion ? (
        <>
          <Text selectable style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>{direccion}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Boton
              titulo={copiada ? 'Copiada' : 'Copiar'}
              chico
              onPress={() => {
                Clipboard.setStringAsync(direccion)
                  .then(() => setCopiada(true))
                  .catch(() => setError('No se pudo copiar. Seleccioná la dirección a mano.'));
              }}
            />
            <BotonBorrar titulo="Cambiar la dirección" onConfirmar={cambiar} />
          </View>
          {PASOS.map((p, i) => (
            <Text key={p} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{`${i + 1}. ${p}`}</Text>
          ))}
          <TextoSuave chico>Es solo tuya: no la compartas. Lo que llega de otro remitente se descarta sin guardarlo.</TextoSuave>
        </>
      ) : (
        <>
          <TextoSuave>La app no te pide la clave de los portales: vos le reenviás los avisos que ya recibís por correo.</TextoSuave>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Crear mi dirección" chico cargando={ocupado} onPress={cambiar} />
          </View>
        </>
      )}
    </Seccion>
  );
}
