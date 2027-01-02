// Piezas de honorarios y tiempo: cronómetro, resumen del mes y formularios.
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import {
  type DatosAcuerdo,
  cargarTiempo,
  crearAcuerdo,
  iniciarCronometro,
  pararCronometro,
  registrarCobro,
} from '@/lib/datos';
import { hoyISO, leerFecha } from '@/lib/fechas';
import {
  type AcuerdoHonorarios,
  type ModalidadHonorarios,
  type RegistroTiempo,
  type ResumenMes,
  NOMBRE_MODALIDAD,
  describirAcuerdo,
  formatoHoras,
  formatoMonto,
  leerMonto,
} from '@/lib/honorarios';

import { Desplegable } from './secciones';
import { color } from './tema';
import { Aviso, Boton, Campo, Selector, TextoSuave } from './ui';

function reloj(desde: string, ahora: number): string {
  const s = Math.max(0, Math.floor((ahora - new Date(desde).getTime()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  return [h, m, seg].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * Cronómetro del cliente (o del caso). `enMarcha` es el registro abierto de
 * este cliente, si lo hay; al parar, la base calcula los minutos.
 */
export function Cronometro({
  clienteId,
  casoId,
  enMarcha,
  onCambio,
}: {
  clienteId: string;
  casoId?: string | null;
  enMarcha: RegistroTiempo | null;
  onCambio: () => void;
}) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enMarcha) return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [enMarcha]);

  const ejecutar = async (f: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    try {
      await f();
      onCambio();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {enMarcha?.inicio ? (
          <>
            <Text
              accessibilityLabel="Tiempo del cronómetro"
              style={{ fontSize: 20, fontWeight: '600', color: color.primario, fontVariant: ['tabular-nums'] }}>
              {reloj(enMarcha.inicio, ahora)}
            </Text>
            <Boton titulo="Parar" chico cargando={ocupado} onPress={() => ejecutar(() => pararCronometro(enMarcha.id))} />
          </>
        ) : (
          <Boton
            titulo="Iniciar cronómetro"
            variante="secundario"
            chico
            cargando={ocupado}
            onPress={() => ejecutar(() => iniciarCronometro({ cliente_id: clienteId, caso_id: casoId ?? null }))}
          />
        )}
      </View>
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}

export function montos(m: Record<string, number>): string {
  const partes = Object.entries(m).map(([moneda, n]) => formatoMonto(n, moneda));
  return partes.length ? partes.join(' + ') : formatoMonto(0);
}

function Cifra({ rotulo, valor, tono }: { rotulo: string; valor: string; tono?: 'urgente' | 'ok' }) {
  return (
    <View style={{ minWidth: 130, flexGrow: 1, gap: 2 }}>
      <TextoSuave chico>{rotulo}</TextoSuave>
      <Text
        style={{
          fontSize: 17,
          fontWeight: '600',
          color: tono === 'urgente' ? color.urgente : tono === 'ok' ? color.ok : color.texto,
        }}>
        {valor}
      </Text>
    </View>
  );
}

/** Las cuatro cifras del mes y los avisos. */
export function CifrasDelMes({ r }: { r: ResumenMes }) {
  const debe = Object.values(r.saldo).some((n) => n > 0);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Cifra rotulo="Tiempo del mes" valor={formatoHoras(r.minutos)} />
        <Cifra rotulo="Pactado del mes" valor={montos(r.pactado)} />
        <Cifra rotulo="Cobrado del mes" valor={montos(r.cobrado)} tono="ok" />
        <Cifra rotulo="Saldo pendiente" valor={montos(r.saldo)} tono={debe ? 'urgente' : undefined} />
      </View>
      {r.alertas.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      {r.cuotaLitis.map((a) => (
        <TextoSuave key={a.id} chico>
          Cuota litis: {a.porcentaje} % al cerrar el caso (no suma al saldo hasta que lo cobres).
        </TextoSuave>
      ))}
    </View>
  );
}

export function FormAcuerdo({
  clienteId,
  casos,
  onGuardado,
}: {
  clienteId: string;
  casos: { id: string; titulo: string }[];
  onGuardado: () => void;
}) {
  const [modalidad, setModalidad] = useState<ModalidadHonorarios>('consulta');
  const [casoId, setCasoId] = useState<string | null>(null);
  const [moneda, setMoneda] = useState<'ARS' | 'USD'>('ARS');
  const [monto, setMonto] = useState('');
  const [cuotas, setCuotas] = useState('1');
  const [horas, setHoras] = useState('');
  const [consultas, setConsultas] = useState('');
  const [porcentaje, setPorcentaje] = useState('');
  const [desde, setDesde] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const necesitaCaso = modalidad === 'caso' || modalidad === 'cuota_litis';

  return (
    <Desplegable titulo="Agregar acuerdo de honorarios">
      {(cerrar) => (
        <>
          <Selector
            etiqueta="Cómo se cobra"
            opciones={(Object.keys(NOMBRE_MODALIDAD) as ModalidadHonorarios[]).map((m) => ({ valor: m, etiqueta: NOMBRE_MODALIDAD[m] }))}
            valor={modalidad}
            onCambio={(v) => v && setModalidad(v)}
          />
          {casos.length > 0 ? (
            <Selector
              etiqueta={necesitaCaso ? 'Caso' : 'Caso (opcional: si no, vale para todo el cliente)'}
              opciones={casos.map((k) => ({ valor: k.id, etiqueta: k.titulo }))}
              valor={casoId}
              onCambio={setCasoId}
              permitirVacio
            />
          ) : necesitaCaso ? (
            <TextoSuave chico>Primero abrí el caso: este tipo de acuerdo va atado a un caso.</TextoSuave>
          ) : null}
          {modalidad !== 'cuota_litis' ? (
            <>
              <Selector
                etiqueta="Moneda"
                opciones={[
                  { valor: 'ARS', etiqueta: 'Pesos' },
                  { valor: 'USD', etiqueta: 'Dólares' },
                ]}
                valor={moneda}
                onCambio={(v) => v && setMoneda(v)}
              />
              <Campo
                etiqueta={modalidad === 'abono' ? 'Monto por mes' : modalidad === 'consulta' ? 'Monto por consulta' : 'Monto total del caso'}
                value={monto}
                onChangeText={setMonto}
                placeholder="Ej.: 150.000"
                keyboardType="decimal-pad"
              />
            </>
          ) : (
            <Campo
              etiqueta="Porcentaje de lo que se obtenga"
              value={porcentaje}
              onChangeText={setPorcentaje}
              placeholder="Ej.: 20"
              keyboardType="decimal-pad"
            />
          )}
          {modalidad === 'caso' ? (
            <Campo etiqueta="Cuotas (1 = de una vez)" value={cuotas} onChangeText={setCuotas} keyboardType="number-pad" />
          ) : null}
          {modalidad === 'abono' ? (
            <>
              <Campo etiqueta="Horas incluidas por mes (opcional)" value={horas} onChangeText={setHoras} keyboardType="decimal-pad" />
              <Campo
                etiqueta="Consultas incluidas por mes (opcional)"
                value={consultas}
                onChangeText={setConsultas}
                keyboardType="number-pad"
              />
            </>
          ) : null}
          <Campo
            etiqueta="Desde"
            value={desde}
            onChangeText={setDesde}
            placeholder="dd/mm/aaaa (vacío: hoy)"
            keyboardType="numbers-and-punctuation"
          />
          <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                const fecha = desde.trim() ? leerFecha(desde) : hoyISO();
                if (!fecha) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                if (necesitaCaso && !casoId) return setError('Elegí el caso.');
                const datos: DatosAcuerdo = {
                  cliente_id: clienteId,
                  caso_id: casoId,
                  modalidad,
                  moneda,
                  monto: null,
                  cuotas: null,
                  horas_incluidas: null,
                  consultas_incluidas: null,
                  porcentaje: null,
                  desde: fecha,
                  hasta: null,
                  notas: notas.trim() || null,
                };
                if (modalidad === 'cuota_litis') {
                  const p = leerMonto(porcentaje);
                  if (p == null || p <= 0 || p > 100) return setError('Escribí un porcentaje entre 0 y 100.');
                  datos.porcentaje = p;
                } else {
                  const m = leerMonto(monto);
                  if (m == null) return setError('Escribí el monto.');
                  datos.monto = m;
                }
                if (modalidad === 'caso') {
                  const c = Number(cuotas || '1');
                  if (!Number.isInteger(c) || c < 1 || c > 120) return setError('Las cuotas van de 1 a 120.');
                  datos.cuotas = c;
                }
                if (modalidad === 'abono') {
                  if (horas.trim()) {
                    const h = leerMonto(horas);
                    if (h == null) return setError('Las horas incluidas no son válidas.');
                    datos.horas_incluidas = h;
                  }
                  if (consultas.trim()) {
                    const c = Number(consultas);
                    if (!Number.isInteger(c) || c < 0) return setError('Las consultas incluidas no son válidas.');
                    datos.consultas_incluidas = c;
                  }
                }
                setGuardando(true);
                try {
                  await crearAcuerdo(datos);
                  setMonto('');
                  setPorcentaje('');
                  setHoras('');
                  setConsultas('');
                  setNotas('');
                  setDesde('');
                  setError(null);
                  cerrar();
                  onGuardado();
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                } finally {
                  setGuardando(false);
                }
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

export function FormTiempo({
  clienteId,
  casos,
  onGuardado,
}: {
  clienteId: string;
  casos: { id: string; titulo: string }[];
  onGuardado: () => void;
}) {
  const [horas, setHoras] = useState('');
  const [minutos, setMinutos] = useState('');
  const [fecha, setFecha] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [casoId, setCasoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Cargar tiempo a mano">
      {(cerrar) => (
        <>
          <Campo
            etiqueta="Qué hiciste"
            value={descripcion}
            onChangeText={setDescripcion}
            placeholder="Ej.: Llamada con el cliente, lectura del contrato"
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Horas" value={horas} onChangeText={setHoras} keyboardType="number-pad" placeholder="0" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Minutos" value={minutos} onChangeText={setMinutos} keyboardType="number-pad" placeholder="30" />
            </View>
          </View>
          <Campo
            etiqueta="Fecha"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa (vacío: hoy)"
            keyboardType="numbers-and-punctuation"
          />
          {casos.length > 0 ? (
            <Selector
              etiqueta="Caso (opcional)"
              opciones={casos.map((k) => ({ valor: k.id, etiqueta: k.titulo }))}
              valor={casoId}
              onCambio={setCasoId}
              permitirVacio
            />
          ) : null}
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                const total = Number(horas || '0') * 60 + Number(minutos || '0');
                if (!Number.isFinite(total) || total <= 0) return setError('Escribí las horas o los minutos.');
                const iso = fecha.trim() ? leerFecha(fecha) : hoyISO();
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                setGuardando(true);
                try {
                  await cargarTiempo({
                    cliente_id: clienteId,
                    caso_id: casoId,
                    fecha: iso,
                    minutos: total,
                    descripcion: descripcion.trim() || null,
                  });
                  setHoras('');
                  setMinutos('');
                  setFecha('');
                  setDescripcion('');
                  setError(null);
                  cerrar();
                  onGuardado();
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                } finally {
                  setGuardando(false);
                }
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

export function FormCobro({
  clienteId,
  acuerdos,
  boton,
  onGuardado,
}: {
  clienteId: string;
  acuerdos: AcuerdoHonorarios[];
  boton?: boolean;
  onGuardado: () => void;
}) {
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<'ARS' | 'USD'>('ARS');
  const [fecha, setFecha] = useState('');
  const [concepto, setConcepto] = useState('');
  const [medio, setMedio] = useState('');
  const [acuerdoId, setAcuerdoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Registrar un cobro" boton={boton}>
      {(cerrar) => (
        <>
          <Selector
            etiqueta="Moneda"
            opciones={[
              { valor: 'ARS', etiqueta: 'Pesos' },
              { valor: 'USD', etiqueta: 'Dólares' },
            ]}
            valor={moneda}
            onCambio={(v) => v && setMoneda(v)}
          />
          <Campo etiqueta="Monto" value={monto} onChangeText={setMonto} placeholder="Ej.: 150.000" keyboardType="decimal-pad" />
          <Campo
            etiqueta="Fecha"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa (vacío: hoy)"
            keyboardType="numbers-and-punctuation"
          />
          <Campo etiqueta="Concepto (opcional)" value={concepto} onChangeText={setConcepto} placeholder="Ej.: Abono de diciembre" />
          <Campo etiqueta="Medio (opcional)" value={medio} onChangeText={setMedio} placeholder="Ej.: Transferencia" />
          {acuerdos.length > 0 ? (
            <Selector
              etiqueta="A cuenta de (opcional)"
              opciones={acuerdos.map((a) => ({ valor: a.id, etiqueta: describirAcuerdo(a) }))}
              valor={acuerdoId}
              onCambio={setAcuerdoId}
              permitirVacio
            />
          ) : null}
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                const m = leerMonto(monto);
                if (m == null || m <= 0) return setError('Escribí el monto.');
                const iso = fecha.trim() ? leerFecha(fecha) : hoyISO();
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                const acuerdo = acuerdos.find((a) => a.id === acuerdoId);
                setGuardando(true);
                try {
                  await registrarCobro({
                    cliente_id: clienteId,
                    caso_id: acuerdo?.caso_id ?? null,
                    acuerdo_id: acuerdoId,
                    fecha: iso,
                    monto: m,
                    moneda,
                    concepto: concepto.trim() || null,
                    medio: medio.trim() || null,
                  });
                  setMonto('');
                  setFecha('');
                  setConcepto('');
                  setMedio('');
                  setError(null);
                  cerrar();
                  onGuardado();
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                } finally {
                  setGuardando(false);
                }
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}
