// Un problema jurídico propuesto por el análisis de la consulta, con su
// camino sugerido y las fuentes encontradas.
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { buscarFuentes, guardarEnBiblioteca } from '@/lib/datos';
import { NOMBRE_CAMINO, NOMBRE_USO, type FuenteEncontrada, type Problema } from '@/lib/tipos';

import { color, fuenteTitulo } from './tema';
import { Aviso, Boton, Etiqueta, Tarjeta, TextoSuave } from './ui';

/** Si quedó "buscando" más de esto, se ofrece reintentar (igual que en el servidor). */
const MINUTOS_REINTENTO = 10;

export function TarjetaProblema({
  p,
  ahora,
  acciones,
  onCambio,
  onError,
}: {
  p: Problema;
  /** Hora de la última consulta, para detectar búsquedas trabadas. */
  ahora: number;
  /** Botones de aceptar, descartar o ver el caso. */
  acciones?: ReactNode;
  onCambio: () => Promise<void> | void;
  onError: (e: string) => void;
}) {
  const [pidiendo, setPidiendo] = useState(false);
  const urgente = p.urgencia === 'alta';
  const trabada =
    p.fuentes_estado === 'buscando' &&
    !!p.fuentes_iniciado_at &&
    ahora - new Date(p.fuentes_iniciado_at).getTime() > MINUTOS_REINTENTO * 60_000;
  const buscando = p.fuentes_estado === 'buscando' && !trabada;

  return (
    <Tarjeta urgente={urgente && p.estado === 'propuesto'} style={{ gap: 10, paddingVertical: 16 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 20, lineHeight: 24, color: color.texto }}>{p.titulo}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_CAMINO[p.camino]} tono="primario" />
          {urgente ? <Etiqueta texto="Urgente" tono="urgente" /> : null}
          {p.materia ? <Etiqueta texto={p.materia} /> : null}
          {p.estado === 'aceptado' ? <Etiqueta texto="Caso abierto" tono="ok" /> : null}
          {p.estado === 'descartado' ? <Etiqueta texto="Descartado" /> : null}
        </View>
      </View>

      {p.estado !== 'descartado' ? (
        <>
          <Bloque titulo="Qué pasó" texto={p.hechos} />
          <Bloque titulo="Qué quiere el cliente" texto={p.pretension} />
          {p.contraparte ? <Bloque titulo="Contraparte" texto={p.contraparte} /> : null}
          <Bloque titulo="Por qué este camino" texto={p.por_que_camino} />
          <Bloque titulo="Plazos" texto={p.plazos} urgente={urgente} />
          <Bloque titulo="Documentos" texto={p.documentos} />
          <Bloque titulo="Falta saber" texto={p.preguntas} />

          <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Normas y fallos</Text>
            {buscando ? (
              <Aviso tono="primario" texto="Buscando en sitios oficiales. Puede tardar uno o dos minutos." />
            ) : null}
            {p.fuentes_estado === 'error' && p.fuentes_error ? <Aviso texto={p.fuentes_error} /> : null}
            {trabada ? <Aviso texto="La búsqueda tardó demasiado y parece haberse cortado. Podés pedirla de nuevo." /> : null}
            {p.fuentes_estado === 'listas' && p.fuentes.length === 0 ? (
              <TextoSuave>No se encontraron fuentes con enlace verificable.</TextoSuave>
            ) : null}
            {p.fuentes.map((f, i) => (
              <FilaFuente key={`${f.url}-${i}`} f={f} onError={onError} />
            ))}
            {p.fuentes_huecos ? <TextoSuave>Lo que falta: {p.fuentes_huecos}</TextoSuave> : null}
            {!buscando ? (
              <View style={{ flexDirection: 'row' }}>
                <Boton
                  titulo={p.fuentes_estado ? 'Buscar de nuevo' : 'Buscar normas y fallos'}
                  variante="secundario"
                  chico
                  cargando={pidiendo}
                  onPress={async () => {
                    setPidiendo(true);
                    try {
                      await buscarFuentes(p.id);
                    } catch (e) {
                      onError(e instanceof Error ? e.message : String(e));
                    } finally {
                      setPidiendo(false);
                      await onCambio();
                    }
                  }}
                />
              </View>
            ) : null}
            <TextoSuave chico>
              Se busca en sitios oficiales (Poder Judicial y Legislatura de Tierra del Fuego, InfoLEG, SAIJ, Boletín
              Oficial, CSJN, Procuración del Tesoro) y en tu biblioteca. Solo se muestran fuentes con su enlace: abrilo
              y cotejá el texto antes de citarlo.
            </TextoSuave>
          </View>
        </>
      ) : null}

      {acciones}
    </Tarjeta>
  );
}

function Bloque({ titulo, texto, urgente }: { titulo: string; texto: string | null; urgente?: boolean }) {
  if (!texto?.trim()) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: urgente ? color.urgente : color.textoSuave }}>{titulo}</Text>
      <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
        {texto}
      </Text>
    </View>
  );
}

function FilaFuente({ f, onError }: { f: FuenteEncontrada; onError: (e: string) => void }) {
  const [guardada, setGuardada] = useState(f.de_biblioteca);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 4, backgroundColor: color.neutroSuave, borderRadius: 10, padding: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={f.tipo.charAt(0).toUpperCase() + f.tipo.slice(1)} />
        <Etiqueta
          texto={NOMBRE_USO[f.uso]}
          tono={f.uso === 'a_favor' ? 'ok' : f.uso === 'en_contra' ? 'urgente' : 'neutro'}
        />
        {f.de_biblioteca ? <Etiqueta texto="De tu biblioteca" tono="primario" /> : null}
      </View>
      <Text selectable style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>
        {f.cita}
      </Text>
      <Text selectable style={{ fontSize: 13, color: color.texto }}>
        {f.sumario}
      </Text>
      {f.extracto ? (
        <Text selectable style={{ fontSize: 12, color: color.textoSuave, fontStyle: 'italic' }}>
          «{f.extracto}»
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(f.url).catch(() => onError('No se pudo abrir el enlace.'))}>
          <Text style={{ fontSize: 13, color: color.primario, textDecorationLine: 'underline' }}>Abrir la fuente</Text>
        </Pressable>
        {guardada ? (
          <TextoSuave chico>En la biblioteca</TextoSuave>
        ) : (
          <Boton
            titulo="Guardar en la biblioteca"
            variante="texto"
            chico
            cargando={guardando}
            onPress={async () => {
              setGuardando(true);
              try {
                await guardarEnBiblioteca(f);
                setGuardada(true);
              } catch (e) {
                onError(e instanceof Error ? e.message : String(e));
              } finally {
                setGuardando(false);
              }
            }}
          />
        )}
      </View>
    </View>
  );
}
