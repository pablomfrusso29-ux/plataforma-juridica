import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Newsreader_600SemiBold } from '@expo-google-fonts/newsreader/600SemiBold';

import { AuthProvider, useAuth } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { sesion, cargando } = useAuth();
  // Fuente de los títulos. Si falla la carga, la app sigue con la letra del sistema.
  const [fuentesListas, errorFuentes] = useFonts({ Newsreader_600SemiBold });
  const listo = !cargando && (fuentesListas || !!errorFuentes);

  useEffect(() => {
    if (listo) SplashScreen.hideAsync();
  }, [listo]);

  if (!listo) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!sesion}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!sesion}>
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
      {/* Pública, con o sin sesión. */}
      <Stack.Screen name="privacidad" />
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
