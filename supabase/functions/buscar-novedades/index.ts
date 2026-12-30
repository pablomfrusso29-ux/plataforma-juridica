// Función del servidor: busca leyes y fallos nuevos en los sitios oficiales
// para el panel de administración. No usa IA.
//
// La llama la app con la sesión de un editor de la Biblioteca o del
// administrador. Acciones:
//
//   { accion: 'revisar', fuente, sigue? }
//     Revisa una fuente y anota lo que no estaba. Si devuelve `sigue`, falta
//     otra página: hay que llamar de nuevo con ese número.
//   { accion: 'agregar' | 'descartar' | 'volver' | 'cargada', ids: number[] }
//     Resuelve novedades (hasta 200 por llamada; «agregar» leyes, de a una).
//   { accion: 'revisada_a_mano', fuente }
//     Anota que alguien miró un sitio que no deja la revisión automática.
//
// Límites que respeta: argentina.gob.ar pide 10 segundos entre páginas (se le
// pide una por ley agregada), y Juris (Tierra del Fuego), la Corte y Jurisemia
// (Córdoba) no se consultan desde acá porque bloquean o prohíben la descarga
// automática: esas se revisan a mano.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { faltaDosPasos } from '../_shared/acceso.ts';

import {
  cambiosDe,
  compararSaij,
  esInfoleg,
  idInfoleg,
  leerFallosCaba,
  leerLey,
  leerListado,
  leerOpc,
  leerSaij,
  leyNacional,
  type EnCatalogo,
  type Hallazgo,
  type MedioOpc,
} from './lectores.ts';

const AGENTE = 'Mozilla/5.0 (compatible; revisor-de-novedades/1.0)';
const INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet';
const SAIJ_FICHA = 'https://datos.jus.gob.ar/api/3/action/package_show?id=base-saij-de-normativa-provincial';
const OPC = 'https://compras.tierradelfuego.gob.ar/wp-json/wp/v2/media';
const CABA = 'https://jurisprudencia.tsjbaires.gob.ar/jurisprudencia/';

/** Las normas de la Biblioteca se cargaron en diciembre de 2026: lo publicado antes ya se tuvo en cuenta. */
const DESDE = '2026-12-01';
/** Una ley nacional anterior a esa fecha, para empezar a contar. */
const LEY_NACIONAL_BASE = 27820;
/** El Código Civil y Comercial no está en biblioteca_normas. */
const CCYC = { id: null, infoleg: '235975', titulo: 'Código Civil y Comercial de la Nación' };
/** Días hacia atrás que se miran en CABA: los fallos se publican con demora. */
const VENTANA_CABA = 30;
const A_MANO = ['juris_tdf', 'csjn', 'cordoba', 'legislatura_tdf'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

function claveServicio(): string {
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const k = JSON.parse(nuevas) as Record<string, string>;
      const clave = k.default ?? Object.values(k)[0];
      if (clave) return clave;
    } catch {
      // formato inesperado: probar la clave anterior
    }
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

/** Un error que se le puede mostrar a la persona tal cual. */
class Visible extends Error {}

async function pedir(url: string, opciones: RequestInit = {}, segundos = 40): Promise<Response> {
  const sitio = new URL(url).hostname;
  let r: Response;
  try {
    r = await fetch(url, { ...opciones, headers: { 'User-Agent': AGENTE, ...opciones.headers }, signal: AbortSignal.timeout(segundos * 1000) });
  } catch {
    throw new Visible(`${sitio} no respondió. Probá de nuevo más tarde.`);
  }
  if (!r.ok) {
    await r.body?.cancel();
    throw new Visible(`${sitio} respondió con un error (${r.status}). Probá de nuevo más tarde.`);
  }
  return r;
}

const latino = async (r: Response) => new TextDecoder('windows-1252').decode(await r.arrayBuffer());
const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function hoy(dias = 0): string {
  return new Date(Date.now() - 3 * 3600_000 + dias * 86400_000).toISOString().slice(0, 10);
}

/** Todas las filas de una consulta, de a mil. */
async function todas<T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const filas: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await consulta(i, i + 999);
    if (error) throw new Error(error.message);
    filas.push(...(data as T[]));
    if ((data as T[]).length < 1000) return filas;
  }
}

