import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { OrigenDelPlazo } from '@/components/OrigenDelPlazo';
import { SeguimientoDelPlazo } from '@/components/SeguimientoDelPlazo';
import { SelectorDePlazo, usePlazo } from '@/components/SelectorDePlazo';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Columnas, Etiqueta, Pantalla, Rotulo, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { borrarVencimiento, corregirVencimiento, marcarVencimiento, obtenerVencimiento, type VencimientoAbierto } from '@/lib/datos';
import { diasEntre, formatoCorto, formatoLargo, hoyISO, leerFecha } from '@/lib/fechas';
import { regimenesDe, tienePlazos } from '@/lib/plazos';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';
import { claseDelVencimiento, origenDelVencimiento, plazosComunes, regimenDelExpediente } from '@/lib/vencimientos';

/** Un vencimiento abierto: qué es, de dónde sale la fecha y cómo corregirla. */
export function DetalleVencimiento({ id }: { id: string }) {
  const { datos: v, error, cargando, recargar } = useCarga(() => obtenerVencimiento(id), id);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [errorAccion, setError] = useState<string | null>(null);
  const mia = useMiJurisdiccion();

  if (!v || v.id !== id) {
    return (
      <Pantalla titulo="Vencimiento">
        {error ? <Aviso texto={error} /> : cargando ? <Cargando /> : <Aviso texto="Este vencimiento ya no está." />}
        {cargando ? null : <Boton titulo="Ir a Hoy" variante="secundario" onPress={() => router.navigate('/')} />}
      </Pantalla>
    );
  }

  async function accion(f: () => Promise<unknown>) {
    setError(null);
    try {
      await f();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  const exp = v.expedientes;
  const origen = origenDelVencimiento(v, exp, mia && tienePlazos(mia) ? mia : 'tdf', v.movimientos?.fecha ?? null);
  const dif = diasEntre(hoyISO(), v.fecha);
  const r = origen?.resultado ?? null;
  const distinta = !!r && r.vencimiento !== v.fecha;
  const falta = v.cumplido
    ? null
    : dif < 0
      ? `Venció hace ${-dif} ${dif === -1 ? 'día' : 'días'}`
      : dif === 0
        ? 'Es hoy'
        : dif === 1
          ? 'Es mañana'
          : `Faltan ${dif} días corridos`;

  return (
    <Pantalla doble titulo="Vencimiento">
      <Columnas
        izquierda={
          <>
          <Tarjeta style={{ gap: 10 }}>
            <Subtitulo>{v.titulo}</Subtitulo>
            {exp ? <TextoSuave>{exp.caratula}</TextoSuave> : null}
            <TextoSuave>
              {[v.casos?.clientes?.nombre, exp ? exp.numero && `Exp. ${exp.numero}` : v.casos?.titulo, exp && NOMBRE_JURISDICCION[exp.jurisdiccion]].filter(Boolean).join(' · ')}
            </TextoSuave>
            {v.cumplido ? <Etiqueta texto="Cumplido" tono="ok" /> : falta ? <Etiqueta texto={falta} tono={dif < 0 ? 'peligro' : dif <= 1 ? 'urgente' : 'neutro'} /> : null}
            {errorAccion ? <Aviso texto={errorAccion} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Boton
                titulo={v.cumplido ? 'Volver a pendiente' : 'Marcar como cumplido'}
                icono="hecho"
                chico
                onPress={async () => {
                  await accion(() => marcarVencimiento(v.id, !v.cumplido));
                  await recargar();
                }}
              />
              {corrigiendo ? null : <Boton titulo="Corregir" variante="secundario" chico onPress={() => setCorrigiendo(true)} />}
              {v.casos ? (
                <Boton
                  titulo={exp ? 'Ir al expediente' : 'Ir al caso'}
                  variante="secundario"
                  chico
                  onPress={() => {
                    const caso = { clienteId: v.casos!.cliente_id, casoId: v.casos!.id };
                    router.push(
                      exp
                        ? { pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: { ...caso, id: exp.id } }
                        : { pathname: '/clientes/[clienteId]/casos/[casoId]', params: { ...caso, vista: 'plazos' } },
                      { withAnchor: true },
                    );
                  }}
                />
              ) : null}
              <Boton
                titulo="Ver en el calendario"
                variante="secundario"
                chico
                onPress={() => router.navigate({ pathname: '/', params: { vista: 'calendario', dia: v.fecha } })}
              />
            </View>
            <BotonBorrar
              onConfirmar={async () => {
                if (await accion(() => borrarVencimiento(v.id))) router.navigate('/');
              }}
            />
          </Tarjeta>
          {v.seguimiento ? <SeguimientoDelPlazo v={{ ...v, seguimiento: v.seguimiento }} onCambio={recargar} /> : null}
          </>
        }
        derecha={
          corrigiendo ? (
            <Corregir
              v={v}
              origen={origen}
              regimenInicial={(origen?.regimen ?? (exp && regimenDelExpediente(exp)) ?? regimenesDe(mia && tienePlazos(mia) ? mia : 'tdf')[0]).id}
              alCancelar={() => setCorrigiendo(false)}
              alGuardar={async () => {
                await recargar();
                setCorrigiendo(false);
              }}
            />
          ) : r && origen && !distinta ? (
            <OrigenDelPlazo resultado={r} regimen={origen.regimen} regla={origen.regla} fuente={origen.fuente} norma={v.norma} />
          ) : (
            <Tarjeta urgente style={{ gap: 8 }}>
              <Rotulo>{claseDelVencimiento(v) === 'audiencia' ? 'Es el' : 'Vence el'}</Rotulo>
              <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color.urgente }}>
                {formatoLargo(v.fecha)} de {v.fecha.slice(0, 4)}
              </Text>
              {distinta ? (
                <TextoSuave>
                  Esta fecha es distinta de la que da la cuenta: {r.dias} días desde el {formatoCorto(r.notificacion)} vencen el {formatoCorto(r.vencimiento)}.
                </TextoSuave>
              ) : null}
              {v.norma ? <TextoSuave>{v.norma}</TextoSuave> : null}
              {!origen && v.origen === 'calculado' && v.cuenta_desde ? <TextoSuave>Se cuenta desde el {formatoCorto(v.cuenta_desde)}.</TextoSuave> : null}
              {!origen && v.origen !== 'calculado' ? <TextoSuave>Fecha cargada a mano.</TextoSuave> : null}
              {origen && !origen.inicio ? (
                <TextoSuave>
                  Son {v.plazo_dias} días, pero no quedó guardado desde cuándo corren. Tocá «Corregir», poné esa fecha y vas a ver la cuenta día por día.
                </TextoSuave>
              ) : null}
            </Tarjeta>
          )
        }
      />
    </Pantalla>
  );
}

function Corregir({
  v,
  origen,
  regimenInicial,
  alCancelar,
  alGuardar,
}: {
  v: VencimientoAbierto;
  origen: ReturnType<typeof origenDelVencimiento>;
  regimenInicial: string;
  alCancelar: () => void;
  alGuardar: () => Promise<void>;
}) {
  const [modo, setModo] = useState<'cuenta' | 'mano'>(origen ? 'cuenta' : 'mano');
  const [regimenId, setRegimen] = useState(regimenInicial);
  const plazo = usePlazo(regimenId, {
    reglaId: origen ? (origen.regla?.id ?? 'otro') : null,
    desde: origen?.inicio ?? null,
    dias: v.plazo_dias,
    norma: v.norma,
  });
  const [fecha, setFecha] = useState(formatoCorto(v.fecha));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aMano = modo === 'mano';
  const dia = leerFecha(fecha);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      if (aMano) await corregirVencimiento(v.id, { fecha: dia!, ...(origen?.inicio ? { cuenta_desde: origen.inicio } : {}) });
      else await corregirVencimiento(v.id, { ...plazo.calculado!, origen: 'calculado' });
      await alGuardar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  return (
    <>
      <Tarjeta style={{ gap: 16 }}>
        <Subtitulo>Corregir</Subtitulo>
        <Selector
          opciones={[
            { valor: 'cuenta', etiqueta: 'Rehacer la cuenta' },
            { valor: 'mano', etiqueta: 'Poner la fecha a mano' },
          ]}
          valor={modo}
          onCambio={(x) => x && setModo(x)}
        />
        {aMano ? (
          <Campo etiqueta="Fecha" value={fecha} onChangeText={setFecha} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
        ) : (
          <SelectorDePlazo key={regimenId} plazo={plazo} onRegimen={v.expedientes ? undefined : setRegimen} comunes={plazosComunes(v.expedientes, plazo.regimen)} />
        )}
        {error ? <Aviso texto={error} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Boton titulo="Guardar" cargando={guardando} deshabilitado={aMano ? !dia : !plazo.calculado} onPress={guardar} />
          <Boton titulo="Cancelar" variante="suave" onPress={alCancelar} />
        </View>
      </Tarjeta>
      {!aMano && plazo.resultado ? <OrigenDelPlazo resultado={plazo.resultado} regimen={plazo.regimen} regla={plazo.regla} norma={plazo.norma} /> : null}
    </>
  );
}
