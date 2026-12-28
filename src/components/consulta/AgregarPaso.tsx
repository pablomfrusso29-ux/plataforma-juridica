// Paso 5: sumar un paso que el análisis no propuso. Los escritos abren la
// redacción; lo demás queda como tarea del caso.
import { useState } from 'react';
import { View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { Boton, Campo, TextoSuave, estilos } from '@/components/ui';

const ESCRITOS = [
  { id: 'carta-documento', titulo: 'Carta documento' },
  { id: 'nota', titulo: 'Nota' },
  { id: 'demanda', titulo: 'Demanda' },
  { id: 'contestacion-demanda', titulo: 'Contestar demanda' },
];
const TAREAS = [
  { titulo: 'Medida cautelar', tarea: 'Evaluar y pedir una medida cautelar' },
  { titulo: 'Buscar testigos', tarea: 'Buscar testigos y tomar sus datos' },
  { titulo: 'Pedir información previa', tarea: 'Pedir información previa' },
];

export function AgregarPaso({
  sinDemanda,
  tareas,
  onRedactar,
  onTarea,
}: {
  /** El tema ya tiene su escrito preparado: la demanda general no se ofrece. */
  sinDemanda?: boolean;
  /** Las pendientes del caso; null si el problema todavía no tiene caso. */
  tareas: string[] | null;
  onRedactar: (tipo: string) => void;
  onTarea: (titulo: string) => Promise<void>;
}) {
  const [otro, setOtro] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);

  async function sumar(titulo: string) {
    setGuardando(titulo);
    await onTarea(titulo);
    setGuardando(null);
    setOtro(null);
  }

  return (
    <Seccion titulo="Agregar un paso">
      <TextoSuave>Un escrito se redacta con los hechos y las fuentes de este problema.</TextoSuave>
      <View style={estilos.fila}>
        {ESCRITOS.filter((e) => !sinDemanda || e.id !== 'demanda').map((e) => (
          <Boton key={e.id} titulo={`+ ${e.titulo}`} variante="secundario" chico onPress={() => onRedactar(e.id)} />
        ))}
      </View>
      {tareas ? (
        <>
          <TextoSuave>Estos quedan en «Tareas y plazos» del caso.</TextoSuave>
          <View style={estilos.fila}>
            {TAREAS.map((t) => {
              const esta = tareas.includes(t.tarea);
              return (
                <Boton
                  key={t.titulo}
                  titulo={esta ? `✓ ${t.titulo}` : `+ ${t.titulo}`}
                  variante="secundario"
                  chico
                  cargando={guardando === t.tarea}
                  deshabilitado={esta || !!guardando}
                  onPress={() => sumar(t.tarea)}
                />
              );
            })}
            <Boton titulo="+ Otro" accesible="Agregar otro paso" variante="secundario" chico onPress={() => setOtro('')} />
          </View>
          {otro !== null ? (
            <View style={{ gap: 10 }}>
              <Campo etiqueta="Qué hay que hacer" value={otro} onChangeText={setOtro} autoFocus maxLength={200} />
              <View style={estilos.fila}>
                <Boton titulo="Agregar" chico cargando={guardando === otro.trim()} deshabilitado={!otro.trim()} onPress={() => sumar(otro.trim())} />
                <Boton titulo="Cancelar" variante="texto" chico onPress={() => setOtro(null)} />
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </Seccion>
  );
}
