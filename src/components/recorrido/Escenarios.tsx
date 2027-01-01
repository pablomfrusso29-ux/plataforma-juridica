// Cuánto arriesga la empresa en el juicio: tres montos para hablar con el cliente
// y saber hasta dónde acordar. No va al escrito. La IA lee los datos una sola vez;
// la cuenta la hace la app y el abogado corrige lo que haga falta.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { BotonSuave, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Boton, Campo, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { leerDatosLiquidacion } from '@/lib/datos';
import {
  calcularEscenarios,
  conEscenarios,
  conLiquidacion,
  escenariosGuardados,
  ESCENARIOS_VACIO,
  faltaParaEscenarios,
  limpiarEscenarios,
  type DatosEscenarios,
  type Escenario,
} from '@/lib/escenarios';
import { actualizar, avisoDeFecha, primerDiaDeMora, regimenDe, type Buscar } from '@/lib/creditos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { leerNumero, pesos, type DatosLiquidacion } from '@/lib/liquidacion';
import type { Problema } from '@/lib/tipos';
import { useIndices } from '@/lib/useIndices';

import { Fundamento } from './Actualizacion';
import { Caja, Negrita, Parrafo, semaforo } from './piezas';

/** Problemas cuyos datos ya se le pidieron a la IA desde que se abrió la app: no se paga dos veces. */
const pedidos = new Set<string>();

const TITULO = 'Cuánto se arriesga en este juicio';

