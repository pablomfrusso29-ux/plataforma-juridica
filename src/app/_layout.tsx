import { Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { PantallaDeError } from '@/components/PantallaDeError';
import { AuthProvider, useAuth } from '@/lib/auth';
import { puedeEntrar } from '@/lib/dosPasos';
import { ponerLugar } from '@/lib/fallas';

/** Si una pantalla falla, se avisa en lugar de quedar en blanco. */
export { PantallaDeError as ErrorBoundary };

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { sesion, dosPasos, cargando } = useAuth();

  const segmentos = useSegments();
  useEffect(() => {
    ponerLugar(segmentos);
  }, [segmentos]);

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync();
  }, [cargando]);

  if (cargando) return null;

  // Adónde ir cuando una pantalla deja de estar disponible: al entrar, al salir y al faltar el código.
  const entra = !!sesion && puedeEntrar(dosPasos);
  const donde = entra ? '(app)' : sesion ? 'dos-pasos' : 'ingresar';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={entra} redirectTo={donde}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Con contraseña y sin el código es la única que se abre; también se llega desde Cuenta para activarla. */}
      <Stack.Protected guard={!!sesion} redirectTo={donde}>
        <Stack.Screen name="dos-pasos" />
      </Stack.Protected>
      <Stack.Protected guard={!sesion} redirectTo={donde}>
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
      {/* Pública, con o sin sesión. */}
      <Stack.Screen name="nueva-clave" />
      <Stack.Screen name="privacidad" />
      <Stack.Screen name="terminos" />
      <Stack.Screen name="herramientas" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Navegacion />
    </AuthProvider>
  );
}
