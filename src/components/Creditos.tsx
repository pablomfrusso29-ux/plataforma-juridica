// El contador de créditos a la vista, el aviso antes de cada trabajo con IA y la
// pantalla para comprar más. Por ahora solo en la copia de prueba y sin cobro.
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { formatoMonto } from '@/lib/honorarios';
import { alcanzaPara, cuantos, enteros, nivelDe, PAQUETES, planDe, PLANES, type Nivel, type Paquete } from '@/lib/saldoIA';
import { cambiarPrueba, CON_CREDITOS, empezarDeNuevo, refrescarSaldo, sumarDePrueba, useSaldoIA, type AvisoDeGasto } from '@/lib/useSaldoIA';

import { Icono } from './Icono';
import { Item, Seccion } from './secciones';
import { color, noche, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Casilla, Cargando, Pantalla, Selector, TextoSuave, useEscritorio } from './ui';

const irAComprar = () => router.push('/creditos');

/** Sobre el azul noche de las barras. */
const TINTA: Record<Nivel, string> = { bien: '#FFFFFF', pocos: '#FCD34D', nada: '#FCA5A5' };
const DICE: Record<Nivel, string> = { bien: '', pocos: '. Te quedan pocos', nada: '. No te quedan' };

/** Relee el saldo al cambiar de pantalla y cada minuto, porque la IA termina después. */
export function CuidarSaldo() {
  const { sesion } = useAuth();
  const userId = sesion?.user.id ?? null;
  const ruta = usePathname();
  useEffect(() => {
    if (!CON_CREDITOS) return;
    void refrescarSaldo(userId);
    const reloj = setInterval(() => void refrescarSaldo(userId), 60_000);
    return () => clearInterval(reloj);
  }, [userId, ruta]);
  return CON_CREDITOS ? <AvisoAntesDeEmpezar /> : null;
}

/**
 * Cuántos créditos quedan. En la computadora va en la barra del costado; en el
 * celular, arriba a la derecha.
 */
