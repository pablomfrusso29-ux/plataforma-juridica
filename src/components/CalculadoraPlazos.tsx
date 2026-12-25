import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

import { GuardarCedula } from "@/components/GuardarCedula";
import { SubirCedula } from "@/components/SubirCedula";
import { color } from "@/components/tema";
import {
  Aviso,
  Boton,
  Campo,
  Columnas,
  Etiqueta,
  Pantalla,
  Rotulo,
  Selector,
  Tarjeta,
  TextoSuave,
} from "@/components/ui";
import type { LecturaCedula } from "@/lib/cedula/lectura";
import { tomarCompartido } from "@/lib/compartido";
import { agregarVencimientoCalculado, listarCasosAbiertos } from "@/lib/datos";
import { formatoCorto, hoyISO, leerFecha } from "@/lib/fechas";
import {
  calcularPlazo,
  COMPUTO,
  fechaCorta,
  fechaLarga,
  NOMBRE_FUERO,
  NOMBRE_TIPO_DIAS,
  normaParaGuardar,
  reglasDelFuero,
  TIPO_DIAS_FUERO,
  type Fuente,
  type Fuero,
  type ResultadoPlazo,
  verboPlazo,
} from "@/lib/plazos";
import { opciones } from "@/lib/tipos";
import { useCarga } from "@/lib/useCarga";

const OTRO = "otro";

