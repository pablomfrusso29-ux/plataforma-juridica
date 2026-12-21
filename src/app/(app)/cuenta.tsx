import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';

import { SeccionCupo } from '@/components/Cupo';
import { SeccionEstudio } from '@/components/Estudio';
import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { guardarMinutosEstimados, minutosEstimados } from '@/lib/datos';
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
      </Tarjeta>
      {sesion ? <SeccionEstudio userId={sesion.user.id} /> : null}
      <SeccionCupo />
      {sesion ? <MinutosEstimados userId={sesion.user.id} /> : null}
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
      <Link href="/privacidad" style={{ color: color.primario, fontSize: 14 }}>
        Política de privacidad
      </Link>
    </Pantalla>
  );
}

/** Cuánto tiempo se anota solo por cada análisis de consulta y cada búsqueda de normas y fallos. */
function MinutosEstimados({ userId }: { userId: string }) {
  const [analisis, setAnalisis] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [mensaje, setMensaje] = useState<{ texto: string; tono: 'urgente' | 'primario' } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    minutosEstimados(userId)
      .then((m) => {
        if (!m) return;
        setAnalisis(String(m.minutos_por_analisis));
        setBusqueda(String(m.minutos_por_busqueda));
      })
      .catch(() => {});
  }, [userId]);

  return (
    <Seccion titulo="Tiempo que se anota solo">
      <TextoSuave chico>
        La duración de cada audio se cuenta sola. Para el análisis de una consulta y la búsqueda de normas y fallos, elegí
        cuánto tiempo tuyo se anota (lo que te lleva leerlo y revisarlo). Después lo podés corregir en cada registro.
      </TextoSuave>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Campo etiqueta="Por análisis (min)" value={analisis} onChangeText={setAnalisis} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Campo etiqueta="Por búsqueda (min)" value={busqueda} onChangeText={setBusqueda} keyboardType="number-pad" />
        </View>
      </View>
      {mensaje ? <Aviso texto={mensaje.texto} tono={mensaje.tono} /> : null}
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Guardar"
          chico
          cargando={guardando}
          onPress={async () => {
            const a = Number(analisis);
            const b = Number(busqueda);
            if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 600)) {
              return setMensaje({ texto: 'Usá minutos enteros entre 0 y 600.', tono: 'urgente' });
            }
            setGuardando(true);
            try {
              await guardarMinutosEstimados(userId, { minutos_por_analisis: a, minutos_por_busqueda: b });
              setMensaje({ texto: 'Guardado.', tono: 'primario' });
            } catch (e) {
              setMensaje({ texto: e instanceof Error ? e.message : String(e), tono: 'urgente' });
            } finally {
              setGuardando(false);
            }
          }}
        />
      </View>
    </Seccion>
  );
}
