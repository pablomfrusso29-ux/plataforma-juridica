// Piezas que comparten la ficha del caso y la del expediente.
import { useState, type ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { diasEntre, formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import type { Nota, Vencimiento } from '@/lib/tipos';

import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Subtitulo, Tarjeta, TextoSuave } from './ui';

export function Seccion({
  titulo,
  children,
  urgente,
}: {
  titulo: string;
  children: ReactNode;
  urgente?: boolean;
}) {
  return (
    <Tarjeta urgente={urgente} style={{ gap: 10 }}>
      <Subtitulo>{titulo}</Subtitulo>
      {children}
    </Tarjeta>
  );
}

export function Item({ children }: { children: ReactNode }) {
  return <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10, gap: 4 }}>{children}</View>;
}

export function Enlace({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: 6 }}>
      <Text style={{ color: color.primario, fontWeight: '600', fontSize: 14 }}>{texto}</Text>
    </Pressable>
  );
}

export function Desplegable({ titulo, boton, children }: { titulo: string; /** Se abre con un botón en vez de un enlace. */ boton?: boolean; children: (cerrar: () => void) => ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto && boton) return <Boton titulo={titulo} icono="cobro" onPress={() => setAbierto(true)} />;
  if (!abierto) return <Enlace texto={`+ ${titulo}`} onPress={() => setAbierto(true)} />;
  return (
    <View style={{ gap: 10, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
      {children(() => setAbierto(false))}
    </View>
  );
}

export function FilaVencimiento({
  v,
  detalle,
  onMarcar,
  onBorrar,
}: {
  v: Vencimiento;
  /** Texto extra debajo de la fecha (p. ej. el expediente al que pertenece). */
  detalle?: string | null;
  onMarcar: (cumplido: boolean) => void;
  onBorrar: () => Promise<void>;
}) {
  const hoy = hoyISO();
  const dif = diasEntre(hoy, v.fecha);
  return (
    <Item>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Switch value={v.cumplido} onValueChange={onMarcar} accessibilityLabel="Cumplido" />
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: '500',
              color: v.cumplido ? color.textoSuave : color.texto,
              textDecorationLine: v.cumplido ? 'line-through' : 'none',
            }}>
            {v.titulo}
          </Text>
          <TextoSuave chico>
            {formatoCorto(v.fecha)}
            {!v.cumplido && dif < 0 ? ' · vencido' : !v.cumplido && dif === 0 ? ' · vence hoy' : ''}
            {v.norma ? ` · ${v.norma}` : ''}
            {detalle ? ` · ${detalle}` : ''}
          </TextoSuave>
        </View>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
  );
}

export function FormVencimiento({ onAgregar }: { onAgregar: (titulo: string, fecha: string) => Promise<void> }) {
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar vencimiento">
      {(cerrar) => (
        <>
          <Campo
            etiqueta="Qué vence"
            value={titulo}
            onChangeText={setTitulo}
            placeholder="Ej.: Responder carta documento"
          />
          <Campo
            etiqueta="Fecha de vencimiento"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              onPress={async () => {
                const iso = leerFecha(fecha);
                if (!titulo.trim()) return setError('Escribí qué vence.');
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                setGuardando(true);
                await onAgregar(titulo.trim(), iso);
                setGuardando(false);
                setTitulo('');
                setFecha('');
                setError(null);
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

export function FormNota({ onAgregar }: { onAgregar: (texto: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar nota">
      {(cerrar) => (
        <>
          <Campo etiqueta="Nota" value={texto} onChangeText={setTexto} multiline />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              deshabilitado={!texto.trim()}
              onPress={async () => {
                setGuardando(true);
                await onAgregar(texto.trim());
                setGuardando(false);
                setTexto('');
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

export function FilaNota({ n, onBorrar }: { n: Nota; onBorrar: () => Promise<void> }) {
  return (
    <Item>
      <Text style={{ fontSize: 14, color: color.texto }}>{n.texto}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <TextoSuave chico>{new Date(n.created_at).toLocaleString('es-AR')}</TextoSuave>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
  );
}
