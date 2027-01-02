// «Cuánto se puede pedir»: el estimado de cada reclamo de alimentos o de
// compensación económica, con la cuenta a la vista. La IA solo lee los datos, y
// solo cuando el abogado lo pide; la cuenta la hace la app y el monto lo elige él.
// Lo elegido va a la demanda y al mensaje para el cliente, que manda el abogado.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Mensaje } from '@/components/AvisarCliente';
import { BotonSuave, Enlace, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { medioDelCaso } from '@/lib/avisosCliente';
import { anotarAviso, avisosDelCaso, casoParaPreguntar, guardarRespuestas, leerDatosLiquidacion } from '@/lib/datos';
import {
  avisoDeCambios,
  avisosDeMontos,
  claveDeMontos,
  constanciaDeAviso,
  estimadoDeLaIA,
  estimar,
  ESTIMADO_VACIO,
  guardarEstimado,
  hayElegidos,
  leerEdades,
  leerEstimado,
  mensajeDeMontos,
  MONTOS,
  montosDe,
  PREGUNTA_ESTIMADO,
  sinDetallar,
  TRABAJA,
  type DatosEstimado,
  type Estimacion,
  type MedioDeAviso,
  type Monto,
  type QueReclama,
} from '@/lib/estimado';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { hayDetalle, mismoDetalle, partirGastos, sumaDelDetalle, totalDelMes, unirGastos } from '@/lib/gastos-del-hijo';
import { leerNumero, numero, pesos, SIN_REVISAR } from '@/lib/liquidacion';
import type { RespuestaProblema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { RUBROS } from '../../../supabase/functions/_shared/estimado';

import { GastosPorRubro, leerTextosDeGastos, textosDeGastos } from './GastosPorRubro';
import { Caja, Negrita, Parrafo, semaforo } from './piezas';

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));
const TITULO = 'Cuánto se puede pedir';

