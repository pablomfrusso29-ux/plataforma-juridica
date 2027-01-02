// Las pantallas que siguen a un telegrama o una carta documento: si ya salió,
// cuándo lo recibieron, hasta cuándo esperar y qué hacer con lo que contesten.
// Las fechas se guardan en el problema y la del plazo, en la agenda. No usa IA.
import * as DocumentPicker from 'expo-document-picker';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { comoAdjunto } from '@/components/Movimientos';
import { color } from '@/components/tema';
import { Aviso, Selector } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { agregarVencimiento, corregirVencimiento, datosParaPresentar, guardarEscritoProblema, guardarRespuestas, marcarVencimiento, MAX_BYTES_DOCUMENTO, MIMES_DOCUMENTO, presentarEscrito, subirDocumento, type ArchivoAdjunto } from '@/lib/datos';
import { comoDecirPlazo, escritoTrasLaCarta, etapaDeLaCarta, guardarCarta, hechosDeLaCarta, limiteParaContestar, nombreDeLaCarta, pasoDeLaCarta, plazosDelTexto, PREGUNTA_CARTA, seguimientoDe, type Contestacion, type PasoDeLaCarta, type Plazo, type SeguimientoCarta } from '@/lib/despues-de-la-carta';
import { formatoCorto, formatoLargo, hoyISO, leerFecha, sumarDias } from '@/lib/fechas';
import { pesos } from '@/lib/liquidacion';
import { propuestosParaCerrar } from '@/lib/presentar';
import { buscarRedaccion } from '@/lib/redaccion';
import type { EscritoProblema, Problema, RespuestaProblema } from '@/lib/tipos';

import { ConMarcas } from './HojaEnVivo';
import { Bloque, ComoSigue, estilos, Plata, Plegado, Pregunta, Renglon, Subtitulo, useLetra, type Vista } from './piezas';

/** El escrito completo, para leerlo sin salir de la pantalla cuando no está la hoja al costado. */
export function ElTextoEntero({ texto, abierto }: { texto: string; abierto?: boolean }) {
  const { hoja } = useLetra();
  return (
    <Plegado titulo="Leer el texto entero" desdeElInicio={abierto}>
      <ScrollView nestedScrollEnabled tabIndex={0} accessibilityLabel="El texto del escrito" style={{ maxHeight: 360, borderRadius: 14, borderWidth: 1, borderColor: '#DBE3EE', backgroundColor: color.superficie }} contentContainerStyle={{ padding: 18 }}>
        <Text selectable style={[hoja, { fontSize: 16, lineHeight: 26, color: '#1E293B' }]}>
          <ConMarcas texto={texto} />
        </Text>
      </ScrollView>
    </Plegado>
  );
}

