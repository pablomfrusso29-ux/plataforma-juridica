// El caso a la vista en todos los pasos: lo que contó, los problemas y qué se
// tiene y qué falta. No se carga nada desde acá.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import { documentosDelProblema, estaConfirmado } from '@/lib/recorrido';
import type { Problema } from '@/lib/tipos';

import { Caja, Renglon } from './piezas';

const CORTE = 260;
const A_LA_VISTA = 6;

export function CasoAlCostado({ cliente, relato, problemas, problema }: { cliente: string | null; relato: string; problemas: Problema[]; problema: Problema | null }) {
  const [todo, setTodo] = useState(false);
  const [todos, setTodos] = useState(false);
  const largo = relato.length > CORTE;
  const ya = new Set(problema?.documentos_recibidos ?? []);
  const docs = estaConfirmado(problema) ? documentosDelProblema(problema!.documentos).aPedir : [];
  // Lo que falta, primero.
  const orden = [...docs.filter((d) => !ya.has(d)), ...docs.filter((d) => ya.has(d))];
  return (
    <View style={{ gap: 14 }}>
      <Caja rotulo="Relato del cliente">
        {cliente ? <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{cliente}</Text> : null}
        <View style={{ gap: 6, padding: 14, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
          {relato ? (
            <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.neutroTexto }}>
              {todo || !largo ? relato : `${relato.slice(0, CORTE).replace(/\s\S*$/, '')}…`}
            </Text>
          ) : (
            <TextoSuave>Todavía no hay nada cargado.</TextoSuave>
          )}
          {largo ? <BotonSuave texto={todo ? 'Ver menos' : 'Ver toda la entrevista'} onPress={() => setTodo(!todo)} /> : null}
        </View>
      </Caja>
      {problemas.length > 0 ? (
        <Caja rotulo="Problemas">
          <View style={{ gap: 8 }}>
            {problemas.map((p) => (
              <Renglon key={p.id} texto={p.titulo} tono={estaConfirmado(p) ? 'verde' : 'amarillo'} />
            ))}
          </View>
          <TextoSuave>{problemas.every(estaConfirmado) ? 'Validados por vos.' : 'Falta validarlos.'}</TextoSuave>
        </Caja>
      ) : null}
      {orden.length > 0 ? (
        <Caja rotulo="Qué tenés y qué falta">
          <View style={{ gap: 8 }}>
            {(todos ? orden : orden.slice(0, A_LA_VISTA)).map((d) => (
              <Renglon key={d} texto={d} estado={ya.has(d) ? 'Está' : 'Falta'} tono={ya.has(d) ? 'verde' : 'amarillo'} />
            ))}
          </View>
          {orden.length > A_LA_VISTA ? <BotonSuave texto={todos ? 'Ver menos' : `Ver los ${orden.length}`} onPress={() => setTodos(!todos)} /> : null}
        </Caja>
      ) : null}
    </View>
  );
}
