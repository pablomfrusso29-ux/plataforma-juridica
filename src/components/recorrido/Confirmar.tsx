// «Lo voy a hacer así»: antes de gastar IA en un escrito, cómo se va a hacer.
// Todo viene puesto desde el caso y cada dato se cambia en su renglón.
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Boton, Campo, Casilla, Selector, TextoSuave } from '@/components/ui';
import { nombreConFecha } from '@/lib/citas';
import { LARGO_PEDIDO, llevaExtension, normasDeOtraProvincia, type Eleccion, type RepartoDeReclamos } from '@/lib/como-se-hace';
import { formatoLargo } from '@/lib/fechas';
import { enContraParaAvisar } from '@/lib/pedido-escrito';
import { NOMBRE_JURISDICCION, type Jurisdiccion } from '@/lib/portales/portales';
import { fechasLimite, ordenarQueHacer, pasosEnOrden } from '@/lib/que-hacer';
import { repartoDelEscrito } from '@/lib/reclamos';
import { buscarRedaccion, redaccionesDelLado } from '@/lib/redaccion';
import type { Consulta, FuenteProblema, Problema } from '@/lib/tipos';

import { defensasDelCaso, llevaDefensas } from '../../../supabase/functions/_shared/defensas';

import { DecidirDefensa, Defensas } from './Defensas';
import { Opciones, type Camino } from './Evaluar';
import { Caja, Parrafo, semaforo } from './piezas';

