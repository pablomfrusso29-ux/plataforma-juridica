import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { sesion, cargando } = useAuth();

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync();
  }, [cargando]);

  if (cargando) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!sesion}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!sesion}>
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
      {/* Pública, con o sin sesión. */}
      <Stack.Screen name="nueva-clave" />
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
