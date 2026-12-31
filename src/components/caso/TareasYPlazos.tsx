// Pestaña «Tareas y plazos» del caso.
import { router } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { Desplegable, FilaVencimiento, Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, BotonBorrar, Campo, Columnas, TextoSuave } from '@/components/ui';
import { agregarTarea, borrarTarea, borrarVencimiento, marcarTarea, marcarVencimiento } from '@/lib/datos';
import { hoyISO, marcaDeEntrada } from '@/lib/fechas';
import { AVISO_COPIA } from '@/lib/ficha-expediente';

import type { Accion, DatosFicha } from './tipos';

export function TareasYPlazos({ datos, accion }: { datos: DatosFicha; accion: Accion }) {
  const casoId = datos.caso.id;
  const hoy = hoyISO();
  const proximo = datos.vencimientos.find((v) => !v.cumplido);
  const numeroExp = new Map(datos.expedientes.map((e) => [e.id, e.numero ? `Exp. ${e.numero}` : 'Expediente']));

  return (
    <Columnas
      izquierda={
        <Seccion titulo="Vencimientos" urgente={!!proximo && proximo.fecha <= hoy}>
          {datos.vencimientos.length === 0 ? (
            <TextoSuave>Sin vencimientos. También sirven para la negociación: carta documento, audiencia de mediación…</TextoSuave>
          ) : null}
          {datos.vencimientos.map((v) => (
            <FilaVencimiento
              key={v.id}
              v={v}
              detalle={[v.expediente_id && numeroExp.get(v.expediente_id), v.copias.length > 0 && AVISO_COPIA].filter(Boolean).join(' · ') || null}
              onMarcar={(c) => accion(() => marcarVencimiento(v.id, c))}
              onBorrar={() => accion(() => borrarVencimiento(v.id))}
            />
          ))}
          <Boton
            titulo="Agregar vencimiento"
            icono="sumar"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/agregar-vencimiento', params: { caso: casoId, nueva: marcaDeEntrada() } })}
          />
        </Seccion>
      }
      derecha={
        <Seccion titulo="Próximos pasos">
          {datos.tareas.length === 0 ? <TextoSuave>Sin tareas pendientes.</TextoSuave> : null}
          {datos.tareas.map((t) => (
            <Item key={t.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Switch value={t.hecha} onValueChange={(h) => accion(() => marcarTarea(t.id, h))} accessibilityLabel="Hecha" />
                <Text
                  style={{
                    flex: 1,
                    fontSize: 14,
                    color: t.hecha ? color.textoSuave : color.texto,
                    textDecorationLine: t.hecha ? 'line-through' : 'none',
                  }}>
                  {t.titulo}
                </Text>
                <BotonBorrar onConfirmar={() => accion(() => borrarTarea(t.id))} />
              </View>
            </Item>
          ))}
          <FormTarea onAgregar={(titulo) => accion(() => agregarTarea(casoId, titulo))} />
        </Seccion>
      }
    />
  );
}

function FormTarea({ onAgregar }: { onAgregar: (titulo: string) => Promise<void> }) {
  const [titulo, setTitulo] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar tarea">
      {(cerrar) => (
        <>
          <Campo etiqueta="Qué hay que hacer" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Pedir los recibos de sueldo" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              deshabilitado={!titulo.trim()}
              onPress={async () => {
                setGuardando(true);
                await onAgregar(titulo.trim());
                setGuardando(false);
                setTitulo('');
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}
