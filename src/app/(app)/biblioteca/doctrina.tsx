import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { color, radio, toque } from '@/components/tema';
import { TextoMarcado } from '@/components/TextoMarcado';
import { Aviso, Boton, Campo, Cargando, Columnas, Etiqueta, Fila, Lista, Pantalla, Selector, Subtitulo, Tarjeta, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { buscarDoctrina, contarDoctrina, temasDeDoctrina, type CitaDoctrina, type CriterioDoctrina, type OrigenDoctrina } from '@/lib/doctrina';
import { partirExtracto } from '@/lib/marcas';
import { contarEnTema, enlacePdf, nombreDeTema, rutaDeTema, subtemas, type TemaDoctrina } from '@/lib/temasDoctrina';
import { useCarga } from '@/lib/useCarga';

const POR_VEZ = 30;
const miles = (n: number) => n.toLocaleString('es-AR');

/** Qué dijo la Corte sobre cada requisito del recurso extraordinario, por tema. */
export default function Doctrina() {
  // El tema va en la dirección, así «volver» y un enlace guardado funcionan.
  const params = useLocalSearchParams<{ tema?: string }>();
  const escritorio = useEscritorio();
  const tema = params.tema || null;
  const elegir = (codigo: string | null) => {
    setLimite(POR_VEZ);
    router.setParams({ tema: codigo ?? '' });
  };

  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [origen, setOrigen] = useState<OrigenDoctrina | null>(null);
  const [limite, setLimite] = useState(POR_VEZ);

  // Busca sola cuando se deja de escribir.
  useEffect(() => {
    const t = setTimeout(() => {
      setBuscado(texto.trim());
      setLimite(POR_VEZ);
    }, 350);
    return () => clearTimeout(t);
  }, [texto]);

  const { datos: temas, error: errorTemas } = useCarga(temasDeDoctrina);
  const { datos: cantidades } = useCarga(() => contarDoctrina(buscado, origen), `${buscado}|${origen ?? ''}`);
  const { datos: criterios, error, cargando } = useCarga(
    () => buscarDoctrina(buscado, tema, origen, limite),
    `${buscado}|${tema ?? ''}|${origen ?? ''}|${limite}`,
  );

  const arbol = temas ?? [];
  const ruta = rutaDeTema(arbol, tema);
  const actual = ruta[ruta.length - 1];
  const total = cantidades ? contarEnTema(cantidades, tema) : null;
  const abajo = subtemas(arbol, tema)
    .map((t) => ({ t, n: cantidades ? contarEnTema(cantidades, t.codigo) : null }))
    .filter((x) => !buscado || x.n !== 0);
  const falla = errorTemas ?? error;

  const resultados = (
    <View style={{ gap: 12 }}>
      {total != null ? <Subtitulo>{total === 1 ? '1 criterio' : `${miles(total)} criterios`}</Subtitulo> : null}
      {actual && actual.notas.length > 0 && !buscado ? <Notas key={actual.codigo} notas={actual.notas} /> : null}
      {cargando && !criterios ? <Cargando /> : null}
      {criterios && criterios.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay criterios que coincidan</Text>
          <TextoSuave>{tema ? 'Probá en todos los temas o con menos palabras.' : 'Probá con menos palabras.'}</TextoSuave>
        </Tarjeta>
      ) : null}
      {(criterios ?? []).map((c) => (
        <Criterio key={c.id} c={c} temas={arbol} enTema={tema} onTema={elegir} />
      ))}
      {criterios && total != null && total > criterios.length ? (
        <Boton titulo={`Mostrar más (quedan ${miles(total - criterios.length)})`} variante="secundario" cargando={cargando} onPress={() => setLimite((l) => l + POR_VEZ)} />
      ) : null}
    </View>
  );

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={actual ? nombreDeTema(actual) : 'Doctrina de la Corte por tema'}
      detalle={
        actual ? undefined : (
          <TextoSuave>
            Fuente: Corte Suprema de Justicia de la Nación, Secretaría de Jurisprudencia. Recopilaciones «Recurso Extraordinario» (al 22/12/2026) y
            «Principio de progresividad» (septiembre de 2021). Cada cita abre la ficha del fallo en el sitio de la Corte
            {escritorio ? ', con el texto al lado.' : '. Con «PDF» vas directo al texto.'}
          </TextoSuave>
        )
      }>
      {actual ? (
        <View style={[estilos.fila, { gap: 4 }]}>
          <Boton titulo="Todos los temas" variante="suave" chico onPress={() => elegir(null)} />
          {ruta.slice(0, -1).map((t) => (
            <Boton key={t.codigo} titulo={`› ${t.titulo}`} variante="suave" chico onPress={() => elegir(t.codigo)} />
          ))}
        </View>
      ) : null}
      <Campo
        etiqueta={actual ? 'Buscar en este tema' : 'Buscar'}
        value={texto}
        onChangeText={setTexto}
        placeholder="Palabras o una cita, como 328:1108"
        autoCorrect={false}
        returnKeyType="search"
      />
      <Selector
        etiqueta="De quién es el criterio"
        opciones={[
          { valor: 'corte', etiqueta: 'De la Corte' },
          { valor: 'individual', etiqueta: 'Votos y disidencias' },
        ]}
        valor={origen}
        onCambio={(o) => {
          setOrigen(o);
          setLimite(POR_VEZ);
        }}
        permitirVacio
      />
      {falla ? <Aviso texto={`No se pudo cargar la doctrina: ${falla}`} /> : null}
      {abajo.length > 0 ? (
        <Columnas
          proporcion={0.5}
          derechaPrimero={!!buscado}
          izquierda={
            <Lista titulo="Temas">
              {abajo.map(({ t, n }) => (
                <Fila key={t.codigo} onPress={() => elegir(t.codigo)}>
                  <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
                    <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{nombreDeTema(t)}</Text>
                    {n != null ? <TextoSuave>{n === 0 && t.notas.length ? 'Normas' : miles(n)}</TextoSuave> : null}
                  </View>
                </Fila>
              ))}
            </Lista>
          }
          derecha={resultados}
        />
      ) : (
        resultados
      )}
    </Pantalla>
  );
}

