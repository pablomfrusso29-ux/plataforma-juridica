// La pantalla de los escritos por bloques, sin IA: a un lado se elige qué va y se
// completan los datos; al otro se ve el escrito armarse. Lo que ya está cargado
// en la app (cliente, contraparte, hechos, abogado) se completa solo.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { BloqueElegible } from '@/components/escritos/BloqueElegible';
import { FallosDelBloque } from '@/components/escritos/FallosDelBloque';
import { HojaDelEscrito } from '@/components/escritos/HojaDelEscrito';
import { PlanillaDeCuotas } from '@/components/escritos/PlanillaDeCuotas';
import { VerNorma } from '@/components/escritos/VerNorma';
import { Pestanas } from '@/components/Pestanas';
import { Presentar } from '@/components/Presentar';
import { color, radio, toque } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Columnas, Pantalla, Selector, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  borrarEscrito,
  casoParaPreguntar,
  datosDeOtroEscrito,
  datosParaCompletar,
  datosParaEscrito,
  gastosCargadosDelCaso,
  guardarEscrito,
  obtenerEscrito,
  presentacionHabitual,
  type Escrito,
} from '@/lib/datos';
import { APODERADO, CON_PATROCINIO, guardarSeleccion, leerSeleccion, type CampoEscrito, type EscritoPorBloques, type Seleccion, type Valores } from '@/lib/escritos/bloques';
import { clavesDeLosHechos, conDatosDeLosHechos, datosDeLosHechos, faltantesDeLosHechos } from '@/lib/escritos/de-los-hechos';
import { comillasRectas } from '@/lib/comillas';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import { conCitas, guardarCitas, leerCitas, VOCES_POR_BLOQUE } from '@/lib/escritos/fallos-del-bloque';
import { hoyISO } from '@/lib/fechas';
import type { Presentacion } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Params = { clienteId: string; casoId: string; expedienteId?: string; escritoId?: string };
type Vista = 'elegir' | 'escrito';
type Fijo = { sumilla: string; cuerpo: string };

export function ArmadorPorBloques({ definicion }: { definicion: EscritoPorBloques }) {
  const { clienteId, casoId, expedienteId, escritoId } = useLocalSearchParams<Params>();
  const { sesion } = useAuth();
  const { datos, error, cargando } = useCarga(async () => {
    if (!sesion) return null;
    if (escritoId) {
      const escrito = await obtenerEscrito(escritoId);
      if (!escrito) throw new Error('El escrito no existe o no tenés acceso.');
      return { escrito, cargados: {} };
    }
    const [caso, ficha, expediente, otro, habitual, gastos] = await Promise.all([
      casoParaPreguntar(casoId),
      datosParaCompletar(clienteId, casoId, sesion.user.id),
      expedienteId ? datosParaEscrito(expedienteId, sesion.user.id) : ({} as Valores),
      definicion.tomaDatosDe ? datosDeOtroEscrito(casoId, definicion.tomaDatosDe) : ({} as Valores),
      presentacionHabitual(clienteId, expedienteId ?? null),
      definicion.campos.some((c) => c.clave === 'gasto_comida') ? gastosCargadosDelCaso(casoId) : ({} as Valores),
    ]);
    const problema = caso.problemas[0];
    const formas = definicion.campos.find((c) => c.clave === 'presentacion')?.opciones ?? [];
    const cargados: Valores = {
      ...definicion.inicial,
      cliente: expediente.cliente || ficha.cliente || '',
      // La ficha puede tener un CUIT: donde se pide el DNI, no va.
      documento: /^\d{7,8}$/.test((ficha.documento ?? '').replace(/\D/g, '')) ? ficha.documento! : '',
      domicilio_real: ficha.domicilio_real ?? '',
      // Sin el rol del cliente, la carátula no alcanza para saber cuál es la otra parte.
      otra_parte: (expediente.rol_cliente && expediente.otra_parte) || caso.contraparte || '',
      letrado: ficha.letrado ?? '',
      matricula: ficha.matricula ?? '',
      domicilio: ficha.domicilio_constituido ?? '',
      domicilio_electronico: ficha.domicilio_electronico ?? '',
      // Una demanda nueva no ofrece «con el poder ya presentado»: ahí se acompaña.
      presentacion: formas.includes(habitual) ? habitual : habitual === CON_PATROCINIO ? CON_PATROCINIO : APODERADO,
      // Los del análisis, si se hizo; si no, lo que contó el cliente al cargar el caso.
      hechos: problema?.hechos?.trim() || caso.descripcion?.trim() || '',
    };
    // Lo que ya se completó en el escrito anterior del caso no se vuelve a pedir.
    const previos = definicion.adaptar?.(otro) ?? otro;
    for (const { clave, opciones } of definicion.campos) {
      // Cómo se presenta ya sale de los escritos anteriores.
      if (clave === 'presentacion') continue;
      // La carátula y el número salen del expediente, si el escrito los pide.
      const valor = previos[clave] || (cargados[clave] ? '' : expediente[clave]);
      if (valor && (!opciones || opciones.includes(valor))) cargados[clave] = valor;
    }
    // Los gastos ya cargados por rubro, tampoco. Van todos de un mismo lado, para no mezclar dos cuentas.
    if (!Object.keys(cargados).some((c) => c.startsWith('gasto_') && cargados[c])) Object.assign(cargados, gastos);
    // Y lo que ya está contado en los hechos, tampoco.
    const contados = datosDeLosHechos([problema?.hechos, caso.descripcion, problema?.pretension], definicion, cargados);
    return { escrito: null, cargados: conDatosDeLosHechos(cargados, faltantesDeLosHechos(contados, cargados, definicion.inicial)) };
  }, `${casoId}-${expedienteId ?? ''}`);

  if (cargando && !datos) return <Pantalla arriba={false}><Cargando /></Pantalla>;
  // Si falla al volver de otra pantalla, no se pierde lo que se estaba completando.
  if (!datos) return <Pantalla arriba={false}><Aviso texto={error ?? 'La sesión venció. Volvé a ingresar.'} /></Pantalla>;
  return (
    <Armador
      definicion={definicion}
      clienteId={clienteId}
      casoId={casoId}
      expedienteId={datos.escrito?.expediente_id ?? expedienteId ?? null}
      escrito={datos.escrito}
      cargados={datos.cargados}
    />
  );
}

