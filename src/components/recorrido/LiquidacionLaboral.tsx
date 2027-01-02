// La liquidación de un caso laboral. La IA lee los datos del caso una sola vez;
// la cuenta la hace la app con reglas fijas y el abogado corrige lo que haga falta.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { BotonSuave, Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, Campo, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { guardarRespuestas, leerDatosLiquidacion } from '@/lib/datos';
import { actualizar, primerDiaDeMora, regimenDe } from '@/lib/creditos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  conComercio,
  desdeLaIA,
  faltaParaLiquidar,
  guardarComoTexto,
  leerDeTexto,
  leerNumero,
  LIQUIDACION_VACIA,
  liquidar,
  numero,
  pesos,
  PREGUNTA_LIQUIDACION,
  SIN_REVISAR,
  type DatosLiquidacion,
} from '@/lib/liquidacion';
import type { RespuestaProblema } from '@/lib/tipos';
import { useIndices } from '@/lib/useIndices';

import { Detalle, Fundamento } from './Actualizacion';
import { Caja, Negrita, Parrafo, semaforo } from './piezas';

/** Problemas cuyos datos ya se le pidieron a la IA desde que se abrió la app: no se paga dos veces. */
const pedidos = new Set<string>();

export function LiquidacionLaboral({
  problemaId,
  guardada,
  jurisdiccion,
  inicioJuicio,
  recargar,
}: {
  problemaId: string;
  guardada: RespuestaProblema | null;
  jurisdiccion: string;
  /** Del expediente judicial, si está cargado. */
  inicioJuicio: string;
  recargar: () => Promise<void>;
}) {
  const [abierta, setAbierta] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [leyendo, setLeyendo] = useState(!guardada && !pedidos.has(problemaId));
  const [error, setError] = useState<string | null>(null);

  const hoy = hoyISO();
  const d = guardada ? leerDeTexto(guardada.respuesta) : LIQUIDACION_VACIA;
  const l = liquidar(d, hoy);
  // Sin expediente todavía no hay juicio: si se inicia ahora, va el art. 276.
  const regimen = regimenDe(d.egreso, inicioJuicio || hoy)!;
  const { r: actualizada, error: sinIndices } = useIndices((buscar) =>
    l && l.total > 0 ? actualizar({ capital: l.total, inicio: primerDiaDeMora(d.egreso), hoy, regimen, jurisdiccion }, buscar) : null,
  );

  async function guardar(d: DatosLiquidacion, duda: string | null) {
    await guardarRespuestas(problemaId, [{ pregunta: PREGUNTA_LIQUIDACION, respuesta: guardarComoTexto(d), origen: 'cliente', duda }]);
    await recargar();
  }

  async function leer() {
    pedidos.add(problemaId);
    setLeyendo(true);
    setError(null);
    try {
      const x = await leerDatosLiquidacion(problemaId);
      const dudas = Array.isArray(x.dudas) ? x.dudas.filter((y): y is string => typeof y === 'string') : [];
      await guardar(desdeLaIA(x, jurisdiccion), [SIN_REVISAR, ...dudas].join(' ').slice(0, 500));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setLeyendo(false);
  }

  useEffect(() => {
    if (guardada || pedidos.has(problemaId)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se pide una sola vez, al abrir el paso
    leer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemaId, !guardada]);

  if (!guardada && leyendo) {
    return (
      <Caja titulo="La liquidación">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} />
          <View style={{ flex: 1 }}>
            <Parrafo>Buscando en el caso las fechas, el sueldo y los horarios. Tarda unos segundos.</Parrafo>
          </View>
        </View>
      </Caja>
    );
  }

  const falta = faltaParaLiquidar(d, hoy);
  if (corrigiendo || !l) {
    return (
      <Caja titulo="La liquidación" detalle={l ? undefined : `Para calcularla falta ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`}>
        {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
        <Formulario
          key={guardada?.respuesta ?? ''}
          inicial={d}
          onGuardar={async (x) => {
            await guardar(conComercio(x, jurisdiccion), null);
            setCorrigiendo(false);
          }}
          onCancelar={l ? () => setCorrigiendo(false) : undefined}
        />
        {!guardada ? <BotonSuave texto="Que la IA busque los datos en el caso" onPress={leer} /> : null}
      </Caja>
    );
  }

  const sinRevisar = guardada?.duda ?? null;
  // Una vez revisada queda el total, para que no tape lo que conviene hacer.
  const ver = abierta || !!sinRevisar;
  return (
    <Caja titulo="La liquidación" detalle="La calcula la app, con la norma de cada rubro. Va así a la demanda.">
      {sinRevisar ? (
        <View style={{ gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>Los datos los leyó la IA del caso: revisalos antes de usar la cuenta.{sinRevisar.replace(SIN_REVISAR, '')}</Parrafo>
          <Parrafo tinta={semaforo.amarillo.texto}>
            Ingreso {formatoCorto(d.ingreso)}, egreso {formatoCorto(d.egreso)}, {pesos(d.registrado)} en el recibo y {pesos(d.sin_registrar)} aparte.{d.pagado === null ? ' No consta si ya le pagaron algo al terminar.' : ''}
          </Parrafo>
          <View style={estilos.fila}>
            <Boton titulo="Los datos están bien" chico onPress={() => guardar(d, null).catch((e: Error) => setError(e.message))} />
            <Boton titulo="Corregir" variante="secundario" chico onPress={() => setCorrigiendo(true)} />
          </View>
        </View>
      ) : null}
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      {ver ? l.rubros.map((r) => (
        <Item key={r.nombre}>
          <Monto nombre={r.nombre} monto={pesos(r.monto)} />
          <TextoSuave>
            {r.cuenta} ({r.norma})
          </TextoSuave>
        </Item>
      )) : null}
      {ver && l.pagado > 0 ? (
        <Item>
          <Monto nombre="Ya pagado, a cuenta" monto={`− ${pesos(l.pagado)}`} />
          <TextoSuave>LCT, art. 260</TextoSuave>
        </Item>
      ) : null}
      <Item>
        <Monto nombre="Total" monto={pesos(l.total)} fuerte />
      </Item>
      {actualizada && actualizada.total > l.total ? (
        <Item>
          <Monto nombre={`Actualizada al ${formatoCorto(actualizada.hasta)}`} monto={pesos(actualizada.total)} />
          <TextoSuave>Es para vos: a la demanda va el total sin actualizar. Se cuenta desde el despido, con los días para pagar.</TextoSuave>
          {ver ? <Detalle a={actualizada} hoy={hoy} /> : null}
          {ver ? <Fundamento regimen={regimen} jurisdiccion={jurisdiccion} /> : null}
        </Item>
      ) : sinIndices ? (
        <TextoSuave>{sinIndices}</TextoSuave>
      ) : null}
      {ver ? (
        <View style={{ gap: 6 }}>
          <Parrafo>
            <Negrita>Tené en cuenta</Negrita>
          </Parrafo>
          {l.avisos.map((x) => (
            <TextoSuave key={x}>{x}</TextoSuave>
          ))}
          {l.reservados.length > 0 ? (
            <Parrafo>
              <Negrita>Solo para vos, no va en la demanda</Negrita>
            </Parrafo>
          ) : null}
          {l.reservados.map((x) => (
            <TextoSuave key={x}>{x}</TextoSuave>
          ))}
        </View>
      ) : null}
      {!sinRevisar ? <BotonSuave texto={ver ? 'Ocultar la cuenta' : 'Ver la cuenta'} onPress={() => setAbierta(!abierta)} /> : null}
      {!sinRevisar ? <BotonSuave texto="Corregir los datos" onPress={() => setCorrigiendo(true)} /> : null}
    </Caja>
  );
}

function Monto({ nombre, monto, fuerte }: { nombre: string; monto: string; fuerte?: boolean }) {
  const estilo = { fontSize: fuerte ? 19 : 16, lineHeight: fuerte ? 26 : 23, fontWeight: '700' as const, color: color.texto };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
      <Text selectable style={[estilo, { flex: 1 }]}>
        {nombre}
      </Text>
      <Text selectable style={[estilo, { fontVariant: ['tabular-nums'] }]}>
        {monto}
      </Text>
    </View>
  );
}

type Clave = Exclude<keyof DatosLiquidacion, 'despido' | 'preaviso' | 'comercio' | 'pequena'>;
const CAMPOS: { clave: Clave; etiqueta: string; ayuda?: string }[] = [
  { clave: 'ingreso', etiqueta: 'Ingreso real (dd/mm/aaaa)' },
  { clave: 'ingreso_registrado', etiqueta: 'Ingreso según el recibo (dd/mm/aaaa)', ayuda: 'Solo si es distinto del real.' },
  { clave: 'egreso', etiqueta: 'Egreso (dd/mm/aaaa)' },
  { clave: 'registrado', etiqueta: 'Sueldo mensual en el recibo' },
  { clave: 'sin_registrar', etiqueta: 'Pagado aparte, por mes' },
  { clave: 'pagado', etiqueta: 'Ya pagado al terminar', ayuda: 'Si no le pagaron nada, poné 0. Si no lo sabés, dejalo vacío.' },
  { clave: 'promedio_convenio', etiqueta: 'Sueldo promedio del convenio', ayuda: 'Para el tope del art. 245. En Comercio lo pone la app; si no lo tenés, dejalo vacío.' },
  { clave: 'basico', etiqueta: 'Básico de la categoría', ayuda: 'Para la diferencia del adicional por antigüedad.' },
  { clave: 'adicional_antiguedad', etiqueta: 'Adicional por año de antigüedad, en %', ayuda: 'El que fija el convenio. En Comercio lo pone la app: 1%.' },
  { clave: 'horas_dia', etiqueta: 'Horas por día, de lunes a viernes' },
  { clave: 'horas_sabado', etiqueta: 'Horas del sábado' },
  { clave: 'horas_sabado_tarde', etiqueta: 'De esas, después de las 13' },
  { clave: 'horas_domingo', etiqueta: 'Horas del domingo' },
];
const esFecha = (k: Clave): k is 'ingreso' | 'ingreso_registrado' | 'egreso' => k === 'ingreso' || k === 'ingreso_registrado' || k === 'egreso';
const siNo = [
  { valor: 'si' as const, etiqueta: 'Sí' },
  { valor: 'no' as const, etiqueta: 'No' },
];

function Formulario({ inicial, onGuardar, onCancelar }: { inicial: DatosLiquidacion; onGuardar: (d: DatosLiquidacion) => Promise<void>; onCancelar?: () => void }) {
  const ancha = useEscritorio();
  const [textos, setTextos] = useState(
    () =>
      Object.fromEntries(
        CAMPOS.map(({ clave }) => [clave, esFecha(clave) ? formatoCorto(inicial[clave]) : inicial[clave] || (clave === 'pagado' && inicial.pagado === 0) ? numero(inicial[clave] ?? 0) : '']),
      ) as Record<Clave, string>,
  );
  const [despido, setDespido] = useState(inicial.despido);
  const [preaviso, setPreaviso] = useState(inicial.preaviso);
  const [comercio, setComercio] = useState(inicial.comercio);
  const [pequena, setPequena] = useState(inicial.pequena);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const d: DatosLiquidacion = { ...inicial, despido, preaviso, comercio, pequena };
    for (const { clave, etiqueta } of CAMPOS) {
      const t = textos[clave].trim();
      if (esFecha(clave)) {
        const f = t ? leerFecha(t) : '';
        if (f === null) return setError(`Revisá «${etiqueta}»: escribila como 04/03/2019.`);
        d[clave] = f;
      } else {
        const n = leerNumero(t);
        if (n === null) return setError(`Revisá «${etiqueta}»: poné solo el número.`);
        if (clave === 'pagado') d.pagado = t ? n : null;
        else d[clave] = n;
      }
    }
    if (d.horas_sabado_tarde > d.horas_sabado) return setError('Las horas del sábado después de las 13 no pueden ser más que las del sábado.');
    const falta = faltaParaLiquidar(d, hoyISO());
    if (falta.length > 0) return setError(`Para calcularla falta ${falta.join(', ')}.`);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setGuardando(false);
  }

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {CAMPOS.map(({ clave, etiqueta, ayuda }) => (
          <View key={clave} style={{ flexGrow: 1, flexBasis: ancha ? 240 : '100%', minWidth: 0 }}>
            <Campo
              etiqueta={etiqueta}
              ayuda={ayuda}
              value={textos[clave]}
              onChangeText={(t) => setTextos({ ...textos, [clave]: t })}
              inputMode={esFecha(clave) ? 'text' : 'decimal'}
            />
          </View>
        ))}
      </View>
      <Selector etiqueta="¿Reclama la indemnización por despido?" opciones={siNo} valor={despido ? 'si' : 'no'} onCambio={(v) => v && setDespido(v === 'si')} />
      <Selector etiqueta="¿Le dieron el preaviso?" opciones={siNo} valor={preaviso ? 'si' : 'no'} onCambio={(v) => v && setPreaviso(v === 'si')} />
      <Selector etiqueta="¿Es empleado de Comercio (convenio 130/75)?" opciones={siNo} valor={comercio ? 'si' : 'no'} onCambio={(v) => v && setComercio(v === 'si')} />
      <Selector etiqueta="¿Está confirmado que es una pequeña empresa, de hasta 40 trabajadores? (Ley 24.467)" opciones={siNo} valor={pequena ? 'si' : 'no'} onCambio={(v) => v && setPequena(v === 'si')} />
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      <View style={estilos.fila}>
        <Boton titulo="Calcular" chico cargando={guardando} onPress={guardar} />
        {onCancelar ? <Boton titulo="Cancelar" variante="suave" chico onPress={onCancelar} /> : null}
      </View>
    </View>
  );
}
