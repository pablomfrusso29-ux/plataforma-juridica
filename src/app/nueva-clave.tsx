// Elegir una contraseña nueva. Se llega desde el enlace del correo (solo web).
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Titulo } from '@/components/ui';
import { errorDeDosPasos, leerCodigo } from '@/lib/dosPasos';
import { leerEnlaceDeClave } from '@/lib/enlace-clave';
import { supabase } from '@/lib/supabase';

/** `factor`: la app autenticadora vinculada. Con ella, Supabase pide el código antes de cambiar la contraseña. */
type Estado = { paso: 'abriendo' } | { paso: 'elegir'; factor: string | null } | { paso: 'sin-enlace'; motivo: string };

const SIN_ENLACE = 'Para cambiar la contraseña, abrí el enlace que te llegó por correo.';

export default function NuevaClave() {
  const [estado, setEstado] = useState<Estado>({ paso: 'abriendo' });
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [codigo, setCodigo] = useState('');
  const [conCodigo, setConCodigo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    async function abrir(): Promise<Estado> {
      const enlace = Platform.OS === 'web' ? leerEnlaceDeClave(window.location.hash) : null;
      if (!enlace) return { paso: 'sin-enlace', motivo: SIN_ENLACE };
      if ('error' in enlace) return { paso: 'sin-enlace', motivo: enlace.error };
      const r = await supabase.auth.setSession({ access_token: enlace.acceso, refresh_token: enlace.renovacion });
      if (r.error) return { paso: 'sin-enlace', motivo: 'El enlace venció o ya se usó. Pedí uno nuevo desde «Olvidé mi contraseña».' };
      const lista = await supabase.auth.mfa.listFactors();
      if (lista.error) throw lista.error;
      return { paso: 'elegir', factor: lista.data.totp[0]?.id ?? null };
    }
    abrir()
      .then(setEstado)
      .catch(() => setEstado({ paso: 'sin-enlace', motivo: 'No se pudo abrir el enlace. Revisá la conexión y probá de nuevo.' }));
  }, []);

  // Que el acceso no quede en la barra ni en el historial. Va después de que el
  // navegador de la app termina de escribir la dirección, que lo volvería a poner.
  useEffect(() => {
    if (estado.paso === 'abriendo' || Platform.OS !== 'web') return;
    const t = setTimeout(() => window.history.replaceState(window.history.state, '', window.location.pathname), 100);
    return () => clearTimeout(t);
  }, [estado.paso]);

  async function guardar() {
    if (clave.length < 8) return setError('La contraseña tiene que tener al menos 8 caracteres.');
    if (clave !== repetida) return setError('Las dos contraseñas no coinciden.');
    const factor = estado.paso === 'elegir' ? estado.factor : null;
    const limpio = leerCodigo(codigo);
    if (factor && !limpio && !conCodigo) return setError('Escribí los 6 números que muestra tu app autenticadora.');
    setError(null);
    setGuardando(true);
    if (factor && limpio && !conCodigo) {
      const v = await supabase.auth.mfa.challengeAndVerify({ factorId: factor, code: limpio });
      if (v.error) {
        setGuardando(false);
        return setError(errorDeDosPasos(v.error.message));
      }
      setConCodigo(true);
    }
    const r = await supabase.auth.updateUser({ password: clave });
    setGuardando(false);
    if (r.error) {
      return setError(
        /different from the old/i.test(r.error.message) ? 'Elegí una contraseña distinta de la anterior.' : `No se pudo guardar: ${r.error.message}`,
      );
    }
    router.replace('/');
  }

  return (
    <Pantalla>
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: 16, paddingTop: 40 }}>
        <Titulo>Contraseña nueva</Titulo>
        {estado.paso === 'abriendo' ? <Cargando /> : null}
        {estado.paso === 'sin-enlace' ? (
          <>
            <Aviso texto={estado.motivo} />
            <Link href="/" style={{ color: color.primario, fontSize: 15 }}>
              Volver al inicio
            </Link>
          </>
        ) : null}
        {estado.paso === 'elegir' ? (
          <Tarjeta style={{ gap: 16 }}>
            <Campo etiqueta="Contraseña nueva" value={clave} onChangeText={setClave} secureTextEntry autoComplete="new-password" />
            <Campo
              etiqueta="Repetila"
              value={repetida}
              onChangeText={setRepetida}
              secureTextEntry
              autoComplete="new-password"
              onSubmitEditing={guardar}
            />
            {estado.factor && !conCodigo ? (
              <Campo
                etiqueta="Código de tu app autenticadora"
                value={codigo}
                onChangeText={setCodigo}
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            ) : null}
            {error ? <Aviso texto={error} /> : null}
            <Boton titulo="Guardar y entrar" onPress={guardar} cargando={guardando} />
          </Tarjeta>
        ) : null}
      </View>
    </Pantalla>
  );
}
