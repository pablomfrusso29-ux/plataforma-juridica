// Función del servidor: trae del Banco Central los índices para actualizar créditos
// laborales (CER y tasas pasivas) y los guarda. No usa IA.
//
// La llama la app, con la sesión del abogado, cuando a los guardados les faltan
// días. Consulta al Banco Central como mucho una vez cada tres horas, sin importar
// cuántos la llamen. Responde { al_dia: true } o un error.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos } from '../_shared/acceso.ts';
import { leerSeries, SERIES } from '../_shared/indices.ts';

const ARCHIVO = 'https://www.bcra.gob.ar/archivos/Pdfs/PublicacionesEstadisticas/tas5_ser.txt';
const ESPERA_HORAS = 3;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (estado: number, cuerpo: Record<string, unknown>) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });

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

function exigir(r: { error: { message: string } | null }) {
  if (r.error) throw new Error(r.error.message);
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

    const revision = await admin.from('indices_revision').select('revisada_el').maybeSingle();
    exigir(revision);
    if (revision.data && Date.now() - Date.parse(revision.data.revisada_el) < ESPERA_HORAS * 3_600_000) return responder(200, { al_dia: true });
    const anotar = (cuando: number) => admin.from('indices_revision').upsert({ id: true, revisada_el: new Date(cuando).toISOString() });
    exigir(await anotar(Date.now()));

    try {
      const r = await fetch(ARCHIVO, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; indices/1.0)' }, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`El Banco Central respondió ${r.status}.`);
      // Argentina no cambia de hora: tres horas menos que UTC.
      const filas = leerSeries(await r.text(), new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10));
      for (const serie of SERIES) {
        const ultima = await admin.from('indices_diarios').select('fecha').eq('serie', serie).order('fecha', { ascending: false }).limit(1).maybeSingle();
        exigir(ultima);
        // Los últimos 45 días se vuelven a guardar, por si el Banco Central corrigió alguno.
        const desde = ultima.data ? new Date(Date.parse(ultima.data.fecha) - 45 * 86_400_000).toISOString().slice(0, 10) : '';
        const nuevas = filas.filter((f) => f.serie === serie && f.fecha >= desde);
        for (let i = 0; i < nuevas.length; i += 4000) exigir(await admin.from('indices_diarios').upsert(nuevas.slice(i, i + 4000)));
      }
    } catch (e) {
      console.error('indices-bcra', e);
      // Se puede volver a probar en diez minutos.
      await anotar(Date.now() - ESPERA_HORAS * 3_600_000 + 600_000);
      return responder(502, { error: 'No se pudieron traer los índices del Banco Central. Probá de nuevo en unos minutos.' });
    }
    return responder(200, { al_dia: true });
  } catch (e) {
    console.error('indices-bcra', e);
    return responder(500, { error: 'Algo falló en el servidor. Probá de nuevo.' });
  }
});