/** Calculadora de plazos. En modo público (sin sesión) no sube cédulas ni agenda. */
export function CalculadoraPlazos({ publica = false }: { publica?: boolean }) {
  const {
    caso: casoParam,
    expediente: expedienteParam,
    cedula: cedulaParam,
  } = useLocalSearchParams<{
    caso?: string;
    expediente?: string;
    cedula?: string;
  }>();
  // Cédula que llegó con «Compartir» desde otra app.
  const [compartida] = useState(() => (cedulaParam ? tomarCompartido() : null));
  const [fuero, setFuero] = useState<Fuero>("administrativo");
  const [reglaId, setReglaId] = useState<string | null>(null);
  const [notificacion, setNotificacion] = useState(formatoCorto(hoyISO()));
  const [diasOtro, setDiasOtro] = useState("");
  const [normaOtro, setNormaOtro] = useState("");
  // Con una cédula leída, se guarda en su expediente.
  const [cedula, setCedula] = useState<LecturaCedula | null>(null);
  const [lecturas, setLecturas] = useState(0);
  const [soloVencimiento, setSoloVencimiento] = useState(false);
  const [verDetalle, setVerDetalle] = useState(false);

  const reglas = reglasDelFuero(fuero);
  const regla = reglas.find((r) => r.id === reglaId) ?? null;
  const esOtro = reglaId === OTRO;

  const calculo = ((): { resultado?: ResultadoPlazo; error?: string } => {
    if (!reglaId) return {};
    const iso = leerFecha(notificacion);
    if (!iso)
      return { error: "Escribí la fecha de notificación como dd/mm/aaaa." };
    const dias = esOtro ? Number(diasOtro) : regla?.dias;
    if (!dias)
      return esOtro ? { error: "Indicá la cantidad de días del plazo." } : {};
    try {
      return { resultado: calcularPlazo({ notificacion: iso, dias, fuero }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  })();

  const r = calculo.resultado;
  const norma = esOtro
    ? normaOtro.trim()
    : regla
      ? normaParaGuardar(regla)
      : "";

  // Si el plazo corre desde otra cosa, la fecha de la cédula es la que se leyó.
  const fechaCedula =
    regla && !/notificaci/i.test(regla.desde)
      ? (cedula?.fechaNotificacion ?? null)
      : leerFecha(notificacion);

  return (
    <Pantalla
      doble
      titulo="Plazos"
      detalle={
        <TextoSuave>
          Tierra del Fuego. El cálculo se ve día por día, con la norma de cada
          paso; el control final del vencimiento es del profesional.
        </TextoSuave>
      }
    >
      <Columnas
        izquierda={
          <>
            {publica ? null : (
              <SubirCedula
                inicial={compartida}
                alLeer={(l) => {
                  setCedula(l);
                  setLecturas((n) => n + 1);
                  setSoloVencimiento(false);
                  if (l.fuero) setFuero(l.fuero);
                  setReglaId(l.regla?.id ?? null);
                  // Sin fecha leída queda vacía: no se calcula desde hoy por error.
                  setNotificacion(
                    l.fechaNotificacion ? formatoCorto(l.fechaNotificacion) : "",
                  );
                }}
              />
            )}

            <Tarjeta style={{ gap: 16 }}>
              <Selector
                etiqueta="Régimen"
                opciones={opciones(NOMBRE_FUERO)}
                valor={fuero}
                onCambio={(v) => {
                  if (!v) return;
                  setFuero(v);
                  setReglaId(null);
                }}
              />

              <Selector
                etiqueta="Plazo"
                opciones={[
                  ...reglas.map((x) => ({
                    valor: x.id,
                    etiqueta: `${x.titulo} (${x.dias})`,
                  })),
                  { valor: OTRO, etiqueta: "Otro plazo" },
                ]}
                valor={reglaId}
                onCambio={setReglaId}
              />

              {esOtro ? (
                <View style={{ gap: 12 }}>
                  <Campo
                    etiqueta={`Cantidad de ${NOMBRE_TIPO_DIAS[TIPO_DIAS_FUERO[fuero]]}`}
                    keyboardType="number-pad"
                    value={diasOtro}
                    onChangeText={setDiasOtro}
                  />
                  <Campo
                    etiqueta="Norma que fija el plazo"
                    ayuda="Obligatoria para agendarlo. Escribí ley y artículo."
                    value={normaOtro}
                    onChangeText={setNormaOtro}
                    placeholder="Ej.: Ley 000, art. 00"
                  />
                </View>
              ) : null}

              <Campo
                etiqueta={
                  regla ? `Fecha de ${regla.desde}` : "Fecha de notificación"
                }
                value={notificacion}
                onChangeText={setNotificacion}
                placeholder="dd/mm/aaaa"
                keyboardType="numbers-and-punctuation"
              />
              {regla?.nota ? <TextoSuave chico>{regla.nota}</TextoSuave> : null}

              {calculo.error ? <Aviso texto={calculo.error} /> : null}
            </Tarjeta>
          </>
        }
        derecha={
          <>
            {r ? (
              <>
                <Tarjeta urgente style={{ gap: 8 }}>
                  <Rotulo>{verboPlazo(regla)}</Rotulo>
                  <Text
                    style={{
                      fontSize: 22,
                      lineHeight: 28,
                      fontWeight: "700",
                      color: color.urgente,
                    }}
                  >
                    {capital(fechaLarga(r.vencimiento))}
                  </Text>
                  {regla?.alCumplirse ? (
                    <TextoSuave>
                      Desde el día hábil siguiente: {regla.alCumplirse}
                    </TextoSuave>
                  ) : null}
                  {r.gracia && !regla?.obligado ? (
                    <TextoSuave>
                      Plazo de gracia: {fechaLarga(r.gracia.fecha)},{" "}
                      {r.gracia.detalle} ({r.gracia.fuente.norma}).
                    </TextoSuave>
                  ) : null}
                  <View style={{ gap: 6, marginTop: 4 }}>
                    <LineaNorma
                      texto={`${r.dias} ${NOMBRE_TIPO_DIAS[r.tipoDias]}${esOtro ? "" : ` desde ${regla!.desde}`}`}
                      fuente={esOtro ? null : regla!.fuente}
                      normaLibre={
                        esOtro
                          ? normaOtro.trim() || "Sin norma cargada"
                          : undefined
                      }
                    />
                    <LineaNorma
                      texto="Cómputo desde el día siguiente al de inicio, sin días inhábiles"
                      fuente={COMPUTO[fuero].computo}
                    />
                    {regla?.obligado ? null : (
                      <LineaNorma
                        texto="Plazo de gracia"
                        fuente={COMPUTO[fuero].gracia}
                      />
                    )}
                  </View>
                </Tarjeta>

                {r.avisos.map((a) => (
                  <Aviso key={a} texto={a} />
                ))}

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setVerDetalle((v) => !v)}
                  style={{ paddingVertical: 6 }}
                >
                  <Text
                    style={{
                      color: color.primario,
                      fontWeight: "600",
                      fontSize: 14,
                    }}
                  >
                    {verDetalle
                      ? "Ocultar el cálculo día por día"
                      : "Ver el cálculo día por día"}
                  </Text>
                </Pressable>
                {verDetalle ? (
                  <Tarjeta style={{ gap: 0 }}>
                    {r.recorrido.map((d) => (
                      <View
                        key={d.fecha}
                        style={{
                          flexDirection: "row",
                          gap: 10,
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderTopColor: color.borde,
                        }}
                      >
                        <Text
                          style={{
                            width: 110,
                            fontSize: 13,
                            color: color.texto,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {fechaCorta(d.fecha)}
                        </Text>
                        <Text
                          style={{
                            width: 34,
                            fontSize: 13,
                            fontWeight: "600",
                            color:
                              d.numero === null
                                ? color.textoSuave
                                : d.dudoso
                                  ? color.urgente
                                  : color.primario,
                          }}
                        >
                          {d.numero ?? "·"}
                        </Text>
                        <Text
                          style={{
                            flex: 1,
                            fontSize: 13,
                            color: color.textoSuave,
                          }}
                        >
                          {d.motivo ?? "Hábil"}
                          {d.fuente ? ` (${d.fuente.norma})` : ""}
                        </Text>
                      </View>
                    ))}
                  </Tarjeta>
                ) : null}

                {publica || (cedula && !soloVencimiento) ? null : (
                  <Agendar
                    key={`${reglaId}-${r.vencimiento}`}
                    casoFijo={casoParam}
                    tituloInicial={esOtro ? "" : regla!.titulo}
                    alGuardar={(caso_id, titulo) =>
                      agregarVencimientoCalculado({
                        caso_id,
                        // Solo si se llegó desde el expediente y se agenda en ese mismo caso.
                        expediente_id:
                          caso_id === casoParam
                            ? (expedienteParam ?? null)
                            : null,
                        titulo,
                        fecha: r.vencimiento,
                        plazo_dias: r.dias,
                        tipo_dias: r.tipoDias,
                        norma,
                      })
                    }
                    puedeGuardar={norma.length > 0}
                  />
                )}
              </>
            ) : (
              <Tarjeta>
                <TextoSuave>
                  Elegí el plazo y la fecha: acá vas a ver el vencimiento, la
                  norma de cada paso y el cálculo día por día.
                </TextoSuave>
              </Tarjeta>
            )}
            {cedula && !soloVencimiento ? (
              <GuardarCedula
                key={lecturas}
                lectura={cedula}
                fecha={fechaCedula}
                vencimiento={
                  r && norma
                    ? {
                        titulo: regla?.titulo ?? `Plazo de ${r.dias} días`,
                        fecha: r.vencimiento,
                        plazo_dias: r.dias,
                        tipo_dias: r.tipoDias,
                        norma,
                      }
                    : null
                }
                falta={
                  reglaId && !r
                    ? (calculo.error ?? "Completá el plazo.")
                    : r && !norma
                      ? "Falta la norma del plazo para poder agendarlo."
                      : null
                }
                casoFijo={casoParam}
                expedienteFijo={expedienteParam}
                alSoloVencimiento={() => setSoloVencimiento(true)}
              />
            ) : null}
          </>
        }
      />
    </Pantalla>
  );
}

function capital(t: string) {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function LineaNorma({
  texto,
  fuente,
  normaLibre,
}: {
  texto: string;
  fuente: Fuente | null;
  normaLibre?: string;
}) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 13, color: color.texto }}>{texto}</Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
        }}
      >
        {fuente ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(fuente.url)}
          >
            <Text
              style={{
                fontSize: 13,
                color: color.primario,
                textDecorationLine: "underline",
              }}
            >
              {fuente.norma}
            </Text>
          </Pressable>
        ) : (
          <Text style={{ fontSize: 13, color: color.textoSuave }}>
            {normaLibre}
          </Text>
        )}
        {fuente && !fuente.oficial ? (
          <Etiqueta texto="Copia no oficial: cotejar" tono="urgente" />
        ) : null}
      </View>
    </View>
  );
}

