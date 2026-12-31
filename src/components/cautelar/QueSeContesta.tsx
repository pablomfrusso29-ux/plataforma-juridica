// Paso 2: qué hay que contestar y qué no, el plazo y qué páginas va a leer la IA.
import { useState } from 'react';
import { View } from 'react-native';

import { Caja, Negrita, Parrafo, Renglon } from '@/components/recorrido/piezas';
import { Desplegable } from '@/components/secciones';
import { Aviso, Boton, Campo, Casilla, estilos, TextoSuave } from '@/components/ui';
import type { Cautelar } from '@/lib/cautelares';
import { formatoCorto, formatoLargo, leerFecha } from '@/lib/fechas';
import { buscarPlazo, calcularPlazo } from '@/lib/plazos';

import { NOMBRE_CLASE, papelesQueFaltan, REGLA_CAUTELAR, type Parte } from '../../../supabase/functions/_shared/cautelar';

const cuantas = (p: Parte) => p.hasta - p.desde + 1;

export function QueSeContesta({
  c,
  notificado,
  agendado,
  ocupado,
  onAnalizar,
  onPapeles,
}: {
  c: Cautelar;
  /** La que ya tiene el expediente, si vino de la cédula. */
  notificado: string | null;
  /** La fecha del vencimiento agendado. */
  agendado: string | null;
  ocupado: boolean;
  onAnalizar: (partes: string[], notificado: string | null) => void;
  onPapeles: () => void;
}) {
  const l = c.lectura!;
  const [partes, setPartes] = useState(c.partes ?? l.partes.filter((p) => p.sirve).map((p) => p.id));
  const [fecha, setFecha] = useState(formatoCorto(c.notificado ?? notificado));
  const iso = leerFecha(fecha);
  const plazo = buscarPlazo(REGLA_CAUTELAR);
  const cuenta = iso && plazo ? calcularPlazo({ notificacion: iso, dias: plazo.regla.dias, regimen: plazo.regimen, tipoDias: plazo.regla.tipoDias ?? plazo.regimen.tipoDias }) : null;
  const faltan = papelesQueFaltan(l.papeles);
  const trabado = !l.cautelar || faltan.some((x) => x.imprescindible);
  const cambiar = (id: string, v: boolean) => setPartes(v ? [...partes, id] : partes.filter((x) => x !== id));
  const nombre = (id: string) => l.papeles.find((p) => p.id === id)?.nombre ?? '';
  const casilla = (p: Parte) => (
    <Casilla key={p.id} marcada={partes.includes(p.id)} onCambio={(v) => cambiar(p.id, v)} texto={`${p.titulo} (${nombre(p.papel)}, ${p.desde === p.hasta ? `pág. ${p.desde}` : `págs. ${p.desde} a ${p.hasta}`})${p.por_que ? `. ${p.por_que}` : ''}`} />
  );
  const total = l.partes.filter((p) => partes.includes(p.id)).reduce((n, p) => n + cuantas(p), 0);

  return (
    <>
      <Caja titulo="Qué hay que contestar" tono="elegido">
        <Parrafo>
          <Negrita>{l.traslado.que}</Negrita>
          {l.cautelar ? ` Está en la demanda, ${l.cautelar.desde === l.cautelar.hasta ? `página ${l.cautelar.desde}` : `páginas ${l.cautelar.desde} a ${l.cautelar.hasta}`}.` : ''}
        </Parrafo>
        <Parrafo>
          Lo ordenó {l.traslado.ordenado_por} Plazo: {l.traslado.plazo}.
        </Parrafo>
        {l.traslado.cita ? (
          <TextoSuave>
            «{l.traslado.cita}» ({l.traslado.papel}
            {l.traslado.pagina ? `, pág. ${l.traslado.pagina}` : ''})
          </TextoSuave>
        ) : null}
        {l.no_se_contesta.map((x) => (
          <Parrafo key={x.que}>
            <Negrita>No se contesta ahora: {x.que}.</Negrita> {x.por_que}
          </Parrafo>
        ))}
        {l.otros_plazos.map((x) => (
          <TextoSuave key={x.que}>
            Otro plazo, para {x.a_quien}: {x.que}
          </TextoSuave>
        ))}
      </Caja>

      <Caja titulo="Desde cuándo corre el plazo">
        <Campo etiqueta="Fecha de notificación (dd/mm/aaaa)" value={fecha} onChangeText={setFecha} ayuda={l.notificacion ? 'Sale de la cédula. Controlala.' : notificado && !c.notificado ? 'Es la que tiene el vencimiento agendado. En los papeles no está: controlala con la cédula.' : 'No surge de los papeles: la fecha de la providencia no es la de la notificación. Si no la tenés, dejala vacía.'} />
        {cuenta ? (
          <Parrafo>
            Vence el <Negrita>{formatoLargo(cuenta.vencimiento)}</Negrita>. {plazo!.regla.dias} días hábiles judiciales, {plazo!.regla.fuente.norma}.
          </Parrafo>
        ) : null}
        {cuenta && agendado && agendado !== cuenta.vencimiento ? <Aviso texto={`En el expediente está agendado para el ${formatoCorto(agendado)}. Controlá cuál es la fecha de notificación y corregí la que esté mal.`} /> : null}
        {fecha.trim() && !iso ? <Aviso texto="La fecha no es válida. Usá dd/mm/aaaa." /> : null}
      </Caja>

      {faltan.length || l.avisos.length ? (
        <Caja titulo="Qué falta o hay que mirar">
          {faltan.map((x) => (
            <Renglon key={x.clase} tono="amarillo" texto={`${NOMBRE_CLASE[x.clase]}. ${x.para}`} estado={x.imprescindible ? 'Imprescindible' : undefined} />
          ))}
          {l.avisos.map((a) => (
            <Parrafo key={a}>• {a}</Parrafo>
          ))}
          <View style={estilos.fila}>
            <Boton titulo="Sumar papeles" icono="sumar" variante="secundario" chico onPress={onPapeles} />
          </View>
        </Caja>
      ) : null}

      <Caja titulo="Qué va a leer" detalle={`La demanda, el acto y los papeles cortos van enteros.${l.partes.length ? ` De los largos, ${total === 1 ? '1 página' : `${total} páginas`}: podés sumar o sacar.` : ''}`}>
        {l.papeles.map((p) => (
          <TextoSuave key={p.id}>
            {NOMBRE_CLASE[p.clase]}: {p.que_es || p.nombre} ({p.paginas === 1 ? '1 página' : `${p.paginas} páginas`})
          </TextoSuave>
        ))}
        {l.partes.filter((p) => p.sirve).map(casilla)}
        {l.partes.some((p) => !p.sirve) ? <Desplegable titulo="Ver lo que quedó afuera">{() => l.partes.filter((p) => !p.sirve).map(casilla)}</Desplegable> : null}
      </Caja>

      <View style={estilos.fila}>
        <Boton titulo="Analizar el pedido" icono="ia" cargando={ocupado} deshabilitado={trabado || (!!fecha.trim() && !iso)} onPress={() => onAnalizar(partes, iso)} />
        <Boton titulo="Cambiar los papeles" variante="texto" onPress={onPapeles} />
      </View>
      {trabado ? <Aviso texto={l.cautelar ? 'Falta un papel imprescindible. Sumalo para seguir.' : 'No encontré el pedido de la cautelar. Sumá la demanda completa para seguir.'} /> : null}
    </>
  );
}
