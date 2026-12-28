// Definir el problema a mano, con lo que ya se cargó en la consulta. Así el
// tablero, la búsqueda por voces y los escritos sirven sin usar la IA.
import { useState } from 'react';
import { View } from 'react-native';

import { corregirProblema, crearProblemaSinIA } from '@/lib/datos';
import { MATERIAS } from '@/lib/porVoces';
import type { Consulta } from '@/lib/tipos';

import { Aviso, Boton, Campo, Selector, TextoSuave } from './ui';

export function ProblemaSinIA({ consulta, onCreado }: { consulta: Pick<Consulta, 'id' | 'titulo' | 'relato'>; onCreado: (id: string) => Promise<unknown> }) {
  const [titulo, setTitulo] = useState(consulta.titulo);
  const [materia, setMateria] = useState<string | null>(null);
  const [hechos, setHechos] = useState(consulta.relato ?? '');
  const [pretension, setPretension] = useState('');
  const [contraparte, setContraparte] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function crear() {
    setGuardando(true);
    setError(null);
    try {
      const id = await crearProblemaSinIA({ consultaId: consulta.id, titulo, materia: materia!, hechos, pretension });
      // El problema ya quedó creado: si esto falla se corrige después, sin crearlo dos veces.
      if (contraparte.trim()) {
        await corregirProblema(id, { titulo: titulo.trim(), hechos: hechos.trim() || null, pretension: pretension.trim() || null, contraparte: contraparte.trim() }).catch(() => {});
      }
      await onCreado(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <TextoSuave>Revisá lo que ya cargaste y elegí la materia. Con eso se buscan las voces y las fuentes, sin usar IA.</TextoSuave>
      <Campo etiqueta="Problema jurídico" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Cesantía sin sumario previo" />
      <Selector etiqueta="Materia" opciones={MATERIAS.map((m) => ({ valor: m, etiqueta: m }))} valor={materia} onCambio={setMateria} />
      <Campo etiqueta="Contra quién (opcional)" value={contraparte} onChangeText={setContraparte} placeholder="Nombre completo de la otra parte" />
      <Campo etiqueta="Hechos" value={hechos} onChangeText={setHechos} multiline style={{ minHeight: 140, textAlignVertical: 'top' }} />
      <Campo etiqueta="Qué quiere el cliente (opcional)" value={pretension} onChangeText={setPretension} multiline />
      {error ? <Aviso texto={error} /> : null}
      <View style={{ alignItems: 'flex-start' }}>
        <Boton titulo="Guardar el problema" cargando={guardando} deshabilitado={!titulo.trim() || !materia} onPress={crear} />
      </View>
    </View>
  );
}