export function Estimado({
  problemaId,
  casoId,
  que,
  guardada,
  jurisdiccion,
  inicioJuicio,
  pagaHoy,
  gastos,
  recargar,
}: {
  problemaId: string;
  casoId: string | null;
  que: QueReclama;
  guardada: RespuestaProblema | null;
  jurisdiccion: string;
  /** Del expediente judicial, si está cargado. */
  inicioJuicio: string;
  /** Lo que la otra parte ya pasa por mes para los hijos. */
  pagaHoy: number | null;
  /** La pregunta al cliente por los gastos de los hijos, con lo que se contestó. */
  gastos: { pregunta: string; respuesta: string } | null;
  recargar: () => Promise<void>;
}) {
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Lo que se está escribiendo en «Voy a pedir»; lo demás es lo guardado o lo que propone la app. */
  const [textos, setTextos] = useState<Partial<Record<Monto, string>>>({});
  const [abierto, setAbierto] = useState(false);

  async function guardar(d: DatosEstimado, duda: string | null) {
    await guardarRespuestas(problemaId, [{ pregunta: PREGUNTA_ESTIMADO, respuesta: guardarEstimado(d), origen: 'cliente', duda }]);
    await recargar();
  }

  async function leer() {
    setLeyendo(true);
    setError(null);
    try {
      const x = await leerDatosLiquidacion(problemaId, 'datos_estimado');
      const dudas = Array.isArray(x.dudas) ? x.dudas.filter((y): y is string => typeof y === 'string') : [];
      await guardar(estimadoDeLaIA(x), [SIN_REVISAR, ...dudas].join(' ').slice(0, 500));
    } catch (e) {
      setError(mensajeDe(e));
      setCorrigiendo(true);
    }
    setLeyendo(false);
  }

  const d = guardada ? leerEstimado(guardada.respuesta) : ESTIMADO_VACIO;
  const contestado = partirGastos(gastos?.respuesta ?? '');
  /** El cliente contestó por rubro algo que estos montos todavía no usan. */
  const nuevos = que.alimentos && hayDetalle(contestado.detalle) && !mismoDetalle(contestado.detalle, d.rubros);
  if (corrigiendo) {
    return (
      <Caja titulo={TITULO} detalle="Lo que no sepas, dejalo vacío: la app te dice qué no puede calcular.">
        {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
        <Formulario
          inicial={nuevos ? { ...d, rubros: contestado.detalle, gastos: Math.max(d.gastos ?? 0, sumaDelDetalle(contestado.detalle)) } : d}
          que={que}
          onGuardar={async (x) => {
            // El detalle contesta la pregunta al cliente: no se vuelve a pedir.
            if (gastos && hayDetalle(x.rubros) && !mismoDetalle(x.rubros, contestado.detalle)) {
              await guardarRespuestas(problemaId, [{ pregunta: gastos.pregunta, respuesta: unirGastos(x.rubros, contestado.resto), origen: 'cliente' }]);
            }
            // Lo elegido se conserva; si cambió la cuenta de alguno, queda avisado hasta que el abogado lo mire.
            const con = { hoy: hoyISO(), inicioJuicio, jurisdiccion, pagaHoy };
            const aviso = avisoDeCambios(estimar(d, que, con), estimar(x, que, con), x.elegidos);
            const sinMirar = guardada?.duda && !guardada.duda.startsWith(SIN_REVISAR) ? guardada.duda : null;
            await guardar(x, aviso?.slice(0, 500) ?? sinMirar);
            setTextos({});
            setError(null);
            setCorrigiendo(false);
          }}
          onCancelar={() => {
            setError(null);
            setCorrigiendo(false);
          }}
        />
      </Caja>
    );
  }
  if (!guardada) {
    return (
      <Caja titulo={TITULO} detalle="Un estimado de cada reclamo, con la cuenta a la vista. El monto lo elegís vos, y va a la demanda y al mensaje para tu cliente.">
        <View style={estilos.fila}>
          <Boton titulo="Estimar con los datos del caso" variante="secundario" chico cargando={leyendo} onPress={leer} />
          <Boton titulo="Cargar los datos" variante="secundario" chico deshabilitado={leyendo} onPress={() => setCorrigiendo(true)} />
        </View>
      </Caja>
    );
  }

  const e = estimar(d, que, { hoy: hoyISO(), inicioJuicio, jurisdiccion, pagaHoy });
  const listos = hayElegidos(d.elegidos);
  const propuestos = montosDe(e, d.elegidos);
  const valorDe = (m: Monto) => textos[m] ?? (propuestos[m] ? numero(propuestos[m]) : '');
  const visibles = new Set(e.estimaciones.map((x) => x.monto));
  const leidos = Object.fromEntries(MONTOS.map((m) => [m, visibles.has(m) ? leerNumero(valorDe(m)) : 0])) as Record<Monto, number | null>;
  const malEscrito = e.estimaciones.find((x) => leidos[x.monto] === null);
  const montos = Object.fromEntries(MONTOS.map((m) => [m, leidos[m] || null])) as DatosEstimado['elegidos'];
  const sinUsar = !listos || MONTOS.some((m) => montos[m] !== d.elegidos[m]);
  const ver = abierto || !listos;

  /** Cambió la cuenta de un monto ya elegido. */
  const cambio = guardada.duda && !guardada.duda.startsWith(SIN_REVISAR) ? guardada.duda : null;

  async function usar(elegidos = montos) {
    setGuardando(true);
    setError(null);
    try {
      await guardar({ ...d, elegidos }, null);
      setTextos({});
      setAbierto(false);
    } catch (x) {
      setError(mensajeDe(x));
    }
    setGuardando(false);
  }

  return (
    <Caja titulo={TITULO} detalle="Es una orientación. Lo que elijas va a la demanda y al mensaje para tu cliente.">
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      {cambio ? (
        <View style={{ gap: 8 }}>
          <Aviso texto={`Cambiaste los datos y conservé los montos que habías elegido. ${cambio}`} />
          {ver ? null : (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Dejar los que elegí" variante="secundario" chico deshabilitado={guardando} onPress={() => usar(d.elegidos)} />
            </View>
          )}
        </View>
      ) : guardada.duda ? (
        <View style={{ gap: 10, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>Los datos los leyó la IA del caso: revisalos antes de usar la cuenta.{guardada.duda.replace(SIN_REVISAR, '')}</Parrafo>
        </View>
      ) : null}
      {nuevos ? <Aviso texto={`En las preguntas al cliente hay otro detalle de los gastos, por ${pesos(sumaDelDetalle(contestado.detalle))}. Para usarlo, tocá «${ver ? '' : 'Ver la cuenta o cambiar» y «'}Corregir los datos».`} /> : null}
      {ver ? <LosDatos d={d} que={que} onCorregir={() => setCorrigiendo(true)} /> : null}
      {e.estimaciones.map((x) =>
        ver ? (
          <Reclamo key={x.monto} x={x} valor={valorDe(x.monto)} onValor={(t) => setTextos({ ...textos, [x.monto]: t })} />
        ) : d.elegidos[x.monto] ? (
          <Item key={x.monto}>
            <Linea nombre={x.titulo} monto={d.elegidos[x.monto]!} fuerte />
          </Item>
        ) : null,
      )}
      {avisosDeMontos(d, montos, e).map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      {ver ? e.avisos.map((a) => <TextoSuave key={a}>{a}</TextoSuave>) : null}
      {malEscrito ? <Parrafo tinta={color.urgente}>Revisá «{malEscrito.titulo}»: poné solo el número.</Parrafo> : null}
      <View style={estilos.fila}>
        {ver ? <Boton titulo="Usar estos montos" chico cargando={guardando} deshabilitado={!!malEscrito || !hayElegidos(montos) || (listos && !sinUsar && !cambio)} onPress={() => usar()} /> : null}
        {listos ? (
          <Boton
            titulo={abierto ? 'Dejar los que estaban' : 'Ver la cuenta o cambiar'}
            variante="secundario"
            chico
            deshabilitado={guardando}
            onPress={() => {
              setTextos({});
              setAbierto(!abierto);
            }}
          />
        ) : null}
      </View>
      {listos && !abierto && casoId ? <AvisarMontos key={claveDeMontos(d.elegidos)} casoId={casoId} d={d} /> : null}
    </Caja>
  );
}

function LosDatos({ d, que, onCorregir }: { d: DatosEstimado; que: QueReclama; onCorregir: () => void }) {
  const monto = (n: number | null) => (n === null ? null : pesos(n));
  const datos: [string, string | null][] = [
    ...(que.alimentos
      ? ([
          ['Edad de los hijos', d.edades.join(', ') || null],
          ['Gastos por mes', monto(d.gastos)],
          ...RUBROS.flatMap((r) => (d.rubros[r.clave] ? [[r.nombre, pesos(d.rubros[r.clave]!)]] : [])),
          ['La otra parte trabaja', d.trabaja ? TRABAJA[d.trabaja] : null],
          ['Gana la otra parte', monto(d.ingreso_otro)],
        ] as [string, string | null][])
      : []),
    ['Gana tu cliente', monto(d.ingreso_cliente)],
    ['Separación', formatoCorto(d.cese) || null],
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 6 }}>
        {datos.map(([nombre, v]) => (
          <Parrafo key={nombre} tinta={v ? undefined : semaforo.amarillo.texto}>
            <Negrita>{nombre}: </Negrita>
            {v ?? 'falta'}
          </Parrafo>
        ))}
      </View>
      <View style={estilos.fila}>
        <Boton titulo="Corregir los datos" variante="secundario" chico onPress={onCorregir} />
      </View>
    </View>
  );
}

const enLista = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' y $1');

function Reclamo({ x, valor, onValor }: { x: Estimacion; valor: string; onValor: (t: string) => void }) {
  const ancha = useEscritorio();
  const [fuentes, setFuentes] = useState(false);
  const rango = x.rango && (x.rango[0] === x.rango[1] ? pesos(x.rango[0]) : `${pesos(x.rango[0])} a ${pesos(x.rango[1])}`);
  return (
    <Item>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16 }}>
        <Text accessibilityRole="header" style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: color.texto }}>
          {x.titulo}
        </Text>
        {rango ? (
          <Text selectable style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: color.primario, fontVariant: ['tabular-nums'] }}>
            {rango}
          </Text>
        ) : null}
      </View>
      {x.falta.length ? <Parrafo tinta={semaforo.amarillo.texto}>{x.rango ? 'Para afinarlo falta' : 'Para calcularlo falta'} {enLista(x.falta)}.</Parrafo> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {x.cuentas.map((c) => (
          <View key={c.titulo} style={{ flexGrow: 1, flexBasis: ancha ? 250 : '100%', minWidth: 0, gap: 4, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde }}>
            <Parrafo>
              <Negrita>{c.titulo}</Negrita>
            </Parrafo>
            {c.filas.map((f) => (
              <Linea key={f.nombre} {...f} />
            ))}
            {c.nota ? <TextoSuave chico>{c.nota}</TextoSuave> : null}
          </View>
        ))}
      </View>
      <View style={{ maxWidth: 260 }}>
        <Campo etiqueta="Voy a pedir" accessibilityLabel={`Voy a pedir: ${x.titulo}`} value={valor} onChangeText={onValor} inputMode="decimal" placeholder={x.monto === 'compensacion' ? 'Elegí el monto' : undefined} />
      </View>
      <TextoSuave chico>{x.norma}</TextoSuave>
      {x.fallos.length ? <BotonSuave texto={fuentes ? 'Ocultar los fallos' : 'Ver los fallos'} onPress={() => setFuentes(!fuentes)} /> : null}
      {fuentes ? x.fallos.map((f) => <Enlace key={f.url} texto={f.nombre} onPress={() => Linking.openURL(f.url)} />) : null}
    </Item>
  );
}

