// «Qué decirle a tu cliente»: los caminos, lo que se necesita para cada uno y lo que
// no hace falta, todo junto. De ahí sale la hoja corta que recibe el cliente, que el
// abogado corrige y manda él. Los textos se arman en lib/hoja-cliente.ts.
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Icono } from '@/components/Icono';
import type { Camino } from '@/components/recorrido/Evaluar';
import { color } from '@/components/tema';
import { Aviso, Boton, Casilla, useEscritorio } from '@/components/ui';
import { envioPara, esCasoProtegido, medioDelCaso } from '@/lib/avisosCliente';
import { casoParaPreguntar, guardarCambiosDeLaHoja, guardarDocumentosRecibidos, guardarMensajeAlCliente, pedirHoja } from '@/lib/datos';
import { exportarPdf } from '@/lib/exportar';
import { caminoElegido, conHecho, conTexto, diaEntero, hayQuePedirla, hojaEnCurso, hojaParaImprimir, hojaVieja, mensajeDeLaHoja, partesDelPapel, requisitosDe, seccionesDelCliente, yaEsta, type CambiosDeLaHoja, type HojaProblema, type Marca, type NormaDeLaHoja, type Requisito, type SeccionArmada } from '@/lib/hoja-cliente';
import { pesos } from '@/lib/liquidacion';
import { enlaceDeWhatsApp } from '@/lib/mensajeCliente';
import { conRecibido } from '@/lib/papeles-traidos';
import { fechasLimite } from '@/lib/que-hacer';
import type { Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { Bloque, estilos, Girando, Pregunta, Renglon, Subtitulo, type Destacado, type Vista } from './piezas';

const MARCAS: Record<Marca, { texto: string; fondo: string; tinta: string }> = {
  conviene: { texto: 'Conviene', fondo: color.okSuave, tinta: color.ok },
  a_la_par: { texto: 'Se puede intentar a la par', fondo: color.primarioSuave, tinta: color.primario },
  no_conviene: { texto: 'No conviene', fondo: color.peligroSuave, tinta: color.peligro },
};
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Paso = 'revisar' | 'mandada';

export function useHojaDelCliente({
  p,
  fila,
  puede,
  sola,
  ahora,
  hoy,
  camino,
  telefono,
  total,
  recargar,
  onCamino,
  onElegirOpcion,
  onComunicacion,
}: {
  p: Problema | null;
  /** Lo guardado; null si todavía no se pidió. */
  fila: HojaProblema | null;
  /** Hay análisis y la base tiene la tabla. */
  puede: boolean;
  /** Se pide sola: todavía no hay escritos. */
  sola: boolean;
  ahora: number;
  hoy: string;
  camino: Camino | null;
  telefono: string | null;
  /** Lo que da la liquidación, si hay. */
  total: number | null;
  recargar: () => Promise<void>;
  onCamino: (c: Camino) => void;
  onElegirOpcion: (paso: string, opcion: string) => void;
  /** Para acordar cómo escribirle, si el caso es de violencia. */
  onComunicacion: () => void;
}) {
  const [paso, setPaso] = useState<Paso | null>(null);
  /** Lo que cambió en esta visita, sobre qué versión de la hoja. */
  const [local, setLocal] = useState<{ de: string | null; cambios: CambiosDeLaHoja } | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [sinHoja, setSinHoja] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const pedida = useRef(false);

  const cambios = local && local.de === (fila?.hecho_at ?? null) ? local.cambios : (fila?.cambios ?? {});
  const hoja = puede && !sinHoja ? (fila?.hoja ?? null) : null;
  const armando = puede && !hoja && !sinHoja && (pidiendo || (!!fila && hojaEnCurso(fila, ahora)));

  async function pedir() {
    if (!p) return;
    setPidiendo(true);
    setFallo(null);
    try {
      await pedirHoja(p);
    } catch (e) {
      // Sin la hoja el caso sigue igual, con la pantalla de siempre.
      setFallo(mensajeDe(e));
    }
    await recargar();
    setPidiendo(false);
  }
  const falta = !!p && puede && sola && hayQuePedirla(fila, p, ahora);
  useEffect(() => {
    if (!falta || pedida.current) return;
    pedida.current = true;
    void pedir();
    // Una vez por visita: si falla, se pide con el botón.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [falta]);

  // Cómo acordaron escribirle. Hasta saberlo no se manda nada.
  const { datos: medio, error: errorDelMedio } = useCarga(async () => (paso && p ? { caso: p.caso_id ? await casoParaPreguntar(p.caso_id) : null } : null), `${p?.id}-${!!paso}`);

  const elegido = hoja ? caminoElegido(hoja, cambios, camino) : 0;
  const secciones = p && hoja ? seccionesDelCliente(p, hoja, cambios, elegido, hoy) : [];

  const cambiar = (c: CambiosDeLaHoja) => setLocal({ de: fila?.hecho_at ?? null, cambios: c });
  async function guardar(c: CambiosDeLaHoja = cambios) {
    cambiar(c);
    if (!p) return;
    try {
      await guardarCambiosDeLaHoja(p.id, c);
      setFallo(null);
    } catch (e) {
      setFallo(`No se guardó el cambio. ${mensajeDe(e)}`);
    }
  }
  function ir(a: Paso | null) {
    setFallo(null);
    setCopiado(false);
    setPaso(a);
    // En el celular se puede tocar el botón sin salir del campo.
    if (local) void guardar();
  }

  async function marcar(r: Requisito, esta: boolean) {
    if (!p) return;
    if (!r.papel) return guardar(conHecho(cambios, r.titulo, esta));
    setOcupado(r.titulo);
    try {
      await guardarDocumentosRecibidos(p.id, conRecibido(p, r.papel, esta));
      await recargar();
      setFallo(null);
    } catch (e) {
      setFallo(mensajeDe(e));
    } finally {
      setOcupado(null);
    }
  }

  const tiene = (r: Requisito) => (p ? yaEsta(r, p, cambios) : false);
  const filaDe = (r: Requisito) => (
    <Fila key={r.titulo} titulo={r.titulo} detalle={r.para_que} norma={r.norma} hecho={tiene(r)}>
      <Boton titulo={tiene(r) ? 'Deshacer' : 'Ya lo tengo'} accesible={`${tiene(r) ? 'Deshacer' : 'Ya lo tengo'}: ${r.titulo}`} variante="suave" chico cargando={ocupado === r.titulo} deshabilitado={!!ocupado} onPress={() => void marcar(r, !tiene(r))} />
    </Fila>
  );
  const avisoDeFallo = fallo ? <Aviso texto={fallo} /> : null;

  /** La hoja del abogado. `antes` va debajo del camino y `despues`, al final. */
  function laTuya({ antes, despues, principal, otro, nota }: { antes: ReactNode; despues: ReactNode; principal?: Destacado; otro: Vista['otro']; nota: string }): Vista {
    if (!p || !hoja) return { cuerpo: null, principal: null };
    const c = hoja.caminos[elegido];
    const grupos = [
      { titulo: 'Imprescindible', items: requisitosDe(hoja, c.imprescindible, tiene) },
      { titulo: 'Ayuda, pero no frena', items: requisitosDe(hoja, c.ayuda, tiene) },
    ].filter((g) => g.items.length);
    const fechas = fechasLimite(p, hoy);
    return {
      cuerpo: (
        <>
          <Pregunta ayuda="Los caminos, lo que se necesita para cada uno y lo que no hace falta.">Qué decirle a tu cliente</Pregunta>
          {avisoDeFallo}
          {hojaVieja(fila!, p) ? (
            <Renglon icono="reiterar" titulo="El análisis cambió después de armar esta hoja" detalle="Armarla de nuevo usa menos de 1 crédito y borra los textos que corregiste" accion="Armarla" ocupado={pidiendo || hojaEnCurso(fila!, ahora)} onPress={() => void pedir()} />
          ) : null}
          <View accessibilityRole="radiogroup" accessibilityLabel="Caminos" style={{ gap: 10 }}>
            {hoja.caminos.map((x, i) => (
              <TarjetaDeCamino
                key={x.titulo}
                titulo={x.titulo}
                marca={x.marca}
                elegido={i === elegido}
                onPress={() => {
                  void guardar({ ...cambios, camino: i });
                  if (!x.accion) return;
                  if (x.accion.opcion) onElegirOpcion(x.accion.paso, x.accion.opcion);
                  if (x.accion.escrito) onCamino({ escrito: x.accion.escrito, paso: x.accion.opcion ?? x.accion.paso });
                }}
              />
            ))}
          </View>
          <Bloque>
            {c.logra ? <Text selectable style={estilos.texto}>{c.logra}</Text> : null}
            {c.pasos.map((x, i) => (
              <View key={x} style={{ flexDirection: 'row', gap: 12 }}>
                <Text style={[estilos.texto, { fontWeight: '700', color: color.primario, minWidth: 16 }]}>{i + 1}</Text>
                <Text selectable style={[estilos.texto, { flex: 1 }]}>{x}</Text>
              </View>
            ))}
          </Bloque>
          {antes}
          {grupos.map((g) => (
            <Seccion key={g.titulo} titulo={g.titulo}>{g.items.map(filaDe)}</Seccion>
          ))}
          {c.no_hace_falta.length ? (
            <Seccion titulo="No hace falta">
              {c.no_hace_falta.map((x) => <Fila key={x.titulo} titulo={x.titulo} detalle={x.detalle} norma={x.norma} signo="–" />)}
            </Seccion>
          ) : null}
          <Seccion titulo="Para avisarle">
            {fechas.map((f) => (
              <Fila key={`${f.fecha}${f.para}`} signo="!" titulo={`${f.vencida ? 'Venció' : 'Tiene hasta'} el ${diaEntero(f.fecha)}`} detalle={`${f.porConfirmar ? 'Por confirmar. ' : ''}${f.origen}`} />
            ))}
            {c.avisos.map((x) => <Fila key={x.titulo} signo="!" titulo={x.titulo} detalle={x.detalle} norma={x.norma} />)}
            <Fila signo="!" titulo="Cuánto puede tardar" detalle="No tengo una fuente para decirlo. Si querés, poné tu estimación y va en la hoja.">
              <TextInput accessibilityLabel="Cuánto puede tardar" placeholder="Opcional" placeholderTextColor={color.textoAyuda} value={cambios.tarda ?? ''} onChangeText={(tarda) => cambiar({ ...cambios, tarda })} onBlur={() => void guardar()} style={[estilos.campo, { flexBasis: '100%', paddingVertical: 10, fontSize: 16 }]} />
            </Fila>
          </Seccion>
          {total || p.riesgos[0] || hoja.por_confirmar.length ? (
            <View style={{ gap: 12, padding: 20, borderRadius: 16, backgroundColor: color.urgenteSuave }}>
              <Text accessibilityRole="header" style={[estilos.subtitulo, { color: color.urgente }]}>Solo para vos</Text>
              {total ? <ParaVos titulo="Cuánto se puede reclamar" texto={`${pesos(total)}. Sale de la liquidación del caso.`} /> : null}
              {p.riesgos[0] ? <ParaVos titulo="Lo más flojo" texto={p.riesgos[0]} /> : null}
              {hoja.por_confirmar.map((x) => <ParaVos key={x.titulo} titulo="Por confirmar" texto={`${x.titulo.replace(/\.$/, '')}. ${x.detalle}`} norma={x.norma} />)}
              <Text style={[estilos.nota, { color: color.urgente }]}>Esto no pasa a la hoja del cliente.</Text>
            </View>
          ) : null}
          {despues}
        </>
      ),
      principal: principal ?? { titulo: 'Revisar la hoja del cliente', onPress: () => ir('revisar') },
      otro,
      nota,
    };
  }

  function revisar(): Vista {
    if (!p) return { cuerpo: null, principal: null };
    const mensaje = mensajeDeLaHoja(secciones);
    const vacia = !partesDelPapel(secciones).length;
    const caso = medio?.caso ?? null;
    const deEste = { titulo: p.titulo, materia: p.materia, descripcion: null, problemas: [p] };
    const apagado = !!medio && (caso ? medioDelCaso(caso) === 'apagado' : esCasoProtegido(deEste));
    const envio = medio && !apagado ? envioPara(caso ?? { ...deEste, medio_aviso: null, medio_aviso_detalle: null, clientes: { telefono } }, mensaje) : null;
    const neutro = envio?.modo === 'whatsapp' && envio.texto !== mensaje;
    const imprimir = () => void exportarPdf(hojaParaImprimir(secciones), 'Resumen para el cliente').catch((e) => setFallo(mensajeDe(e)));
    const mandar = async () => {
      if (envio?.modo !== 'whatsapp') return;
      // Primero se abre: después de una espera, el navegador bloquea la ventana.
      try {
        await Linking.openURL(enlaceDeWhatsApp(envio.telefono, envio.texto));
      } catch {
        return setFallo('No se pudo abrir WhatsApp. Copiá el texto y mandalo desde ahí.');
      }
      ir('mandada');
      // Solo se espera una respuesta si se le pidió algo.
      if (!neutro && secciones.some((s) => s.id === 'traer' && s.va && s.texto.trim())) {
        try {
          await guardarMensajeAlCliente(p.id, mensaje);
          await recargar();
        } catch (e) {
          setFallo(mensajeDe(e));
        }
      }
    };
    return {
      cuerpo: (
        <>
          <Pregunta ayuda="Cambiá lo que quieras. Lo que destildes no va.">Revisá la hoja antes de mandarla</Pregunta>
          {avisoDeFallo}
          {errorDelMedio ? <Aviso texto={`No pude ver cómo acordaron comunicarse, así que no la mando. ${errorDelMedio}`} /> : null}
          {apagado ? (
            <>
              <Aviso texto="Parece un caso de violencia familiar: otra persona podría ver el teléfono. Hasta acordar un medio seguro, la app no manda la hoja. Leésela en el estudio." />
              {caso ? <Renglon icono="mensaje" titulo="Acordar cómo comunicarse" accion="Abrir" onPress={onComunicacion} /> : null}
            </>
          ) : envio?.aclaracion ? <Aviso texto={envio.aclaracion} tono="primario" /> : null}
          {secciones.map((s) => (
            <Editable
              key={s.id}
              s={s}
              onVa={(va) => void guardar({ ...cambios, sin: [...(cambios.sin ?? []).filter((x) => x !== s.id), ...(va ? [] : [s.id])] })}
              onTexto={(t) => cambiar(conTexto(cambios, elegido, s.id, t))}
              onListo={() => void guardar()}
              onVolver={() => void guardar(conTexto(cambios, elegido, s.id, null))}
            />
          ))}
        </>
      ),
      principal: apagado || errorDelMedio ? { titulo: 'Volver a tu hoja', onPress: () => ir(null) }
        : envio?.modo === 'contar' ? { titulo: 'Imprimir', deshabilitado: vacia, onPress: imprimir }
        : { titulo: neutro ? 'Mandarle que te llame' : 'Mandar por WhatsApp', cargando: !medio, deshabilitado: vacia, onPress: () => void mandar() },
      otro: apagado || errorDelMedio || envio?.modo === 'contar' || vacia ? null : { titulo: 'Imprimir', onPress: imprimir },
      nota: 'No usa créditos.',
    };
  }

  function mandada(): Vista {
    if (!hoja) return { cuerpo: null, principal: null };
    const c = hoja.caminos[elegido];
    const pedidos = requisitosDe(hoja, [...c.imprescindible, ...c.ayuda], tiene).filter((r) => r.al_cliente);
    return {
      cuerpo: (
        <>
          <Pregunta ayuda="Se abrió tu WhatsApp con el texto escrito. Lo mandás vos: la app no manda nada sola.">¿Ya se la mandaste?</Pregunta>
          {avisoDeFallo}
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={copiado ? 'Copiado' : 'Copiar el texto'} variante="secundario" chico onPress={() => void Clipboard.setStringAsync(mensajeDeLaHoja(secciones)).then(() => setCopiado(true), () => setFallo('No se pudo copiar.'))} />
          </View>
          {pedidos.length ? <Seccion titulo="Cuando te conteste, marcalo acá">{pedidos.map(filaDe)}</Seccion> : <Text style={estilos.texto}>No queda nada por pedirle.</Text>}
        </>
      ),
      principal: { titulo: 'Seguir con el caso', onPress: () => ir(null) },
      nota: 'No usa créditos.',
    };
  }

  return {
    hoja,
    /** Mientras se arma. */
    espera: armando
      ? ({
          cuerpo: (
            <>
              <Pregunta ayuda="Separo lo imprescindible de lo que ayuda y de lo que no hace falta. Tarda menos de un minuto.">Estoy armando la hoja para tu cliente</Pregunta>
              <Girando texto="Esta pantalla sigue sola." />
            </>
          ),
          principal: null,
          otro: { titulo: 'Seguir sin la hoja', onPress: () => setSinHoja(true) },
        } satisfies Vista)
      : null,
    /** Si no se pudo, o se siguió sin ella: un renglón para pedirla en la pantalla de siempre. */
    pedirla: puede && !hoja && !armando ? (
      <Renglon icono="mensaje" titulo="Armar la hoja para tu cliente" detalle={fallo ?? fila?.error ?? 'Qué se puede hacer, qué tiene que traer y qué no hace falta. Usa menos de 1 crédito'} accion="Armar" onPress={() => { setSinHoja(false); if (!fila?.hoja) void pedir(); }} />
    ) : null,
    paso: hoja ? paso : null,
    vista: !hoja ? null : paso === 'revisar' ? revisar() : paso === 'mandada' ? mandada() : null,
    laTuya,
    /** Esperar o arreglar: no hay nada para redactar. */
    sinEscrito: !!hoja && hoja.caminos[elegido].marca !== 'conviene' && !hoja.caminos[elegido].accion?.escrito,
    /** Lo que recibe el cliente, para la hoja del costado. */
    papel: hoja ? partesDelPapel(secciones) : null,
    ir,
    volver: () => ir(paso === 'mandada' ? 'revisar' : null),
  };
}

const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <View style={{ gap: 4 }}>
    <Subtitulo>{titulo}</Subtitulo>
    <View>{children}</View>
  </View>
);

function TarjetaDeCamino({ titulo, marca, elegido, onPress }: { titulo: string; marca: Marca; elegido: boolean; onPress: () => void }) {
  const m = MARCAS[marca];
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: elegido }} aria-checked={elegido} onPress={onPress} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.renglon, { paddingLeft: 18 }, (hovered || elegido) && { borderColor: color.primario }, (elegido || pressed) && { backgroundColor: color.primarioSuave }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Text style={{ alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, fontSize: 13, lineHeight: 18, fontWeight: '700', backgroundColor: m.fondo, color: m.tinta }}>{m.texto}</Text>
        <Text style={{ fontSize: 17, lineHeight: 23, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      </View>
      {elegido ? <Icono nombre="hecho" tam={20} tinta={color.primario} /> : null}
    </Pressable>
  );
}

/** La norma, que se toca para leer lo que dice. */
function Norma({ norma }: { norma: NormaDeLaHoja | null }) {
  const [abierta, setAbierta] = useState(false);
  if (!norma) return <Text style={[estilos.nota, { color: color.urgente }]}>Sin norma cargada: confirmalo</Text>;
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" aria-expanded={abierta} onPress={() => setAbierta(!abierta)} style={{ minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', maxWidth: '100%' }}>
        <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.primario, textDecorationLine: 'underline' }}>{norma.cita}</Text>
        <Icono nombre={abierta ? 'abierto' : 'cerrado'} tam={15} tinta={color.primario} />
      </Pressable>
      {abierta ? <Text selectable style={{ fontSize: 15, lineHeight: 23, color: color.texto, borderLeftWidth: 3, borderLeftColor: color.primarioBorde, paddingLeft: 12 }}>{`«${norma.pasaje}»`}</Text> : null}
    </View>
  );
}

