import { useState } from 'react';

import { Boton, Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function Cuenta() {
  const { sesion } = useAuth();
  const [saliendo, setSaliendo] = useState(false);
  const nombre = sesion?.user.user_metadata?.nombre as string | undefined;

  return (
    <Pantalla>
      <Titulo>Cuenta</Titulo>
      <Tarjeta>
        {nombre ? <TextoSuave>{nombre}</TextoSuave> : null}
        <TextoSuave>{sesion?.user.email}</TextoSuave>
        <TextoSuave chico>Jurisdicción: Tierra del Fuego</TextoSuave>
        <TextoSuave chico>Verificación en dos pasos: activada</TextoSuave>
      </Tarjeta>
      <Boton
        titulo="Cerrar sesión"
        variante="secundario"
        cargando={saliendo}
        onPress={async () => {
          setSaliendo(true);
          await supabase.auth.signOut();
          setSaliendo(false);
        }}
      />
    </Pantalla>
  );
}
