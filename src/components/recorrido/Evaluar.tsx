// Paso 4: qué conviene hacer. Lo que propone la IA va primero; en qué se basa
// (voces, normas y fallos) queda a un toque, con el pasaje y el documento.
import { useState, type ReactNode } from 'react';
import { Modal, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BuscarPorVoces } from '@/components/BuscarPorVoces';
import { PanelDocumento } from '@/components/CitaVerificable';
import { PlazoDeFondo } from '@/components/PlazoDeFondo';
import { PasosDeOpcion } from '@/components/PasosDeOpcion';
import { BotonSuave, Enlace, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Boton, Etiqueta, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { nombreConFecha } from '@/lib/citas';
import { decidirFuente } from '@/lib/datos';
import { faltantesDe } from '@/lib/faltaEste';
import { listarFaltantes } from '@/lib/faltantes';
import { formatoLargo } from '@/lib/fechas';
import { fuentesVisibles } from '@/lib/filtroFuentes';
import { mejoresArgumentos } from '@/lib/mejores-argumentos';
import { plazosDeFondoDe, sinReglasInternas } from '@/lib/plazo-de-fondo';
import { fechasProcesales, loQueSigue, ordenarQueHacer, pasosEnOrden, type PasoAMostrar } from '@/lib/que-hacer';
import { estrategiaPorReclamo } from '@/lib/reclamos';
import { documentosPendientes } from '@/lib/recorrido';
import { buscarRedaccion, redaccionesDelLado } from '@/lib/redaccion';
import { huecosDelTablero, LEYENDA_IA } from '@/lib/tablero';
import { NOMBRE_POSICION, type FuenteProblema, type Problema, type VozDeProblema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { esAvisoDelControl } from '../../../supabase/functions/_shared/control-de-reclamos';
import { defensasDelCaso } from '../../../supabase/functions/_shared/defensas';
import { leerReclamos } from '../../../supabase/functions/_shared/reclamos';

import { Defensas } from './Defensas';
import { FaltaEste } from './FaltaEste';
import { Caja, Negrita, Parrafo, semaforo } from './piezas';
import { PorReclamo } from './PorReclamo';

/** Lo que se va a redactar: el tipo de escrito y el paso que lo pide. */
export type Camino = { escrito: string; paso: string; /** Si el caso reúne varios, cuáles lleva. Sin esto, los del paso. */ reclamos?: string[]; /** El abogado prefiere una sola demanda, aunque lleve alimentos. */ unoSolo?: boolean };

export function Evaluar({
  p,
  fuentes,
  voces,
  hoy,
  camino,
  onCamino,
  onElegirOpcion,
  onSacarDefensa,
  onReanalizar,
  accion,
  recargar,
  cuadro,
  charla,
}: {
  p: Problema;
  fuentes: FuenteProblema[];
  voces: VozDeProblema[];
  hoy: string;
  /** El cuadro de la demanda, si hay que contestar una: va después de las defensas. */
  cuadro?: ReactNode;
  /** La charla con la IA sobre este análisis. */
  charla?: ReactNode;
  /** El elegido: el que propone el análisis, hasta que el abogado toma otro. */
  camino: Camino | null;
  onCamino: (c: Camino) => void;
  onElegirOpcion: (paso: string, opcion: string | null) => void;
  onSacarDefensa: (titulo: string, sacada: boolean) => Promise<unknown>;
  onReanalizar: () => void;
  accion: (f: () => Promise<unknown>) => Promise<unknown>;
  recargar: () => Promise<void>;
}) {
  const ancha = useEscritorio();
  const [masContra, setMasContra] = useState(false);
  const pasos = pasosEnOrden(ordenarQueHacer(p, hoy)).map((x) => x.paso);
  // Si el abogado tomó un camino que el análisis no propuso, no se le cuelga el detalle de otro.
  const principal = camino
    ? (pasos.find((x) => loQueSigue(x).paso === camino.paso) ?? null)
    : (pasos.find((x) => x.opciones.length > 0 && !x.elegida) ?? pasos[0] ?? null);
  // El escrito sigue lo que se elija acá: van junto al camino, no al costado.
  const porDecidir = pasos.filter((x) => x !== principal && x.opciones.length > 0 && !x.elegida);
  const limite = fechasProcesales(p, hoy)[0] ?? null;
  const motivoDelPlazo = sinReglasInternas(p.plazo_sugerido?.motivo);
  const mejores = mejoresArgumentos(p, fuentes);
  const [riesgo, ...otrosRiesgos] = p.riesgos;
  const [contra, ...otrosContra] = p.contraargumentos;
  const pendientes = documentosPendientes(p);
  const defensas = defensasDelCaso(p.estrategia, p.decisiones);
  const [vista, setVista] = useState<FuenteProblema | null>(null);

  const separada = estrategiaPorReclamo(p, hoy);
  const faltantes = useCarga(() => listarFaltantes(p.id), p.id);
  const reclamos = separada?.reclamos.map((r) => r.nombre) ?? [];
  /** Al pie de un reclamo o, con null, donde está en qué se basa. */
  const faltaEste = (reclamo: string | null) =>
    faltantes.datos ? (
      <FaltaEste
        problemaId={p.id}
        reclamo={reclamo}
        lista={faltantesDe(faltantes.datos, reclamo, reclamos)}
        sinBoton={!!separada && reclamo === null}
        fuentes={fuentes}
        onVer={setVista}
        recargar={() => Promise.all([faltantes.recargar(), recargar()])}
      />
    ) : null;
  const plazo = limite ? (
    <Parrafo tinta={color.urgente}>
      <Negrita>
        {limite.vencida ? 'Venció' : 'Vence'} el {formatoLargo(limite.fecha).toLowerCase()}.
      </Negrita>{' '}
      {limite.origen}
    </Parrafo>
  ) : motivoDelPlazo ? (
    <Parrafo>
      <Negrita>Plazo por confirmar: </Negrita>
      {motivoDelPlazo}
    </Parrafo>
  ) : null;

  const fondo = plazosDeFondoDe(p).map((f) => ({ reclamo: f.regla.nombre, nodo: <PlazoDeFondo key={f.regla.id} plazo={f} hoy={hoy} /> }));

  const izquierda = (
    <>
      {separada ? <PorReclamo p={p} faltaEste={faltaEste} separada={separada} plazo={plazo} fondo={fondo} camino={camino} onCamino={onCamino} opcionesDe={(x) => <Opciones paso={x} onElegir={(o) => onElegirOpcion(x.paso, o)} />} /> : null}
      {separada ? null : (
        <Caja tono="elegido">
          <Text style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>Lo que conviene hacer ahora</Text>
          <Text accessibilityRole="header" selectable style={{ fontSize: 22, lineHeight: 29, fontWeight: '700', color: color.texto }}>
            {principal ? loQueSigue(principal).paso : (camino?.paso ?? 'El análisis no propuso ningún paso')}
          </Text>
          {principal && loQueSigue(principal).detalle ? <Parrafo>{loQueSigue(principal).detalle}</Parrafo> : null}
          {principal ? <PasosDeOpcion pasos={loQueSigue(principal).pasos} /> : null}
          {plazo}
          {fondo.map((f) => f.nodo)}
          {principal && principal.opciones.length > 0 ? <Opciones paso={principal} onElegir={(o) => onElegirOpcion(principal.paso, o)} /> : null}
        </Caja>
      )}

      {defensas.length > 0 ? (
        <Caja titulo="Las defensas, en orden" detalle="Van todas en el mismo escrito: si una no prospera, se discute la que sigue. Sacá las que no quieras.">
          <Defensas defensas={defensas} onSacar={onSacarDefensa} />
        </Caja>
      ) : null}

      {cuadro}

      {(separada ? [] : porDecidir).map((x) => (
        <Caja key={x.paso} titulo={`Antes de redactar: ${x.paso}`} detalle="El escrito sigue lo que elijas. Si no elegís, la IA lo deja abierto y te lo avisa.">
          {x.detalle ? <Parrafo>{x.detalle}</Parrafo> : null}
          <Opciones paso={x} onElegir={(o) => onElegirOpcion(x.paso, o)} />
        </Caja>
      ))}

      {mejores.length > 0 ? (
        <Caja titulo="Los mejores argumentos">
          {mejores.map((f, i) => (
            <Item key={f.id}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primarioSuave }}>
                  <Text style={{ fontWeight: '700', color: color.primario }}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Parrafo>{f.por_que}</Parrafo>
                  <Enlace texto={`Leer: ${nombreConFecha(f)}`} onPress={() => setVista(f)} />
                </View>
              </View>
            </Item>
          ))}
        </Caja>
      ) : (
        <Caja titulo="Sin fuentes que lo sostengan" tono="amarillo">
          <Parrafo tinta={semaforo.amarillo.texto}>La búsqueda no encontró en la Biblioteca una norma o un fallo a favor con su pasaje. No conviene presentar sin resolver esto: cambiá las voces y volvé a analizar.</Parrafo>
        </Caja>
      )}

      {riesgo || contra ? (
        <Caja titulo="El mayor riesgo" tono="amarillo">
          {riesgo ? <Parrafo tinta={semaforo.amarillo.texto}>{riesgo}</Parrafo> : null}
          {contra ? (
            <>
              <Parrafo tinta={semaforo.amarillo.texto}>
                <Negrita>Lo que va a decir la otra parte: </Negrita>
                {contra.argumento}
              </Parrafo>
              <Parrafo tinta={semaforo.amarillo.texto}>
                <Negrita>Cómo cubrirlo: </Negrita>
                {contra.respuesta}
              </Parrafo>
            </>
          ) : null}
          {pendientes.length > 0 ? (
            <Parrafo tinta={semaforo.amarillo.texto}>
              <Negrita>Todavía falta reunir: </Negrita>
              {pendientes.map((d) => d.replace(/\.$/, '')).join('. ')}.
            </Parrafo>
          ) : null}
          {masContra
            ? [
                ...otrosRiesgos.map((r, i) => (
                  <Parrafo key={`r${i}`} tinta={semaforo.amarillo.texto}>
                    {r}
                  </Parrafo>
                )),
                ...otrosContra.map((c, i) => (
                  <Parrafo key={`c${i}`} tinta={semaforo.amarillo.texto}>
                    <Negrita>{c.argumento}</Negrita> {c.respuesta}
                  </Parrafo>
                )),
              ]
            : null}
          {otrosRiesgos.length + otrosContra.length > 0 ? (
            <BotonSuave texto={masContra ? 'Ver menos' : `Ver ${otrosRiesgos.length + otrosContra.length} más`} onPress={() => setMasContra(!masContra)} />
          ) : null}
        </Caja>
      ) : null}

      <EnQueSeBasa p={p} fuentes={fuentes} voces={voces} onVer={setVista} onReanalizar={onReanalizar} accion={accion} recargar={recargar} faltaEste={faltaEste(null)} />
      <TextoSuave>{LEYENDA_IA}</TextoSuave>
    </>
  );

  return (
    <>
      <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 18, alignItems: ancha ? 'flex-start' : 'stretch' }}>
        <View style={{ flex: ancha ? 1.7 : undefined, minWidth: 0, gap: 16 }}>
          {ancha ? null : charla}
          {izquierda}
        </View>
        <View style={{ flex: ancha ? 1 : undefined, minWidth: 0, gap: 16 }}>
          {ancha ? charla : null}
          <OtrosCaminos p={p} pasos={separada ? [] : pasos.filter((x) => x !== principal && !porDecidir.includes(x))} camino={camino} onCamino={onCamino} onElegirOpcion={onElegirOpcion} />
        </View>
      </View>
      <Modal visible={!!vista} animationType="slide" onRequestClose={() => setVista(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
          {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Volver al caso" /> : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

/** Cuando el paso es una decisión: cada opción con lo que pide y lo que juega a favor y en contra. */
export function Opciones({ paso, onElegir }: { paso: PasoAMostrar; onElegir: (titulo: string | null) => void }) {
  if (paso.elegida) {
    return (
      <View style={[estilos.fila, { alignItems: 'center' }]}>
        <Etiqueta texto={`Elegiste: ${paso.elegida.titulo}`} tono="ok" />
        <Boton titulo="Cambiar" variante="suave" chico onPress={() => onElegir(null)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <Parrafo>
        <Negrita>Elegí cómo seguir:</Negrita>
      </Parrafo>
      {paso.opciones.map((o) => (
        <View key={o.titulo} style={{ gap: 6, padding: 14, borderRadius: radio.medio, borderWidth: 1, borderColor: color.bordeFuerte }}>
          <Text style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>{o.titulo}</Text>
          {[
            ['Pide', o.requiere],
            ['A favor', o.a_favor],
            ['En contra', o.en_contra],
            ['Cómo', o.detalle],
          ].map(([t, x]) =>
            x ? (
              <Parrafo key={t}>
                <Negrita>{t}: </Negrita>
                {x}
              </Parrafo>
            ) : null,
          )}
          <PasosDeOpcion pasos={o.pasos} titulo={o.titulo} />
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Elegir este" accesible={`Elegir: ${o.titulo}`} variante="secundario" chico onPress={() => onElegir(o.titulo)} />
          </View>
        </View>
      ))}
    </View>
  );
}

function OtrosCaminos({
  p,
  pasos,
  camino,
  onCamino,
  onElegirOpcion,
}: {
  p: Problema;
  pasos: PasoAMostrar[];
  camino: Camino | null;
  onCamino: (c: Camino) => void;
  onElegirOpcion: (paso: string, opcion: string | null) => void;
}) {
  const [mas, setMas] = useState(false);
  const elegibles = redaccionesDelLado(p.lado ?? 'particular').filter((r) => r.id !== camino?.escrito);
  return (
    <>
      {pasos.length > 0 ? (
        <Caja titulo="Además, en este caso">
          {pasos.map((x) => {
            const { paso, detalle, pasos: enOrden, escrito } = loQueSigue(x);
            return (
              <Item key={x.paso}>
                <Text selectable style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: color.texto }}>
                  {paso}
                </Text>
                {detalle ? <Text style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>{detalle}</Text> : null}
                <PasosDeOpcion pasos={enOrden} />
                {x.opciones.length > 0 ? <Opciones paso={x} onElegir={(o) => onElegirOpcion(x.paso, o)} /> : null}
                {escrito && (x.opciones.length === 0 || x.elegida) ? <BotonSuave texto={`Elegir este: ${buscarRedaccion(escrito)?.titulo ?? 'escrito'}`} onPress={() => onCamino({ escrito, paso })} /> : null}
              </Item>
            );
          })}
        </Caja>
      ) : null}
      <Caja titulo="Otros caminos">
        <TextoSuave>Si preferís otra cosa, elegila y la IA prepara ese escrito.</TextoSuave>
        {(mas ? elegibles : elegibles.slice(0, 3)).map((r) => (
          <Boton key={r.id} titulo={r.titulo} variante="secundario" chico onPress={() => onCamino({ escrito: r.id, paso: r.titulo })} />
        ))}
        {elegibles.length > 3 ? <BotonSuave texto={mas ? 'Ver menos' : 'Ver más caminos'} onPress={() => setMas(!mas)} /> : null}
      </Caja>
    </>
  );
}

function EnQueSeBasa({
  p,
  fuentes,
  voces,
  onVer,
  onReanalizar,
  accion,
  recargar,
  faltaEste,
}: {
  p: Problema;
  /** El botón «Falta este», si el caso es de un solo reclamo. */
  faltaEste: ReactNode;
  fuentes: FuenteProblema[];
  voces: VozDeProblema[];
  onVer: (f: FuenteProblema) => void;
  onReanalizar: () => void;
  accion: (f: () => Promise<unknown>) => Promise<unknown>;
  recargar: () => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const visibles = fuentesVisibles(fuentes);
  const sacadas = fuentes.filter((f) => f.decision === 'descartada');
  const fallos = visibles.filter((f) => f.clase === 'Fallos');
  const cuantas = (c: 'a_favor' | 'en_contra', de = visibles) => de.filter((f) => f.posicion === c).length;
  const huecos = huecosDelTablero(p);
  return (
    <Caja>
      <Parrafo>
        {visibles.length} normas y fallos con su pasaje ({cuantas('a_favor')} a favor, {cuantas('en_contra')} en contra) y {voces.length} voces jurídicas.
      </Parrafo>
      <TextoSuave>
        {fallos.length === 0
          ? 'Ningún fallo de la biblioteca.'
          : `${fallos.length === 1 ? 'Un fallo' : `${fallos.length} fallos`} de la biblioteca: ${cuantas('a_favor', fallos)} a favor y ${cuantas('en_contra', fallos)} en contra.`}
      </TextoSuave>
      {leerReclamos(p.reclamos) ? null : huecos.filter(esAvisoDelControl).map((h) => <TextoSuave key={h}>{h}</TextoSuave>)}
      <BotonSuave texto={abierto ? 'Ocultar en qué se basa' : 'Ver en qué se basa'} onPress={() => setAbierto(!abierto)} />
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Analizar de nuevo" variante="secundario" chico onPress={onReanalizar} />
      </View>
      {abierto ? (
        <>
          <View style={{ gap: 8 }}>
            <Parrafo>
              <Negrita>Voces que eligió la IA</Negrita>
            </Parrafo>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {voces.map((v) => (
                <Etiqueta key={v.voz_id} texto={v.voces?.nombre ?? 'Voz'} tono="primario" />
              ))}
            </View>
            <BotonSuave texto={cambiando ? 'Cerrar las voces' : 'Cambiar voces'} onPress={() => setCambiando(!cambiando)} />
          </View>
          {cambiando ? (
            <View style={{ gap: 10 }}>
              <TextoSuave>Lo que marques a favor o en contra se suma. Después tocá «Analizar de nuevo», arriba.</TextoSuave>
              <BuscarPorVoces problemaId={p.id} guardadas={voces} fuentes={fuentes} sinAnalisis margen={0} recargar={recargar} />
            </View>
          ) : null}
          {visibles.map((f) => (
            <Item key={f.id}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Etiqueta texto={NOMBRE_POSICION[f.posicion]} tono={f.posicion === 'a_favor' ? 'ok' : f.posicion === 'en_contra' ? 'urgente' : 'neutro'} />
              </View>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{nombreConFecha(f)}</Text>
              {f.pasaje ? <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>«{f.pasaje}»</Text> : null}
              <View style={estilos.fila}>
                <Boton titulo="Leer el documento" accesible={`Leer: ${nombreConFecha(f)}`} variante="suave" chico onPress={() => onVer(f)} />
                <Boton titulo="No usarla" accesible={`No usar: ${nombreConFecha(f)}`} variante="suave" chico onPress={() => accion(() => decidirFuente(f, 'descartada'))} />
              </View>
            </Item>
          ))}
          {sacadas.length > 0 ? (
            <Item>
              <TextoSuave>Las que sacaste no van al escrito.</TextoSuave>
              {sacadas.map((f) => (
                <BotonSuave key={f.id} texto={`Volver a usar: ${nombreConFecha(f)}`} onPress={() => accion(() => decidirFuente(f, null))} />
              ))}
            </Item>
          ) : null}
          {huecos.length > 0 ? (
            <Item>
              <Parrafo>
                <Negrita>Lo que no encontró</Negrita>
              </Parrafo>
              {huecos.map((h, i) => (
                <TextoSuave key={i}>{h}</TextoSuave>
              ))}
            </Item>
          ) : null}
        </>
      ) : null}
      {faltaEste}
    </Caja>
  );
}