export function Contador({ alCostado }: { alCostado?: boolean }) {
  const { saldo } = useSaldoIA();
  if (!CON_CREDITOS || !saldo) return null;
  const nivel = nivelDe(saldo);
  const n = enteros(saldo.queda);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${cuantos(n)} de IA disponibles${DICE[nivel]}. Ver y comprar`}
      onPress={irAComprar}
      style={({ pressed }) => [
        { alignItems: 'center', justifyContent: 'center', borderRadius: radio.chico, borderWidth: 1, borderColor: nivel === 'bien' ? noche.linea : TINTA[nivel], backgroundColor: pressed ? noche.linea : noche.pildora },
        alCostado ? { minHeight: 64, paddingVertical: 8, marginTop: 8, gap: 2 } : { minHeight: 44, minWidth: 44, paddingHorizontal: 10, flexDirection: 'row', gap: 5 },
      ]}>
      <Icono nombre="creditos" tam={alCostado ? 20 : 16} tinta={TINTA[nivel]} />
      <Text style={{ fontSize: alCostado ? 18 : 15, lineHeight: alCostado ? 24 : 20, fontWeight: '700', color: TINTA[nivel] }}>{n}</Text>
      {alCostado ? <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: '600', color: noche.texto }}>{n === 1 ? 'crédito' : 'créditos'}</Text> : null}
    </Pressable>
  );
}

/** El de los encabezados internos: en la computadora ya está al costado. */
export function ContadorDelEncabezado() {
  return useEscritorio() ? null : (
    <View style={{ paddingRight: 12 }}>
      <Contador />
    </View>
  );
}

/** En «Hoy», cuando se están por acabar. */
export function QuedanPocos() {
  const { saldo } = useSaldoIA();
  if (!CON_CREDITOS || !saldo || nivelDe(saldo) === 'bien') return null;
  const n = enteros(saldo.queda);
  return (
    <Seccion titulo={n > 0 ? `Te ${n === 1 ? 'queda' : 'quedan'} ${cuantos(n)} de IA` : 'No te quedan créditos de IA'} urgente>
      <TextoSuave>{n > 0 ? 'Puede no alcanzar para el próximo análisis o escrito.' : 'La agenda, los plazos, la Biblioteca y las plantillas siguen funcionando.'}</TextoSuave>
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Comprar créditos" chico onPress={irAComprar} />
      </View>
    </Seccion>
  );
}

function AvisoAntesDeEmpezar() {
  const { aviso } = useSaldoIA();
  return aviso ? <VentanaDeAviso aviso={aviso} /> : null;
}

function Renglon({ rotulo, valor, tinta = color.texto }: { rotulo: string; valor: string; tinta?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.textoSuave }}>{rotulo}</Text>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: tinta }}>{valor}</Text>
    </View>
  );
}

function VentanaDeAviso({ aviso }: { aviso: AvisoDeGasto }) {
  const { gasto, saldo, responder } = aviso;
  const [solo, setSolo] = useState(false);
  const tiene = enteros(saldo.queda);
  const alcanza = saldo.queda >= gasto.creditos;
  const quedaria = enteros(saldo.queda - gasto.creditos);
  const justo = alcanza && nivelDe({ ...saldo, queda: saldo.queda - gasto.creditos }) !== 'bien';
  const cancelar = () => responder(false);
  const seguir = () => {
    if (solo) cambiarPrueba({ soloSiQuedanPocos: true });
    responder(true);
  };
  const comprar = () => {
    responder(false);
    irAComprar();
  };
  const titulo = alcanza ? (justo ? 'Se te están por acabar los créditos' : 'Antes de empezar') : 'No te alcanzan los créditos';
  return (
    <Modal transparent animationType="fade" visible onRequestClose={cancelar}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(15, 23, 42, 0.65)' }}>
        <View role="dialog" aria-modal aria-label={titulo} style={{ width: '100%', maxWidth: 440, maxHeight: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: color.superficie }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icono nombre={alcanza && !justo ? 'creditos' : 'alerta'} tam={22} tinta={alcanza ? (justo ? color.urgenteFuerte : color.primario) : color.peligro} />
              <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
                {titulo}
              </Text>
            </View>
            <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{gasto.nombre}</Text>
            <View style={{ gap: 6, padding: 12, borderRadius: radio.chico, backgroundColor: color.superficieSuave, borderWidth: 1, borderColor: color.borde }}>
              <Renglon rotulo="Gasta, más o menos" valor={cuantos(gasto.creditos)} />
              <Renglon rotulo="Tenés" valor={cuantos(tiene)} />
              {alcanza ? (
                <Renglon rotulo="Te quedarían" valor={cuantos(quedaria)} tinta={justo ? color.urgente : color.texto} />
              ) : (
                <Renglon rotulo="Te faltan" valor={cuantos(Math.ceil(gasto.creditos - saldo.queda))} tinta={color.peligro} />
              )}
            </View>
            {gasto.sinMedir ? <TextoSuave chico>Este trabajo todavía no se midió: el gasto puede ser bastante distinto.</TextoSuave> : null}
            {!alcanza ? <TextoSuave chico>En esta copia de prueba podés seguir igual. En la versión final habría que comprar antes de empezar.</TextoSuave> : null}
            {alcanza && !justo ? <Casilla marcada={solo} onCambio={setSolo} texto="Avisarme solo cuando me queden pocos" /> : null}
            <View style={{ gap: 8 }}>
              {alcanza ? <Boton titulo="Empezar" onPress={seguir} /> : <Boton titulo="Comprar créditos" onPress={comprar} />}
              {justo ? <Boton titulo="Comprar créditos" variante="secundario" onPress={comprar} /> : null}
              {!alcanza ? <Boton titulo="Seguir igual, por ser prueba" variante="secundario" onPress={seguir} /> : null}
              <Boton titulo="Cancelar" variante="texto" onPress={cancelar} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// --- Pantalla ------------------------------------------------------------------------

export function PantallaCreditos() {
  const { saldo, prueba } = useSaldoIA();
  const [elegido, setElegido] = useState<Paquete>(PAQUETES[1]);
  const [listo, setListo] = useState<string | null>(null);
  const ancha = useEscritorio();
  const plan = planDe(prueba.plan);
  return (
    <Pantalla titulo="Créditos">
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Volver" icono="volver" variante="secundario" chico onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} />
      </View>
      {saldo ? (
        <Seccion titulo="Tus créditos de IA">
          <Text style={{ fontSize: 34, lineHeight: 42, fontWeight: '700', color: nivelDe(saldo) === 'bien' ? color.texto : nivelDe(saldo) === 'pocos' ? color.urgente : color.peligro }}>{cuantos(enteros(saldo.queda))}</Text>
          <Renglon rotulo={`Del plan ${plan.nombre} (${saldo.cupo} por mes)`} valor={String(enteros(saldo.delPlan))} />
          <Renglon rotulo="Comprados aparte" valor={String(enteros(saldo.comprados))} />
          <Renglon rotulo="Gastados este mes" valor={saldo.usado.toFixed(1).replace('.', ',')} />
          <TextoSuave chico>Primero se usan los del plan, que se renuevan el primer día de cada mes. Los comprados pasan al mes siguiente (la propuesta es que duren 12 meses).</TextoSuave>
        </Seccion>
      ) : (
        <Cargando />
      )}

      <Seccion titulo="Comprar más">
        <Aviso tono="primario" texto="Precios de propuesta, sin decidir. Todavía no se cobra nada." />
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {PAQUETES.map((p) => {
            const activo = p.creditos === elegido.creditos;
            return (
              <Pressable
                key={p.creditos}
                accessibilityRole="radio"
                aria-checked={activo}
                onPress={() => {
                  setElegido(p);
                  setListo(null);
                }}
                style={{ flexGrow: 1, flexBasis: ancha ? 380 : '100%', gap: 4, padding: 14, borderRadius: radio.medio, borderWidth: 2, borderColor: activo ? color.primarioVivo : color.borde, backgroundColor: activo ? color.primarioSuave : color.superficie }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>{cuantos(p.creditos)}</Text>
                  <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.primario }}>{formatoMonto(p.precio, 'ARS')}</Text>
                </View>
                <TextoSuave chico>{`${formatoMonto(Math.round(p.precio / p.creditos), 'ARS')} cada uno. ${alcanzaPara(p.creditos)}`}</TextoSuave>
              </Pressable>
            );
          })}
        </View>
        {listo ? <Aviso tono="primario" texto={listo} /> : null}
        <Boton
          titulo={`Sumar ${cuantos(elegido.creditos)} de prueba, sin pagar`}
          deshabilitado={!saldo}
          onPress={() => {
            sumarDePrueba(elegido.creditos);
            setListo(`Se sumaron ${cuantos(elegido.creditos)} de prueba. En la versión final, acá se abriría el pago.`);
          }}
        />
      </Seccion>

      <Seccion titulo="Para probar">
        <TextoSuave chico>Esto solo se ve en la copia de prueba y queda en este dispositivo. Lo que gasta la IA sí es real.</TextoSuave>
        <Selector
          etiqueta="Ver la app como si tuvieras el plan"
          opciones={PLANES.map((p) => ({ valor: p.id, etiqueta: `${p.nombre} (${p.creditos})` }))}
          valor={prueba.plan}
          onCambio={(v) => v && cambiarPrueba({ plan: v })}
        />
        <Casilla marcada={prueba.soloSiQuedanPocos} onCambio={(v) => cambiarPrueba({ soloSiQuedanPocos: v })} texto="Avisarme antes de cada trabajo solo cuando me queden pocos créditos" />
        <Item>
          <BotonBorrar
            titulo="Volver a empezar el contador"
            onConfirmar={() => {
              empezarDeNuevo();
              setListo(null);
            }}
          />
        </Item>
      </Seccion>
    </Pantalla>
  );
}
