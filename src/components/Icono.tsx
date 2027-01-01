// Los íconos de la app, por lo que significan. Se cargan solo las dos familias que se usan.
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { color } from './tema';

const IONICONS = {
  hoy: 'calendar-outline',
  clientes: 'people-outline',
  plazos: 'hourglass-outline',
  biblioteca: 'library-outline',
  cuenta: 'person-outline',
  administrativo: 'business-outline',
  carpeta: 'folder-open-outline',
  whatsapp: 'logo-whatsapp',
  honorarios: 'receipt-outline',
  cobro: 'cash-outline',
  documento: 'document-text-outline',
  adjunto: 'attach-outline',
  pegar: 'clipboard-outline',
  mensaje: 'chatbubble-ellipses-outline',
  microfono: 'mic-outline',
  abono: 'star',
  buscar: 'search-outline',
  abierto: 'chevron-down',
  cerrado: 'chevron-forward',
  ordenar: 'swap-vertical-outline',
  volver: 'arrow-back',
  sumar: 'add',
  editar: 'create-outline',
  hecho: 'checkmark',
  bien: 'checkmark-circle',
  alerta: 'alert-circle-outline',
  cerrar: 'close',
  ver: 'eye-outline',
  ocultar: 'eye-off-outline',
  filtros: 'options-outline',
  llamar: 'call-outline',
  bajar: 'download-outline',
  guardado: 'bookmark',
  guardar: 'bookmark-outline',
  copiar: 'copy-outline',
  novedades: 'newspaper-outline',
  respaldo: 'save-outline',
  creditos: 'flash-outline',
  reiterar: 'refresh-outline',
  ia: 'sparkles-outline',
  afuera: 'open-outline',
  mas: 'ellipsis-horizontal',
} satisfies Record<string, ComponentProps<typeof Ionicons>['name']>;

const MATERIAL = {
  judicial: 'scale-balance',
  extrajudicial: 'handshake-outline',
  contratos: 'file-sign',
} satisfies Record<string, ComponentProps<typeof MaterialCommunityIcons>['name']>;

export type NombreIcono = keyof typeof IONICONS | keyof typeof MATERIAL;

/** Siempre acompaña a un texto o a un `accessibilityLabel`: el lector de pantalla no lo lee. */
export function Icono({ nombre, tam = 16, tinta = color.textoSuave }: { nombre: NombreIcono; tam?: number; tinta?: ColorValue }) {
  const comun = { size: tam, color: tinta as string, 'aria-hidden': true, accessible: false } as const;
  return nombre in MATERIAL ? (
    <MaterialCommunityIcons name={MATERIAL[nombre as keyof typeof MATERIAL]} {...comun} />
  ) : (
    <Ionicons name={IONICONS[nombre as keyof typeof IONICONS]} {...comun} />
  );
}