function Linea({ nombre, monto, fuerte }: { nombre: string; monto: number; fuerte?: boolean }) {
  const estilo = { fontSize: 15, lineHeight: 21, fontWeight: fuerte ? ('700' as const) : ('400' as const), color: color.texto };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text selectable style={[estilo, { flex: 1 }]}>
        {nombre}
      </Text>
      <Text selectable style={[estilo, { fontVariant: ['tabular-nums'] }]}>
        {monto < 0 ? `− ${pesos(-monto)}` : pesos(monto)}
      </Text>
    </View>
  );
}

// --- El aviso al cliente ------------------------------------------------------------

const MEDIOS: { valor: MedioDeAviso; etiqueta: string }[] = [
  { valor: 'persona', etiqueta: 'En persona' },
  { valor: 'telefono', etiqueta: 'Por teléfono' },
  { valor: 'whatsapp', etiqueta: 'WhatsApp' },
  { valor: 'otro', etiqueta: 'Otro medio' },
];
type Acuerdo = 'si' | 'no' | 'piensa';

function AvisarMontos({ casoId, d }: { casoId: string; d: DatosEstimado }) {
  const { datos, error, recargar } = useCarga(async () => {
    const [caso, avisos] = await Promise.all([casoParaPreguntar(casoId), avisosDelCaso(casoId)]);
    return { caso, avisos };
  }, casoId);
  const [modo, setModo] = useState<'mensaje' | 'asentar' | null>(null);
  if (error) return <TextoSuave>No se pudo ver si ya le avisaste: {error}</TextoSuave>;
  if (!datos) return <Cargando />;
  // Sin la tabla de los avisos no hay dónde anotarlo.
  if (!datos.avisos) return null;
  const { caso } = datos;
  const clave = claveDeMontos(d.elegidos);
  const ultimo = datos.avisos.find((a) => a.estado === 'mandado' && a.hecho?.startsWith('montos-'));
  const alDia = ultimo?.hecho === clave;
  const anotado = async () => {
    setModo(null);
    await recargar();
  };

  return (
    <Item>
      <Parrafo>
        <Negrita>{alDia ? 'Ya se lo avisaste a tu cliente' : ultimo ? 'Tu cliente sabe los montos anteriores' : 'Todavía no le avisaste a tu cliente'}</Negrita>
      </Parrafo>
      {alDia ? <TextoSuave>{ultimo.texto}</TextoSuave> : null}
      {modo === 'mensaje' ? (
        medioDelCaso(caso) === 'apagado' ? (
          <>
            <Aviso texto="Parece un caso de violencia familiar: otra persona podría ver el teléfono. Antes de escribirle, acordá un medio seguro." />
            <View style={estilos.fila}>
              <Boton titulo="Elegir el medio" chico onPress={() => router.push({ pathname: '/avisar', params: { caso: casoId } })} />
            </View>
          </>
        ) : (
          <Mensaje caso={caso} base={mensajeDeMontos(caso.clientes, d)} clase="respuesta" hecho={{ clave }} rotulo="Mensaje para el cliente" onAnotado={anotado} />
        )
      ) : null}
      {modo === 'asentar' ? <Asentar casoId={casoId} d={d} onAnotado={anotado} /> : null}
      <View style={estilos.fila}>
        {modo ? (
          <Boton titulo="Cancelar" variante="suave" chico onPress={() => setModo(null)} />
        ) : (
          <>
            <Boton titulo={alDia ? 'Avisarle de nuevo' : 'Avisarle por WhatsApp'} variante={alDia ? 'suave' : 'primario'} chico onPress={() => setModo('mensaje')} />
            {alDia ? null : <Boton titulo="Ya se lo avisé" variante="secundario" chico onPress={() => setModo('asentar')} />}
          </>
        )}
      </View>
    </Item>
  );
}