function Fila({ titulo, detalle, norma, hecho, signo, children }: { titulo: string; detalle?: string; /** Sin esto, el detalle ya dice la norma. */ norma?: NormaDeLaHoja | null; hecho?: boolean; signo?: string; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.linea }}>
      <View style={[{ width: 24, height: 24, marginTop: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, signo ? { backgroundColor: color.neutroSuave } : hecho ? { backgroundColor: color.ok } : { borderWidth: 2, borderColor: color.bordeFuerte }]}>
        {signo ? <Text style={{ fontSize: 14, fontWeight: '700', color: color.neutroTexto }}>{signo}</Text> : hecho ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 230, minWidth: 0, gap: 2 }}>
          <Text selectable style={[estilos.texto, { fontWeight: '600' }]}>{titulo}</Text>
          {detalle ? <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>{detalle}</Text> : null}
          {norma !== undefined ? <Norma norma={norma} /> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

const ParaVos = ({ titulo, texto, norma }: { titulo: string; texto: string; norma?: NormaDeLaHoja | null }) => (
  <View>
    <Text selectable style={[estilos.texto, { color: color.urgente }]}>
      <Text style={{ fontWeight: '700' }}>{titulo}: </Text>
      {texto}
    </Text>
    {norma !== undefined ? <Norma norma={norma} /> : null}
  </View>
);

function Editable({ s, onVa, onTexto, onListo, onVolver }: { s: SeccionArmada; onVa: (va: boolean) => void; onTexto: (t: string) => void; onListo: () => void; onVolver: () => void }) {
  const ancha = useEscritorio();
  const porRenglon = ancha ? 62 : 36;
  const renglones = s.texto.split('\n').reduce((n, r) => n + Math.max(1, Math.ceil(r.length / porRenglon)), 0);
  return (
    <View style={{ gap: 8 }}>
      <Casilla marcada={s.va} onCambio={onVa} texto={s.titulo} />
      {s.va ? (
        <>
          <TextInput accessibilityLabel={`Texto de: ${s.titulo}`} multiline value={s.texto} onChangeText={onTexto} onBlur={onListo} style={[estilos.campo, { fontSize: 16, lineHeight: 25 }, Platform.OS === 'web' ? { height: renglones * 25 + 34 } : { minHeight: 90 }]} />
          {s.cambiada ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Volver al texto de la app" variante="suave" chico onPress={onVolver} />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
