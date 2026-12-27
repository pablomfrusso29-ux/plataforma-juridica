import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { sitioDe } from '@/lib/citas';
import { formatoCorto } from '@/lib/fechas';
import { obtenerOriginal, type Original } from '@/lib/original';
import { ubicarArticulos, type ArticuloAUbicar } from '@/lib/ubicarArticulos';

import { abrirAparte } from './CitaVerificable';
import { color, radio } from './tema';
import { Boton, Cargando, TextoSuave } from './ui';

const ESTILO = `
  html { color-scheme: light; }
  body { margin: 0 auto; max-width: 760px; padding: 20px 24px 60px; background: #fff; color: #111; font: 17px/1.6 Georgia, serif; overflow-wrap: break-word; }
  h1, h2, h3 { font-size: 20px; line-height: 1.3; margin: 0 0 8px; }
  p { margin: 0 0 12px; }
  .titulo { font-weight: 700; margin-top: 20px; }
  table { border-collapse: collapse; display: block; overflow-x: auto; font-size: 15px; }
  td, th { border: 1px solid #ccc; padding: 4px 8px; vertical-align: top; }
  pre { overflow-x: auto; font-size: 13px; }
  a[href] { color: ${color.primario}; }
  .marca { background: #FFF6C2; box-shadow: -8px 0 0 #FFF6C2, 8px 0 0 #FFF6C2; }
`;

/** Los scripts están prohibidos por el sandbox y por esta política. */
function documento(html: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>${ESTILO}</style></head><body>${html}</body></html>`;
}

type Parrafos = { ventana: Window; elementos: HTMLElement[]; lugares: Map<string, number>; comienzos: Set<number> };

/**
 * El original de la norma, al lado del articulado. Al abrir un artículo se
 * corre hasta él y lo marca. Solo en la web.
 */
export function OriginalNorma({
  normaId,
  url,
  articulos,
  abierto,
}: {
  normaId: string;
  url: string;
  articulos: (ArticuloAUbicar & { id: string; orden: number })[];
  /** Artículo a mostrar; `vez` cambia cada vez que se vuelve a abrir. */
  abierto: { id: string; vez: number } | null;
}) {
  const [original, setOriginal] = useState<Original | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  /** El original ya abierto, con el párrafo donde empieza cada artículo. */
  const [parrafos, setParrafos] = useState<Parrafos | null>(null);

  useEffect(() => {
    let vigente = true;
    obtenerOriginal(normaId)
      .then((o) => vigente && setOriginal(o))
      .catch((e) => vigente && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      vigente = false;
    };
  }, [normaId, intento]);

  const alCargar = useCallback((e: { currentTarget: HTMLIFrameElement }) => {
    const { contentDocument: doc, contentWindow: ventana } = e.currentTarget;
    if (!doc?.body || !ventana) return;
    const elementos = [...doc.body.querySelectorAll<HTMLElement>('p, h1, h2, h3, h4, h5, h6, li, tr, pre')];
    const lugares = new Map<string, number>();
    ubicarArticulos(elementos.map((x) => x.textContent ?? ''), articulos).forEach((i, n) => {
      if (i !== null) lugares.set(articulos[n].id, i);
    });
    setParrafos({ ventana, elementos, lugares, comienzos: new Set(lugares.values()) });
  }, [articulos]);

  useEffect(() => {
    const p = parrafos;
    if (!p || !abierto) return;
    p.elementos.forEach((e) => e.classList.remove('marca'));
    const desde = p.lugares.get(abierto.id);
    if (desde === undefined) return;
    for (let i = desde; i < p.elementos.length; i++) {
      if (i > desde && (p.comienzos.has(i) || p.elementos[i].classList.contains('titulo'))) break;
      p.elementos[i].classList.add('marca');
    }
    // Se corre solo el original, no la pantalla.
    p.ventana.scrollTo({ top: p.ventana.scrollY + p.elementos[desde].getBoundingClientRect().top - 16 });
  }, [abierto, parrafos]);

  const srcDoc = useMemo(() => (original ? documento(original.html) : ''), [original]);
  if (Platform.OS !== 'web') return null;

  const sitio = sitioDe(url)?.nombre ?? 'el sitio oficial';
  const perdido = parrafos && abierto && !parrafos.lugares.has(abierto.id) ? articulos.find((a) => a.id === abierto.id) : undefined;
  return (
    <View style={{ flex: 1, gap: 6, minHeight: 0 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flexShrink: 1, fontSize: 13, lineHeight: 18, color: color.textoSuave }}>
          {original ? `Copia de ${sitio} (CC BY 4.0), leída el ${formatoCorto(original.leida_el.slice(0, 10))}` : `Original en ${sitio}`}
        </Text>
        <Boton titulo="Abrir en el sitio oficial" variante="texto" chico onPress={() => abrirAparte(url)} />
      </View>
      {perdido ? (
        <View accessibilityRole="alert" style={{ backgroundColor: color.urgenteSuave, borderRadius: radio.chico, padding: 10 }}>
          <Text style={{ fontSize: 14, lineHeight: 20, color: color.urgente }}>
            {`No encontré ${perdido.orden === 0 ? 'el preámbulo' : `el art. ${perdido.numero}`} en esta página: puede estar en un anexo, con enlace al final del texto. Cotejalo en el sitio oficial.`}
          </Text>
        </View>
      ) : null}
      <View style={{ flex: 1, minHeight: 0, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden', backgroundColor: color.superficie }}>
        {original ? (
          createElement('iframe', {
            srcDoc,
            title: 'Original de la norma',
            // Sin allow-scripts: nada de la página se ejecuta.
            sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
            onLoad: alCargar,
            style: { border: 0, width: '100%', height: '100%', backgroundColor: '#FFFFFF' },
          })
        ) : error ? (
          <View style={{ padding: 20, gap: 10, alignItems: 'flex-start' }}>
            <TextoSuave>{error}</TextoSuave>
            <Boton
              titulo="Reintentar"
              variante="secundario"
              chico
              onPress={() => {
                setError(null);
                setIntento(intento + 1);
              }}
            />
          </View>
        ) : (
          <Cargando />
        )}
      </View>
    </View>
  );
}
