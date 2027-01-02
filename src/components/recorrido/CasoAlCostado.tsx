// El caso a la vista en todos los pasos: lo que contó, los problemas y qué se
// tiene y qué falta. No se carga nada desde acá. Va corto para que las tres cosas
// entren debajo de la guía: el relato y los documentos se despliegan.
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color, radio, rotuloChico, sombra } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import { documentosDelProblema, estaConfirmado } from '@/lib/recorrido';
import type { Problema } from '@/lib/tipos';

import { Renglon } from './piezas';

/** Hasta acá, más o menos, entra en tres renglones. */
const CORTO = 120;

export function CasoAlCostado({ cliente, relato, problemas, problema }: { cliente: string | null; relato: string; problemas: Problema[]; problema: Problema | null }) {
  const [todo, setTodo] = useState(false);
  const [verDocs, setVerDocs] = useState(false);
  const largo = relato.length > CORTO || relato.includes('\n');
  const ya = new Set(problema?.documentos_recibidos ?? []);
  const docs = estaConfirmado(problema) ? documentosDelProblema(problema!.documentos).aPedir : [];
  // Lo que falta, primero.
  const faltan = docs.filter((d) => !ya.has(d));
  const orden = [...faltan, ...docs.filter((d) => ya.has(d))];
  return (
    <View style={{ gap: 12 }}>
      <Tarjeta rotulo="Relato del cliente" accion={largo ? { texto: todo ? 'Ocultar' : 'Ver relato completo', onPress: () => setTodo(!todo) } : undefined}>
        {cliente ? <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: color.texto }}>{cliente}</Text> : null}
        {relato ? (
          <Text selectable numberOfLines={todo ? undefined : 3} style={{ fontSize: 14, lineHeight: 20, color: color.neutroTexto }}>
            {relato}
          </Text>
        ) : (
          <TextoSuave>Todavía no hay nada cargado.</TextoSuave>
        )}
      </Tarjeta>
      {problemas.length > 0 ? (
        <Tarjeta rotulo={problemas.every(estaConfirmado) ? 'Problemas validados' : 'Problemas sin validar'}>
          {problemas.map((p) => (
            <Renglon key={p.id} texto={p.titulo} tono={estaConfirmado(p) ? 'verde' : 'amarillo'} />
          ))}
        </Tarjeta>
      ) : null}
      {docs.length > 0 ? (
        <Tarjeta rotulo="Documentos" accion={{ texto: verDocs ? 'Ocultar' : 'Ver cuáles', onPress: () => setVerDocs(!verDocs) }}>
          {verDocs ? (
            orden.map((d) => <Renglon key={d} texto={d} estado={ya.has(d) ? 'Está' : 'Falta'} tono={ya.has(d) ? 'verde' : 'amarillo'} />)
          ) : (
            <Renglon texto={faltan.length ? `${faltan.length === 1 ? 'Falta 1' : `Faltan ${faltan.length}`} de ${docs.length}` : 'Están todos'} tono={faltan.length ? 'amarillo' : 'verde'} />
          )}
        </Tarjeta>
      ) : null}
    </View>
  );
}

function Tarjeta({ rotulo, accion, children }: { rotulo: string; accion?: { texto: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={{ gap: 6, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radio.medio, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficie, ...sombra }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 }}>
        <Text accessibilityRole="header" style={rotuloChico}>
          {rotulo}
        </Text>
        {accion ? (
          <Pressable accessibilityRole="button" onPress={accion.onPress} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: color.primario }}>{accion.texto}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}
