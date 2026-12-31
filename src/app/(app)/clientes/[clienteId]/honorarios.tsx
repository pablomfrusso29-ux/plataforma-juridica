import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CifrasDelMes, Cronometro, FormAcuerdo, FormCobro, FormTiempo } from '@/components/Honorarios';
import { MensajeDePago } from '@/components/cliente/MensajeDePago';
import { ReciboDeCobro } from '@/components/cliente/ReciboDeCobro';
import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Campo, Etiqueta, Pantalla, TextoSuave } from '@/components/ui';
import {
  borrarAcuerdo,
  borrarCobro,
  borrarTiempo,
  corregirTiempo,
  honorariosDeCliente,
  listarCasosDeCliente,
  obtenerCliente,
  terminarAcuerdo,
} from '@/lib/datos';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import {
  type RegistroTiempo,
  NOMBRE_MODALIDAD,
  NOMBRE_ORIGEN,
  describirAcuerdo,
  formatoHoras,
  formatoMonto,
  mesDe,
  nombreMes,
  resumenDelMes,
  sumarMeses,
  vigenteEnMes,
} from '@/lib/honorarios';
import { mensajeDeSaldo } from '@/lib/recibos';
import { useCarga } from '@/lib/useCarga';

export default function HonorariosCliente() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [cliente, casos, h] = await Promise.all([
      obtenerCliente(clienteId),
      listarCasosDeCliente(clienteId),
      honorariosDeCliente(clienteId),
    ]);
    return { cliente, casos, ...h };
  }, clienteId);
  const [mes, setMes] = useState(() => mesDe(hoyISO()));
  const [recordando, setRecordando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.cliente) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El cliente no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const r = resumenDelMes({ mes, ...datos });
  const casos = datos.casos.map((k) => ({ id: k.id, titulo: k.titulo }));
  const tituloCaso = (id: string | null) => datos.casos.find((k) => k.id === id)?.titulo;
  const delMes = datos.registros.filter((x) => mesDe(x.fecha) === mes && x.minutos != null);
  const cobrosDelMes = datos.cobros.filter((c) => mesDe(c.fecha) === mes);
  // Siempre el saldo de hoy, aunque se esté mirando otro mes.
  const recordatorio = mensajeDeSaldo(resumenDelMes({ ...datos, mes: mesDe(hoyISO()) }).saldo);
  const { cliente } = datos;
  const esEsteMes = mes === mesDe(hoyISO());
  const accion = async (f: () => Promise<void>) => {
    try {
      await f();
      setErrorAccion(null);
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Pantalla arriba={false} titulo={datos.cliente.nombre}>
      <Stack.Screen options={{ title: 'Honorarios y tiempo' }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Boton titulo="‹ Anterior" variante="texto" chico onPress={() => setMes(sumarMeses(mes, -1))} />
        <Text style={{ fontSize: 18, fontWeight: '600', color: color.texto }}>{nombreMes(mes)}</Text>
        <Boton titulo="Siguiente ›" variante="texto" chico deshabilitado={esEsteMes} onPress={() => setMes(sumarMeses(mes, 1))} />
      </View>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Seccion titulo="Resumen del mes">
        <CifrasDelMes r={r} />
        {Object.keys(r.minutosPorOrigen).length > 0 ? (
          <View style={{ gap: 2 }}>
            {(Object.entries(r.minutosPorOrigen) as [RegistroTiempo['origen'], number][]).map(([o, m]) => (
              <TextoSuave key={o} chico>
                {NOMBRE_ORIGEN[o]}: {formatoHoras(m)}
              </TextoSuave>
            ))}
          </View>
        ) : null}
        {esEsteMes ? <Cronometro clienteId={clienteId} enMarcha={r.cronometro} onCambio={recargar} /> : null}
      </Seccion>

      <Seccion titulo="Acuerdos de honorarios">
        {datos.acuerdos.length === 0 ? (
          <TextoSuave>
            Cargá cómo le cobrás a este cliente. Se pueden combinar: por consulta, por caso completo, abono mensual y cuota
            litis.
          </TextoSuave>
        ) : null}
        {datos.acuerdos.map((a) => (
          <Item key={a.id}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <Etiqueta texto={NOMBRE_MODALIDAD[a.modalidad]} tono={vigenteEnMes(a, mes) ? 'primario' : 'neutro'} />
              {a.hasta ? <Etiqueta texto={`Terminó el ${formatoCorto(a.hasta)}`} /> : null}
            </View>
            <Text style={{ fontSize: 14, color: color.texto }}>{describirAcuerdo(a)}</Text>
            <TextoSuave chico>
              {[tituloCaso(a.caso_id) && `Caso: ${tituloCaso(a.caso_id)}`, `Desde ${formatoCorto(a.desde)}`, a.notas]
                .filter(Boolean)
                .join(' · ')}
            </TextoSuave>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {!a.hasta ? (
                <Boton titulo="Terminar hoy" variante="texto" chico onPress={() => accion(() => terminarAcuerdo(a.id, hoyISO()))} />
              ) : null}
              <BotonBorrar onConfirmar={() => accion(() => borrarAcuerdo(a.id))} />
            </View>
          </Item>
        ))}
        <FormAcuerdo clienteId={clienteId} casos={casos} onGuardado={recargar} />
      </Seccion>

      <Seccion titulo="Tiempo trabajado">
        <TextoSuave chico>
          Se suma solo: la duración de cada audio, cada análisis de consulta y cada búsqueda de normas y fallos (los minutos
          de análisis y búsqueda se eligen en Cuenta). Podés corregir cualquier registro.
        </TextoSuave>
        {delMes.length === 0 ? <TextoSuave>Sin tiempo registrado en {nombreMes(mes)}.</TextoSuave> : null}
        {delMes.map((x) => (
          <FilaTiempo
            key={x.id}
            x={x}
            caso={tituloCaso(x.caso_id)}
            onCorregir={(m) => accion(() => corregirTiempo(x.id, m))}
            onBorrar={() => accion(() => borrarTiempo(x.id))}
          />
        ))}
        <FormTiempo clienteId={clienteId} casos={casos} onGuardado={recargar} />
      </Seccion>

      <Seccion titulo="Cobros">
        {cobrosDelMes.length === 0 ? <TextoSuave>Sin cobros en {nombreMes(mes)}.</TextoSuave> : null}
        {cobrosDelMes.map((c) => (
          <Item key={c.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.ok }}>{formatoMonto(c.monto, c.moneda)}</Text>
              <TextoSuave chico>{formatoCorto(c.fecha)}</TextoSuave>
            </View>
            {c.concepto || c.medio ? <TextoSuave chico>{[c.concepto, c.medio].filter(Boolean).join(' · ')}</TextoSuave> : null}
            <ReciboDeCobro cobro={c} cliente={cliente} caso={tituloCaso(c.caso_id)} />
            <BotonBorrar onConfirmar={() => accion(() => borrarCobro(c.id))} />
          </Item>
        ))}
        {recordatorio && recordando ? <MensajeDePago cliente={cliente} inicial={recordatorio} onCerrar={() => setRecordando(false)} /> : null}
        {recordatorio && !recordando ? (
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Recordarle el saldo" icono="whatsapp" variante="exito" chico onPress={() => setRecordando(true)} />
          </View>
        ) : null}
        <FormCobro clienteId={clienteId} acuerdos={datos.acuerdos} onGuardado={recargar} />
      </Seccion>
    </Pantalla>
  );
}

