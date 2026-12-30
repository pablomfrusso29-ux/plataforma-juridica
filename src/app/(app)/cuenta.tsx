import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Link, router } from 'expo-router';

import { SeccionCupo } from '@/components/Cupo';
import { SeccionEstudio } from '@/components/Estudio';
import { Seccion } from '@/components/secciones';
import { SeccionBorrarCuenta, SeccionDosPasos } from '@/components/SeguridadDeCuenta';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { useEsAdministrador, useVePanel } from '@/lib/administracion';
import { useAuth } from '@/lib/auth';
import { DOMINIO_AVISOS, guardarMiJurisdiccion, guardarMinutosEstimados, guardarMisDatos, minutosEstimados, misDatos, type MisDatos } from '@/lib/datos';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { supabase } from '@/lib/supabase';
import { anotarMiJurisdiccion, useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

export default function Cuenta() {
  const { sesion } = useAuth();
  const vePanel = useVePanel();
  const administrador = useEsAdministrador();
  const [saliendo, setSaliendo] = useState(false);
  const nombre = sesion?.user.user_metadata?.nombre as string | undefined;

  return (
    <Pantalla titulo="Cuenta">
      <Tarjeta>
        {nombre ? <TextoSuave>{nombre}</TextoSuave> : null}
        <TextoSuave>{sesion?.user.email}</TextoSuave>
      </Tarjeta>
      {vePanel ? <Boton titulo="Panel de administración" onPress={() => router.push('/administracion')} /> : null}
      {sesion ? <MiProvincia userId={sesion.user.id} /> : null}
      {sesion ? <SeccionEstudio userId={sesion.user.id} /> : null}
      {sesion ? <DatosParaEscritos userId={sesion.user.id} /> : null}
      <SeccionCupo />
      {DOMINIO_AVISOS ? (
        <Seccion titulo="Avisos de los portales judiciales">
          <TextoSuave>Recibí en la app los avisos por correo del PJN y de la MEV.</TextoSuave>
          <Boton titulo="Configurar los avisos" variante="secundario" chico onPress={() => router.push('/avisos-portales')} />
        </Seccion>
      ) : null}
      {sesion ? <MinutosEstimados userId={sesion.user.id} /> : null}
      <SeccionDosPasos />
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
      <Link href="/terminos" style={{ color: color.primario, fontSize: 14 }}>
        Términos de uso
      </Link>
      {administrador ? null : <SeccionBorrarCuenta />}
    </Pantalla>
  );
}

/** Con ella arrancan los casos, los expedientes y los cálculos nuevos. Cada caso puede tener otra. */
function MiProvincia({ userId }: { userId: string }) {
  const leida = useMiJurisdiccion();
  const [elegida, setElegida] = useState<Jurisdiccion | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cambiar(j: Jurisdiccion) {
    setElegida(j);
    setError(null);
    try {
      await guardarMiJurisdiccion(userId, j);
      anotarMiJurisdiccion(userId, j);
    } catch (e) {
      setElegida(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Seccion titulo="Dónde trabajás">
      <TextoSuave chico>Con esta provincia arrancan tus casos, expedientes y cálculos de plazos nuevos. En cada caso podés elegir otra.</TextoSuave>
      <SelectorJurisdiccion etiqueta="Provincia" valor={elegida ?? leida} onCambio={cambiar} />
      {error ? <Aviso texto={error} /> : null}
    </Seccion>
  );
}

const CAMPOS_PROPIOS: { clave: keyof MisDatos; etiqueta: string }[] = [
  { clave: 'nombre', etiqueta: 'Nombre y apellido' },
  { clave: 'matricula', etiqueta: 'Matrícula' },
  { clave: 'domicilio_constituido', etiqueta: 'Domicilio constituido' },
  { clave: 'domicilio_electronico', etiqueta: 'Domicilio electrónico' },
];

/** Se cargan una vez y se completan solos en cada escrito. */
function DatosParaEscritos({ userId }: { userId: string }) {
  const [datos, setDatos] = useState<MisDatos | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; tono: 'urgente' | 'primario' } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    misDatos(userId)
      .then(setDatos)
      .catch((e) => setMensaje({ texto: e instanceof Error ? e.message : String(e), tono: 'urgente' }));
  }, [userId]);

  return (
    <Seccion titulo="Tus datos para los escritos">
      <TextoSuave chico>Cargalos una vez: se completan solos en cada escrito. No se mandan a la IA.</TextoSuave>
      {datos
        ? CAMPOS_PROPIOS.map((c) => (
            <Campo
              key={c.clave}
              etiqueta={c.etiqueta}
              value={datos[c.clave] ?? ''}
              onChangeText={(t) => {
                setMensaje(null);
                setDatos({ ...datos, [c.clave]: t });
              }}
            />
          ))
        : null}
      {mensaje ? <Aviso texto={mensaje.texto} tono={mensaje.tono} /> : null}
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Guardar mis datos"
          chico
          cargando={guardando}
          deshabilitado={!datos}
          onPress={async () => {
            if (!datos) return;
            setGuardando(true);
            try {
              const t = (x: string | null) => x?.trim() || null;
              await guardarMisDatos(userId, {
                nombre: t(datos.nombre),
                matricula: t(datos.matricula),
                domicilio_constituido: t(datos.domicilio_constituido),
                domicilio_electronico: t(datos.domicilio_electronico),
              });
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