function Asentar({ casoId, d, onAnotado }: { casoId: string; d: DatosEstimado; onAnotado: () => Promise<void> }) {
  const [medio, setMedio] = useState<MedioDeAviso>('persona');
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [acuerdo, setAcuerdo] = useState<Acuerdo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const f = leerFecha(fecha);
    if (!f || f > hoyISO()) return setError('Revisá la fecha: escribila como 04/03/2027. No puede ser posterior a hoy.');
    setError(null);
    setGuardando(true);
    try {
      await anotarAviso({ caso_id: casoId, clase: 'respuesta', hecho: claveDeMontos(d.elegidos), estado: 'mandado', texto: constanciaDeAviso(d.elegidos, medio, f, acuerdo) });
      await onAnotado();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Selector etiqueta="¿Cómo se lo avisaste?" opciones={MEDIOS} valor={medio} onCambio={(v) => v && setMedio(v)} />
      <View style={{ maxWidth: 260 }}>
        <Campo etiqueta="¿Cuándo? (dd/mm/aaaa)" value={fecha} onChangeText={setFecha} />
      </View>
      <Selector
        etiqueta="¿Estuvo de acuerdo?"
        opciones={[
          { valor: 'si', etiqueta: 'Sí' },
          { valor: 'no', etiqueta: 'No' },
          { valor: 'piensa', etiqueta: 'Lo va a pensar' },
        ]}
        valor={acuerdo}
        onCambio={setAcuerdo}
        permitirVacio
      />
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      <View style={estilos.fila}>
        <Boton titulo="Guardar" chico cargando={guardando} onPress={guardar} />
      </View>
    </View>
  );
}

