// La revisión del historial: qué movimientos entran, en qué causa, y qué hay que
// resolver. Una respuesta sobre la causa vale para todas las filas que la nombran.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FilaDeFiltros, Opcion, Opciones } from '@/components/cliente/Opciones';
import { Paginas } from '@/components/cliente/Tablas';
import { Icono } from '@/components/Icono';
import { color, radio } from '@/components/tema';
import { Boton, Campo, estilos, Etiqueta, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import type { CausaCargada, FilaHistorial, ProblemaHistorial, ResueltoHistorial, RevisionHistorial } from '@/lib/importar/historial';
import { normalizar } from '@/lib/tesauro';

const POR_PAGINA = 20;
type Estado = FilaHistorial['estado'];
const ESTADOS: [Estado, string][] = [
  ['revisar', 'Para revisar'],
  ['lista', 'Listos'],
  ['ya_esta', 'Ya estaban'],
  ['afuera', 'No van'],
];
const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? uno : varios}`;

export function RevisarHistorial({ revision, causas, resuelto, onResuelto }: { revision: RevisionHistorial; causas: CausaCargada[]; resuelto: ResueltoHistorial; onResuelto: (r: ResueltoHistorial) => void }) {
  const { filas, enlaces, avisosDeEnlaces, tipos } = revision;
  const de = (e: Estado) => filas.filter((f) => f.estado === e);
  const [elegido, setElegido] = useState<Estado>(de('revisar').length ? 'revisar' : 'lista');
  const [pagina, setPagina] = useState(0);
  const ver = de(elegido).length ? elegido : (ESTADOS.find(([e]) => de(e).length)?.[0] ?? 'lista');
  const lista = de(ver);
  const actual = Math.min(pagina, Math.max(0, Math.ceil(lista.length / POR_PAGINA) - 1));
  const listos = de('lista').flatMap((f) => (f.cargar ? [f.cargar] : []));
  const enAgenda = listos.filter((m) => m.vencimiento).length;
  const suyas = new Set(listos.map((m) => m.expediente)).size;
  const dudosos = de('revisar').filter((f) => f.problemas.every((p) => p.igual));

  const responder = (rs: Record<string, string>) => onResuelto({ ...resuelto, respuestas: { ...resuelto.respuestas, ...rs } });
  const todos = (x: 'si' | 'no') => responder(Object.fromEntries(dudosos.map((f) => [`igual:${f.id}`, x])));

  return (
    <>
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>{listos.length ? `${cuantos(listos.length, 'movimiento listo', 'movimientos listos')}, en ${cuantos(suyas, 'causa', 'causas')}` : 'Ningún movimiento listo'}</Subtitulo>
        <TextoSuave>
          {[enlaces.length ? cuantos(enlaces.length, 'enlace al portal', 'enlaces al portal') : null, enAgenda ? cuantos(enAgenda, 'fecha programada va a la agenda, sin controlar', 'fechas programadas van a la agenda, sin controlar') : null]
            .filter(Boolean)
            .join(' · ') || 'Sin enlaces ni fechas programadas nuevas.'}
        </TextoSuave>
        <TextoSuave chico>Ningún movimiento cuenta como impulso hasta que lo confirmes en la causa, salvo el último impulso que diga la planilla.</TextoSuave>
        {avisosDeEnlaces.length ? (
          <View style={{ gap: 2 }}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.texto }}>Enlaces que no se guardan:</Text>
            {avisosDeEnlaces.slice(0, 8).map((a) => (
              <TextoSuave key={a} chico>• {a}</TextoSuave>
            ))}
            {avisosDeEnlaces.length > 8 ? <TextoSuave chico>y {avisosDeEnlaces.length - 8} más.</TextoSuave> : null}
          </View>
        ) : null}
        {dudosos.length > 1 ? (
          <View style={{ gap: 6 }}>
            <TextoSuave>{dudosos.length.toLocaleString('es-AR')} podrían repetir otro movimiento del mismo día.</TextoSuave>
            <View style={estilos.fila}>
              <Boton titulo="No cargar ninguno de esos" variante="secundario" chico onPress={() => todos('si')} />
              <Boton titulo="Cargarlos todos" variante="texto" chico onPress={() => todos('no')} />
            </View>
          </View>
        ) : null}
      </Tarjeta>

      {tipos.length ? (
        <Tarjeta style={{ gap: 8 }}>
          <Subtitulo>¿Qué tipos entran?</Subtitulo>
          <TextoSuave chico>Tocá uno para sumarlo o sacarlo. Los dictámenes y las notas internas empiezan afuera.</TextoSuave>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {tipos.map((t) => (
              <Opcion key={t.tipo} texto={t.tipo} cuenta={t.cuantos} activa={t.entra} onPress={() => onResuelto({ ...resuelto, tipos: { ...resuelto.tipos, [t.clave]: !t.entra } })} />
            ))}
          </View>
        </Tarjeta>
      ) : null}

      <FilaDeFiltros>
        <Opciones titulo="Ver">
          {ESTADOS.map(([e, nombre]) =>
            de(e).length || e === 'lista' ? (
              <Opcion
                key={e}
                texto={nombre}
                cuenta={de(e).length}
                activa={ver === e}
                onPress={() => {
                  setElegido(e);
                  setPagina(0);
                }}
              />
            ) : null,
          )}
        </Opciones>
      </FilaDeFiltros>

      {lista.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA).map((f) => (
        <TarjetaMovimiento
          key={f.id}
          f={f}
          causas={causas}
          mismas={(clave) => filas.filter((x) => x.problemas.some((p) => p.causa === clave)).length}
          onResponder={([k, v]) => responder({ [k]: v })}
          onFechas={(v) => onResuelto({ ...resuelto, fechas: { ...resuelto.fechas, [f.id]: { ...resuelto.fechas[f.id], ...v } } })}
          onSacar={(sale) => onResuelto({ ...resuelto, afuera: sale ? [...resuelto.afuera, f.id] : resuelto.afuera.filter((x) => x !== f.id) })}
          afuera={resuelto.afuera.includes(f.id)}
        />
      ))}
      <Paginas total={lista.length} pagina={actual} de={POR_PAGINA} onPagina={setPagina} />
    </>
  );
}

function TarjetaMovimiento({
  f,
  causas,
  mismas,
  onResponder,
  onFechas,
  onSacar,
  afuera,
}: {
  f: FilaHistorial;
  causas: CausaCargada[];
  mismas: (clave: string) => number;
  onResponder: (r: [string, string]) => void;
  onFechas: (v: { fecha?: string; programada?: string }) => void;
  onSacar: (sale: boolean) => void;
  afuera: boolean;
}) {
  const m = f.cargar;
  return (
    <Tarjeta urgente={f.estado === 'revisar'} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={f.donde} />
        {m?.fecha ? <Etiqueta texto={formatoCorto(m.fecha)} tono="primario" /> : null}
      </View>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{m?.titulo ?? 'Solo trae el enlace al portal'}</Text>
      {m?.descripcion ? (
        <Text numberOfLines={4} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
          {m.descripcion}
        </Text>
      ) : null}
      <TextoSuave chico>{f.causa ? `En ${[f.causa.numero, f.causa.caratula].filter(Boolean).join(' · ')}` : f.dice || 'Sin causa'}</TextoSuave>
      {m?.vencimiento && f.estado !== 'ya_esta' ? (
        <View style={[estilos.fila, { columnGap: 12 }]}>
          <TextoSuave chico>
            A la agenda: {formatoCorto(m.vencimiento.fecha)}, {m.vencimiento.titulo}
          </TextoSuave>
          <Boton titulo="No agendarla" variante="texto" chico onPress={() => onResponder([`agenda:${f.id}`, 'no'])} />
        </View>
      ) : null}
      {f.repite ? <TextoSuave>{f.repite} No se carga de nuevo.</TextoSuave> : null}
      {f.estado === 'revisar' ? f.problemas.map((p) => <Problema key={p.texto} p={p} causas={causas} mismas={p.causa ? mismas(p.causa) : 1} onResponder={onResponder} onFechas={onFechas} />) : null}
      {f.estado === 'lista' || f.estado === 'revisar'
        ? f.avisos.map((a) => (
            <View key={a} style={{ flexDirection: 'row', gap: 8 }}>
              <Icono nombre="alerta" tinta={color.primarioVivo} />
              <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: color.textoSuave }}>{a}</Text>
            </View>
          ))
        : null}
      <View style={estilos.fila}>
        {f.estado === 'ya_esta' ? <Boton titulo="Es otro, cargarlo igual" variante="texto" chico onPress={() => onResponder([`igual:${f.id}`, 'no'])} /> : null}
        {f.estado === 'afuera' && afuera ? <Boton titulo="Volver a sumarlo" variante="texto" chico onPress={() => onSacar(false)} /> : null}
        {f.estado === 'lista' || f.estado === 'revisar' ? <Boton titulo="No cargarlo" variante="texto" chico onPress={() => onSacar(true)} /> : null}
      </View>
    </Tarjeta>
  );
}

function Problema({ p, causas, mismas, onResponder, onFechas }: { p: ProblemaHistorial; causas: CausaCargada[]; mismas: number; onResponder: (r: [string, string]) => void; onFechas: (v: { fecha?: string; programada?: string }) => void }) {
  const [texto, setTexto] = useState('');
  const buscado = normalizar(texto).trim();
  const halladas = p.causa && buscado.length > 1 ? causas.filter((c) => normalizar(`${c.numero ?? ''} ${c.caratula}`).includes(buscado)).slice(0, 5) : [];
  return (
    <View style={{ gap: 8, padding: 10, borderRadius: radio.chico, backgroundColor: color.urgenteSuave }}>
      <Text style={{ fontSize: 14, lineHeight: 20, color: color.urgente }}>
        {p.texto}
        {mismas > 1 ? ` Lo que respondas vale para ${mismas.toLocaleString('es-AR')} filas.` : ''}
      </Text>
      {p.salidas?.length ? (
        <View style={estilos.fila}>
          {p.salidas.map((s) => (
            <Boton key={s.etiqueta} titulo={s.etiqueta} variante="secundario" chico onPress={() => (s.responder ? onResponder(s.responder) : s.fechas && onFechas(s.fechas))} />
          ))}
        </View>
      ) : null}
      {p.causa ? (
        <>
          <Campo etiqueta="Buscar la causa" value={texto} onChangeText={setTexto} placeholder="Número o carátula" />
          {halladas.map((c) => (
            <Boton key={c.id} titulo={[c.numero, c.caratula].filter(Boolean).join(' · ')} variante="secundario" chico onPress={() => onResponder([p.causa!, c.id])} />
          ))}
          {buscado.length > 1 && !halladas.length ? <TextoSuave chico>No hay ninguna causa así.</TextoSuave> : null}
          <View style={estilos.fila}>
            <Boton titulo={mismas > 1 ? 'No cargarlas' : 'No cargarla'} variante="texto" chico onPress={() => onResponder([p.causa!, 'ninguna'])} />
          </View>
        </>
      ) : null}
      {p.fecha ? (
        <View style={{ gap: 8 }}>
          <Campo etiqueta="Fecha" value={texto} onChangeText={setTexto} placeholder="dd/mm/aaaa" />
          <View style={estilos.fila}>
            <Boton titulo="Guardar la fecha" variante="secundario" chico deshabilitado={!texto.trim()} onPress={() => onFechas({ fecha: texto.trim() })} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
