import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { sesion, dosPasos, cargando } = useAuth();
  const completo = !!sesion && dosPasos === 'completa';

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync();
  }, [cargando]);

  if (cargando) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={completo}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Con contraseña pero sin el código de dos pasos: solo esta pantalla. */}
      <Stack.Protected guard={!!sesion && !completo}>
        <Stack.Screen name="dos-pasos" />
      </Stack.Protected>
      <Stack.Protected guard={!sesion}>
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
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