// --- Los datos, a mano ----------------------------------------------------------------

type Clave = 'edades' | 'ingreso_otro' | 'ingreso_cliente' | 'comprobantes' | 'pagado' | 'inicio' | 'cese' | 'interpelacion' | 'puesto' | 'meses';
const CAMPOS: { clave: Clave; etiqueta: string; ayuda?: string; para: 'alimentos' | 'compensacion' | 'los dos' }[] = [
  { clave: 'edades', etiqueta: 'Edad de los hijos', ayuda: 'Si son varios, separadas con comas: 6, 9.', para: 'alimentos' },
  { clave: 'ingreso_otro', etiqueta: 'Cuánto gana la otra parte, por mes', ayuda: 'Si cobra un sueldo, el bruto menos los descuentos obligatorios.', para: 'alimentos' },
  { clave: 'ingreso_cliente', etiqueta: 'Cuánto gana tu cliente, por mes', ayuda: 'Si no tiene ingresos, poné 0.', para: 'los dos' },
  { clave: 'comprobantes', etiqueta: 'Gastos con comprobantes, en total', para: 'alimentos' },
  { clave: 'pagado', etiqueta: 'Lo que ya pagó la otra parte', ayuda: 'Desde la separación. Si no pagó nada, poné 0.', para: 'alimentos' },
  { clave: 'cese', etiqueta: 'Separación (dd/mm/aaaa)', para: 'los dos' },
  { clave: 'interpelacion', etiqueta: 'Intimación recibida (dd/mm/aaaa)', ayuda: 'El día en que recibió la carta documento, si hubo.', para: 'alimentos' },
  { clave: 'inicio', etiqueta: 'Inicio de la unión (dd/mm/aaaa)', para: 'compensacion' },
  { clave: 'puesto', etiqueta: 'Sueldo de hoy en el trabajo que dejó', para: 'compensacion' },
  { clave: 'meses', etiqueta: 'Meses para recomponer su ingreso', para: 'compensacion' },
];
const GASTO_TOTAL = 'Gasto total';
type Fecha = 'inicio' | 'cese' | 'interpelacion';
const esFecha = (k: Clave): k is Fecha => k === 'inicio' || k === 'cese' || k === 'interpelacion';

