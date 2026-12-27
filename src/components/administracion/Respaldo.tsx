import { Tarjeta, TextoSuave, Subtitulo } from '@/components/ui';

/** En el celular no se hace: la copia va a un disco externo. Ver `Respaldo.web.tsx`. */
export function Respaldo() {
  return (
    <Tarjeta style={{ gap: 10 }}>
      <Subtitulo>Hacelo desde la computadora</Subtitulo>
      <TextoSuave>
        La copia se guarda en un disco externo. Entrá a plataforma-juridica.expo.app desde Chrome o Edge, en Cuenta → Administración →
        Respaldo.
      </TextoSuave>
    </Tarjeta>
  );
}
