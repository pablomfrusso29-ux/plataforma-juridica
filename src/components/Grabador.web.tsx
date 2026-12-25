// Grabador con el micrófono del navegador.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Grabacion } from './Grabador';
import { color } from './tema';
import { Aviso, Boton, TextoSuave } from './ui';

export type { Grabacion };

// Chrome y Firefox graban webm u ogg; Safari, mp4.
const FORMATOS = [
  { mime: 'audio/webm', extension: 'webm' },
  { mime: 'audio/mp4', extension: 'm4a' },
  { mime: 'audio/ogg', extension: 'ogg' },
];

export function sePuedeGrabar(): boolean {
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Grabador({ grabacion, onCambio }: { grabacion: Grabacion | null; onCambio: (g: Grabacion | null) => void }) {
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const grabador = useRef<MediaRecorder | null>(null);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      // Al cerrar sin terminar, soltar el micrófono y no entregar nada.
      montado.current = false;
      grabador.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!grabando) return;
    const inicio = Date.now();
    const t = setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 500);
    return () => clearInterval(t);
  }, [grabando]);

  async function empezar() {
    setError(null);
    let microfono: MediaStream;
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('No se pudo usar el micrófono. Dale permiso en el navegador, o subí un audio.');
      return;
    }
    if (!montado.current) {
      microfono.getTracks().forEach((t) => t.stop());
      return;
    }
    const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f.mime));
    const r = new MediaRecorder(microfono, { ...(formato ? { mimeType: formato.mime } : {}), audioBitsPerSecond: 48_000 });
    const partes: Blob[] = [];
    const inicio = Date.now();
    r.ondataavailable = (e) => partes.push(e.data);
    r.onstop = () => {
      microfono.getTracks().forEach((t) => t.stop());
      if (!montado.current) return;
      setGrabando(false);
      // Sin los códecs («audio/webm;codecs=opus»): el almacenamiento guarda el tipo solo.
      const mime = (r.mimeType || formato?.mime || 'audio/webm').split(';')[0];
      const blob = new Blob(partes, { type: mime });
      if (blob.size === 0) {
        setError('No se grabó nada. Probá de nuevo.');
        return;
      }
      const extension = FORMATOS.find((f) => f.mime === mime)?.extension ?? 'webm';
      onCambio({
        uri: URL.createObjectURL(blob),
        nombre: `grabacion.${extension}`,
        mime,
        segundos: Math.max(1, Math.round((Date.now() - inicio) / 1000)),
      });
    };
    grabador.current = r;
    setSegundos(0);
    r.start(1000);
    setGrabando(true);
  }

  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      {grabacion && !grabando ? (
        <>
          <Text style={{ fontSize: 17, fontWeight: '700', color: color.texto }}>Grabaste {reloj(grabacion.segundos)}</Text>
          <audio controls src={grabacion.uri} style={{ maxWidth: '100%' }} />
          <Boton titulo="Grabar de nuevo" variante="texto" chico onPress={() => onCambio(null)} />
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={grabando ? 'Terminar de grabar' : 'Empezar a grabar'}
            onPress={() => (grabando ? grabador.current?.stop() : empezar())}
            style={({ pressed }) => ({
              width: 88,
              height: 88,
              borderRadius: 44,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: grabando ? color.urgenteFuerte : color.primario,
              opacity: pressed ? 0.7 : 1,
            })}>
            <View style={{ width: 28, height: 28, borderRadius: grabando ? 4 : 14, backgroundColor: '#FFFFFF' }} />
          </Pressable>
          <Text style={{ fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'], color: color.texto }}>{reloj(grabando ? segundos : 0)}</Text>
          <TextoSuave>{grabando ? 'Grabando. Tocá para terminar.' : 'Tocá y contá lo que averiguaste, como te salga.'}</TextoSuave>
        </>
      )}
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}
