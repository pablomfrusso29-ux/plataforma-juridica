// La revisión del contrato: el color de cada cláusula, por qué, y la redacción que
// se propone. El abogado acepta o deja cada una y sale con el Word y el mensaje.
import { useRef, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { MensajeDePago } from '@/components/cliente/MensajeDePago';
import { Icono, type NombreIcono } from '@/components/Icono';
import { BotonSuave, Seccion } from '@/components/secciones';
import { color, radio, rotuloChico } from '@/components/tema';
import { Aviso, Boton, Campo, estilos, Etiqueta, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { guardarCambiosDelContrato } from '@/lib/contratos';
import { misDatos } from '@/lib/datos';
import { contratoWord } from '@/lib/escritos/contratoWord';
import { descargarDocumento } from '@/lib/escritos/exportar';

import {
  clausulasDecididas,
  COLORES,
  contratoConCambios,
  mensajeParaElCliente,
  pendientes,
  type CambiosDelContrato,
  type ClausulaDecidida,
  type Color,
  type DatosDelContrato,
  type FuenteDelContrato,
  type Revision,
} from '../../../supabase/functions/_shared/contrato';

const SEMAFORO: Record<Color, { varias: string; una: string; fondo: string; borde: string; tinta: string; icono: NombreIcono }> = {
  riesgosa: { varias: 'Riesgosas', una: 'Riesgosa', fondo: color.peligroSuave, borde: color.peligroBorde, tinta: color.peligro, icono: 'alerta' },
  negociar: { varias: 'A negociar', una: 'A negociar', fondo: color.urgenteSuave, borde: color.urgenteBorde, tinta: color.urgente, icono: 'extrajudicial' },
  falta: { varias: 'Faltan', una: 'Falta', fondo: color.primarioSuave, borde: color.primarioBorde, tinta: color.primario, icono: 'sumar' },
  correcta: { varias: 'Correctas', una: 'Correcta', fondo: color.okSuave, borde: color.okBorde, tinta: color.ok, icono: 'hecho' },
};

export function ResultadoDeLaRevision({
  consultaId,
  cliente,
  datos,
  revision,
  cambios: guardados,
  elegida,
  onElegir,
  onCambiar,
}: {
  consultaId: string;
  cliente: { id: string; telefono: string | null };
  datos: DatosDelContrato;
  revision: Revision;
  cambios: CambiosDelContrato;
  /** La cláusula abierta. En la computadora, sin elegir, es la primera. */
  elegida: string | null;
  onElegir: (id: string | null) => void;
  onCambiar: () => void;
}) {
  const ancha = useEscritorio();
  const { sesion } = useAuth();
  const [cambios, setCambios] = useState(guardados);
  const [filtro, setFiltro] = useState<Color | null>(null);
  const [mensaje, setMensaje] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cola = useRef<Promise<unknown>>(Promise.resolve());

  const todas = clausulasDecididas(revision, cambios);
  const faltan = pendientes(todas);
  const aceptadas = todas.filter((c) => c.decision === 'acepta');
  const visibles = todas.filter((c) => !filtro || c.color === filtro);
  const actual = todas.find((c) => c.id === elegida) ?? (ancha ? (todas[0] ?? null) : null);

  function guardar(id: string, cambio: CambiosDelContrato[string]) {
    const nuevos = { ...cambios, [id]: { ...cambios[id], ...cambio } };
    setCambios(nuevos);
    // De a uno y en orden: que no quede guardado uno viejo.
    cola.current = cola.current
      .then(() => guardarCambiosDelContrato(consultaId, nuevos))
      .then(() => setError(null))
      .catch((e) => setError(`No se guardó el último cambio: ${e instanceof Error ? e.message : String(e)}`));
  }

  async function bajar() {
    setBajando(true);
    setError(null);
    try {
      const yo = sesion ? await misDatos(sesion.user.id) : null;
      const titulo = `Contrato con cambios ${datos.tipo}`.trim();
      await descargarDocumento(titulo, contratoWord(titulo, contratoConCambios(revision, cambios), yo?.nombre?.trim() || 'Estudio jurídico'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBajando(false);
  }

  const orden = todas.filter((c) => c.color !== 'correcta');
  const siguiente = actual ? ([...orden.slice(orden.findIndex((c) => c.id === actual.id) + 1), ...orden].find((c) => c.id !== actual.id && !c.decision) ?? null) : null;
  const detalle = actual ? (
    <Detalle
      key={actual.id}
      c={actual}
      revision={revision}
      onGuardar={(x) => guardar(actual.id, x)}
      onVolver={ancha ? undefined : () => onElegir(null)}
      onSiguiente={siguiente ? () => onElegir(siguiente.id) : undefined}
    />
  ) : null;
  if (!ancha && detalle) {
    return (
      <>
        {error ? <Aviso texto={error} /> : null}
        {detalle}
      </>
    );
  }

  const lista = (
    <View style={estilos.lista}>
      {visibles.map((c) => (
        <Renglon key={c.id} c={c} elegida={ancha && c.id === actual?.id} onPress={() => onElegir(c.id)} />
      ))}
    </View>
  );
  return (
    <>
      {error ? <Aviso texto={error} /> : null}
      <Tarjeta style={{ gap: 12 }}>
        <Text style={{ fontSize: 16, lineHeight: 23, color: color.texto }}>{revision.conclusion}</Text>
        <View style={estilos.fila}>
          <TextoSuave>Revisado para: {datos.representa}</TextoSuave>
          <BotonSuave texto="Cambiar" onPress={onCambiar} />
        </View>
        <View role="radiogroup" aria-label="Qué cláusulas ver" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {COLORES.map((x) => {
            const s = SEMAFORO[x];
            const n = todas.filter((c) => c.color === x).length;
            const activo = filtro === x;
            return (
              <Pressable
                key={x}
                accessibilityRole="radio"
                aria-checked={activo}
                accessibilityLabel={`${s.varias}: ${n}`}
                disabled={!n}
                onPress={() => setFiltro(activo ? null : x)}
                style={{ flexGrow: 1, flexBasis: 130, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: radio.chico, borderWidth: activo ? 2 : 1, borderColor: activo ? s.tinta : s.borde, backgroundColor: s.fondo, opacity: n ? 1 : 0.55 }}>
                <Icono nombre={s.icono} tam={18} tinta={s.tinta} />
                <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: s.tinta }}>{n}</Text>
                <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 18, fontWeight: '600', color: s.tinta }}>{s.varias}</Text>
              </Pressable>
            );
          })}
        </View>
      </Tarjeta>
      {revision.avisos.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      {revision.sueltos.length ? <Aviso texto={`Hay una parte del contrato que no quedó en ninguna cláusula. Leela vos: ${revision.sueltos.map((n) => `«${revision.tramos[n].texto.slice(0, 160)}»`).join('; ')}`} /> : null}
      {ancha ? (
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
          <View style={{ flex: 2, minWidth: 0 }}>{lista}</View>
          <View style={{ flex: 3, minWidth: 0 }}>{detalle}</View>
        </View>
      ) : (
        lista
      )}
      <Seccion titulo="Para mandar">
        <TextoSuave>
          {[
            aceptadas.length ? `${aceptadas.length === 1 ? 'Aceptaste 1 cambio' : `Aceptaste ${aceptadas.length} cambios`}.` : 'Todavía no aceptaste ningún cambio.',
            faltan.length ? `${faltan.length === 1 ? 'Te falta decidir 1' : `Te faltan decidir ${faltan.length}`}: van como están en el contrato.` : '',
          ].join(' ')}
        </TextoSuave>
        <View style={estilos.fila}>
          <Boton titulo="Bajar el Word con los cambios" icono="documento" chico cargando={bajando} deshabilitado={!aceptadas.length} onPress={bajar} />
          <Boton titulo="Mensaje para el cliente" icono="whatsapp" variante="exito" chico onPress={() => setMensaje(!mensaje)} />
        </View>
        <TextoSuave chico>El Word lleva el texto del contrato con el control de cambios. No conserva el formato del original. Nada se manda solo.</TextoSuave>
        {mensaje ? <MensajeDePago key={JSON.stringify(cambios)} cliente={cliente} inicial={mensajeParaElCliente(datos.tipo, todas)} onCerrar={() => setMensaje(false)} /> : null}
      </Seccion>
    </>
  );
}

function Renglon({ c, elegida, onPress }: { c: ClausulaDecidida; elegida: boolean; onPress: () => void }) {
  const s = SEMAFORO[c.color];
  return (
    <Pressable
      accessibilityRole="button"
      aria-current={elegida || undefined}
      onPress={onPress}
      style={({ pressed }) => [estilos.renglon, { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderLeftWidth: 4, borderLeftColor: s.tinta, paddingLeft: 12 }, (elegida || pressed) && { backgroundColor: color.primarioSuave }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{c.titulo}</Text>
        <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '600', color: s.tinta }}>{s.una}</Text>
      </View>
      {c.decision ? <Etiqueta texto={c.decision === 'acepta' ? 'La cambio' : 'Queda como está'} tono={c.decision === 'acepta' ? 'ok' : 'neutro'} /> : null}
      <Icono nombre="cerrado" tam={16} tinta={color.textoAyuda} />
    </Pressable>
  );
}

function Detalle({ c, revision, onGuardar, onVolver, onSiguiente }: { c: ClausulaDecidida; revision: Revision; onGuardar: (x: CambiosDelContrato[string]) => void; onVolver?: () => void; onSiguiente?: () => void }) {
  const s = SEMAFORO[c.color];
  const correcta = c.color === 'correcta';
  const [texto, setTexto] = useState(c.texto);
  const [verTexto, setVerTexto] = useState(correcta);
  const suyas = c.normas.flatMap((n) => revision.fuentes.find((f) => f.id === n) ?? []);
  const original = c.tramos.map((n) => revision.tramos[n].texto).join('\n\n');
  const paginas = [...new Set(c.tramos.flatMap((n) => revision.tramos[n].pagina ?? []))];
  const decidir = (decision: 'acepta' | 'deja') => onGuardar({ decision, texto: texto.trim() });
  return (
    <View style={{ gap: 12 }}>
      {onVolver ? <Boton titulo="Todas las cláusulas" icono="volver" variante="suave" chico onPress={onVolver} /> : null}
      <Tarjeta style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: radio.chico, borderWidth: 1, borderColor: s.borde, backgroundColor: s.fondo, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Icono nombre={s.icono} tam={15} tinta={s.tinta} />
            <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '700', color: s.tinta }}>{s.una}</Text>
          </View>
          <Text accessibilityRole="header" style={{ fontSize: 19, lineHeight: 25, fontWeight: '700', color: color.texto }}>
            {c.titulo}
          </Text>
        </View>
        {c.dice ? <Bloque titulo="Lo que dice" texto={c.dice} /> : null}
        {original ? (
          <View style={{ gap: 6 }}>
            {correcta ? null : <BotonSuave texto={verTexto ? 'Cerrar el texto del contrato' : 'Ver el texto del contrato'} onPress={() => setVerTexto(!verTexto)} />}
            {verTexto ? (
              <View style={{ gap: 4, borderLeftWidth: 3, borderLeftColor: color.bordeFuerte, paddingLeft: 12 }}>
                <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
                  {original}
                </Text>
                {paginas.length ? <TextoSuave chico>{paginas.length === 1 ? `Hoja ${paginas[0]}` : `Hojas ${paginas[0]} a ${paginas.at(-1)}`}</TextoSuave> : null}
              </View>
            ) : null}
          </View>
        ) : null}
        {c.por_que ? <Bloque titulo={correcta ? 'Por qué está bien' : 'Por qué'} texto={c.por_que} /> : null}
        {suyas.length ? (
          <View style={{ gap: 6 }}>
            <Text style={rotuloChico}>Norma</Text>
            {suyas.map((f) => (
              <Norma key={f.id} f={f} />
            ))}
          </View>
        ) : correcta ? null : (
          <TextoSuave>Sin una norma que lo mande: es un consejo de conveniencia.</TextoSuave>
        )}
        {c.norma_sin_fuente ? <Aviso texto="Nombra una norma que no está en la Biblioteca. Controlala antes de usarla." /> : null}
        {c.revisar ? <Aviso texto={`Para revisar vos: ${c.revisar}`} /> : null}
        {correcta ? null : (
          <>
            <Campo etiqueta="Redacción que propongo" value={texto} onChangeText={setTexto} onBlur={() => texto.trim() !== c.texto && onGuardar({ texto: texto.trim() })} multiline style={{ minHeight: Math.min(340, 90 + Math.ceil(texto.length / 60) * 22), lineHeight: 22 }} />
            <View style={estilos.fila}>
              <Boton titulo={c.decision === 'acepta' ? 'Cambio aceptado' : c.color === 'falta' ? 'Agregarla' : 'Aceptar el cambio'} icono="hecho" variante={c.decision === 'acepta' ? 'exito' : 'primario'} deshabilitado={!texto.trim()} onPress={() => decidir('acepta')} />
              <Boton titulo={c.color === 'falta' ? 'No agregarla' : 'Dejar como está'} variante="secundario" onPress={() => decidir('deja')} />
            </View>
          </>
        )}
        {onSiguiente ? <Boton titulo="Ver la siguiente" variante={c.decision ? 'primario' : 'suave'} chico onPress={onSiguiente} /> : null}
      </Tarjeta>
    </View>
  );
}

function Bloque({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={rotuloChico}>{titulo}</Text>
      <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
        {texto}
      </Text>
    </View>
  );
}

function Norma({ f }: { f: FuenteDelContrato }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <View style={{ gap: 6, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave, paddingHorizontal: 12, paddingVertical: 6 }}>
      <Pressable accessibilityRole="button" aria-expanded={abierta} onPress={() => setAbierta(!abierta)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.primario }}>{f.cita}</Text>
        <Icono nombre={abierta ? 'abierto' : 'cerrado'} />
      </Pressable>
      {f.vigencia ? <TextoSuave chico>{f.vigencia}</TextoSuave> : null}
      {abierta ? (
        <>
          <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.texto }}>
            {f.texto}
          </Text>
          {f.url ? <BotonSuave texto="Ver en la fuente oficial" onPress={() => Linking.openURL(f.url!)} /> : null}
        </>
      ) : null}
    </View>
  );
}