function FilaTiempo({
  x,
  caso,
  onCorregir,
  onBorrar,
}: {
  x: RegistroTiempo;
  caso?: string;
  onCorregir: (minutos: number) => Promise<void>;
  onBorrar: () => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(String(x.minutos ?? ''));
  const [guardando, setGuardando] = useState(false);
  return (
    <Item>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ fontSize: 14, color: color.texto, flex: 1 }}>{x.descripcion ?? NOMBRE_ORIGEN[x.origen]}</Text>
        <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>{formatoHoras(x.minutos ?? 0)}</Text>
      </View>
      <TextoSuave chico>{[formatoCorto(x.fecha), NOMBRE_ORIGEN[x.origen], caso && `Caso: ${caso}`].filter(Boolean).join(' · ')}</TextoSuave>
      {editando ? (
        <View style={{ gap: 8 }}>
          <Campo etiqueta="Minutos" value={valor} onChangeText={setValor} keyboardType="number-pad" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                const n = Number(valor);
                if (!Number.isFinite(n) || n < 0) return;
                setGuardando(true);
                await onCorregir(n);
                setGuardando(false);
                setEditando(false);
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={() => setEditando(false)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Boton titulo="Corregir" variante="texto" chico onPress={() => setEditando(true)} />
          <BotonBorrar onConfirmar={onBorrar} />
        </View>
      )}
    </Item>
  );
}
