// «Buscar por voces», arriba del apartado Fuentes: compara voces del tesauro en
// la base, sin IA. Lo que se marca queda en el caso aunque nunca se use la IA.
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { buscarPorVoces, marcarFuentePorVoces, vocesPropuestas } from '@/lib/datos';
import { agruparPorVoces, claveDe, marcasDe, POR_TANDA, textoCoincidencia, TITULO_CLASE } from '@/lib/porVoces';
import { organoYFecha } from '@/lib/tablero';
import type { ClaseFuente, FuentePorVoces, FuenteProblema, MarcaDeFuente, VozDeProblema, VozPropuesta } from '@/lib/tipos';
import { buscarVoces, useVoces } from '@/lib/voces';

import { ListaVoces } from './SelectorVoces';
import { color, radio } from './tema';
import { Aviso, Boton, Campo, Casilla, Etiqueta, TextoSuave } from './ui';

const RESULTADO = {
  particular: { texto: 'Ganó el particular', tono: 'ok' },
  administracion: { texto: 'Ganó la administración', tono: 'neutro' },
  parcial: { texto: 'Ganó en parte', tono: 'neutro' },
  otro: null,
} as const;

const MARCAS: { id: MarcaDeFuente; titulo: string }[] = [
  { id: 'a_favor', titulo: 'A favor' },
  { id: 'en_contra', titulo: 'En contra' },
  { id: 'descartada', titulo: 'Descartar' },
];