/** La fecha, con hoy y ayer a un toque. */
function Fecha({ etiqueta, valor, onCambio, hoy }: { etiqueta: string; valor: string; onCambio: (t: string) => void; hoy: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={estilos.subtitulo}>{etiqueta}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput accessibilityLabel={etiqueta} value={valor} onChangeText={onCambio} placeholder="dd/mm/aaaa" placeholderTextColor={color.textoAyuda} keyboardType="numbers-and-punctuation" maxLength={10} style={[estilos.campo, { flex: 1, minWidth: 0, fontSize: 20 }]} />
        {[['Hoy', hoy], ['Ayer', sumarDias(hoy, -1)]].map(([nombre, f]) => (
          <Pressable key={nombre} accessibilityRole="button" onPress={() => onCambio(formatoCorto(f))} style={({ pressed }) => ({ justifyContent: 'center', paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, borderColor: valor === formatoCorto(f) ? color.primario : '#DBE3EE', backgroundColor: pressed || valor === formatoCorto(f) ? color.primarioSuave : color.superficie })}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: color.primario }}>{nombre}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const OPCIONES: { valor: Exclude<Contestacion, 'nada'>; titulo: string }[] = [
  { valor: 'rechazo', titulo: 'Rechazaron el reclamo' },
  { valor: 'pago', titulo: 'Pagaron, todo o una parte' },
  { valor: 'oferta', titulo: 'Ofrecieron un arreglo' },
];
const UNIDADES: { valor: Plazo['unidad']; etiqueta: string }[] = [
  { valor: 'dias_habiles', etiqueta: 'Días hábiles' },
  { valor: 'dias', etiqueta: 'Días corridos' },
  { valor: 'horas', etiqueta: 'Horas' },
];
const numeroDe = (t: string) => Number(t.replace(/\D/g, '')) || null;

async function elegirArchivo(): Promise<ArchivoAdjunto | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return null;
  const a = comoAdjunto(r.assets[0]);
  if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) throw new Error('Subí un PDF o una foto en JPG o PNG.');
  if ((r.assets[0].size ?? 0) > MAX_BYTES_DOCUMENTO) throw new Error('El archivo pesa más de 20 MB.');
  return a;
}

export function useDespuesDeLaCarta({
  escrito,
  texto,
  p,
  consultaId,
  nombreCliente,
  provincia,
  respuestas,
  reclamado,
  recargar,
  onBajar,
  onEscritoQueSigue,
  onTodo,
  onSalir,
}: {
  /** La carta, lista para bajar o ya mandada. Null si el caso no está ahí. */
  escrito: EscritoProblema | Omit<EscritoProblema, 'texto'> | null;
  texto: string | null;
  p: Problema | null;
  consultaId: string;
  nombreCliente: string;
  provincia: string;
  respuestas: RespuestaProblema[];
  /** Lo que da la liquidación, si está hecha. */
  reclamado: number | null;
  recargar: () => Promise<void>;
  onBajar: () => Promise<boolean>;
  onEscritoQueSigue: (c: { escrito: string; paso: string }) => void;
  onTodo: (paso?: 1 | 2 | 3 | 4 | 5, escritoId?: string) => void;
  onSalir: () => void;
}): {
  paso: PasoDeLaCarta | null;
  etapa: number;
  ir: (x: PasoDeLaCarta) => void;
  /** Si había una pantalla anterior de la carta. */
  volver: () => boolean;
  /** Solo antes de mandarla: lo que se suma a la pantalla para bajar el Word. */
  titulo: string | null;
  comoSigue: ReactNode;
  vista: Vista | null;
} {
  const { sesion } = useAuth();
  const { titulo: letra } = useLetra();
  const [elegido, setElegido] = useState<PasoDeLaCarta | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [constancia, setConstancia] = useState<ArchivoAdjunto | null>(null);
  const [plazoElegido, setPlazoElegido] = useState<{ cantidad: string; unidad: Plazo['unidad'] } | null>(null);
  const [sinPlazo, setSinPlazo] = useState(false);
  const [que, setQue] = useState<Exclude<Contestacion, 'nada'> | null>(null);
  const [dijeron, setDijeron] = useState('');
  const [subida, setSubida] = useState<string | null>(null);
  const [monto, setMonto] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const ir = (x: PasoDeLaCarta) => {
    setFecha(null);
    setFallo(null);
    setElegido(x);
  };
  const cambiarFecha = (t: string) => {
    setFallo(null);
    setFecha(t);
  };
  if (!escrito || !p) return { paso: null, etapa: 0, ir, volver: () => false, titulo: null, comoSigue: null, vista: null };

  const hoy = hoyISO();
  const mandado = escrito.presentado_el;
  const s = mandado ? seguimientoDe(respuestas, mandado) : null;
  const paso = elegido ?? pasoDeLaCarta(s);
  const { conArticulo, a } = nombreDeLaCarta(escrito.titulo);
  const lo = a === 'o' ? 'lo' : 'la';
  const delTexto = plazosDelTexto(texto ?? '');
  const tituloDelPlazo = `Vence el plazo para que contesten: ${escrito.titulo}`;

  async function hacer(f: () => Promise<PasoDeLaCarta>) {
    setGuardando(true);
    setFallo(null);
    try {
      ir(await f());
    } catch (e) {
      setFallo(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }
  const guardar = async (nuevo: SeguimientoCarta) => {
    await guardarRespuestas(p.id, [{ pregunta: PREGUNTA_CARTA, respuesta: guardarCarta(nuevo), origen: 'documento' }]);
    await recargar();
  };
  const elDeLaAgenda = async () => (p.caso_id ? (await datosParaPresentar(p.caso_id)).vencimientos.find((v) => v.titulo === tituloDelPlazo) : undefined);

  const volver = () => {
    const antes: Partial<Record<PasoDeLaCarta, PasoDeLaCarta>> = { mandaste: 'listo', recibieron: 'listo', sin_aviso: 'recibieron', esperar: 'recibieron', contestaron: s?.recibido ? 'esperar' : 'recibieron', resultado: s?.contestacion === 'nada' ? 'esperar' : 'contestaron' };
    const x = antes[paso];
    if (x) ir(x);
    else setElegido(null);
    return !!x;
  };

  const lista = (
    <ComoSigue
      hechos={hechosDeLaCarta(paso)}
      pasos={[
        { titulo: `Bajar${lo} y mandar${lo}`, detalle: p.lado === 'administracion' ? 'Se firma y sale por el Correo.' : `${a === 'o' ? 'Lo' : 'La'} firma ${nombreCliente} y sale por el Correo.` },
        { titulo: `Anotar cuándo ${lo} recibieron`, detalle: 'Desde ese día corre el plazo que les diste.' },
        { titulo: 'Esperar la respuesta', detalle: 'La app calcula la fecha y la pone en tu agenda.' },
        { titulo: 'Decidir con lo que contesten', detalle: 'Si no cumplen, se prepara el escrito que sigue.' },
      ]}
    />
  );
  const comoSigue = (
    <View style={{ gap: 16 }}>
      <Subtitulo>Cómo sigue</Subtitulo>
      {lista}
    </View>
  );
  const error = fallo ? <Aviso texto={fallo} /> : null;
  const base = { paso, etapa: etapaDeLaCarta(paso), ir, volver, titulo: null, comoSigue: null };

  if (paso === 'listo' && !mandado) return { ...base, titulo: `Tu ${nombreDeLaCarta(escrito.titulo).nombre} está list${a}`, comoSigue, vista: null };

  const vista = ((): Vista => {
    if (paso === 'listo')
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={`Salió el ${formatoCorto(mandado)}.`}>{`Ya ${lo} mandaste`}</Pregunta>
            {texto ? <ElTextoEntero texto={texto} /> : null}
            {lista}
            <Renglon icono="editar" titulo="Corregir el envío" detalle="La fecha o la marca de mandado" accion="Abrir" onPress={() => onTodo(5, escrito.id)} />
          </>
        ),
        principal: { titulo: 'Seguir', onPress: () => ir(s?.recibido ? 'esperar' : 'recibieron') },
        otro: { titulo: 'Bajar el Word', onPress: () => void onBajar() },
      };

    if (paso === 'mandaste') {
      const valor = fecha ?? formatoCorto(hoy);
      const mandar = () =>
        hacer(async () => {
          const iso = leerFecha(valor);
          if (!iso) throw new Error('La fecha no es válida. Usá dd/mm/aaaa.');
          if (iso > hoy) throw new Error('El día en que salió no puede ser posterior a hoy.');
          if (!sesion || !p.caso_id) throw new Error('La sesión venció. Volvé a ingresar.');
          const pendientes = await datosParaPresentar(p.caso_id);
          const cumplidos = propuestosParaCerrar(escrito.paso, pendientes);
          // Queda guardado el texto que se bajó, con los datos ya puestos.
          if (texto && !('texto' in escrito && escrito.texto === texto)) await guardarEscritoProblema(escrito.id, { texto });
          await presentarEscrito({
            origen: 'proyecto',
            escritoId: escrito.id,
            userId: sesion.user.id,
            fecha: iso,
            // Una carta no es una presentación en el expediente.
            expedienteId: null,
            consultaId,
            impulsa: null,
            constancia,
            vencimientos: pendientes.vencimientos.filter((v) => cumplidos.includes(v.id)).map((v) => v.id),
            tareas: pendientes.tareas.filter((t) => cumplidos.includes(t.id)).map((t) => t.id),
          });
          await guardar({ ...seguimientoDe([], iso), constancia: !!constancia });
          return 'recibieron';
        });
      return {
        cuerpo: (
          <>
            <Pregunta ayuda="Poné el día en que salió por el Correo. Si tenés la constancia, sacale una foto.">{`¿Ya ${lo} mandaste?`}</Pregunta>
            {error}
            <Fecha etiqueta="Día en que se mandó" valor={valor} onCambio={cambiarFecha} hoy={hoy} />
            <Renglon icono="adjunto" hecho={!!constancia} titulo={constancia ? constancia.name : 'Agregar la constancia'} detalle={constancia ? 'Se guarda con los papeles del caso' : 'Optativo. Después sirve como prueba.'} accion={constancia ? 'Cambiar' : undefined} onPress={() => void elegirArchivo().then((x) => x && setConstancia(x), (e) => setFallo(e.message))} />
          </>
        ),
        principal: { titulo: `Sí, ${lo} mandé`, cargando: guardando, onPress: () => void mandar() },
        otro: { titulo: 'Todavía no', onPress: () => ir('listo') },
        nota: 'No usa créditos.',
      };
    }

    const seg = s ?? seguimientoDe([], hoy);

    if (paso === 'recibieron') {
      const valor = fecha ?? formatoCorto(seg.recibido ?? '');
      const sabido = seg.plazo ?? delTexto[0] ?? null;
      const plazo: Plazo | null = sinPlazo ? null : plazoElegido ? (numeroDe(plazoElegido.cantidad) ? { cantidad: numeroDe(plazoElegido.cantidad)!, unidad: plazoElegido.unidad } : null) : sabido;
      const iso = leerFecha(valor);
      const limite = iso && plazo ? limiteParaContestar(iso, plazo, provincia) : null;
      const seguir = () =>
        hacer(async () => {
          if (!iso) throw new Error('La fecha no es válida. Usá dd/mm/aaaa.');
          if (iso > hoy) throw new Error(`El día en que ${lo} recibieron no puede ser posterior a hoy.`);
          if (iso < seg.mandado) throw new Error(`${a === 'o' ? 'Lo' : 'La'} mandaste el ${formatoCorto(seg.mandado)}: no pudieron recibir${lo} antes.`);
          const agendado = await elDeLaAgenda();
          if (limite && agendado) await corregirVencimiento(agendado.id, { fecha: limite });
          else if (limite) await agregarVencimiento({ caso_id: p.caso_id!, titulo: tituloDelPlazo, fecha: limite });
          else if (agendado) await marcarVencimiento(agendado.id, true);
          await guardar({ ...seg, recibido: iso, plazo, limite, contestacion: null, monto: null, dijeron: null });
          return 'esperar';
        });
      const preguntar = !sinPlazo && (!sabido || !!plazoElegido);
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={`Está en el aviso de recibo. Desde ese día corre el plazo${plazo ? ` de ${comoDecirPlazo(plazo)}` : ''} que les diste.`}>{`¿Cuándo ${lo} recibieron?`}</Pregunta>
            {error}
            <Fecha etiqueta={`Día en que ${lo} recibieron`} valor={valor} onCambio={cambiarFecha} hoy={hoy} />
            {preguntar ? (
              <Bloque titulo="¿Qué plazo les diste para contestar?">
                {sabido ? null : <Text style={estilos.nota}>No lo encontré en el texto.</Text>}
                <TextInput accessibilityLabel="Cuántos días u horas" value={plazoElegido?.cantidad ?? ''} onChangeText={(t) => setPlazoElegido({ cantidad: t.replace(/\D/g, '').slice(0, 3), unidad: plazoElegido?.unidad ?? 'dias_habiles' })} inputMode="numeric" placeholder="Cantidad" placeholderTextColor={color.textoAyuda} style={[estilos.campo, { maxWidth: 160 }]} />
                <Selector etiqueta="Se cuentan en" opciones={UNIDADES} valor={plazoElegido?.unidad ?? 'dias_habiles'} onCambio={(v) => v && setPlazoElegido({ cantidad: plazoElegido?.cantidad ?? '', unidad: v })} />
                <Renglon titulo="No les di ningún plazo" onPress={() => setSinPlazo(true)} />
              </Bloque>
            ) : (
              <Renglon icono="plazos" titulo={plazo ? `Plazo: ${comoDecirPlazo(plazo)}` : 'Sin plazo para contestar'} detalle={delTexto.length > 1 && !seg.plazo ? `El texto da más de uno: ${delTexto.map(comoDecirPlazo).join(' y ')}. Tomé el primero.` : plazo ? 'Lo leí en el texto' : null} accion="Cambiar" onPress={() => { setSinPlazo(false); setPlazoElegido({ cantidad: plazo ? String(plazo.cantidad) : '', unidad: plazo?.unidad ?? 'dias_habiles' }); }} />
            )}
            {comoSigue}
          </>
        ),
        principal: { titulo: 'Seguir', cargando: guardando, deshabilitado: !valor.trim() || (!plazo && !sinPlazo), onPress: () => void seguir() },
        otro: { titulo: 'Todavía no sé', onPress: () => ir('sin_aviso') },
      };
    }

    if (paso === 'sin_aviso')
      return {
        cuerpo: (
          <>
            <Pregunta ayuda="Sin ese día no se puede contar el plazo. Te lo vuelvo a preguntar cuando abras el caso.">Falta el aviso de recibo</Pregunta>
            {lista}
            <Renglon icono="mensaje" titulo="Ya contestaron" detalle="Aunque no tengas el aviso" onPress={() => ir('contestaron')} />
          </>
        ),
        principal: { titulo: 'Ya lo tengo', onPress: () => ir('recibieron') },
        otro: { titulo: 'Salir del caso', onPress: onSalir },
      };

    const contestaron = (c: Contestacion) =>
      hacer(async () => {
        const agendado = await elDeLaAgenda();
        if (agendado) await marcarVencimiento(agendado.id, true);
        await guardar({ ...seg, contestacion: c, monto: null, dijeron: c === 'nada' ? null : dijeron.trim() || null });
        return 'resultado';
      });

    if (paso === 'esperar') {
      const vencido = !!seg.limite && seg.limite < hoy;
      // Hasta el último día todavía pueden contestar.
      const puedeNo = !seg.limite || seg.limite <= hoy;
      return {
        cuerpo: (
          <>
            <Pregunta>{vencido ? '¿Contestaron?' : 'Ahora toca esperar'}</Pregunta>
            {error}
            {seg.limite ? (
              <View style={[estilos.bloque, { gap: 4 }]}>
                <Text style={estilos.ayuda}>{vencido ? 'Tenían para contestar hasta el' : 'Tienen para contestar hasta el'}</Text>
                <Text style={[letra, { fontSize: 30, lineHeight: 36, color: color.primario }]}>{formatoLargo(seg.limite).toLowerCase()}</Text>
                {seg.plazo ? <Text style={estilos.nota}>{`${comoDecirPlazo(seg.plazo)} desde el ${formatoCorto(seg.recibido)}, sin contar ese día${seg.plazo.unidad === 'dias_habiles' ? ', los fines de semana ni los feriados' : ''}.`}</Text> : null}
              </View>
            ) : null}
            <Text style={estilos.ayuda}>{!seg.limite ? 'No hay un plazo para agendar. Cuando sepas algo, volvé a este caso.' : vencido ? 'El plazo ya se venció.' : 'Quedó en tu agenda. Ese día lo ves en «Hoy», y acá anotás si contestaron.'}</Text>
            {lista}
            <Renglon icono="editar" titulo="Corregir la fecha o el plazo" onPress={() => ir('recibieron')} />
          </>
        ),
        principal: { titulo: 'Ya contestaron', onPress: () => ir('contestaron') },
        otro: puedeNo ? { titulo: 'No contestaron', onPress: () => void contestaron('nada') } : { titulo: 'Salir del caso', onPress: onSalir },
      };
    }

    if (paso === 'contestaron') {
      const elegida = que ?? (seg.contestacion && seg.contestacion !== 'nada' ? seg.contestacion : null);
      const subir = () =>
        void (async () => {
          setFallo(null);
          try {
            const x = await elegirArchivo();
            if (!x || !sesion) return;
            setGuardando(true);
            await subirDocumento({ userId: sesion.user.id, consultaId, uri: x.uri, nombre: x.name, mime: x.mimeType!, sinTildar: true });
            setSubida(x.name);
            await recargar();
          } catch (e) {
            setFallo(e instanceof Error ? e.message : String(e));
          } finally {
            setGuardando(false);
          }
        })();
      return {
        cuerpo: (
          <>
            <Pregunta>¿Qué contestaron?</Pregunta>
            {error}
            <View style={{ gap: 10 }}>
              {OPCIONES.map((x) => (
                <Renglon key={x.valor} titulo={x.titulo} elegido={elegida === x.valor} onPress={() => setQue(x.valor)} />
              ))}
            </View>
            <TextInput accessibilityLabel="Qué dijeron" value={dijeron} onChangeText={setDijeron} multiline maxLength={4000} placeholder="Qué motivos dieron (optativo). El escrito que sigue los va a contestar." placeholderTextColor={color.textoAyuda} style={[estilos.campo, { minHeight: 92 }]} />
            <Renglon icono="adjunto" hecho={!!subida} titulo={subida ?? 'Subir la carta que mandaron'} detalle={subida ? 'Quedó entre los papeles del caso' : 'Optativo. Queda entre los papeles del caso.'} ocupado={guardando} onPress={subir} />
            <Renglon icono="novedades" titulo="Pasó otra cosa" detalle="Lo contás y se analiza de nuevo el caso" accion="Abrir" onPress={() => onTodo(5, escrito.id)} />
          </>
        ),
        principal: { titulo: 'Seguir', cargando: guardando, deshabilitado: !elegida, onPress: () => elegida && void contestaron(elegida) },
      };
    }

    // --- Lo que conviene ---
    const sigue = escritoTrasLaCarta(p, hoy);
    const redaccion = sigue ? buscarRedaccion(sigue.escrito) : null;
    const nombre = redaccion ? `${redaccion.titulo.charAt(0).toLowerCase()}${redaccion.titulo.slice(1)}` : '';
    const esDemanda = sigue?.escrito === 'demanda';
    const preparar = sigue && redaccion ? { titulo: esDemanda ? 'Preparar la demanda' : `Preparar: ${nombre}`, onPress: () => onEscritoQueSigue(sigue) } : { titulo: 'Ver lo que conviene hacer', onPress: () => onTodo(4) };
    const otrosCaminos = <Renglon icono="carpeta" titulo="Ver otros caminos" detalle="Lo que propone el análisis" accion="Abrir" onPress={() => onTodo(4)} />;
    const nota = sigue ? 'Te dice cuántos créditos usa antes de empezar.' : null;
    const conPlata = seg.contestacion === 'pago' || seg.contestacion === 'oferta';

    if (conPlata && (seg.monto === null || monto !== null)) {
      const n = numeroDe(monto ?? '');
      const pago = seg.contestacion === 'pago';
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={reclamado ? 'Lo comparo con tu liquidación.' : 'Queda anotado para el escrito que sigue.'}>{pago ? '¿Cuánto pagaron?' : '¿Cuánto ofrecieron?'}</Pregunta>
            {error}
            <Plata solo etiqueta={pago ? 'Lo que pagaron, en pesos' : 'Lo que ofrecieron, en pesos'} valor={monto ?? ''} onCambio={setMonto} />
          </>
        ),
        principal: {
          titulo: 'Seguir',
          cargando: guardando,
          deshabilitado: !n,
          onPress: () =>
            void hacer(async () => {
              await guardar({ ...seg, monto: n });
              setMonto(null);
              return 'resultado';
            }),
        },
        nota: 'No usa créditos.',
      };
    }

    if (conPlata) {
      const pago = seg.contestacion === 'pago';
      const falta = reclamado ? reclamado - seg.monto! : null;
      const alcanza = falta !== null && falta <= 0;
      return {
        cuerpo: (
          <>
            <Pregunta ayuda={falta === null ? 'En este caso no hay una liquidación cargada para comparar.' : alcanza ? 'Cubre lo que da tu liquidación. Revisá también lo que no es plata, como los certificados.' : pago ? 'Con esto podés reclamar la diferencia.' : `Lo decidís con ${nombreCliente}.`}>
              {falta === null ? (pago ? `Pagaron ${pesos(seg.monto!)}` : `Ofrecen ${pesos(seg.monto!)}`) : alcanza ? (pago ? 'Pagaron todo' : 'Ofrecen todo lo que reclamás') : pago ? `Faltan ${pesos(falta)}` : `Ofrecen ${pesos(falta)} menos`}
            </Pregunta>
            {reclamado ? (
              <Bloque>
                {[['Tu liquidación', reclamado], [pago ? 'Lo que pagaron' : 'Lo que ofrecen', seg.monto!]].map(([t, v]) => (
                  <View key={t} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <Text style={[estilos.texto, { flex: 1 }]}>{t}</Text>
                    <Text style={[estilos.texto, { fontWeight: '700' }]}>{pesos(Number(v))}</Text>
                  </View>
                ))}
              </Bloque>
            ) : null}
            <Renglon icono="editar" titulo="Corregir el monto" onPress={() => setMonto('')} />
            {otrosCaminos}
          </>
        ),
        principal: alcanza ? { titulo: 'Listo', onPress: onSalir } : preparar,
        otro: alcanza ? { titulo: preparar.titulo, onPress: preparar.onPress } : { titulo: 'Salir del caso', onPress: onSalir },
        nota: alcanza ? null : nota,
      };
    }

    const nada = seg.contestacion === 'nada';
    return {
      cuerpo: (
        <>
          <Pregunta ayuda={sigue ? `Lo que anotaste ${conArticulo.replace(/^el /, 'del ').replace(/^la /, 'de la ')}${nada ? '' : ' y lo que contestaron'} pasa solo al escrito que sigue.` : 'Mirá en el análisis qué camino conviene.'}>
            {`${nada ? 'No contestaron' : 'Rechazaron'}: ${esDemanda ? 'conviene demandar' : sigue ? `sigue ${nombre}` : '¿cómo seguimos?'}`}
          </Pregunta>
          {lista}
          {otrosCaminos}
        </>
      ),
      principal: preparar,
      otro: { titulo: 'Salir del caso', onPress: onSalir },
      nota,
    };
  })();
  return { ...base, vista };
}
