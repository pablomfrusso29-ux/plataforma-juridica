// Los datos que faltan en el escrito, junto al texto al que se refieren. En la
// computadora la lista acompaña la lectura; en el celular cada dato se completa
// debajo de su párrafo.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { color, radio, sombra } from '@/components/tema';
import { Boton, Campo, TextoSuave, useDeslizarHasta } from '@/components/ui';
import { ayudaDelDato } from '@/lib/escritos/ajustar';
import { preguntasDeLoQueSeLee } from '@/lib/escritos/lugar-del-dato';

/** Las marcas que se ven en la hoja, para encontrarlas desde la lista. Solo en la web. */
export type Marcas = Map<string, { pendiente: string; nodo: HTMLElement }>;

/** Lo que comparten la lista del costado y el campo debajo del párrafo. */
export type ManejoDeDatos = {
  /** Lo escrito sin completar: no se pierde al pasar a otro dato. */
  borradores: Record<string, string>;
  onBorrador: (pendiente: string, valor: string) => void;
  /** Lo que ya está en la ficha y podría ir acá: lo confirma el abogado. */
  propuesta: (pendiente: string) => string;
  /** Si esa propuesta es lo que se puso en otro escrito, y no la ficha. */
  deOtroEscrito: (pendiente: string) => boolean;
  /** El que se está guardando: mientras tanto no se completa otro, porque pisaría el texto. */
  guardando: string | null;
  onCompletar: (pendiente: string, seguir: boolean) => void;
  /** Pasa al dato que sigue sin completar este. Falta si es el único. */
  onSiguiente?: (pendiente: string) => void;
};

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function CampoDelDato({ pendiente, manejo, activo, onFoco, autoFocus, refCampo }: { pendiente: string; manejo: ManejoDeDatos; activo: boolean; onFoco?: () => void; autoFocus?: boolean; refCampo?: (nodo: { focus: () => void } | null) => void }) {
  const propuesta = manejo.propuesta(pendiente);
  const valor = manejo.borradores[pendiente] ?? propuesta;
  const escrito = !!valor.trim();
  const sinConfirmar = !!propuesta && valor === propuesta;
  // Lo propuesto no se pone al pasar al siguiente: hay que tocar «Completar».
  const completaAlSeguir = escrito && !sinConfirmar;
  const { guardando, onSiguiente } = manejo;
  return (
    <View style={{ gap: 8 }}>
      <Campo
        ref={refCampo}
        etiqueta={conMayuscula(pendiente)}
        ayuda={ayudaDelDato(pendiente) ?? undefined}
        value={valor}
        onChangeText={(v) => manejo.onBorrador(pendiente, v)}
        onFocus={onFoco}
        autoFocus={autoFocus}
        submitBehavior="submit"
        onSubmitEditing={() => escrito && !guardando && manejo.onCompletar(pendiente, false)}
      />
      {sinConfirmar ? <TextoSuave>{manejo.deOtroEscrito(pendiente) ? 'Lo pusiste en otro escrito de este caso. Si va igual, tocá Completar.' : 'Es el domicilio de la ficha del cliente. Si es esta casa, tocá Completar.'}</TextoSuave> : null}
      {escrito || (activo && onSiguiente) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {escrito ? (
            <Boton titulo="Completar" accesible={`Completar: ${pendiente}`} variante="secundario" chico cargando={guardando === pendiente} deshabilitado={!!guardando} onPress={() => manejo.onCompletar(pendiente, false)} />
          ) : null}
          {activo && onSiguiente ? (
            <Boton titulo={completaAlSeguir ? 'Completar y seguir' : 'Siguiente dato'} variante="suave" chico deshabilitado={!!guardando} onPress={() => (completaAlSeguir ? manejo.onCompletar(pendiente, true) : onSiguiente(pendiente))} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** El campo debajo del párrafo que lo necesita. */
export function DatoEnElTexto({ pendiente, manejo, onCerrar }: { pendiente: string; manejo: ManejoDeDatos; onCerrar: () => void }) {
  const lugar = useRef<React.ComponentRef<typeof View>>(null);
  const deslizarHasta = useDeslizarHasta();
  useEffect(() => {
    // Espera a que el campo tenga su lugar y se abra el teclado.
    const t = setTimeout(() => deslizarHasta(lugar.current), 150);
    return () => clearTimeout(t);
  }, [deslizarHasta]);
  return (
    <View ref={lugar} style={{ gap: 4, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.urgenteBorde, backgroundColor: color.superficieSuave }}>
      <CampoDelDato pendiente={pendiente} manejo={manejo} activo autoFocus />
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Cerrar" accesible={`Cerrar sin completar: ${pendiente}`} variante="suave" chico onPress={onCerrar} />
      </View>
    </View>
  );
}

/** Lo que tarda en acomodarse la hoja cuando la mueve la lista, y no quien lee. */
const MOVIMIENTO = 800;

/** La lista del costado: va por donde va la lectura, y al entrar en un campo muestra su lugar en el texto. */
export function PanelDeDatos({
  faltan,
  marcas,
  activo,
  onActivo,
  manejo,
  alto,
  leyendo,
}: {
  faltan: string[];
  marcas: () => Marcas;
  /** El dato en el que se está. `vez` cambia cada vez que se lo elige desde el texto o con «Siguiente dato». */
  activo: { pendiente: string; vez: number } | null;
  onActivo: (pendiente: string) => void;
  manejo: ManejoDeDatos;
  alto: number;
  /** Falso mientras se corrige el texto a mano: ahí no hay marcas que seguir. */
  leyendo: boolean;
}) {
  const panel = useRef<React.ComponentRef<typeof View>>(null);
  const rollo = useRef<ScrollViewInstance>(null);
  const lista = useRef<React.ComponentRef<typeof View>>(null);
  const renglones = useRef(new Map<string, HTMLElement>());
  const campos = useRef(new Map<string, { focus: () => void }>());
  const quietoHasta = useRef(0);
  const [aLaVista, setALaVista] = useState<string[]>([]);
  const elegido = activo?.pendiente ?? null;
  const vez = activo?.vez ?? 0;

  const medir = () => {
    const nodo = panel.current as unknown as HTMLElement | null;
    const desde = Math.min(140, Math.max(0, nodo?.getBoundingClientRect().top ?? 0));
    return preguntasDeLoQueSeLee(
      [...marcas().values()].map((m) => {
        const r = m.nodo.getBoundingClientRect();
        return { pendiente: m.pendiente, arriba: r.top, abajo: r.bottom };
      }),
      desde,
      window.innerHeight,
    );
  };
  const llevarLista = (pendiente: string) => {
    // Se mide en el momento: al completar uno, los de abajo se corren.
    const renglon = renglones.current.get(pendiente);
    const principio = (lista.current as unknown as HTMLElement | null)?.getBoundingClientRect().top;
    if (renglon && principio !== undefined) rollo.current?.scrollTo({ y: Math.max(0, renglon.getBoundingClientRect().top - principio - 8), animated: true });
  };
  const mostrarEnElTexto = (pendiente: string) => {
    if (medir().aLaVista.includes(pendiente)) return;
    const marca = [...marcas().values()].find((m) => m.pendiente === pendiente);
    if (!marca) return;
    quietoHasta.current = Date.now() + MOVIMIENTO;
    marca.nodo.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Lo último de cada render, para el aviso de desplazamiento, que se engancha una sola vez.
  const alMover = useRef(() => {});
  const alElegir = useRef((_: string) => {});
  useEffect(() => {
    alMover.current = () => {
      const r = medir();
      setALaVista((antes) => (antes.join('\n') === r.aLaVista.join('\n') ? antes : r.aLaVista));
      if (Date.now() < quietoHasta.current) return;
      // Mientras se ve el lugar del dato que se está completando, la lista no se mueve.
      if (elegido && r.aLaVista.includes(elegido)) return;
      if (r.primera) llevarLista(r.primera);
    };
    alElegir.current = (pendiente) => {
      campos.current.get(pendiente)?.focus();
      llevarLista(pendiente);
      mostrarEnElTexto(pendiente);
    };
  });

  useEffect(() => {
    if (!leyendo) return;
    let cuadro = 0;
    const mover = (e?: Event) => {
      // Recorrer la propia lista no es leer.
      if (e?.target instanceof Node && (panel.current as unknown as HTMLElement | null)?.contains(e.target)) return;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => alMover.current());
    };
    mover();
    document.addEventListener('scroll', mover, { capture: true, passive: true });
    window.addEventListener('resize', mover as () => void);
    return () => {
      cancelAnimationFrame(cuadro);
      document.removeEventListener('scroll', mover, { capture: true });
      window.removeEventListener('resize', mover as () => void);
    };
  }, [leyendo, faltan.length]);

  useEffect(() => {
    if (vez && elegido) alElegir.current(elegido);
    // Solo cuando se lo elige desde afuera; al entrar en el campo ya está a la vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vez]);

  return (
    <View ref={panel} style={{ maxHeight: alto, backgroundColor: color.superficie, borderRadius: radio.medio, borderWidth: 1, borderColor: color.borde, overflow: 'hidden', ...sombra }}>
      <View style={{ gap: 2, padding: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: color.linea }}>
        <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
          {faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${faltan.length} datos`}
        </Text>
        <TextoSuave>{leyendo ? 'La lista acompaña tu lectura. En amarillo, lo que se pide en la parte que estás viendo.' : 'Escribilo acá y se completa en todo el escrito. Para ver el lugar de cada uno, pasá a «Leer».'}</TextoSuave>
      </View>
      <ScrollView ref={rollo} style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
        <View ref={lista} style={{ padding: 8, gap: 4 }}>
        {faltan.map((x) => {
          const seVe = leyendo && aLaVista.includes(x);
          const esEste = leyendo && elegido === x;
          return (
            <View
              key={x}
              ref={(nodo) => {
                if (nodo) renglones.current.set(x, nodo as unknown as HTMLElement);
                else renglones.current.delete(x);
              }}
              style={{ padding: 8, borderRadius: radio.chico, borderLeftWidth: 4, borderLeftColor: esEste ? color.urgenteFuerte : seVe ? color.urgenteBorde : 'transparent', backgroundColor: seVe || esEste ? color.urgenteSuave : undefined }}>
              <CampoDelDato
                pendiente={x}
                manejo={manejo}
                activo={elegido === x}
                refCampo={(nodo) => {
                  if (nodo) campos.current.set(x, nodo);
                  else campos.current.delete(x);
                }}
                onFoco={() => {
                  onActivo(x);
                  if (leyendo) mostrarEnElTexto(x);
                }}
              />
            </View>
          );
        })}
        </View>
      </ScrollView>
    </View>
  );
}
