import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { OrigenDelPlazo } from '@/components/OrigenDelPlazo';
import { Renglon } from '@/components/Renglon';
import { SelectorDePlazo, usePlazo } from '@/components/SelectorDePlazo';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Columnas, Pantalla, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { agregarVencimiento, agregarVencimientoCalculado, expedientesYCasos } from '@/lib/datos';
import { formatoCorto, leerFecha, marcaDeEntrada } from '@/lib/fechas';
import { regimenesDe, tienePlazos } from '@/lib/plazos';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';
import { plazosComunes, regimenDelExpediente } from '@/lib/vencimientos';

const SIN_CASO = 'sin';
const A_LA_VISTA = 6;
type Cargado = Awaited<ReturnType<typeof expedientesYCasos>>;
type Destino = { id: string; caso_id: string; expediente: Cargado['expedientes'][number] | null; titulo: string; detalle: string };

/**
 * Agendar un plazo o una fecha. Se elige el caso y la app ya sabe con qué
 * reglas contar; solo sin caso cargado pregunta la provincia y el proceso.
 */
export function AgregarVencimiento({ caso, expediente, fecha }: { caso?: string; expediente?: string; /** El día tocado en el calendario. */ fecha?: string }) {
  const { datos, error } = useCarga(expedientesYCasos);
  const mia = useMiJurisdiccion();
  if (!datos) return <Pantalla titulo="Agregar vencimiento">{error ? <Aviso texto={error} /> : <Cargando />}</Pantalla>;
  return <Formulario datos={datos} mia={mia && tienePlazos(mia) ? mia : 'tdf'} casoInicial={caso} expedienteInicial={expediente} fecha={fecha} />;
}

function destinos(datos: Cargado, casoId?: string): Destino[] {
  const cliente = (id?: string) => datos.clientes.find((c) => c.id === id)?.nombre;
  const casos = datos.casos.filter((c) => (casoId ? c.id === casoId : c.etapa !== 'cerrado'));
  return casos.flatMap((c) => {
    const suyos = datos.expedientes.filter((e) => e.caso_id === c.id && e.estado === 'activo');
    return [
      ...suyos.map((e) => ({
        id: e.id,
        caso_id: c.id,
        expediente: e,
        titulo: e.caratula,
        detalle: [cliente(c.cliente_id), e.numero && `Exp. ${e.numero}`, NOMBRE_JURISDICCION[e.jurisdiccion]].filter(Boolean).join(' · '),
      })),
      // Desde el caso se puede agendar también lo que no es de un expediente (una carta documento, una mediación).
      ...(suyos.length === 0 || casoId ? [{ id: c.id, caso_id: c.id, expediente: null, titulo: c.titulo, detalle: [cliente(c.cliente_id), 'sin expediente'].filter(Boolean).join(' · ') }] : []),
    ];
  });
}