export function Confirmar({
  p,
  cliente,
  consulta,
  delExpediente,
  camino,
  demandas,
  fuentes,
  hoy,
  liquidacion,
  montos,
  montosSinElegir,
  faltan,
  eleccion,
  onEleccion,
  onCamino,
  onElegirOpcion,
  onSacarDefensa,
  onDecidirDefensa,
  onProvincia,
  onReanalizar,
  onVerLoQueFalta,
  onVerMontos,
  cuadro,
}: {
  p: Problema;
  cliente: string | null;
  consulta: Consulta;
  /** Si el caso ya tiene expediente, manda la suya. */
  delExpediente: Jurisdiccion | null;
  camino: Camino;
  /** Si el caso lleva alimentos y algo más, las dos demandas que salen. */
  demandas: RepartoDeReclamos[] | null;
  fuentes: FuenteProblema[];
  hoy: string;
  /** Solo en la demanda laboral. */
  liquidacion: 'cargada' | 'falta' | null;
  /** Los montos del estimado, en un caso de familia. */
  montos: 'elegidos' | 'falta' | null;
  /** Los que van en este escrito y quedaron sin monto, con lo que hace falta para estimarlos. */
  montosSinElegir: string[];
  /** Documentos y datos pendientes. */
  faltan: number;
  eleccion: Eleccion;
  onEleccion: (e: Eleccion) => void;
  onCamino: (c: Camino) => void;
  onElegirOpcion: (paso: string, opcion: string) => Promise<unknown>;
  onSacarDefensa: (titulo: string, sacada: boolean) => Promise<unknown>;
  onDecidirDefensa: (titulo: string, va: boolean) => Promise<unknown>;
  onProvincia: (j: Jurisdiccion) => Promise<unknown>;
  onReanalizar: () => void;
  onVerLoQueFalta: () => void;
  /** Vuelve a «Cuánto se puede pedir». */
  onVerMontos: () => void;
  /** El cuadro de la demanda, si se contesta una. */
  cuadro?: ReactNode;
}) {
  /** El renglón que se está cambiando: uno por vez. */
  const [abierto, setAbierto] = useState<string | null>(null);
  const provincia = delExpediente ?? consulta.jurisdiccion ?? null;
  const ajenas = provincia ? normasDeOtraProvincia(fuentes, provincia) : [];
  const limite = fechasLimite(p, hoy)[0] ?? null;
  const decisiones = pasosEnOrden(ordenarQueHacer(p, hoy))
    .map((x) => x.paso)
    .filter((x) => x.opciones.length > 0);
  const defensas = llevaDefensas(p.estrategia, camino.escrito) ? defensasDelCaso(p.estrategia, p.decisiones) : [];
  const van = defensas.filter((d) => !d.sacada && !d.por_decidir);
  const porDecidir = defensas.filter((d) => d.por_decidir);
  const sacadas = defensas.filter((d) => d.sacada).length;
  const enContra = new Set(enContraParaAvisar(fuentes, camino.escrito).map((f) => f.id));
  const fallos = fuentes.filter((f) => f.clase === 'Fallos' && f.decision !== 'descartada' && !enContra.has(f.id));
  const reparto = repartoDelEscrito(p, camino, hoy);
  const renglon = (id: string) => ({ abierto: abierto === id, onAbrir: () => setAbierto(abierto === id ? null : id) });

  return (
    <>
      {ajenas.length > 0 && provincia ? (
        <Caja titulo="El análisis es de otra provincia" tono="amarillo">
          <Parrafo tinta={semaforo.amarillo.texto}>
            El caso está en {NOMBRE_JURISDICCION[provincia]}, pero el análisis usó {ajenas.length === 1 ? 'una norma' : `${ajenas.length} normas`} de otra provincia. Volvé a analizar antes de redactar.
          </Parrafo>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Analizar de nuevo" chico onPress={onReanalizar} />
          </View>
        </Caja>
      ) : null}
      {porDecidir.length > 0 ? (
        <Caja titulo="Antes de redactar, decidí esto" detalle="El escrito sigue lo que elijas." tono="elegido">
          {porDecidir.map((d) => (
            <DecidirDefensa key={d.titulo} defensa={d} onDecidir={onDecidirDefensa} />
          ))}
        </Caja>
      ) : null}
      <Caja>
        <Renglon dato="Escrito" valor={buscarRedaccion(camino.escrito)?.titulo ?? 'Escrito'} {...renglon('escrito')}>
          <Selector
            etiqueta="¿Qué escrito preparo?"
            opciones={redaccionesDelLado(p.lado ?? 'particular').map((r) => ({ valor: r.id, etiqueta: r.titulo }))}
            valor={camino.escrito}
            onCambio={(v) => {
              if (v && v !== camino.escrito) onCamino({ escrito: v, paso: buscarRedaccion(v)!.titulo, reclamos: reparto?.van ?? camino.reclamos });
              setAbierto(null);
            }}
          />
        </Renglon>
        {reparto ? (
          <Renglon dato="Reclamos que incluye" valor={reparto.van.join(', ')} nota={demandas ? undefined : reparto.no.length ? `Quedan afuera, para otro escrito: ${reparto.no.join(', ')}.` : 'Van todos en este escrito.'} {...renglon('reclamos')}>
            {(p.reclamos?.lista ?? []).map(({ nombre }) => {
              const va = reparto.van.includes(nombre);
              return <Casilla key={nombre} texto={nombre} marcada={va} onCambio={(v) => (v || reparto.van.length > 1) && onCamino({ ...camino, reclamos: v ? [...reparto.van, nombre] : reparto.van.filter((x) => x !== nombre) })} />;
            })}
            {p.reclamos?.junto ? <TextoSuave>Va junto: {p.reclamos.junto}</TextoSuave> : null}
            {p.reclamos?.aparte ? <TextoSuave>Va aparte: {p.reclamos.aparte}</TextoSuave> : null}
          </Renglon>
        ) : null}
        {demandas ? (
          <Renglon
            dato="Cuántas demandas"
            valor={camino.unoSolo ? 'Una sola, con todo' : demandas.map((d, i) => `${i + 1}. ${d.van.join(', ')}`).join('\n')}
            nota={
              camino.unoSolo
                ? 'Los alimentos no se acumulan a otra pretensión (CCyC, art. 543): el juez puede mandar a separarlos.'
                : `Los alimentos van aparte porque no se acumulan a otra pretensión (CCyC, art. 543).${demandas[1].van.some((n) => /reembols/i.test(n)) ? ' El reembolso va en la segunda: lo reclama tu cliente por derecho propio (art. 669).' : ''}`
            }
            alerta={camino.unoSolo}
            {...renglon('demandas')}>
            <Selector
              etiqueta="¿Cómo las presento?"
              opciones={[
                { valor: 'dos', etiqueta: 'Dos demandas: los alimentos aparte' },
                { valor: 'una', etiqueta: 'Una sola, con todo' },
              ]}
              valor={camino.unoSolo ? 'una' : 'dos'}
              onCambio={(v) => {
                onCamino({ ...camino, unoSolo: v === 'una' });
                setAbierto(null);
              }}
            />
          </Renglon>
        ) : null}
        {cliente ? <Renglon dato="Para" valor={cliente} /> : null}
        {provincia ? (
          <Renglon dato="Jurisdicción" valor={NOMBRE_JURISDICCION[provincia]} nota={delExpediente ? 'Es la del expediente.' : undefined} {...(delExpediente ? {} : renglon('provincia'))}>
            <SelectorJurisdiccion
              etiqueta="¿Dónde tramita?"
              valor={provincia}
              onCambio={async (j) => {
                await onProvincia(j);
                setAbierto(null);
              }}
            />
            <TextoSuave>El análisis se hizo con la que figura ahora. Si la cambiás, volvé a analizar antes de redactar.</TextoSuave>
          </Renglon>
        ) : null}
        {limite ? <Renglon dato={limite.vencida ? 'Venció' : 'Vence'} valor={formatoLargo(limite.fecha)} nota={limite.origen} alerta /> : null}
        {van.length > 0 ? (
          <Renglon
            dato="Defensas"
            valor={van.map((d, i) => `${i + 1}. ${d.titulo}`).join('\n')}
            nota={sacadas > 0 ? `No ${sacadas === 1 ? 'va 1' : `van ${sacadas}`}.` : undefined}
            {...renglon('defensas')}>
            <Defensas defensas={defensas} onSacar={onSacarDefensa} />
          </Renglon>
        ) : null}
        {decisiones.map((x) => (
          <Renglon
            key={x.paso}
            dato={x.paso}
            valor={x.elegida?.titulo ?? 'Sin elegir'}
            nota={x.elegida ? undefined : 'Si no elegís, el escrito lo deja abierto y te lo avisa.'}
            alerta={!x.elegida}
            boton={x.elegida ? undefined : 'Elegir'}
            {...renglon(`decision-${x.paso}`)}>
            <Opciones
              paso={{ ...x, elegida: null }}
              onElegir={async (o) => {
                if (o) await onElegirOpcion(x.paso, o);
                setAbierto(null);
              }}
            />
          </Renglon>
        ))}
        {llevaExtension(camino.escrito) ? (
          <Renglon dato="Extensión" valor={eleccion.breve ? 'Breve, unas 4 páginas' : 'Completo'} {...renglon('extension')}>
            <Selector
              etiqueta="¿Qué tan largo?"
              opciones={[
                { valor: 'completo', etiqueta: 'Completo, cada punto desarrollado' },
                { valor: 'breve', etiqueta: 'Breve, unas 4 páginas' },
              ]}
              valor={eleccion.breve ? 'breve' : 'completo'}
              onCambio={(v) => {
                onEleccion({ ...eleccion, breve: v === 'breve' });
                setAbierto(null);
              }}
            />
          </Renglon>
        ) : null}
        <Renglon
          dato="Fallos"
          valor={fallos.length === 0 ? 'El análisis no encontró ninguno para citar' : !eleccion.fallos ? 'No cita' : fallos.length === 1 ? 'Puede citar el que encontró el análisis' : `Puede citar los ${fallos.length} que encontró el análisis`}
          {...(fallos.length ? renglon('fallos') : {})}>
          <Selector
            etiqueta="¿Cita fallos?"
            opciones={[
              { valor: 'si', etiqueta: 'Sí, los del análisis' },
              { valor: 'no', etiqueta: 'No, solo normas' },
            ]}
            valor={eleccion.fallos ? 'si' : 'no'}
            onCambio={(v) => {
              onEleccion({ ...eleccion, fallos: v === 'si' });
              setAbierto(null);
            }}
          />
          {fallos.map((f) => (
            <TextoSuave key={f.id}>{nombreConFecha(f)}</TextoSuave>
          ))}
        </Renglon>
        {liquidacion ? (
          <Renglon dato="Liquidación" valor={liquidacion === 'cargada' ? 'Va con la que calculó la app' : 'Sin cargar'} nota={liquidacion === 'falta' ? 'Los montos quedan para completar. Se carga en Evaluar.' : undefined} alerta={liquidacion === 'falta'} />
        ) : null}
        {montos ? (
          <Renglon dato="Montos" valor={montos === 'falta' ? 'Sin elegir' : montosSinElegir.length === 1 ? 'Falta elegir uno' : montosSinElegir.length ? `Falta elegir ${montosSinElegir.length}` : 'Van los que elegiste'} nota={montos === 'falta' ? 'En el escrito quedan en blanco, con su cuenta.' : montosSinElegir.length ? `${montosSinElegir.join('; ')}. En el escrito ${montosSinElegir.length === 1 ? 'queda' : 'quedan'} en blanco, con su cuenta.` : undefined} alerta={montos === 'falta' || montosSinElegir.length > 0} boton="Cargar" {...(montos === 'falta' || montosSinElegir.length > 0 ? { onAbrir: onVerMontos } : {})} />
        ) : null}
        <Renglon dato="Algo más" valor={eleccion.algoMas.trim() || 'Nada'} {...renglon('algo')}>
          <Campo
            etiqueta="Qué querés sumar o cuidar"
            value={eleccion.algoMas}
            onChangeText={(algoMas) => onEleccion({ ...eleccion, algoMas })}
            multiline
            maxLength={LARGO_PEDIDO}
            placeholder="Por ejemplo: un tono más firme, y pedir la apertura a prueba."
          />
        </Renglon>
      </Caja>
      {cuadro}
      {faltan > 0 ? (
        <Caja tono="amarillo">
          <Parrafo tinta={semaforo.amarillo.texto}>
            {faltan === 1 ? 'Todavía falta 1 dato o documento.' : `Todavía faltan ${faltan} datos o documentos.`} Podés redactar igual: lo que haga falta queda marcado para completar.
          </Parrafo>
          <BotonSuave texto="Ver qué falta" onPress={onVerLoQueFalta} />
        </Caja>
      ) : null}
    </>
  );
}

function Renglon({
  dato,
  valor,
  nota,
  alerta,
  boton = 'Cambiar',
  abierto,
  onAbrir,
  children,
}: {
  dato: string;
  valor: string;
  nota?: string;
  alerta?: boolean;
  boton?: string;
  abierto?: boolean;
  /** Sin esto, el dato no se cambia acá. */
  onAbrir?: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={{ gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: color.linea }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>{dato}</Text>
          <Text selectable style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: alerta ? semaforo.amarillo.texto : color.texto }}>
            {valor}
          </Text>
          {nota ? <TextoSuave>{nota}</TextoSuave> : null}
        </View>
        {onAbrir ? <Boton titulo={abierto ? 'Listo' : boton} accesible={`${abierto ? 'Cerrar' : boton}: ${dato}`} variante="secundario" chico onPress={onAbrir} /> : null}
      </View>
      {abierto ? <View style={{ gap: 10 }}>{children}</View> : null}
    </View>
  );
}
