import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ListaVoces } from '@/components/SelectorVoces';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Pantalla, Tarjeta, TextoSuave, Titulo, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useEsEditor } from '@/lib/editor';
import { cambiarVoz, descartar, tandaDeSugerencias, TANDA, validar, type Sugerencia } from '@/lib/revision';
import { useCarga } from '@/lib/useCarga';
import { buscarVoces, useVoces } from '@/lib/voces';

const NOMBRE_ORIGEN: Record<string, string> = {
  automatica: 'automática',
  ia: 'sugerida por IA',
  panel: 'de la carga inicial',
  manual: 'manual',
};

/** Cola de voces sugeridas, en tandas de 20, para validar, descartar o cambiar. */
export default function RevisarVoces() {
  const editor = useEsEditor();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(tandaDeSugerencias);
  // Las que ya se revisaron en esta tanda salen de la lista sin recargar.
  const [hechas, setHechas] = useState<Set<number>>(new Set());

  if (!editor) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto="Esta pantalla es solo para quienes editan la biblioteca." />
      </Pantalla>
    );
  }
  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }

  const usuario = sesion?.user.id ?? '';
  const pendientes = (datos?.sugerencias ?? []).filter((s) => !hechas.has(s.id));
  const quedan = Math.max(0, (datos?.quedan ?? 0) - hechas.size);

  return (
    <Pantalla arriba={false}>
      <Titulo>Revisar voces</Titulo>
      <TextoSuave>
        Cada voz validada pasa a ser voz de la fuente; lo revisado queda firmado con tu usuario y la hora.
        {` Quedan ${quedan} ${quedan === 1 ? 'sugerencia' : 'sugerencias'}.`}
      </TextoSuave>
      {error ? <Aviso texto={`No se pudo cargar la cola: ${error}`} /> : null}

      {pendientes.map((s) => (
        <TarjetaSugerencia
          key={s.id}
          s={s}
          usuario={usuario}
          onHecha={() => setHechas((h) => new Set(h).add(s.id))}
        />
      ))}

      {datos && pendientes.length === 0 ? (
        quedan > 0 ? (
          <Boton
            titulo={`Siguiente tanda (${Math.min(TANDA, quedan)})`}
            onPress={async () => {
              await recargar();
              setHechas(new Set());
            }}
          />
        ) : (
          <Tarjeta>
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay sugerencias pendientes</Text>
          </Tarjeta>
        )
      ) : null}
    </Pantalla>
  );
}

function TarjetaSugerencia({ s, usuario, onHecha }: { s: Sugerencia; usuario: string; onHecha: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [verTodo, setVerTodo] = useState(false);
  const { voces } = useVoces();

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      onHecha();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setOcupado(false);
    }
  }

  const texto = s.fuente?.texto?.trim();
  return (
    <Tarjeta>
      <TextoSuave chico>{s.fuente?.detalle ?? s.fuente_tipo}</TextoSuave>
      <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
        {s.fuente?.titulo ?? `Fuente ${s.fuente_tipo} ${s.fuente_id} (no se encontró)`}
      </Text>
      {texto ? (
        <Pressable accessibilityRole="button" onPress={() => setVerTodo(!verTodo)}>
          <Text selectable numberOfLines={verTodo ? undefined : 5} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
            {texto}
          </Text>
          {texto.length > 300 ? (
            <Text style={{ fontSize: 13, color: color.primario, paddingTop: 4 }}>{verTodo ? 'Ver menos' : 'Ver todo'}</Text>
          ) : null}
        </Pressable>
      ) : null}

      <View style={[estilos.fila, { alignItems: 'center' }]}>
        <TextoSuave chico>Voz propuesta</TextoSuave>
        <Etiqueta texto={s.voz?.nombre ?? `voz ${s.voz_id}`} />
      </View>
      <TextoSuave chico>
        {[s.voz?.materia, NOMBRE_ORIGEN[s.origen] ?? s.origen, s.puntaje != null && `puntaje ${s.puntaje}`]
          .filter(Boolean)
          .join(' · ')}
      </TextoSuave>

      {error ? <Aviso texto={error} /> : null}

      {cambiando ? (
        <View style={{ gap: 6 }}>
          <Campo
            etiqueta="Otra voz del tesauro"
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Escribí para buscar, también por sinónimo"
            autoCorrect={false}
            autoFocus
          />
          <ListaVoces
            voces={buscarVoces(voces, busqueda, 6)}
            texto={busqueda}
            onElegir={(v) => hacer(() => cambiarVoz(s, v.id, usuario))}
          />
          <Boton titulo="Cancelar" variante="secundario" onPress={() => setCambiando(false)} />
        </View>
      ) : (
        <View style={[estilos.fila, { gap: 8 }]}>
          <Boton titulo="Validar" onPress={() => hacer(() => validar(s.id, usuario))} cargando={ocupado} chico />
          <Boton titulo="Descartar" variante="secundario" onPress={() => hacer(() => descartar(s.id, usuario))} cargando={ocupado} chico />
          <Boton titulo="Cambiar voz" variante="secundario" onPress={() => setCambiando(true)} cargando={ocupado} chico />
        </View>
      )}
    </Tarjeta>
  );
}