function Formulario({
  datos,
  mia,
  casoInicial,
  expedienteInicial,
  fecha,
}: {
  datos: Cargado;
  mia: Parameters<typeof regimenesDe>[0];
  casoInicial?: string;
  expedienteInicial?: string;
  fecha?: string;
}) {
  const lista = destinos(datos, casoInicial);
  const [elegido, setElegido] = useState<string | null>(expedienteInicial ?? (casoInicial && lista.length ? lista[0].id : null));
  const [busqueda, setBusqueda] = useState('');
  const [modo, setModo] = useState<'calcular' | 'mano'>(fecha ? 'mano' : 'calcular');
  const [regimenElegido, setRegimen] = useState<string | null>(null);
  const [cambiarReglas, setCambiarReglas] = useState(false);
  const [titulo, setTitulo] = useState<string | null>(null);
  const [dia, setDia] = useState(formatoCorto(fecha));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sinCaso = elegido === SIN_CASO;
  // El expediente puede estar archivado: igual se le agenda si se entró desde ahí.
  const destino = lista.find((d) => d.id === elegido) ?? null;
  const exp = destino?.expediente ?? null;
  const delExpediente = exp ? regimenDelExpediente(exp) : null;
  const sinReglas = !!exp && !delExpediente;
  const regimenId = regimenElegido ?? (delExpediente ?? regimenesDe(mia)[0]).id;
  const plazo = usePlazo(regimenId);
  const aMano = modo === 'mano' || sinReglas;
  const queVence = titulo ?? (aMano ? '' : plazo.titulo);
  const fechaAMano = leerFecha(dia);
  const listo = !!queVence.trim() && (aMano ? !!fechaAMano : !!plazo.calculado);
  // Sin expediente no se sabe con qué reglas: se muestran para elegir, con las del perfil puestas.
  const preguntarReglas = !delExpediente || cambiarReglas;

  function elegir(id: string | null) {
    setElegido(id);
    setRegimen(null);
    setCambiarReglas(false);
  }

  async function agendar(d: Destino) {
    setGuardando(true);
    setError(null);
    const comun = { caso_id: d.caso_id, expediente_id: d.expediente?.id ?? null, titulo: queVence.trim() };
    try {
      const cuando = aMano ? fechaAMano! : plazo.calculado!.fecha;
      if (aMano) await agregarVencimiento({ ...comun, fecha: cuando });
      else await agregarVencimientoCalculado({ ...comun, ...plazo.calculado! });
      router.navigate({ pathname: '/', params: { vista: 'calendario', dia: cuando, agendado: marcaDeEntrada() } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  const q = normalizar(busqueda);
  const hallados = lista.filter((d) => !q || normalizar(`${d.titulo} ${d.detalle}`).includes(q));
  const elegirCaso = (alElegir: (d: Destino) => void) => (
    <>
      {lista.length > A_LA_VISTA ? <Campo etiqueta="Buscar por carátula, cliente o número" value={busqueda} onChangeText={setBusqueda} /> : null}
      {hallados.slice(0, A_LA_VISTA).map((d) => (
        <Renglon key={d.id} titulo={d.titulo} detalle={d.detalle} onPress={() => alElegir(d)} />
      ))}
      {hallados.length === 0 ? <TextoSuave>{lista.length ? 'Ninguno coincide.' : 'No tenés casos abiertos.'}</TextoSuave> : null}
      {hallados.length > A_LA_VISTA ? <TextoSuave chico>Hay {hallados.length - A_LA_VISTA} más: buscalos arriba.</TextoSuave> : null}
    </>
  );

  if (!elegido || (!destino && !sinCaso)) {
    return (
      <Pantalla titulo="Agregar vencimiento" vista="caso">
        <Tarjeta style={{ gap: 12 }}>
          <Subtitulo>¿De qué caso es?</Subtitulo>
          {elegirCaso((d) => elegir(d.id))}
          {casoInicial ? null : <Renglon titulo="Todavía no tengo el caso cargado" detalle="Calculá la fecha y guardala después si querés" onPress={() => elegir(SIN_CASO)} />}
        </Tarjeta>
      </Pantalla>
    );
  }

  return (
    <Pantalla doble titulo="Agregar vencimiento" vista="plazo">
      <Columnas
        izquierda={
          <>
            <Tarjeta style={{ gap: 10 }}>
              <Subtitulo>{destino?.titulo ?? 'Calcular sin caso'}</Subtitulo>
              {destino ? <TextoSuave>{destino.detalle}</TextoSuave> : null}
              {delExpediente && !cambiarReglas ? (
                <>
                  <Aviso tono="primario" texto={`Se cuenta con las reglas del expediente: ${delExpediente.nombre}.`} />
                  <Boton titulo="Usar otras reglas" variante="texto" chico onPress={() => setCambiarReglas(true)} />
                </>
              ) : null}
              {sinReglas ? <TextoSuave>La app no tiene los plazos de esta jurisdicción: poné la fecha a mano.</TextoSuave> : null}
              {lista.length > 1 || sinCaso ? <Boton titulo="Elegir otro" variante="texto" chico onPress={() => elegir(null)} /> : null}
            </Tarjeta>
            <Tarjeta style={{ gap: 16 }}>
              {sinReglas || sinCaso ? null : (
                <Selector
                  opciones={[
                    { valor: 'calcular', etiqueta: 'Calcular el plazo' },
                    { valor: 'mano', etiqueta: 'Ya sé la fecha' },
                  ]}
                  valor={modo}
                  onCambio={(v) => v && setModo(v)}
                />
              )}
              {aMano && !sinCaso ? (
                <>
                  <Campo etiqueta="Qué vence" value={queVence} onChangeText={setTitulo} placeholder="Ej.: Responder carta documento" />
                  <Campo etiqueta="Fecha" value={dia} onChangeText={setDia} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
                </>
              ) : (
                <>
                  <SelectorDePlazo
                    key={regimenId}
                    plazo={plazo}
                    onRegimen={preguntarReglas ? setRegimen : undefined}
                    comunes={plazosComunes(exp, plazo.regimen)}
                  />
                  {plazo.reglaId && !sinCaso ? <Campo etiqueta="Cómo se ve en la agenda" value={queVence} onChangeText={setTitulo} /> : null}
                </>
              )}
            </Tarjeta>
          </>
        }
        derecha={
          <>
            {aMano && !sinCaso ? null : plazo.resultado ? (
              <OrigenDelPlazo resultado={plazo.resultado} regimen={plazo.regimen} regla={plazo.regla} norma={plazo.norma} />
            ) : (
              <Tarjeta>
                <TextoSuave>Elegí el plazo y acá aparece la fecha, con su norma.</TextoSuave>
              </Tarjeta>
            )}
            {!aMano && plazo.esOtro && !plazo.norma ? <TextoSuave chico>Falta la norma del plazo para poder agendarlo.</TextoSuave> : null}
            {error ? <Aviso texto={error} /> : null}
            {destino ? (
              <Boton titulo="Agendar" cargando={guardando} deshabilitado={!listo} onPress={() => agendar(destino)} />
            ) : plazo.calculado && lista.length ? (
              <Tarjeta style={{ gap: 12 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>Guardarlo en un caso</Text>
                {elegirCaso(agendar)}
              </Tarjeta>
            ) : null}
          </>
        }
      />
    </Pantalla>
  );
}