type Marca = Record<string, unknown>;
type Lectura = { hallazgos: Hallazgo[]; marca: Marca; resultado?: string; sigue?: number; comoBase?: boolean };

// --- Fuentes -------------------------------------------------------------------

async function leyesProvinciales(admin: SupabaseClient, marca: Marca): Promise<Lectura> {
  const ficha = await (await pedir(SAIJ_FICHA)).json();
  const csv = (ficha.result?.resources as { format: string; url: string; last_modified: string }[] | undefined)?.find((x) => x.format === 'CSV');
  if (!csv?.url.startsWith('https://datos.jus.gob.ar/')) throw new Visible('SAIJ cambió la ubicación de su base de leyes provinciales.');
  const al = csv.last_modified?.slice(0, 10) ?? null;
  const dia = al ? al.split('-').reverse().join('/') : 'sin fecha';
  // SAIJ la publica una vez por mes: si es la misma, no se vuelve a bajar.
  if (al && marca.archivo === csv.last_modified) return { hallazgos: [], marca, resultado: `SAIJ no la actualizó desde el ${dia}` };
  const texto = await (await pedir(csv.url, {}, 90)).text();
  const filas = leerSaij(texto);
  const catalogo = await todas<EnCatalogo>((a, b) =>
    admin.from('normas_catalogo').select('saij_id, numero, territorial, estado, norma_id').order('saij_id').range(a, b));
  return { hallazgos: compararSaij(filas, catalogo), marca: { archivo: csv.last_modified }, resultado: `Base de SAIJ al ${dia}` };
}

async function leyesNacionales(_: SupabaseClient, marca: Marca): Promise<Lectura> {
  const ultima = Number(marca.ultima) || LEY_NACIONAL_BASE;
  const buscar = async (numero: number) => {
    const html = await latino(
      await pedir(`${INFOLEG}/buscarNormas.do`, {
        method: 'POST',
        body: new URLSearchParams({ tipoNorma: '1', numero: String(numero), anioSancion: '', texto: '', dependencia: '' }),
      }),
    );
    if (!esInfoleg(html)) throw new Visible('Infoleg no respondió como siempre. Probá de nuevo más tarde.');
    const fila = leerListado(html).find((f) => f.nombre.replace(/\D/g, '') === String(numero));
    return fila ? leyNacional(fila, numero) : null;
  };
  // Las leyes llevan números seguidos. Se vuelve a probar con los que faltaban,
  // porque Infoleg a veces publica una antes que la anterior.
  const hallazgos: Hallazgo[] = [];
  const huecos: number[] = [];
  for (const n of (marca.huecos as number[] | undefined) ?? []) {
    const ley = await buscar(n);
    if (ley) hallazgos.push(ley);
    else if (n > ultima - 60) huecos.push(n);
    await pausa(500);
  }
  const anotar = (ley: Hallazgo) => {
    if (ley.fecha && ley.fecha >= DESDE) hallazgos.push(ley);
  };
  let nueva = ultima;
  let faltan: number[] = [];
  for (let n = ultima + 1; faltan.length < 3 && n <= ultima + 30; n++) {
    const ley = await buscar(n);
    if (ley) {
      anotar(ley);
      huecos.push(...faltan);
      faltan = [];
      nueva = n;
    } else faltan.push(n);
    await pausa(500);
  }
  return { hallazgos, marca: { ultima: nueva, huecos: huecos.slice(-10) }, resultado: `Hasta la Ley ${nueva.toLocaleString('es-AR')}` };
}

async function cambiosNacionales(admin: SupabaseClient): Promise<Lectura> {
  const { data, error } = await admin.from('biblioteca_normas').select('id, titulo, url').or('url.like.*infoleg*,url.like.*/normativa/nacional/*');
  if (error) throw new Error(error.message);
  const normas = [CCYC, ...(data ?? []).flatMap((n) => {
    const infoleg = idInfoleg(n.url);
    return infoleg ? [{ id: n.id as string, titulo: n.titulo as string, infoleg }] : [];
  })];
  const hallazgos: Hallazgo[] = [];
  const fallaron: string[] = [];
  for (const n of normas) {
    try {
      const html = await latino(await pedir(`${INFOLEG}/verVinculos.do?modo=2&id=${n.infoleg}`, {}, 25));
      if (!esInfoleg(html)) throw new Visible('página inesperada');
      hallazgos.push(...cambiosDe(n, leerListado(html), DESDE));
    } catch (e) {
      if (!(e instanceof Visible)) throw e;
      fallaron.push(n.titulo.split(' — ')[0]);
      if (fallaron.length >= 3) throw new Visible('Infoleg no está respondiendo. Probá de nuevo más tarde.');
    }
    await pausa(500);
  }
  return {
    hallazgos,
    marca: {},
    resultado: fallaron.length ? `Infoleg no respondió por ${fallaron.join(' y ')}` : `${normas.length} normas revisadas`,
  };
}

