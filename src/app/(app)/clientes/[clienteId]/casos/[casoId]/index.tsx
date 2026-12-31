import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Actuaciones } from '@/components/caso/Actuaciones';
import { Analisis } from '@/components/caso/Analisis';
import { Documentos } from '@/components/caso/Documentos';
import { Resumen } from '@/components/caso/Resumen';
import { TareasYPlazos } from '@/components/caso/TareasYPlazos';
import type { DatosFicha } from '@/components/caso/tipos';
import { Pestanas } from '@/components/Pestanas';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, TextoSuave, useEscritorio } from '@/components/ui';
import { leerVista, VISTAS_CASO, type VistaCaso } from '@/lib/caso';
import { caducidades, cronometroEnMarcha, detalleCaso, fuentesDeCaso, obtenerCaso } from '@/lib/datos';
import { juntarRepetidos } from '@/lib/ficha-expediente';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { NOMBRE_RESULTADO } from '@/lib/tipos';
import { useAgendarPlazos } from '@/lib/useAgendarPlazos';
import { useCarga } from '@/lib/useCarga';

export default function FichaCaso() {
  const { clienteId, casoId, vista: pedida } = useLocalSearchParams<{ clienteId: string; casoId: string; vista?: string }>();
  const vista = leerVista(pedida);
  const escritorio = useEscritorio();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [caso, detalle, cronometro, fuentes, deCaducidad] = await Promise.all([
      obtenerCaso(casoId),
      detalleCaso(casoId),
      cronometroEnMarcha(),
      fuentesDeCaso(casoId),
      caducidades(casoId),
    ]);
    return { caso, ...detalle, cronometro, fuentes, caducidades: deCaducidad };
  }, casoId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  useAgendarPlazos(datos?.problema ? [datos.problema] : [], () => datos?.vencimientos ?? [], recargar, setErrorAccion);

  async function accion(f: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await f();
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  // La pestaña va en la dirección: al volver de otra pantalla se sigue donde estaba.
  function irA(v: VistaCaso) {
    setErrorAccion(null);
    router.setParams({ vista: v });
  }

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.caso) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El caso no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const caso = datos.caso;
  // Un plazo que anotaron la cédula y el análisis se ve una sola vez.
  const vencimientos = juntarRepetidos(datos.vencimientos);
  const ficha: DatosFicha = { ...datos, caso, vencimientos };
  const problema = datos.problema;
  const hoy = hoyISO();
  const proximo = vencimientos.find((v) => !v.cumplido);
  const pendientes = vencimientos.filter((v) => !v.cumplido).length + datos.tareas.filter((t) => !t.hecha).length;

  const contenido: Record<VistaCaso, React.ReactNode> = {
    resumen: <Resumen datos={ficha} accion={accion} recargar={recargar} irA={irA} onError={setErrorAccion} />,
    analisis: <Analisis datos={ficha} recargar={recargar} onError={setErrorAccion} />,
    actuaciones: <Actuaciones datos={ficha} accion={accion} recargar={recargar} onError={setErrorAccion} />,
    documentos: <Documentos datos={ficha} accion={accion} irA={irA} onError={setErrorAccion} />,
    plazos: <TareasYPlazos datos={ficha} accion={accion} />,
  };

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={caso.titulo}
      vista={vista}
      pestanas={
        <Pestanas
          items={VISTAS_CASO.map((v) => (v.id === 'plazos' ? { ...v, cuenta: pendientes } : v))}
          valor={vista}
          onCambio={irA}
        />
      }
      sobre={
        caso.clientes ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.navigate({ pathname: '/clientes/[clienteId]', params: { clienteId: caso.cliente_id } })}>
            <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>{caso.clientes.nombre}</Text>
          </Pressable>
        ) : null
      }
      detalle={
        <View style={{ gap: 6 }}>
          <TextoSuave>
            {[caso.materia, caso.contraparte && `Frente a ${caso.contraparte}`, `Desde ${formatoCorto(caso.fecha_inicio)}`]
              .filter(Boolean)
              .join(' · ')}
          </TextoSuave>
          {(proximo && proximo.fecha <= hoy) || caso.resultado ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {proximo && proximo.fecha <= hoy ? (
                <Etiqueta texto={proximo.fecha < hoy ? 'Plazo vencido' : 'Plazo vence hoy'} tono="urgente" />
              ) : null}
              {caso.resultado ? <Etiqueta texto={NOMBRE_RESULTADO[caso.resultado]} tono="ok" /> : null}
            </View>
          ) : null}
          {caso.resultado_detalle ? <TextoSuave>{caso.resultado_detalle}</TextoSuave> : null}
        </View>
      }
      acciones={
        <>
          <Boton
            titulo="Editar datos"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/editar', params: { clienteId, casoId } })}
          />
          {/* En el celular las pestañas quedan a un toque: no hace falta repetirlas arriba. */}
          {escritorio ? (
            <>
              <Boton titulo="Agregar actuación" variante="secundario" chico onPress={() => irA('actuaciones')} />
              <Boton titulo="Agregar documento" variante="secundario" chico onPress={() => irA('documentos')} />
            </>
          ) : null}
          <Boton
            titulo={problema ? 'Seguir el caso' : 'Empezar el análisis'}
            chico
            onPress={() =>
              problema
                ? router.push({
                    pathname: '/clientes/[clienteId]/consultas/[consultaId]',
                    params: { clienteId, consultaId: problema.consulta_id, problemaId: problema.id },
                  })
                : router.push({ pathname: '/clientes/analizar', params: { clienteId, casoId } })
            }
          />
        </>
      }>
      <Stack.Screen options={{ title: 'Caso' }} />

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      {/* Las cinco quedan armadas: un formulario a medio escribir no se pierde al mirar otra pestaña. */}
      {VISTAS_CASO.map((v) => (
        <View key={v.id} style={{ display: v.id === vista ? 'flex' : 'none', gap: 12 }}>
          {contenido[v.id]}
        </View>
      ))}
    </Pantalla>
  );
}
