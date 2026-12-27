// Función del servidor: recibe los avisos por correo del PJN y de la MEV que
// cada abogado reenvía a su dirección de la app.
//
// No la llama la app sino el servicio que recibe el correo
// (servicios/correo-avisos), con el correo tal cual en el cuerpo y:
//
//   Authorization: Bearer <AVISOS_SECRETO>
//   X-Destinatario: <clave del buzón>@<dominio>
//
// Guarda solo lo que viene de un remitente oficial, como texto y sin adjuntos;
// lo demás se descarta sin guardarlo. No usa IA, no ingresa a los portales ni
// anota movimientos: eso lo confirma el abogado en la app.
//
// El remitente de un correo se puede falsificar: por eso un aviso es solo una
// propuesta y la app pide controlarlo en el portal.
//
// Secreto: AVISOS_SECRETO (Supabase → Edge Functions → Secrets).
// Se publica con --no-verify-jwt: la autorización es ese secreto.

import { createClient } from 'npm:@supabase/supabase-js@2';
import PostalMime from 'npm:postal-mime@2';

import { claseDe, claveDe, limpiar, textoDeHtml } from './lector.ts';

const MAX_BYTES = 2 * 1024 * 1024;
/** Avisos por abogado y por día: más que eso es un error o un abuso. */
const MAX_POR_DIA = 200;

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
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

const huella = async (t: string | Uint8Array<ArrayBuffer>) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof t === 'string' ? new TextEncoder().encode(t) : t)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  const secreto = Deno.env.get('AVISOS_SECRETO');
  if (!secreto) return responder(503, { error: 'Falta cargar AVISOS_SECRETO.' });
  // Se comparan las huellas para que el tiempo de respuesta no revele el secreto.
  if ((await huella(req.headers.get('Authorization') ?? '')) !== (await huella(`Bearer ${secreto}`))) {
    return responder(401, { error: 'No autorizado.' });
  }

  const clave = claveDe(req.headers.get('X-Destinatario') ?? '');
  if (!clave) return responder(200, { resultado: 'sin_buzon' });
  if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BYTES) return responder(200, { resultado: 'muy_grande' });
  const crudo = new Uint8Array(await req.arrayBuffer());
  if (crudo.length > MAX_BYTES) return responder(200, { resultado: 'muy_grande' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const buzon = await admin.from('buzones_avisos').select('user_id').eq('clave', clave).maybeSingle();
  if (buzon.error) return responder(500, { error: 'No se pudo leer el buzón.' });
  if (!buzon.data) return responder(200, { resultado: 'sin_buzon' });
  const userId = buzon.data.user_id as string;

  let correo;
  try {
    correo = await PostalMime.parse(crudo);
  } catch {
    return responder(200, { resultado: 'ilegible' });
  }
  const clase = claseDe(correo.from?.address ?? '');
  if (!clase) return responder(200, { resultado: 'remitente_no_oficial' });

  const desde = new Date(Date.now() - 86400_000).toISOString();
  const { count, error: errorCuenta } = await admin
    .from('avisos_portal')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('recibido_el', desde);
  if (errorCuenta) return responder(500, { error: 'No se pudo revisar el límite.' });
  if ((count ?? 0) >= MAX_POR_DIA) return responder(200, { resultado: 'limite_diario' });

  // Si el correo se entrega dos veces, se guarda una.
  const { error } = await admin.from('avisos_portal').upsert(
    {
      user_id: userId,
      portal: clase,
      mensaje: await huella(correo.messageId ?? crudo),
      asunto: limpiar(correo.subject ?? '', 300) || 'Aviso sin asunto',
      texto: limpiar(correo.text?.trim() ? correo.text : textoDeHtml(correo.html ?? ''), 20_000),
    },
    { onConflict: 'user_id,mensaje', ignoreDuplicates: true },
  );
  if (error) {
    console.error('recibir-avisos', error.message);
    return responder(500, { error: 'No se pudo guardar el aviso.' });
  }
  return responder(200, { resultado: 'guardado' });
});