async function contrataciones(admin: SupabaseClient, marca: Marca): Promise<Lectura> {
  const { data, error } = await admin.from('biblioteca_normas').select('id').like('id', 'res-tdf-opc-%');
  if (error) throw new Error(error.message);
  // Se repite un mes para atrás: `clave` evita los duplicados.
  const desde = [String(marca.hasta ?? hoy()), hoy(-30)].sort()[0];
  const medios: MedioOpc[] = [];
  for (let p = 1; p <= 5; p++) {
    const r = await pedir(`${OPC}?search=opc&per_page=100&page=${p}&after=${desde}T00:00:00&_fields=id,date,source_url,title`);
    const lote = (await r.json()) as MedioOpc[];
    medios.push(...lote);
    if (p >= Number(r.headers.get('x-wp-totalpages') ?? 1)) break;
  }
  const cargadas = (data ?? []).map((n) => String(n.id).replace('res-tdf-opc-', ''));
  return { hallazgos: leerOpc(medios, cargadas), marca: { hasta: hoy() }, resultado: 'Sin contar adjudicaciones ni llamados' };
}

async function fallosCaba(_: SupabaseClient, marca: Marca, pagina: number): Promise<Lectura> {
  const inicio = await pedir(CABA);
  await inicio.body?.cancel();
  const galletas = inicio.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const dia = (iso: string) => iso.split('-').reverse().join('/');
  const html = await latino(
    await pedir(`${CABA}resultadoBusqueda.asp`, {
      method: 'POST',
      headers: { Cookie: galletas },
      body: new URLSearchParams({
        post: '', hdnPaginaOrigen: 'busqueda.asp', pag: String(pagina), cantRegPagina: '100',
        expFechaResDesde: dia(hoy(-VENTANA_CABA)), expFechaResHasta: dia(hoy()),
      }),
    }, 60),
  );
  const { total, fallos } = leerFallosCaba(html);
  // La primera vez se anota lo ya publicado como conocido: está en el índice de
  // fallos de CABA del 26/12/2026. Desde ahí, lo que aparezca es nuevo.
  const comoBase = !marca.base;
  const quedan = pagina * 100 < total && pagina < 30;
  return {
    hallazgos: fallos,
    comoBase,
    marca: quedan ? marca : { base: marca.base ?? hoy() },
    sigue: quedan ? pagina + 1 : undefined,
    resultado: comoBase ? `Se empezó a seguir: ${total} fallos ya conocidos` : 'Tribunal Superior de Justicia',
  };
}

const FUENTES: Record<string, (admin: SupabaseClient, marca: Marca, pagina: number) => Promise<Lectura>> = {
  saij: leyesProvinciales,
  infoleg_leyes: leyesNacionales,
  infoleg_cambios: cambiosNacionales,
  opc: contrataciones,
  fallos_caba: fallosCaba,
};

