import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';

import { BotonSuave, Desplegable, Item, Seccion } from '@/components/secciones';
import { ChipVoz } from '@/components/SelectorVoces';
import { color } from '@/components/tema';
import { Aviso, BotonBorrar, Cargando, Etiqueta, Pantalla, TextoSuave, estilos } from '@/components/ui';
import {
  actualizarFuente,
  borrarFuente,
  desvincularFuente,
  obtenerFuente,
  vincularFuente,
} from '@/lib/datos';
import { enlaceDelPdf } from '@/lib/faltantes';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_TIPO_FUENTE } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { ElegirCaso } from '@/components/ElegirCaso';

export default function FichaFuente() {
  const { fuenteId } = useLocalSearchParams<{ fuenteId: string }>();
  const { datos: f, error, cargando, recargar } = useCarga(() => obtenerFuente(fuenteId), fuenteId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  async function accion(fn: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await fn();
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  if (cargando && !f) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !f) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'La fuente no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const datosFicha: [string, string | null][] = [
    [f.tipo === 'doctrina' ? 'Autor' : 'Tribunal u organismo', f.organismo],
    ['Jurisdicción', f.jurisdiccion],
    ['Número o identificador', f.identificador],
    ['Fecha', f.fecha ? formatoCorto(f.fecha) : null],
  ];

  return (
    <Pantalla arriba={false}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_TIPO_FUENTE[f.tipo]} />
          {f.verificada ? <Etiqueta texto="Cotejada" tono="ok" /> : <Etiqueta texto="Sin cotejar" />}
        </View>
        <Text selectable style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', color: color.texto }}>
          {f.titulo}
        </Text>
        {f.url ? (
          <>
            <TextoSuave chico>{f.url}</TextoSuave>
            <BotonSuave texto="Abrir la fuente" onPress={() => Linking.openURL(f.url!).catch(() => setErrorAccion('No se pudo abrir el enlace.'))} />
          </>
        ) : null}
        {f.archivo ? (
          <BotonSuave
            texto="Abrir el PDF que subiste"
            onPress={async () => {
              setErrorAccion(null);
              try {
                await Linking.openURL(await enlaceDelPdf(f.archivo!));
              } catch (e) {
                setErrorAccion(e instanceof Error ? e.message : String(e));
              }
            }}
          />
        ) : null}
      </View>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Seccion titulo="Cotejo">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Switch
            value={f.verificada}
            onValueChange={(v) => accion(() => actualizarFuente(f.id, { verificada: v }))}
            trackColor={{ true: color.ok, false: color.bordeFuerte }}
            accessibilityLabel="Cotejada en la fuente oficial"
          />
          <Text style={{ flex: 1, fontSize: 15, color: color.texto }}>
            {f.verificada ? 'La cotejaste con la fuente oficial' : 'Todavía no la cotejaste'}
          </Text>
        </View>
        <TextoSuave chico>
          Abrí el documento, leé el texto y confirmá que la cita y el sumario son correctos antes de usarla en un escrito.
        </TextoSuave>
      </Seccion>

      <Seccion titulo="Datos">
        {datosFicha.some(([, v]) => v) ? (
          datosFicha
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View key={k} style={{ gap: 2 }}>
                <TextoSuave chico>{k}</TextoSuave>
                <Text selectable style={{ fontSize: 15, color: color.texto }}>
                  {v}
                </Text>
              </View>
            ))
        ) : (
          <TextoSuave>Sin datos cargados. Podés completarlos desde «Editar».</TextoSuave>
        )}
        {f.voces.length > 0 ? (
          <View style={{ gap: 6 }}>
            <TextoSuave chico>Voces</TextoSuave>
            <View style={estilos.fila}>
              {f.voces.map((v) => (
                <ChipVoz key={v} voz={v} />
              ))}
            </View>
          </View>
        ) : null}
      </Seccion>

      {f.sumario ? (
        <Seccion titulo="Sumario">
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {f.sumario}
          </Text>
        </Seccion>
      ) : null}

      {f.texto ? (
        <Seccion titulo="Texto o pasaje">
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {f.texto}
          </Text>
        </Seccion>
      ) : null}

      <Seccion titulo="Casos donde la usás">
        {f.caso_fuentes.length === 0 ? <TextoSuave>Todavía no la vinculaste a ningún caso.</TextoSuave> : null}
        {f.caso_fuentes.map((cf) => (
          <Item key={cf.id}>
            {cf.casos ? (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  router.navigate({
                    pathname: '/clientes/[clienteId]/casos/[casoId]',
                    params: { clienteId: cf.casos!.cliente_id, casoId: cf.casos!.id, vista: 'analisis' },
                  })
                }>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{cf.casos.titulo}</Text>
                {cf.casos.clientes ? <TextoSuave chico>{cf.casos.clientes.nombre}</TextoSuave> : null}
              </Pressable>
            ) : null}
            {cf.nota ? <Text style={{ fontSize: 14, color: color.texto }}>{cf.nota}</Text> : null}
            <BotonBorrar titulo="Quitar del caso" onConfirmar={() => accion(() => desvincularFuente(cf.id))} />
          </Item>
        ))}
        <Desplegable titulo="Vincular a un caso">
          {(cerrar) => (
            <ElegirCaso
              yaVinculados={f.caso_fuentes.map((cf) => cf.casos?.id).filter((x): x is string => !!x)}
              onVincular={async (casoId, nota) => {
                await vincularFuente(f.id, casoId, nota);
                await recargar();
                cerrar();
              }}
              onCancelar={cerrar}
            />
          )}
        </Desplegable>
      </Seccion>

      <View style={[estilos.fila, { marginTop: 8 }]}>
        <BotonSuave
          texto="Editar"
          onPress={() => router.push({ pathname: '/biblioteca/mias/[fuenteId]/editar', params: { fuenteId: f.id } })}
        />
        {f.archivo ? <TextoSuave chico>Si la borrás, se borra también el PDF y deja de citarse en los casos.</TextoSuave> : null}
        <BotonBorrar
          titulo="Borrar de la biblioteca"
          onConfirmar={async () => {
            try {
              await borrarFuente(f.id, f.archivo);
              router.back();
            } catch (e) {
              setErrorAccion(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    </Pantalla>
  );
}