type VozElegible = Pick<VozPropuesta, 'voz_id' | 'nombre' | 'grupo' | 'por'> | { voz_id: number; nombre: string; grupo: 'sumada'; por: null };

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function BuscarPorVoces({
  problemaId,
  guardadas,
  fuentes,
  sinAnalisis,
  margen,
  recargar,
}: {
  problemaId: string;
  /** Voces ya guardadas en el problema. */
  guardadas: VozDeProblema[];
  fuentes: FuenteProblema[];
  /** Todavía no se analizó: la búsqueda se abre sola. */
  sinAnalisis: boolean;
  margen: number;
  recargar: () => Promise<unknown>;
}) {
  const { voces: tesauro } = useVoces();
  const [abierta, setAbierta] = useState(sinAnalisis);
  const [propuestas, setPropuestas] = useState<VozPropuesta[] | null>(null);
  const [sumadas, setSumadas] = useState<{ voz_id: number; nombre: string }[]>([]);
  /** Null hasta que se toca una casilla: valen las guardadas o las propuestas. */
  const [tocadas, setTocadas] = useState<Set<number> | null>(null);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<FuentePorVoces[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierta) return;
    let vigente = true;
    vocesPropuestas(problemaId)
      .then((v) => vigente && setPropuestas(v))
      .catch((e) => {
        if (!vigente) return;
        setPropuestas([]);
        setError(mensaje(e));
      });
    return () => {
      vigente = false;
    };
  }, [abierta, problemaId]);

  // Las guardadas que la comparación no propone (las eligió la IA o el abogado) también se ven.
  const lista = useMemo<VozElegible[]>(() => {
    const base: VozElegible[] = [...(propuestas ?? [])];
    for (const v of [...guardadas.flatMap((g) => (g.voces ? [{ voz_id: g.voz_id, nombre: g.voces.nombre }] : [])), ...sumadas]) {
      if (!base.some((x) => x.voz_id === v.voz_id)) base.push({ ...v, grupo: 'sumada', por: null });
    }
    return base;
  }, [propuestas, guardadas, sumadas]);

  const deEntrada = guardadas.length ? guardadas.map((v) => v.voz_id) : (propuestas ?? []).filter((v) => v.tildada).map((v) => v.voz_id);
  const elegidas = tocadas ?? new Set(deEntrada);
  const sugeridas = buscarVoces(tesauro, texto).filter((v) => v.padre_id !== null && !lista.some((x) => x.voz_id === v.id));

  function tildar(id: number, si: boolean) {
    const nuevas = new Set(elegidas);
    if (si) nuevas.add(id);
    else nuevas.delete(id);
    setTocadas(nuevas);
  }

  async function buscar() {
    setBuscando(true);
    setError(null);
    try {
      setResultados(await buscarPorVoces(problemaId, [...elegidas]));
      await recargar();
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setBuscando(false);
    }
  }

  const grupo = (g: VozElegible['grupo'], titulo: string) => {
    const de = lista.filter((v) => v.grupo === g);
    return de.length ? (
      <View>
        <Text style={{ fontSize: 14, fontWeight: '700', color: color.textoSuave, paddingTop: 6 }}>{titulo}</Text>
        {de.map((v) => (
          <Casilla
            key={v.voz_id}
            marcada={elegidas.has(v.voz_id)}
            onCambio={(si) => tildar(v.voz_id, si)}
            texto={v.por && v.por !== v.nombre ? `${v.nombre} (por «${v.por}»)` : v.nombre}
          />
        ))}
      </View>
    ) : null;
  };

  return (
    <View style={{ gap: 14, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: color.linea }}>
      {abierta ? (
        <View style={{ marginHorizontal: margen, padding: 14, gap: 8, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            Voces del caso
          </Text>
          {propuestas === null ? <TextoSuave>Comparando el relato con el tesauro…</TextoSuave> : null}
          {propuestas !== null && lista.length === 0 ? (
            <TextoSuave>El relato no nombra ninguna voz del tesauro. Agregá las que correspondan.</TextoSuave>
          ) : null}
          {grupo('relato', 'Encontradas en el relato')}
          {grupo('fija', 'Se miran casi siempre en esta materia')}
          {grupo('sumada', 'Agregadas')}
          <Campo
            etiqueta="Agregar otra voz del tesauro"
            value={texto}
            onChangeText={setTexto}
            placeholder="Escribí para buscar: silencio, cesantía, licitación…"
            autoCorrect={false}
          />
          {sugeridas.length ? (
            <ListaVoces
              voces={sugeridas}
              texto={texto}
              onElegir={(v) => {
                setSumadas([...sumadas, { voz_id: v.id, nombre: v.nombre }]);
                tildar(v.id, true);
                setTexto('');
              }}
            />
          ) : null}
          <View style={{ alignItems: 'flex-start', gap: 6, paddingTop: 4 }}>
            <Boton titulo="Buscar por voces" cargando={buscando} deshabilitado={elegidas.size === 0 || propuestas === null} onPress={buscar} />
            <TextoSuave chico>No usa IA. Podés repetir la búsqueda las veces que quieras.</TextoSuave>
          </View>
        </View>
      ) : (
        <View style={{ paddingHorizontal: margen, alignItems: 'flex-start' }}>
          <Boton titulo="Buscar por voces" variante="secundario" chico onPress={() => setAbierta(true)} />
        </View>
      )}
      {error ? (
        <View style={{ paddingHorizontal: margen }}>
          <Aviso texto={error} />
        </View>
      ) : null}

      {resultados ? (
        <Resultados
          resultados={resultados}
          fuentes={fuentes}
          margen={margen}
          onMarcar={async (r, marca) => {
            setError(null);
            try {
              await marcarFuentePorVoces(problemaId, r, marca);
              await recargar();
            } catch (e) {
              setError(mensaje(e));
            }
          }}
        />
      ) : null}
    </View>
  );
}

function Resultados({
  resultados,
  fuentes,
  margen,
  onMarcar,
}: {
  resultados: FuentePorVoces[];
  fuentes: FuenteProblema[];
  margen: number;
  onMarcar: (r: FuentePorVoces, marca: MarcaDeFuente | null) => Promise<void>;
}) {
  const grupos = useMemo(() => agruparPorVoces(resultados), [resultados]);
  const marcas = marcasDe(fuentes);
  const [clase, setClase] = useState<ClaseFuente | null>(null);
  const [cuantas, setCuantas] = useState(POR_TANDA);
  const [verMateria, setVerMateria] = useState(false);
  const g = grupos.find((x) => x.clase === clase) ?? grupos[0];
  if (!g) {
    return (
      <View style={{ paddingHorizontal: margen }}>
        <TextoSuave>No hay nada vinculado a esas voces. Probá con otras o agregá una más general.</TextoSuave>
      </View>
    );
  }
  const fila = (r: FuentePorVoces) => (
    <Resultado key={claveDe(r)} r={r} marca={marcas.get(claveDe(r)) ?? null} margen={margen} onMarcar={(m) => onMarcar(r, m)} />
  );
  return (
    <View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: margen, paddingBottom: 12 }}>
        {grupos.map((x) => {
          const activo = x === g;
          return (
            <Pressable
              key={x.clase}
              accessibilityRole="tab"
              accessibilityState={{ selected: activo }}
              aria-selected={activo}
              onPress={() => {
                setClase(x.clase);
                setCuantas(POR_TANDA);
                setVerMateria(false);
              }}
              style={{
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: radio.chico,
                borderWidth: 1,
                borderColor: activo ? color.primario : color.bordeFuerte,
                backgroundColor: activo ? color.primario : color.superficie,
              }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: activo ? color.superficie : color.texto }}>
                {TITULO_CLASE[x.clase]} ({x.coinciden.length})
              </Text>
            </Pressable>
          );
        })}
      </View>
      {g.coinciden.slice(0, cuantas).map(fila)}
      {g.coinciden.length === 0 ? (
        <View style={{ paddingHorizontal: margen }}>
          <TextoSuave>Ninguna norma coincide con esas voces.</TextoSuave>
        </View>
      ) : null}
      <View style={{ paddingHorizontal: margen, paddingTop: 10, alignItems: 'flex-start', gap: 8 }}>
        {g.coinciden.length > cuantas ? (
          <Boton
            titulo={`Ver ${Math.min(POR_TANDA, g.coinciden.length - cuantas)} más`}
            variante="secundario"
            chico
            onPress={() => setCuantas(cuantas + POR_TANDA)}
          />
        ) : null}
        {g.deLaMateria.length ? (
          <Boton
            titulo={verMateria ? 'Ocultar las otras normas de la materia' : `Ver otras normas de la materia (${g.deLaMateria.length})`}
            variante="suave"
            chico
            onPress={() => setVerMateria(!verMateria)}
          />
        ) : null}
      </View>
      {verMateria ? g.deLaMateria.map(fila) : null}
    </View>
  );
}