async function revisar(admin: SupabaseClient, fuente: string, pagina: number) {
  const { data: previa, error } = await admin.from('novedades_fuentes').select('marca').eq('fuente', fuente).maybeSingle();
  if (error) throw new Error(error.message);
  try {
    const l = await FUENTES[fuente](admin, (previa?.marca as Marca) ?? {}, pagina);
    let nuevas = 0;
    if (l.hallazgos.length) {
      const { data, error: e } = await admin
        .from('novedades')
        .upsert(l.hallazgos.map((h) => ({ ...h, fuente, estado: l.comoBase ? 'base' : 'nueva' })), { onConflict: 'clave', ignoreDuplicates: true })
        .select('id');
      if (e) throw new Error(e.message);
      nuevas = l.comoBase ? 0 : (data?.length ?? 0);
    }
    // La marca avanza recién cuando lo encontrado quedó guardado.
    if (!l.sigue) {
      const { error: e } = await admin.from('novedades_fuentes').upsert({
        fuente, marca: l.marca, resultado: l.resultado ?? null, error: null, revisada_el: new Date().toISOString(),
      });
      if (e) throw new Error(e.message);
    }
    return { nuevas, sigue: l.sigue ?? null };
  } catch (e) {
    console.error('revisar', fuente, e);
    const mensaje = e instanceof Visible ? e.message : 'No se pudo leer esta fuente. Puede haber cambiado el sitio.';
    // Conserva la fecha de la última revisión que sí funcionó.
    await admin.from('novedades_fuentes').upsert({ fuente, error: mensaje }, { onConflict: 'fuente' });
    throw new Visible(mensaje);
  }
}

// --- Resolver --------------------------------------------------------------------

async function resolver(admin: SupabaseClient, accion: string, ids: number[], usuario: string) {
  const { data, error } = await admin.from('novedades').select('id, clase, url, datos').in('id', ids);
  if (error) throw new Error(error.message);
  const leyes = (data ?? []).filter((n) => accion === 'agregar' && n.clase === 'ley_tdf' && String(n.datos?.fila?.estado).startsWith('Vigente'));
  if (leyes.length > 1) throw new Visible('Las leyes provinciales se agregan de a una.');
  const resueltas = [];
  for (const n of data ?? []) {
    let articulos: unknown = null;
    let motivo: string | null = null;
    if (n === leyes[0]) {
      try {
        const ley = leerLey(await (await pedir(n.url)).text());
        articulos = ley.articulos;
        if (ley.conAnexo) motivo = 'Tiene un anexo, que se lee en la página oficial.';
      } catch (e) {
        motivo = e instanceof Error ? e.message.replace(/\.$/, '') : 'no se pudo leer la página oficial';
      }
    }
    const r = await admin.rpc('resolver_novedad', { p_id: n.id, p_accion: accion, p_usuario: usuario, p_articulos: articulos, p_motivo: motivo });
    if (r.error) throw r.error.code === 'P0001' ? new Visible(r.error.message) : new Error(r.error.message);
    resueltas.push({ id: r.data.id, estado: r.data.estado, resultado: r.data.resultado });
  }
  return { resueltas };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: sesion, error } = await admin.auth.getUser(token);
    if (error || !sesion.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
    const falta = await faltaDosPasos(admin, token, sesion.user);
    if (falta) return responder(403, { error: falta });
    const permisos = sesion.user.app_metadata ?? {};
    if (permisos.rol !== 'editor' && permisos.administrador !== true) return responder(403, { error: 'Esta función es solo para quienes administran la app.' });

    const cuerpo = (await req.json().catch(() => ({}))) as { accion?: string; fuente?: string; sigue?: number; ids?: unknown };
    const { accion = '', fuente = '' } = cuerpo;
    if (accion === 'revisar' && Object.hasOwn(FUENTES, fuente)) {
      const pagina = Number.isInteger(cuerpo.sigue) && cuerpo.sigue! > 0 ? cuerpo.sigue! : 1;
      return responder(200, await revisar(admin, fuente, pagina));
    }
    if (accion === 'revisada_a_mano' && A_MANO.includes(fuente)) {
      const { error: e } = await admin.from('novedades_fuentes').upsert({ fuente, revisada_el: new Date().toISOString() });
      if (e) throw new Error(e.message);
      return responder(200, { ok: true });
    }
    if (['agregar', 'descartar', 'volver', 'cargada'].includes(accion)) {
      const ids = Array.isArray(cuerpo.ids) ? cuerpo.ids.filter((x): x is number => Number.isInteger(x)) : [];
      if (!ids.length || ids.length > 200) return responder(400, { error: 'Elegí entre 1 y 200 novedades.' });
      return responder(200, await resolver(admin, accion, ids, sesion.user.id));
    }
    return responder(400, { error: 'Acción desconocida.' });
  } catch (e) {
    if (e instanceof Visible) return responder(502, { error: e.message });
    console.error('buscar-novedades', e);
    return responder(500, { error: 'Algo falló en el servidor. Probá de nuevo.' });
  }
});