export function Escenarios({
  p,
  liquidacion,
  liquidacionRevisada,
  jurisdiccion,
  inicioJuicio,
  onGuardar,
}: {
  p: Problema;
  liquidacion: DatosLiquidacion | null;
  liquidacionRevisada: boolean;
  jurisdiccion: string;
  /** Del expediente, si está cargado. */
  inicioJuicio: string;
  onGuardar: (decisiones: Record<string, string>) => Promise<unknown>;
}) {
  const ancha = useEscritorio();
  const guardado = escenariosGuardados(p);
  const [leyendo, setLeyendo] = useState(!guardado && !pedidos.has(p.id));
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [abierto, setAbierto] = useState<Escenario['id'] | null>(null);
  const [verAvisos, setVerAvisos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hoy = hoyISO();
  const base = guardado ?? conLiquidacion(ESCENARIOS_VACIO, liquidacion, liquidacionRevisada);
  // Lo cargado a mano o leído de la demanda vale más que la fecha del expediente.
  const d = base.inicio_juicio || inicioJuicio < base.egreso ? base : { ...base, inicio_juicio: inicioJuicio };
  const regimen = d.egreso ? regimenDe(d.egreso, d.inicio_juicio) : null;
  const indices = useIndices((buscar: Buscar) => {
    let hasta: string | null = null;
    const r = calcularEscenarios(d, hoy, (sumas) => {
      if (!regimen) return null;
      // Se recorren todas aunque falte alguna: así los índices se piden de una vez.
      const partes = sumas.map((x) => actualizar({ capital: x.monto, inicio: primerDiaDeMora(x.debida), hoy, regimen, jurisdiccion }, buscar));
      hasta = partes[0]?.hasta ?? null;
      return partes.reduce<number | null>((n, x) => (n === null || !x ? null : n + x.total), 0);
    });
    return { r, hasta: hasta as string | null };
  });
  const { r, hasta } = indices.r;

  const guardar = (d: DatosEscenarios) => onGuardar(conEscenarios(p, d));

  async function leer() {
    pedidos.add(p.id);
    setLeyendo(true);
    setError(null);
    try {
      const leido = limpiarEscenarios({ ...(await leerDatosLiquidacion(p.id, 'datos_escenarios')), revisado: false });
      await guardar(conLiquidacion(leido, liquidacion, liquidacionRevisada));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setLeyendo(false);
  }

  useEffect(() => {
    if (guardado || pedidos.has(p.id)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se pide una sola vez, al abrir el paso
    leer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, !guardado]);

  if (!guardado && leyendo) {
    return (
      <Caja titulo={TITULO}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} />
          <View style={{ flex: 1 }}>
            <Parrafo>Buscando en la demanda las fechas, el sueldo y lo que reclama. Tarda unos segundos.</Parrafo>
          </View>
        </View>
      </Caja>
    );
  }

  if (corrigiendo || !r) {
    const falta = faltaParaEscenarios(d, hoy);
    return (
      <Caja titulo={TITULO} detalle={r ? undefined : `Para calcularlo falta ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`}>
        {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
        <Formulario
          key={JSON.stringify(guardado)}
          inicial={d}
          onGuardar={async (x) => {
            await guardar(x);
            setCorrigiendo(false);
          }}
          onCancelar={r ? () => setCorrigiendo(false) : undefined}
        />
        {!guardado ? <BotonSuave texto="Que la IA busque los datos en el caso" onPress={leer} /> : null}
      </Caja>
    );
  }

  const elegido = r.lista.find((x) => x.id === abierto);
  const alerta = r.lista[0].alerta;
  return (
    <Caja titulo={TITULO} detalle="Es solo para vos: no va al escrito. Lo calcula la app, con la norma de cada rubro.">
      {!d.revisado ? (
        <View style={{ gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>Los datos los leyó la IA del caso: revisalos antes de usar los montos. {d.dudas.join(' ')}</Parrafo>
          <Parrafo tinta={semaforo.amarillo.texto}>{resumenDeDatos(d)}</Parrafo>
          <View style={estilos.fila}>
            <Boton titulo="Los datos están bien" chico onPress={() => guardar({ ...d, revisado: true, dudas: [] }).catch((e: Error) => setError(e.message))} />
            <Boton titulo="Corregir" variante="secundario" chico onPress={() => setCorrigiendo(true)} />
          </View>
        </View>
      ) : null}
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 12 }}>
        {r.lista.map((x) => (
          <View key={x.id} style={{ flex: ancha ? 1 : undefined, gap: 6, padding: 14, borderRadius: radio.medio, borderWidth: x.id === 'intermedio' ? 2 : 1, borderColor: x.id === 'intermedio' ? color.primario : color.bordeFuerte }}>
            <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.textoSuave }}>{x.nombre}</Text>
            <Text selectable style={{ fontSize: 22, lineHeight: 29, fontWeight: '700', color: color.texto, fontVariant: ['tabular-nums'] }}>
              {pesos(Math.round(x.total))}
            </Text>
            {x.actualizacion > 0 ? (
              <TextoSuave>
                {pesos(Math.round(x.subtotal))} más {pesos(Math.round(x.actualizacion))} de actualización
              </TextoSuave>
            ) : null}
            <TextoSuave>{x.si}</TextoSuave>
            <View style={{ marginTop: 'auto' }}>
              <BotonSuave texto={abierto === x.id ? 'Ocultar la cuenta' : 'Ver la cuenta'} onPress={() => setAbierto(abierto === x.id ? null : x.id)} />
            </View>
          </View>
        ))}
      </View>
      {d.actualizacion > 0 ? null : !regimen ? (
        <View style={{ gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            <Negrita>Los montos están sin actualizar. </Negrita>
            Falta cuándo empezó el juicio: si fue antes del 6/3/2026 va una regla, y si fue después, otra.
          </Parrafo>
          <View style={estilos.fila}>
            <Boton titulo="Cargar la fecha" chico onPress={() => setCorrigiendo(true)} />
          </View>
        </View>
      ) : indices.error ? (
        <Parrafo tinta={color.urgente}>Los montos están sin actualizar. {indices.error}</Parrafo>
      ) : indices.cargando ? (
        <TextoSuave>Actualizando los montos con los índices del Banco Central…</TextoSuave>
      ) : hasta ? (
        <TextoSuave>{avisoDeFecha(hasta, hoy)}</TextoSuave>
      ) : (
        <Parrafo tinta={color.urgente}>Los montos están sin actualizar: no hay índices para todo el período.</Parrafo>
      )}
      {alerta ? (
        <View style={{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            <Negrita>Ojo con el mejor caso. </Negrita>
            {alerta}
          </Parrafo>
        </View>
      ) : null}
      {elegido ? <Cuenta e={elegido} pagado={d.pagado} /> : null}
      <Parrafo>
        <Negrita>Para acordar: </Negrita>
        por debajo del intermedio, la empresa paga menos que si pierde el despido con sus propios números. El acuerdo tiene que homologarse (LCT, art. 15).
      </Parrafo>
      {verAvisos ? (
        <View style={{ gap: 6 }}>
          {regimen && !(d.actualizacion > 0) ? <Fundamento regimen={regimen} jurisdiccion={jurisdiccion} /> : null}
          {r.avisos.map((x) => (
            <TextoSuave key={x}>{x}</TextoSuave>
          ))}
        </View>
      ) : null}
      <BotonSuave texto={verAvisos ? 'Ocultar qué incluye y qué no' : 'Ver qué incluye y qué no'} onPress={() => setVerAvisos(!verAvisos)} />
      {d.revisado ? <BotonSuave texto="Corregir los datos" onPress={() => setCorrigiendo(true)} /> : null}
    </Caja>
  );
}

function resumenDeDatos(d: DatosEscenarios): string {
  const parte = (quien: string, ingreso: string, sueldo: number) =>
    `${quien}: ${ingreso ? `ingreso ${formatoCorto(ingreso)}` : 'sin fecha de ingreso'} y ${sueldo ? pesos(sueldo) : 'sin sueldo'}.`;
  return [
    `Despido ${formatoCorto(d.egreso)}${d.vencimiento ? `, contrato vencido el ${formatoCorto(d.vencimiento)}` : ''}.`,
    parte('La demanda', d.ingreso_demanda, d.sueldo_demanda),
    parte('La empresa', d.ingreso_empresa, d.sueldo_empresa),
  ].join(' ');
}

function Cuenta({ e, pagado }: { e: Escenario; pagado: number }) {
  return (
    <View style={{ gap: 12 }}>
      <Parrafo>
        <Negrita>{e.nombre}, rubro por rubro</Negrita>
      </Parrafo>
      {e.rubros.map((r) => (
        <Item key={r.nombre}>
          <Monto nombre={r.nombre} monto={pesos(r.monto)} />
          <TextoSuave>
            {r.cuenta} ({r.norma})
          </TextoSuave>
        </Item>
      ))}
      {pagado > 0 ? (
        <Item>
          <Monto nombre="Ya pagado, a cuenta" monto={`− ${pesos(pagado)}`} />
          <TextoSuave>LCT, art. 260</TextoSuave>
        </Item>
      ) : null}
      {e.actualizacion > 0 ? (
        <Item>
          <Monto nombre="Actualización e intereses" monto={pesos(e.actualizacion)} />
        </Item>
      ) : null}
      <Item>
        <Monto nombre="Total" monto={pesos(e.total)} />
      </Item>
    </View>
  );
}

function Monto({ nombre, monto }: { nombre: string; monto: string }) {
  const estilo = { fontSize: 16, lineHeight: 23, fontWeight: '700' as const, color: color.texto };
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

type Clave = Exclude<keyof DatosEscenarios, 'aviso_vencimiento' | 'preaviso' | 'revisado' | 'dudas'>;
const CAMPOS: { clave: Clave; etiqueta: string; ayuda?: string }[] = [
  { clave: 'egreso', etiqueta: 'Fecha del despido (dd/mm/aaaa)' },
  { clave: 'vencimiento', etiqueta: 'Vencimiento del plazo fijo', ayuda: 'Solo si la empresa sostiene que el contrato venció.' },
  { clave: 'ingreso_demanda', etiqueta: 'Antigüedad desde, según la demanda' },
  { clave: 'ingreso_empresa', etiqueta: 'Antigüedad desde, según la empresa' },
  { clave: 'sueldo_demanda', etiqueta: 'Sueldo mensual, según la demanda' },
  { clave: 'sueldo_empresa', etiqueta: 'Sueldo mensual, según la empresa' },
  { clave: 'diferencias', etiqueta: 'Diferencias salariales que reclama' },
  { clave: 'diferencias_probables', etiqueta: 'De eso, lo que podría prosperar', ayuda: 'Sin lo anterior a dos años (LCT, art. 256).' },
  { clave: 'pagado', etiqueta: 'Ya pagado', ayuda: 'Desde el vencimiento o el despido, en total.' },
  { clave: 'promedio_convenio', etiqueta: 'Sueldo promedio del convenio', ayuda: 'Para el tope del art. 245. Si no lo tenés, dejalo vacío.' },
  { clave: 'inicio_juicio', etiqueta: 'Cuándo empezó el juicio', ayuda: 'De eso depende cómo se actualiza.' },
  { clave: 'actualizacion', etiqueta: 'Otra actualización, en %', ayuda: 'Vacío, la calcula la app con los índices del Banco Central.' },
];
const esFecha = (k: Clave): k is 'egreso' | 'vencimiento' | 'ingreso_demanda' | 'ingreso_empresa' | 'inicio_juicio' => k === 'inicio_juicio' || k === 'egreso' || k === 'vencimiento' || k === 'ingreso_demanda' || k === 'ingreso_empresa';
const siNo = [
  { valor: 'si' as const, etiqueta: 'Sí' },
  { valor: 'no' as const, etiqueta: 'No' },
];

function Formulario({ inicial, onGuardar, onCancelar }: { inicial: DatosEscenarios; onGuardar: (d: DatosEscenarios) => Promise<void>; onCancelar?: () => void }) {
  const ancha = useEscritorio();
  const [textos, setTextos] = useState(
    () =>
      Object.fromEntries(
        CAMPOS.map(({ clave }) => [clave, esFecha(clave) ? formatoCorto(inicial[clave]) : inicial[clave] ? inicial[clave].toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '']),
      ) as Record<Clave, string>,
  );
  const [aviso, setAviso] = useState(inicial.aviso_vencimiento);
  const [preaviso, setPreaviso] = useState(inicial.preaviso);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const d: DatosEscenarios = { ...inicial, aviso_vencimiento: aviso, preaviso, revisado: true, dudas: [] };
    for (const { clave, etiqueta } of CAMPOS) {
      const t = textos[clave].trim();
      if (esFecha(clave)) {
        const f = t ? leerFecha(t) : '';
        if (f === null) return setError(`Revisá «${etiqueta}»: escribila como 04/03/2019.`);
        d[clave] = f;
      } else {
        const n = leerNumero(t);
        if (n === null) return setError(`Revisá «${etiqueta}»: poné solo el número.`);
        d[clave] = n;
      }
    }
    const falta = faltaParaEscenarios(d, hoyISO());
    if (falta.length > 0) return setError(`Para calcularlo falta ${falta.join(', ')}.`);
    if (d.diferencias_probables > d.diferencias) return setError('Lo que podría prosperar no puede ser más que las diferencias que reclama.');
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
            <Campo etiqueta={etiqueta} ayuda={ayuda} value={textos[clave]} onChangeText={(t) => setTextos({ ...textos, [clave]: t })} inputMode={esFecha(clave) ? 'text' : 'decimal'} />
          </View>
        ))}
      </View>
      {textos.vencimiento.trim() ? (
        <Selector etiqueta="¿Hay constancia de que le avisaron el vencimiento, uno a dos meses antes?" opciones={siNo} valor={aviso ? 'si' : 'no'} onCambio={(v) => v && setAviso(v === 'si')} />
      ) : null}
      <Selector etiqueta="¿Le dieron el preaviso del despido?" opciones={siNo} valor={preaviso ? 'si' : 'no'} onCambio={(v) => v && setPreaviso(v === 'si')} />
      {error ? <Parrafo tinta={color.urgente}>{error}</Parrafo> : null}
      <View style={estilos.fila}>
        <Boton titulo="Calcular" chico cargando={guardando} onPress={guardar} />
        {onCancelar ? <Boton titulo="Cancelar" variante="suave" chico onPress={onCancelar} /> : null}
      </View>
    </View>
  );
}
