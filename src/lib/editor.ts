import { useAuth } from './auth';

/**
 * El usuario tiene el rol editor de la biblioteca ("rol": "editor" en
 * app_metadata, que solo pone el servidor). Sirve para mostrar u ocultar
 * pantallas; lo que de verdad protege los datos son las políticas de la base.
 */
export function useEsEditor(): boolean {
  const { sesion } = useAuth();
  return sesion?.user.app_metadata?.rol === 'editor';
}