/** Las normas que la Corte transcribe antes de los criterios de un tema. */
function Notas({ notas }: { notas: string[] }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <Tarjeta>
      <Boton
        titulo={abierta ? 'Ocultar las normas y notas' : 'Ver las normas y notas de este tema'}
        variante="suave"
        chico
        onPress={() => setAbierta((a) => !a)}
      />
      {abierta
        ? notas.map((n, i) => (
            <Text key={i} selectable style={{ fontSize: 15, lineHeight: 23, color: color.texto }}>
              {n}
            </Text>
          ))
        : null}
    </Tarjeta>
  );
}

function Criterio({
  c,
  temas,
  enTema,
  onTema,
}: {
  c: CriterioDoctrina;
  temas: TemaDoctrina[];
  enTema: string | null;
  onTema: (codigo: string) => void;
}) {
  const propio = temas.find((t) => t.codigo === c.tema);
  const individual = c.origen === 'voto' || c.origen === 'disidencia';
  return (
    <Tarjeta>
      {individual ? <Etiqueta tono="urgente" texto={c.firmantes ?? (c.origen === 'voto' ? 'Voto individual' : 'Disidencia')} /> : null}
      {propio && c.tema !== enTema ? (
        <Pressable accessibilityRole="link" onPress={() => onTema(c.tema)} style={{ minHeight: 32, justifyContent: 'center' }}>
          <Text style={{ fontSize: 14, color: color.primario }}>{nombreDeTema(propio)}</Text>
        </Pressable>
      ) : null}
      <TextoMarcado selectable style={{ fontSize: 16, lineHeight: 25, color: color.texto }} tramos={partirExtracto(c.texto)} />
      <View style={estilos.fila}>
        {c.citas.map((x, i) => (
          <Cita key={i} x={x} />
        ))}
      </View>
      <TextoSuave chico>
        {[
          c.origen === 'reseña' ? 'Reseña de la Corte' : null,
          c.remite_dictamen ? 'Remite a un dictamen de la Procuración' : null,
          `Página ${c.pagina} de la recopilación`,
          c.tambien_en.length ? `También en ${c.tambien_en.join(', ')}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </TextoSuave>
    </Tarjeta>
  );
}

/**
 * Lleva al fallo si está en la app; si no, a su ficha en el sitio de la Corte.
 * En la computadora la ficha muestra el texto al lado; en el celular no, y por
 * eso ahí se suma el PDF.
 */
function Cita({ x }: { x: CitaDoctrina }) {
  const escritorio = useEscritorio();
  const nombre = [x.cita, x.aclaracion, x.cita ? null : 'sin cita'].filter(Boolean).join(' · ');
  const pdf = escritorio || x.fallo_id ? null : enlacePdf(x.url);
  return (
    <View style={{ flexDirection: 'row', maxWidth: '100%', borderRadius: radio.chico, overflow: 'hidden', backgroundColor: color.primarioSuave }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={x.fallo_id ? `${nombre}, abrir el texto completo` : `${nombre}, abrir la ficha en el sitio de la Corte`}
        onPress={() =>
          x.fallo_id ? router.push({ pathname: '/biblioteca/fallos/[id]', params: { id: x.fallo_id } }) : abrirAparte(x.url)
        }
        style={({ pressed }) => [parteDeCita, { flexShrink: 1 }, pressed && { backgroundColor: color.primarioBorde }]}>
        <Text style={{ fontSize: 14, lineHeight: 20, color: color.primario }}>{x.fallo_id ? `${nombre} · texto completo` : nombre}</Text>
      </Pressable>
      {pdf ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${nombre}, abrir el PDF del fallo`}
          onPress={() => abrirAparte(pdf)}
          style={({ pressed }) => [
            parteDeCita,
            { minWidth: toque, alignItems: 'center', borderLeftWidth: 1, borderLeftColor: color.primarioBorde },
            pressed && { backgroundColor: color.primarioBorde },
          ]}>
          <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.primario }}>PDF</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const parteDeCita = { minHeight: toque - 8, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6 } as const;