function Agendar({
  casoFijo,
  tituloInicial,
  alGuardar,
  puedeGuardar,
}: {
  casoFijo?: string;
  tituloInicial: string;
  alGuardar: (casoId: string, titulo: string) => Promise<void>;
  puedeGuardar: boolean;
}) {
  const { datos: casos } = useCarga(listarCasosAbiertos);
  const [elegido, setElegido] = useState<string | null>(casoFijo ?? null);
  const [titulo, setTitulo] = useState(tituloInicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);

  const casoId = casoFijo ?? elegido;
  const nombre = (c: NonNullable<typeof casos>[number]) =>
    c.clientes ? `${c.clientes.nombre} · ${c.titulo}` : c.titulo;
  const fijo = casos?.find((c) => c.id === casoFijo);
  const guardado = casos?.find((c) => c.id === guardadoEn);

  return (
    <Tarjeta style={{ gap: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: "600", color: color.texto }}>
        Agendar en un caso
      </Text>
      {casoFijo ? (
        <TextoSuave>{fijo ? nombre(fijo) : "Caso elegido"}</TextoSuave>
      ) : casos && casos.length > 0 ? (
        <Selector
          opciones={casos.map((c) => ({ valor: c.id, etiqueta: nombre(c) }))}
          valor={elegido}
          onCambio={setElegido}
        />
      ) : (
        <TextoSuave>No tenés casos abiertos.</TextoSuave>
      )}
      <Campo
        etiqueta="Título del vencimiento"
        value={titulo}
        onChangeText={setTitulo}
      />
      {!puedeGuardar ? (
        <TextoSuave chico>
          Falta la norma del plazo para poder agendarlo.
        </TextoSuave>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      {guardadoEn ? (
        <Aviso tono="primario" texto="Vencimiento agendado con su norma." />
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Boton
          titulo="Agendar vencimiento"
          cargando={guardando}
          deshabilitado={!casoId || !titulo.trim() || !puedeGuardar}
          onPress={async () => {
            if (!casoId) return;
            setGuardando(true);
            setError(null);
            try {
              await alGuardar(casoId, titulo.trim());
              setGuardadoEn(casoId);
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            } finally {
              setGuardando(false);
            }
          }}
        />
        {guardado ? (
          <Boton
            titulo="Ir al caso"
            variante="secundario"
            onPress={() =>
              router.push({
                pathname: "/clientes/[clienteId]/casos/[casoId]",
                params: { clienteId: guardado.cliente_id, casoId: guardado.id },
              })
            }
          />
        ) : null}
      </View>
    </Tarjeta>
  );
}