function Formulario({ inicial, que, onGuardar, onCancelar }: { inicial: DatosEstimado; que: QueReclama; onGuardar: (d: DatosEstimado) => Promise<void>; onCancelar: () => void }) {
  const ancha = useEscritorio();
  const campos = CAMPOS.filter((c) => c.para === 'los dos' || que[c.para]);
  const [textos, setTextos] = useState(
    () =>
      Object.fromEntries(
        CAMPOS.map(({ clave }) => {
          const v = inicial[clave];
          return [clave, Array.isArray(v) ? v.join(', ') : typeof v === 'number' ? numero(v) : formatoCorto(v)];
        }),
      ) as Record<Clave, string>,
  );
  const [rubros, setRubros] = useState(() => textosDeGastos(inicial.rubros));
  // Con todo detallado queda vacío: el total sigue a los rubros.
  const [cargado, setCargado] = useState(() => (sinDetallar(inicial) ? numero(inicial.gastos!) : ''));
  const [trabaja, setTrabaja] = useState(inicial.trabaja || null);
  const [union, setUnion] = useState(inicial.union || null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const d: DatosEstimado = { ...inicial, trabaja: trabaja ?? '', union: union ?? '' };
    if (que.alimentos) {
      const { detalle, mal } = leerTextosDeGastos(rubros);
      const total = leerNumero(cargado.trim());
      if (mal || total === null) return setError(`Revisá «${mal ?? GASTO_TOTAL}»: poné solo el número.`);
      d.rubros = detalle;
      d.gastos = totalDelMes(total, detalle).total || null;
    }
    for (const { clave, etiqueta } of campos) {
      const t = textos[clave].trim();
      if (clave === 'edades') {
        const xs = leerEdades(t);
        if (!xs) return setError(`Revisá «${etiqueta}»: poné solo los años, por ejemplo 6, 9.`);
        d.edades = xs;
      } else if (esFecha(clave)) {
        const f = t ? leerFecha(t) : '';
        if (f === null) return setError(`Revisá «${etiqueta}»: escribila como 04/03/2019.`);
        d[clave] = f;
      } else {
        const n = leerNumero(t);
        if (n === null) return setError(`Revisá «${etiqueta}»: poné solo el número.`);
        if (clave === 'meses') d.meses = Math.round(n) || ESTIMADO_VACIO.meses;
        else d[clave] = t ? n : null;
      }
    }
    if (d.inicio && d.cese && d.inicio >= d.cese) return setError('La separación tiene que ser posterior al inicio de la unión.');
    if (d.interpelacion && d.cese && d.interpelacion < d.cese) return setError('La intimación no puede ser anterior a la separación.');
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(d);
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      {que.alimentos ? (
        <Selector
          etiqueta="¿Cómo trabaja la otra parte?"
          opciones={[
            { valor: 'sueldo', etiqueta: 'Cobra un sueldo o jubilación' },
            { valor: 'independiente', etiqueta: 'Trabaja por su cuenta' },
          ]}
          valor={trabaja}
          onCambio={setTrabaja}
          permitirVacio
        />
      ) : null}
      {que.compensacion ? (
        <Selector
          etiqueta="¿Estaban casados o convivían?"
          opciones={[
            { valor: 'convivencia', etiqueta: 'Convivían' },
            { valor: 'matrimonio', etiqueta: 'Casados' },
          ]}
          valor={union}
          onCambio={setUnion}
          permitirVacio
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {campos.map(({ clave, etiqueta, ayuda }) => (
          <View key={clave} style={{ flexGrow: 1, flexBasis: ancha ? 260 : '100%', minWidth: 0 }}>
            <Campo etiqueta={etiqueta} ayuda={ayuda} value={textos[clave]} onChangeText={(t) => setTextos({ ...textos, [clave]: t })} inputMode={clave === 'edades' || esFecha(clave) ? 'text' : 'decimal'} />
          </View>
        ))}
      </View>
      {que.alimentos ? (
        <View style={{ gap: 10 }}>
          <Parrafo>
            <Negrita>Gastos de los hijos, por mes</Negrita>
          </Parrafo>
          <View style={{ maxWidth: 320 }}>
            <Campo etiqueta={GASTO_TOTAL} accessibilityLabel="Gasto total de los hijos, por mes" ayuda="Si lo sabés. Los rubros lo reparten: no se le suman." value={cargado} onChangeText={setCargado} inputMode="decimal" />
          </View>
          <GastosPorRubro textos={rubros} cargado={leerNumero(cargado.trim()) ?? 0} onTextos={setRubros} />
        </View>
      ) : null}
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      <View style={estilos.fila}>
        <Boton titulo="Calcular" chico cargando={guardando} onPress={guardar} />
        <Boton titulo="Cancelar" variante="suave" chico deshabilitado={guardando} onPress={onCancelar} />
      </View>
    </View>
  );
}