function Resultado({
  r,
  marca,
  margen,
  onMarcar,
}: {
  r: FuentePorVoces;
  marca: MarcaDeFuente | null;
  margen: number;
  onMarcar: (marca: MarcaDeFuente | null) => Promise<void>;
}) {
  const [guardando, setGuardando] = useState<MarcaDeFuente | null>(null);
  const resultado = r.resultado ? RESULTADO[r.resultado] : null;
  const sub = organoYFecha(r);
  const coincide = textoCoincidencia(r);
  return (
    <View
      style={{
        gap: 5,
        paddingVertical: 14,
        paddingHorizontal: margen,
        borderTopWidth: 1,
        borderTopColor: color.linea,
        opacity: marca === 'descartada' ? 0.65 : 1,
      }}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{r.titulo}</Text>
      {sub ? <Text style={{ fontSize: 14, lineHeight: 19, color: color.textoSuave }}>{sub}</Text> : null}
      {resultado ? (
        <View style={{ flexDirection: 'row' }}>
          <Etiqueta texto={resultado.texto} tono={resultado.tono} />
        </View>
      ) : null}
      {r.detalle ? <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{r.detalle}</Text> : null}
      {coincide ? <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.primario }}>{coincide}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
        {MARCAS.map((m) => {
          const puesta = marca === m.id;
          return (
            <Boton
              key={m.id}
              titulo={puesta && m.id === 'descartada' ? 'Descartada' : m.titulo}
              icono={puesta ? 'hecho' : undefined}
              accesible={`${puesta ? 'Quitar la marca' : m.titulo}: ${r.titulo}`}
              variante={puesta ? 'primario' : m.id === 'descartada' ? 'suave' : 'secundario'}
              chico
              cargando={guardando === m.id}
              deshabilitado={guardando !== null}
              onPress={async () => {
                setGuardando(m.id);
                await onMarcar(puesta ? null : m.id);
                setGuardando(null);
              }}
            />
          );
        })}
        {r.url ? <Boton titulo="Ver documento" variante="suave" chico onPress={() => Linking.openURL(r.url!)} /> : null}
      </View>
    </View>
  );
}
