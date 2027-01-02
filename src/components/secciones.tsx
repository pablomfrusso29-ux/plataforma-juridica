// Piezas que comparten la ficha del caso y la del expediente.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { textoDelSeguimiento } from '@/lib/seguimiento-plazos';
import { diasEntre, formatoCorto, hoyISO } from '@/lib/fechas';
import type { Nota, Vencimiento } from '@/lib/tipos';

import { color, radio, rotuloChico } from './tema';
import { Boton, BotonBorrar, Campo, Subtitulo, Tarjeta, TextoSuave } from './ui';

export function Seccion({
  titulo,
  sobre,
  accion,
  children,
  urgente,
}: {
  titulo: string;
  /** Rótulo chico encima del título. */
  sobre?: string;
  /** Botón o dato a la derecha del título. */
  accion?: ReactNode;
  children: ReactNode;
  urgente?: boolean;
}) {
  return (
    <Tarjeta urgente={urgente} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          {sobre ? <Text style={rotuloChico}>{sobre}</Text> : null}
          <Subtitulo>{titulo}</Subtitulo>
        </View>
        {accion}
      </View>
      {children}
    </Tarjeta>
  );
}

export function Item({ children }: { children: ReactNode }) {
  return <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10, gap: 4 }}>{children}</View>;
}

/** Acción menor dentro de un panel: un botón celeste. */
export function BotonSuave({ texto, onPress, accesible }: { texto: string; onPress: () => void; accesible?: string }) {
  return <Boton titulo={texto} accesible={accesible} variante="suave" chico onPress={onPress} />;
}

/** El nombre de algo que se abre (una carátula, un fallo, una norma): va subrayado. Para una acción, `BotonSuave`. */
export function Enlace({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [{ paddingVertical: 6 }, pressed && { opacity: 0.6 }]}>
      <Text style={{ color: color.primario, fontWeight: '600', fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' }}>{texto}</Text>
    </Pressable>
  );
}

export function Desplegable({ titulo, boton, children }: { titulo: string; /** Se abre con un botón en vez de un enlace. */ boton?: boolean; children: (cerrar: () => void) => ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto && boton) return <Boton titulo={titulo} icono="cobro" onPress={() => setAbierto(true)} />;
  if (!abierto) return <BotonSuave texto={`+ ${titulo}`} onPress={() => setAbierto(true)} />;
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
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Muestra de dónde sale la fecha y deja corregirla"
          onPress={() => router.push({ pathname: '/vencimiento', params: { id: v.id } })}
          style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}>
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
          {textoDelSeguimiento(v) ? <TextoSuave chico>{textoDelSeguimiento(v)}</TextoSuave> : null}
        </Pressable>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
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
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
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
