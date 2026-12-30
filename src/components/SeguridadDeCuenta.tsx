import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { Aviso, Boton, BotonBorrar, Campo, Casilla, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { borrarMiCuenta } from '@/lib/cuenta';
import { errorDeDosPasos } from '@/lib/dosPasos';
import { supabase } from '@/lib/supabase';

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Activar o sacar la verificación en dos pasos. */
export function SeccionDosPasos() {
  const { dosPasos } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function desactivar() {
    setError(null);
    try {
      const lista = await supabase.auth.mfa.listFactors();
      if (lista.error) throw lista.error;
      for (const f of lista.data.all) {
        const r = await supabase.auth.mfa.unenroll({ factorId: f.id });
        if (r.error) throw r.error;
      }
      // La sesión nueva ya sale sin el segundo paso; si es obligatorio, la app lo vuelve a pedir.
      const r = await supabase.auth.refreshSession();
      if (r.error) throw r.error;
    } catch (e) {
      setError(errorDeDosPasos(mensajeDe(e)));
    }
  }

  return (
    <Seccion titulo="Verificación en dos pasos">
      {dosPasos === 'completa' ? (
        <>
          <TextoSuave chico>Activada: para entrar hace falta tu contraseña y el código de tu app autenticadora.</TextoSuave>
          <View style={{ flexDirection: 'row' }}>
            <BotonBorrar titulo="Desactivar o cambiar de teléfono" onConfirmar={desactivar} />
          </View>
        </>
      ) : (
        <>
          <TextoSuave chico>
            Protege los datos de tus clientes aunque alguien sepa tu contraseña: además pide un código de una app autenticadora
            (Google Authenticator, Microsoft Authenticator u otra).
          </TextoSuave>
          <Boton titulo="Activar" variante="secundario" chico onPress={() => router.push('/dos-pasos')} />
        </>
      )}
      {error ? <Aviso texto={error} /> : null}
    </Seccion>
  );
}

/** Baja de la cuenta, con todo lo que cargó el abogado. */
export function SeccionBorrarCuenta() {
  const [abierta, setAbierta] = useState(false);
  const [entiendo, setEntiendo] = useState(false);
  const [clave, setClave] = useState('');
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function cerrar() {
    setAbierta(false);
    setEntiendo(false);
    setClave('');
    setError(null);
  }

  async function borrar() {
    setError(null);
    setBorrando(true);
    try {
      await borrarMiCuenta(clave);
    } catch (e) {
      setError(mensajeDe(e));
      setBorrando(false);
    }
  }

  return (
    <Seccion titulo="Borrar la cuenta">
      <TextoSuave chico>
        Se borran tus clientes, consultas, expedientes, vencimientos, escritos, audios y documentos. No se puede deshacer. Si estás en
        un estudio, tus colegas también dejan de ver lo que cargaste.
      </TextoSuave>
      {abierta ? (
        <>
          <Casilla marcada={entiendo} onCambio={setEntiendo} texto="Ya guardé lo que necesito y quiero borrar todo." />
          <Campo etiqueta="Tu contraseña" value={clave} onChangeText={setClave} secureTextEntry autoComplete="current-password" />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton titulo="Borrar mi cuenta" variante="peligro" chico cargando={borrando} deshabilitado={!entiendo || !clave} onPress={borrar} />
            <Boton titulo="Cancelar" variante="texto" chico deshabilitado={borrando} onPress={cerrar} />
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Borrar la cuenta…" variante="texto" chico onPress={() => setAbierta(true)} />
        </View>
      )}
    </Seccion>
  );
}
