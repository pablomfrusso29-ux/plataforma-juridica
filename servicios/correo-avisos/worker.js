// Worker de Cloudflare: recibe el correo de los buzones de avisos y se lo pasa
// a la función «recibir-avisos» de Supabase. No guarda ni registra nada.
//
// Variables: FUNCION_URL (https://<proyecto>.supabase.co/functions/v1/recibir-avisos)
// Secreto:   AVISOS_SECRETO (el mismo que en Supabase)

const MAX_BYTES = 2 * 1024 * 1024;

const correoAvisos = {
  async email(message, env) {
    if (message.rawSize > MAX_BYTES) {
      message.setReject('El correo es demasiado grande.');
      return;
    }
    const r = await fetch(env.FUNCION_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.AVISOS_SECRETO}`,
        'Content-Type': 'message/rfc822',
        'X-Destinatario': message.to,
      },
      body: await new Response(message.raw).arrayBuffer(),
    });
    // Con un error, Cloudflare le pide al servidor que lo mandó que reintente.
    if (!r.ok) throw new Error(`recibir-avisos respondió ${r.status}`);
    const { resultado } = await r.json();
    if (resultado === 'sin_buzon') message.setReject('Esa dirección no existe.');
  },
};

export default correoAvisos;