/** El texto guardado que no se vuelve a armar: presentado, corregido a mano, o hecho con otra versión de los bloques. */
function textoFijo(e: Escrito | null, version: string): Fijo | null {
  if (!e) return null;
  // Lo presentado se muestra tal como salió.
  const recto = e.presentado_el ? String : comillasRectas;
  return e.presentado_el || e.valores.a_mano === 'si' || e.valores.version_textos !== version ? { sumilla: recto(e.sumilla), cuerpo: recto(e.cuerpo) } : null;
}

function Armador({
  definicion: d,
  clienteId,
  casoId,
  expedienteId,
  escrito,
  cargados,
}: {
  definicion: EscritoPorBloques;
  clienteId: string;
  casoId: string;
  expedienteId: string | null;
  escrito: Escrito | null;
  cargados: Valores;
}) {
  const ancho = useEscritorio();
  const { height } = useWindowDimensions();
  const [hoy] = useState(hoyISO);
  const [valores, setValores] = useState<Valores>(escrito?.valores ?? cargados);
  // Lo que el abogado marcó o sacó; el resto sigue la propuesta.
  const [elegidos, setElegidos] = useState<Seleccion>(() => leerSeleccion(d.bloques, escrito?.valores.bloques) ?? {});
  const [aMano, setAMano] = useState<Fijo | null>(() => textoFijo(escrito, d.version));
  const [vista, setVista] = useState<Vista>('elegir');
  const [abierto, setAbierto] = useState<string | null>(null);
  const [senalado, setSenalado] = useState<{ bloque: string; vez: number } | null>(null);
  const [fallosDe, setFallosDe] = useState<string | null>(null);
  const [norma, setNorma] = useState<string | null>(null);
  const [guardadoId, setGuardadoId] = useState<string | null>(escrito?.id ?? null);
  const [presentacion, setPresentacion] = useState<Presentacion>({
    presentado_el: escrito ? escrito.presentado_el : null,
    presentado_en: escrito?.presentado_en ?? null,
  });
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const seleccion: Seleccion = { ...d.propuesta(valores, hoy, elegidos), ...elegidos };
  const citas = leerCitas(valores);
  const armado = conCitas(d.armar(valores, seleccion), citas);
  const bloqueConFallos = d.bloques.find((b) => b.id === fallosDe);
  const presentado = !!presentacion.presentado_el;
  // Si los hechos se escribieron o corrigieron acá, se puede completar con lo que dicen.
  const { hechos = '', cliente, otra_parte } = valores;
  const contados = useMemo(() => datosDeLosHechos([hechos], d, { cliente, otra_parte }), [hechos, cliente, otra_parte, d]);
  const visible = (clave: string) => d.campos.some((c) => c.clave === clave && d.campoVisible(c, { ...valores, ...contados }));
  const porCompletar = Object.fromEntries(Object.entries(faltantesDeLosHechos(contados, valores, d.inicial)).filter(([c]) => visible(c)));
  const cuantosPorCompletar = Object.keys(porCompletar).length;
  const deHechos = clavesDeLosHechos(valores).filter((c) => valores[c]?.trim() && visible(c));
  const { sumilla, cuerpo } = aMano ?? armado;
  const faltanEnTexto = cuerpo.match(/\[completar: [^\]]+\]/g)?.length ?? 0;
  const avisos = d.avisos(valores, seleccion, hoy);
  const grupos = d.grupos(seleccion, valores);
  // El aviso de un bloque va junto a sus datos; si no los pide, junto a su casilla.
  const enDatos = new Set(grupos.map((g) => g.id));
  const grupoDe = (clave: string) => d.campos.find((c) => c.clave === clave)?.grupo ?? null;
  const avisoDe = (g: string) => avisos.filter((a) => a.grupo === g).map((a) => a.texto);

  function poner(clave: string, valor: string) {
    setMensaje(null);
    // Lo que corrige el abogado ya no va señalado.
    setValores((v) => ({ ...v, [clave]: valor, ...(v.de_hechos ? { de_hechos: clavesDeLosHechos(v).filter((c) => c !== clave).join(',') } : {}) }));
  }

  function elegir(id: string, va: boolean) {
    setMensaje(null);
    const fuera = va ? (d.excluye?.[id] ?? []) : [];
    setElegidos((s) => ({ ...s, ...Object.fromEntries(fuera.map((x) => [x, false])), [id]: va }));
    setSenalado((s) => (va || d.siempreEnLaHoja?.includes(id) ? { bloque: id, vez: (s?.vez ?? 0) + 1 } : null));
  }

  function completar(clave: string) {
    setAbierto(grupoDe(clave));
    setVista('elegir');
  }

  async function hacer(nombre: string, f: () => Promise<void>) {
    setError(null);
    setMensaje(null);
    setOcupado(nombre);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  async function guardar() {
    const { a_mano: _, ...resto } = valores;
    const id = await guardarEscrito({
      id: guardadoId ?? undefined,
      caso_id: casoId,
      expediente_id: expedienteId,
      modelo: d.modelo,
      titulo: d.nombre,
      sumilla,
      cuerpo,
      valores: { ...resto, bloques: guardarSeleccion(d.bloques, seleccion), version_textos: d.version, ...(aMano === null ? {} : { a_mano: 'si' }) },
    });
    setGuardadoId(id);
    // Al recargar la página se vuelve a este escrito.
    if (!guardadoId) router.setParams({ escritoId: id });
    setMensaje('Guardado.');
  }

  const acciones = (
    <>
      {presentado ? null : <Boton titulo="Guardar" chico cargando={ocupado === 'guardar'} onPress={() => hacer('guardar', guardar)} />}
      <Boton
        titulo="Word"
        accesible="Descargar en Word"
        variante="secundario"
        chico
        cargando={ocupado === 'word'}
        onPress={() => hacer('word', () => descargarWord(d.nombre, sumilla, cuerpo))}
      />
      <Boton
        titulo="PDF"
        accesible="Descargar en PDF"
        variante="secundario"
        chico
        cargando={ocupado === 'pdf'}
        onPress={() => hacer('pdf', () => descargarPdf(d.nombre, sumilla, cuerpo))}
      />
    </>
  );

  // En la computadora cada lado se desliza por separado: el escrito queda a la vista mientras se completa.
  const alto = ancho ? Math.max(420, height - 250) : undefined;

  const formulario = (
    <View style={{ gap: 12 }}>
      {d.bloques.length > 0 ? (
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>Qué va en el escrito</Subtitulo>
          <TextoSuave>Se propone según los datos del caso. Podés sacar o sumar lo que quieras.</TextoSuave>
          {d.bloques.map((b) => (
            <BloqueElegible
              key={b.id}
              bloque={b}
              marcado={seleccion[b.id]}
              porque={b.porque(valores, hoy)}
              aviso={enDatos.has(b.id) ? null : (avisoDe(b.id)[0] ?? null)}
              onCambio={(va) => elegir(b.id, va)}
              citados={citas.filter((c) => c.bloque === b.id).length}
              onFallos={VOCES_POR_BLOQUE[d.modelo]?.[b.id] ? () => setFallosDe(b.id) : undefined}
            />
          ))}
          <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 }}>
            <TextoSuave>Van siempre: {d.siempre}.</TextoSuave>
          </View>
        </Tarjeta>
      ) : null}
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Datos del caso</Subtitulo>
        <TextoSuave>
          {armado.faltan.length === 0
            ? 'Están todos los datos.'
            : `${armado.faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${armado.faltan.length} datos`}. Lo que ya estaba cargado en la app se completó solo.`}
        </TextoSuave>
        {deHechos.length > 0 ? (
          <Aviso
            tono="primario"
            texto={`${deHechos.length === 1 ? 'Un dato salió' : `${deHechos.length} datos salieron`} de los hechos, sin IA. Están señalados en cada tema para que los revises.`}
          />
        ) : null}
        {cuantosPorCompletar > 0 ? (
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo={cuantosPorCompletar === 1 ? 'Completar 1 dato con los hechos' : `Completar ${cuantosPorCompletar} datos con los hechos`}
              variante="secundario"
              chico
              onPress={() => {
                setMensaje(null);
                setValores((v) => conDatosDeLosHechos(v, porCompletar));
              }}
            />
          </View>
        ) : null}
        {grupos.map((g) => (
          <Grupo
            key={g.id}
            titulo={g.titulo}
            abierto={abierto === g.id}
            faltan={armado.faltan.filter((c) => grupoDe(c) === g.id).length}
            avisos={avisoDe(g.id)}
            opcional={d.opcionales.includes(g.id)}
            campos={d.campos.filter((c) => c.grupo === g.id && d.campoVisible(c, valores))}
            valores={valores}
            deHechos={deHechos}
            onAbrir={() => setAbierto(abierto === g.id ? null : g.id)}
            onCambio={poner}
          />
        ))}
      </Tarjeta>
    </View>
  );

  const texto = (
    <Tarjeta style={{ gap: 12 }}>
      {error ? <Aviso texto={error} /> : null}
      {mensaje ? <TextoSuave>{mensaje}</TextoSuave> : null}
      {presentado ? (
        <Text selectable style={{ fontSize: 16, lineHeight: 26, color: color.texto }}>{`${sumilla}\n\n${cuerpo}`}</Text>
      ) : aMano !== null ? (
        <>
          <Aviso
            tono="primario"
            texto="Este texto quedó fijo: lo que cambies en los bloques o en los datos no lo modifica."
          />
          <TextInput
            value={aMano.cuerpo}
            onChangeText={(t) => {
              setMensaje(null);
              setAMano({ ...aMano, cuerpo: t });
            }}
            multiline
            accessibilityLabel="Texto del escrito"
            style={{
              height: Math.max(420, (alto ?? 560) - 110),
              padding: 16,
              borderWidth: 1,
              borderColor: color.bordeFuerte,
              borderRadius: radio.chico,
              fontSize: 16,
              lineHeight: 26,
              color: color.texto,
              backgroundColor: color.superficie,
              textAlignVertical: 'top',
            }}
          />
          <VolverAArmar onConfirmar={() => setAMano(null)} />
        </>
      ) : (
        <>
          <HojaDelEscrito
            sumilla={armado.sumilla}
            renglones={armado.renglones}
            senalado={senalado}
            alto={alto ? alto - 90 : undefined}
            onFalta={completar}
            onNorma={setNorma}
          />
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Corregir el texto a mano" variante="secundario" chico onPress={() => setAMano({ sumilla: armado.sumilla, cuerpo: armado.cuerpo })} />
          </View>
        </>
      )}
    </Tarjeta>
  );

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={d.titulo}
      vista={vista}
      detalle={<TextoSuave>{d.detalle}</TextoSuave>}
      acciones={acciones}
      pestanas={
        ancho || presentado ? undefined : (
          <Pestanas
            items={[
              { id: 'elegir', titulo: 'Elegir y completar' },
              { id: 'escrito', titulo: 'Ver el escrito' },
            ]}
            valor={vista}
            onCambio={(v: Vista) => setVista(v)}
          />
        )
      }>
      <Stack.Screen options={{ title: d.nombre }} />
      {d.validado || presentado ? null : (
        <Aviso texto="Los textos de los bloques son un borrador y todavía no fueron validados. Revisalos antes de presentar el escrito." />
      )}
      {presentado ? (
        texto
      ) : ancho ? (
        <Columnas
          izquierda={
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ height: alto }}>
              {formulario}
            </ScrollView>
          }
          derecha={texto}
          proporcion={0.85}
        />
      ) : vista === 'elegir' ? (
        <>
          {/* Los errores de guardar o descargar se ven en las dos pestañas. */}
          {error ? <Aviso texto={error} /> : null}
          {mensaje ? <TextoSuave>{mensaje}</TextoSuave> : null}
          {formulario}
        </>
      ) : (
        texto
      )}
      {guardadoId ? (
        <Tarjeta style={{ gap: 10 }}>
          <Presentar
            origen="modelo"
            escrito={{ id: guardadoId, ...presentacion }}
            clienteId={clienteId}
            casoId={casoId}
            expedienteId={expedienteId}
            faltan={faltanEnTexto}
            antes={guardar}
            onCambio={async () => {
              const e = await obtenerEscrito(guardadoId);
              if (!e) return;
              setPresentacion(e);
              setMensaje(null);
            }}
          />
          <BotonBorrar
            titulo="Borrar escrito"
            onConfirmar={() =>
              hacer('borrar', async () => {
                await borrarEscrito(guardadoId);
                router.back();
              })
            }
          />
        </Tarjeta>
      ) : null}
      {bloqueConFallos ? (
        <FallosDelBloque
          modelo={d.modelo}
          bloque={bloqueConFallos}
          citas={citas.filter((c) => c.bloque === fallosDe)}
          onCitas={(suyas) => {
            setMensaje(null);
            setValores((v) => guardarCitas(v, [...leerCitas(v).filter((c) => c.bloque !== fallosDe), ...suyas]));
          }}
          onCerrar={() => {
            setSenalado((s) => ({ bloque: bloqueConFallos.id, vez: (s?.vez ?? 0) + 1 }));
            setFallosDe(null);
          }}
        />
      ) : null}
      {norma ? <VerNorma norma={d.normas[norma]} onCerrar={() => setNorma(null)} /> : null}
    </Pantalla>
  );
}

function Grupo({
  titulo,
  abierto,
  faltan,
  avisos,
  opcional,
  campos,
  valores,
  deHechos,
  onAbrir,
  onCambio,
}: {
  titulo: string;
  abierto: boolean;
  faltan: number;
  avisos: string[];
  opcional: boolean;
  campos: CampoEscrito[];
  valores: Valores;
  deHechos: string[];
  onAbrir: () => void;
  onCambio: (clave: string, valor: string) => void;
}) {
  const estado = faltan > 0 ? (faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`) : opcional ? 'Opcional' : 'Completo';
  const senalados = campos.filter((c) => deHechos.includes(c.clave)).length;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: color.linea, gap: 10, paddingBottom: abierto ? 10 : 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        aria-expanded={abierto}
        onPress={onAbrir}
        style={{ minHeight: toque, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ width: 14, fontSize: 14, color: color.textoSuave }}>{abierto ? '▾' : '▸'}</Text>
        <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{titulo}</Text>
        {senalados ? <Text style={{ fontSize: 14, color: color.primario }}>{`${senalados} de los hechos`}</Text> : null}
        <Text style={{ fontSize: 14, color: faltan > 0 ? color.urgente : opcional ? color.textoSuave : color.ok }}>{estado}</Text>
      </Pressable>
      {avisos.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      {abierto ? (
        <View style={{ gap: 14 }}>
          {campos.map((c) =>
            c.planilla ? (
              <PlanillaDeCuotas key={c.clave} etiqueta={c.etiqueta} ayuda={c.ayuda} valor={valores[c.clave] ?? ''} onCambio={(t) => onCambio(c.clave, t)} />
            ) : c.opciones ? (
              <Selector
                key={c.clave}
                etiqueta={deHechos.includes(c.clave) ? `${c.etiqueta} · De los hechos` : c.etiqueta}
                opciones={c.opciones.map((o) => ({ valor: o, etiqueta: o }))}
                valor={valores[c.clave] || null}
                onCambio={(v) => onCambio(c.clave, v ?? '')}
              />
            ) : (
              <Campo
                key={c.clave}
                etiqueta={c.etiqueta}
                ayuda={deHechos.includes(c.clave) ? 'Salió de los hechos. Revisalo.' : c.ayuda}
                multiline={c.largo}
                placeholder={c.fecha ? 'dd/mm/aaaa' : undefined}
                keyboardType={c.fecha ? 'numbers-and-punctuation' : undefined}
                value={valores[c.clave] ?? ''}
                onChangeText={(t) => onCambio(c.clave, t)}
              />
            ),
          )}
        </View>
      ) : null}
    </View>
  );
}

/** Pide confirmar: se pierde lo corregido a mano. */
function VolverAArmar({ onConfirmar }: { onConfirmar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Volver a armar con los bloques" variante="secundario" chico onPress={() => setConfirmando(true)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Aviso texto="Se pierde lo que corregiste a mano en este texto." />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton titulo="Volver a armar" variante="peligro" chico onPress={onConfirmar} />
        <Boton titulo="Cancelar" variante="suave" chico onPress={() => setConfirmando(false)} />
      </View>
    </View>
  );
}
