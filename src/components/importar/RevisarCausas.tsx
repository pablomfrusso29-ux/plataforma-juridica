// La revisión: qué está listo, qué falta, qué hay que resolver y qué ya estaba.
// Las dudosas quedan afuera hasta que el abogado las resuelve.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FilaDeFiltros, Opcion, Opciones } from '@/components/cliente/Opciones';
import { Paginas } from '@/components/cliente/Tablas';
import { Icono } from '@/components/Icono';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo as CampoDeTexto, estilos, Etiqueta, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { leerJurisdiccion, paraCargar, resumenDeFaltantes, type Causa, type Estado, type Resuelto, type Revision, type Valores } from '@/lib/importar/causas';
import { CAMPOS, NOMBRE_CAMPO, type Campo } from '@/lib/importar/columnas';
import type { Fila } from '@/lib/importar/planilla';
import { NOMBRE_TIPO_PROCESO } from '@/lib/plazos/caducidad';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { NOMBRE_ROL } from '@/lib/tipos';

const POR_PAGINA = 20;
const ESTADOS: [Estado, string][] = [
  ['revisar', 'Para revisar'],
  ['lista', 'Listas'],
  ['ya_esta', 'Ya estaban'],
  ['afuera', 'No van'],
];
const FALTA: Partial<Record<Campo, string>> = {
  impulso: 'la fecha del último impulso',
  proceso: 'el tipo de proceso',
  numero: 'el número',
  organismo: 'el juzgado',
  rol: 'el rol del cliente',
  telefono: 'el teléfono del cliente',
};
const cuantas = (n: number, una: string, varias: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? una : varias}`;

export function RevisarCausas({
  revision,
  filas,
  resuelto,
  onResuelto,
  error,
  cargando,
  onVolver,
  onCargar,
}: {
  revision: Revision;
  filas: Fila[];
  resuelto: Resuelto;
  onResuelto: (r: Resuelto) => void;
  error: string | null;
  cargando: boolean;
  onVolver: () => void;
  onCargar: () => void;
}) {
  const { causas } = revision;
  const de = (e: Estado) => causas.filter((c) => c.estado === e);
  const [elegido, setElegido] = useState<Estado>(de('revisar').length ? 'revisar' : 'lista');
  const [pagina, setPagina] = useState(0);
  // Al resolver la última dudosa, se pasa a las listas.
  const ver = de(elegido).length ? elegido : (ESTADOS.find(([e]) => de(e).length)?.[0] ?? 'lista');
  const lista = de(ver);
  const actual = Math.min(pagina, Math.max(0, Math.ceil(lista.length / POR_PAGINA) - 1));
  const { clientes, causas: listas } = paraCargar(revision);
  const nuevos = clientes.filter((c) => !c.id).length;
  const materias = new Map<string, number>();
  for (const c of listas) if (c.materia) materias.set(c.materia, (materias.get(c.materia) ?? 0) + 1);
  const masComunes = [...materias].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const faltan = resumenDeFaltantes(causas);
  const paraRevisar = de('revisar').length;

  const responder = ([k, v]: [string, string]) => onResuelto({ ...resuelto, respuestas: { ...resuelto.respuestas, [k]: v } });
  const editar = (n: number, v: Partial<Valores>) => onResuelto({ ...resuelto, ediciones: { ...resuelto.ediciones, [n]: { ...resuelto.ediciones[n], ...v } } });
  const sacar = (n: number, sale: boolean) => onResuelto({ ...resuelto, afuera: sale ? [...resuelto.afuera, n] : resuelto.afuera.filter((x) => x !== n) });

  return (
    <>
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>
          {listas.length === 0 ? 'Todavía no hay ninguna lista para cargar' : `${cuantas(listas.length, 'causa lista', 'causas listas')} para cargar`}
        </Subtitulo>
        {listas.length ? (
          <TextoSuave>
            {[
              nuevos ? cuantas(nuevos, 'cliente nuevo', 'clientes nuevos') : null,
              clientes.length - nuevos ? cuantas(clientes.length - nuevos, 'cliente que ya tenías', 'clientes que ya tenías') : null,
              ...masComunes.map(([m, n]) => `${m}: ${n}`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </TextoSuave>
        ) : null}
        {faltan.length ? (
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.texto }}>Falta en la planilla, y así queda hasta que lo completes:</Text>
            {faltan.map(({ campo, cuantas: n }) => (
              <TextoSuave key={campo}>
                • {FALTA[campo] ?? NOMBRE_CAMPO[campo]}, en {n.toLocaleString('es-AR')}
                {campo === 'impulso' ? ' (sin eso, el semáforo de caducidad queda apagado)' : ''}
              </TextoSuave>
            ))}
          </View>
        ) : null}
        {error ? <Aviso texto={error} /> : null}
        <View style={[estilos.fila, { columnGap: 12 }]}>
          <Boton titulo={listas.length ? `Cargar ${cuantas(listas.length, 'causa', 'causas')}` : 'Cargar'} cargando={cargando} deshabilitado={!listas.length} onPress={onCargar} />
          <Boton titulo="Volver a las columnas" variante="texto" deshabilitado={cargando} onPress={onVolver} />
        </View>
        {paraRevisar ? <TextoSuave chico>{cuantas(paraRevisar, 'fila queda afuera hasta que la resuelvas', 'filas quedan afuera hasta que las resuelvas')}.</TextoSuave> : null}
      </Tarjeta>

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

      {lista.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA).map((c) => (
        <TarjetaCausa
          key={c.n}
          c={c}
          cruda={filas.find((f) => f.n === c.n)}
          onResponder={responder}
          onEditar={(v) => editar(c.n, v)}
          onSacar={(sale) => sacar(c.n, sale)}
        />
      ))}
      <Paginas total={lista.length} pagina={actual} de={POR_PAGINA} onPagina={setPagina} />
    </>
  );
}

function TarjetaCausa({
  c,
  cruda,
  onResponder,
  onEditar,
  onSacar,
}: {
  c: Causa;
  cruda: Fila | undefined;
  onResponder: (r: [string, string]) => void;
  onEditar: (v: Partial<Valores>) => void;
  onSacar: (sale: boolean) => void;
}) {
  const [editando, setEditando] = useState(false);
  const { cargar } = c;
  const e = cargar.expediente;
  const renglon = [
    e?.numero && `Exp. ${e.numero}`,
    e?.organismo,
    e && NOMBRE_JURISDICCION[e.jurisdiccion],
    e?.tipo_proceso ? NOMBRE_TIPO_PROCESO[e.tipo_proceso].replace(/ \(.*\)$/, '') : cargar.materia,
    e?.rol_cliente && NOMBRE_ROL[e.rol_cliente],
    !e && 'Sin expediente: se carga solo el caso',
  ].filter(Boolean);
  const renglones = [
    cargar.fecha_inicio && `Inicio: ${formatoCorto(cargar.fecha_inicio)}`,
    cargar.movimiento && `${cargar.movimiento.impulsa ? 'Último impulso' : 'Último movimiento'}: ${formatoCorto(cargar.movimiento.fecha)}`,
    cargar.vencimiento && `Vence: ${formatoCorto(cargar.vencimiento.fecha)}, ${cargar.vencimiento.titulo}`,
    e?.paso && `Próximo paso: ${e.paso}`,
  ].filter(Boolean);
  const partida = cruda?.corrida;

  return (
    <Tarjeta urgente={c.estado === 'revisar'} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={`Fila ${c.n}`} />
        {c.cliente ? <Etiqueta texto={c.cliente.existe ? `${c.cliente.nombre}, ya es cliente` : c.cliente.nombre} tono="primario" /> : null}
      </View>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{c.valores.caratula || 'Sin carátula'}</Text>
      {partida ? (
        <View style={{ padding: 10, borderRadius: radio.chico, backgroundColor: color.superficieSuave, borderWidth: 1, borderColor: color.borde }}>
          <TextoSuave chico>En la planilla dice:</TextoSuave>
          <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
            {cruda.celdas.join(' | ')}
          </Text>
        </View>
      ) : null}
      {partida && !c.valores.caratula ? null : renglon.length ? <TextoSuave chico>{renglon.join(' · ')}</TextoSuave> : null}
      {renglones.length ? <TextoSuave chico>{renglones.join(' · ')}</TextoSuave> : null}
      {c.repite ? <TextoSuave>{c.repite} No se carga de nuevo.</TextoSuave> : null}

      {c.estado === 'revisar'
        ? c.problemas.map((p) => (
            <View key={p.texto} style={{ gap: 8, padding: 10, borderRadius: radio.chico, backgroundColor: color.urgenteSuave }}>
              <Text style={{ fontSize: 14, lineHeight: 20, color: color.urgente }}>{p.texto}</Text>
              {p.campo === 'jurisdiccion' ? (
                <SelectorJurisdiccion etiqueta="" valor={null} onCambio={(j) => onEditar({ jurisdiccion: NOMBRE_JURISDICCION[j] })} />
              ) : p.salidas?.length ? (
                <View style={estilos.fila}>
                  {p.salidas.map((s) => (
                    <Boton key={s.etiqueta} titulo={s.etiqueta} variante="secundario" chico onPress={() => (s.responder ? onResponder(s.responder) : s.editar && onEditar(s.editar))} />
                  ))}
                </View>
              ) : null}
            </View>
          ))
        : null}

      {c.estado === 'lista' || c.estado === 'revisar'
        ? c.avisos.map((a) => (
            <View key={a} style={{ flexDirection: 'row', gap: 8 }}>
              <Icono nombre="alerta" tinta={color.primarioVivo} />
              <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: color.textoSuave }}>{a}</Text>
            </View>
          ))
        : null}
      {c.estado === 'lista' && c.faltan.length ? <Text style={{ fontSize: 13, lineHeight: 18, color: color.urgente }}>Falta {c.faltan.map((f) => FALTA[f] ?? NOMBRE_CAMPO[f]).join(', ')}.</Text> : null}

      {editando ? (
        <Corregir
          valores={c.valores}
          onCancelar={() => setEditando(false)}
          onGuardar={(v) => {
            onEditar(v);
            setEditando(false);
          }}
        />
      ) : (
        <View style={[estilos.fila, { columnGap: 16 }]}>
          {c.estado === 'afuera' ? (
            <Boton titulo="Volver a sumarla" variante="texto" chico onPress={() => onSacar(false)} />
          ) : c.estado === 'ya_esta' ? (
            <Boton titulo="Es otra, cargarla igual" variante="texto" chico onPress={() => onResponder([`numero:${c.n}`, 'otro'])} />
          ) : (
            <>
              <Boton titulo={partida && !c.valores.caratula ? 'Completar' : 'Corregir'} variante="texto" chico onPress={() => setEditando(true)} />
              <Boton titulo="No cargarla" variante="texto" chico onPress={() => onSacar(true)} />
            </>
          )}
        </View>
      )}
    </Tarjeta>
  );
}

const EJEMPLO: Partial<Record<Campo, string>> = {
  inicio: 'dd/mm/aaaa',
  impulso: 'dd/mm/aaaa',
  movimiento: 'dd/mm/aaaa y qué fue',
  vencimiento: 'dd/mm/aaaa y qué vence',
  rol: 'Actora o demandada',
  proceso: 'Ordinario, ejecutivo, laboral…',
};
/** Lo que casi siempre alcanza; lo demás se abre aparte. */
const PRIMEROS: Campo[] = ['cliente', 'caratula', 'numero', 'organismo', 'impulso', 'proceso', 'rol'];

function Corregir({ valores, onGuardar, onCancelar }: { valores: Valores; onGuardar: (v: Partial<Valores>) => void; onCancelar: () => void }) {
  const [v, setV] = useState(valores);
  const [todos, setTodos] = useState(false);
  const campos = CAMPOS.filter((c) => c !== 'jurisdiccion').filter((c) => todos || PRIMEROS.includes(c) || valores[c]);
  return (
    <View style={{ gap: 12, paddingTop: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {campos.map((c) => (
          <View key={c} style={{ flexGrow: 1, flexBasis: c === 'caratula' ? '100%' : 260 }}>
            <CampoDeTexto etiqueta={NOMBRE_CAMPO[c]} value={v[c]} placeholder={EJEMPLO[c] ?? 'Falta'} onChangeText={(t) => setV({ ...v, [c]: t })} />
          </View>
        ))}
      </View>
      <SelectorJurisdiccion etiqueta="Provincia o justicia" valor={leerJurisdiccion(v.jurisdiccion)} onCambio={(j) => setV({ ...v, jurisdiccion: NOMBRE_JURISDICCION[j] })} />
      <View style={estilos.fila}>
        {/* Solo lo que cambió: lo demás sigue saliendo de la planilla. */}
        <Boton titulo="Guardar" chico onPress={() => onGuardar(Object.fromEntries(CAMPOS.filter((c) => v[c].trim() !== valores[c]).map((c) => [c, v[c].trim()])))} />
        <Boton titulo="Cancelar" variante="texto" chico onPress={onCancelar} />
        {todos ? null : <Boton titulo="Ver todos los datos" variante="texto" chico onPress={() => setTodos(true)} />}
      </View>
    </View>
  );
}
