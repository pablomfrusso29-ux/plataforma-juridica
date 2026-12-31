import { Redirect, useLocalSearchParams } from 'expo-router';

import { marcaDeEntrada } from '@/lib/fechas';

/** Plazos ya no es una pantalla: lo que apuntaba acá va a la cédula o a «Agregar vencimiento». */
export default function Plazos() {
  const { cedula, caso, expediente } = useLocalSearchParams<{ cedula?: string; caso?: string; expediente?: string }>();
  const nueva = marcaDeEntrada();
  if (cedula) return <Redirect href={{ pathname: '/cedula', params: { compartida: '1', nueva } }} />;
  return <Redirect href={{ pathname: '/agregar-vencimiento', params: { caso, expediente, nueva } }} />;
}
