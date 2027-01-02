// Lo primero que se ve del tablero: qué hay para hacer y si anda todo.
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { TarjetaNumero } from '@/components/TarjetaNumero';
import { color } from '@/components/tema';
import { Boton, Columnas, estilos, Subtitulo, TextoSuave } from '@/components/ui';
import { estadoDelRespaldo, type RespaldoHecho } from '@/lib/administracion';
import { dolares, totalDe } from '@/lib/costoIA';
import { aCuantos, esUrgente, ordenar, tituloDe, type Falla } from '@/lib/fallasTextos';
import { hoyISO } from '@/lib/fechas';
import { feriasUrgentes } from '@/lib/feriasQueFaltan';
import type { Resumen, Servicio } from '@/lib/tableroAdmin';

import { Panel, Pendiente } from './piezas';

export type Vista = 'hoy' | 'errores' | 'facturacion' | 'ia' | 'contenido' | 'sistema';

type Tarea = Omit<Parameters<typeof Pendiente>[0], 'primero'>;

export function Hoy({
  resumen,
  abiertas,
  novedades,
  respaldo,
  servicios,
  irA,
}: {
  resumen: Resumen;
  abiertas: Falla[];
  /** Null si no se pudieron leer. */
  novedades: number | null;
  /** undefined si no se pudo leer. */
  respaldo: RespaldoHecho | null | undefined;
  servicios: Servicio[] | null;
  irA: (v: Vista) => void;
}) {
  const tareas: Tarea[] = [];
  const caidos = servicios?.filter((s) => !s.anda) ?? [];
  if (caidos.length) {
    tareas.push({ etiqueta: 'Urgente', tono: 'urgente', titulo: caidos.length === 1 ? `No responde: ${caidos[0].nombre}` : `${caidos.length} servicios no responden`, detalle: 'Puede ser tu conexión: volvé a comprobarlo.', boton: 'Ver cuáles', onPress: () => irA('sistema') });
  }
  const urgentes = ordenar(abiertas.filter(esUrgente));
  for (const f of urgentes.slice(0, 3)) {
    tareas.push({ etiqueta: 'Urgente', tono: 'urgente', titulo: tituloDe(f), detalle: `${aCuantos(f)}.`, boton: 'Ver el error', onPress: () => irA('errores') });
  }
  const otros = abiertas.length - Math.min(urgentes.length, 3);
  if (otros > 0) {
    tareas.push({ etiqueta: 'Errores', tono: 'primario', titulo: otros === 1 ? '1 error más sin resolver' : `${otros} errores más sin resolver`, detalle: 'Podés copiar el pedido para que Claude lo arregle.', boton: 'Ver', onPress: () => irA('errores') });
  }
  for (const f of feriasUrgentes(hoyISO())) {
    tareas.push({ etiqueta: 'Calendario', tono: 'urgente', titulo: `Falta la feria de ${f.feria} de ${f.provincia}`, detalle: 'Sin la fecha, los plazos que la crucen se calculan de menos.', boton: 'Ver', onPress: () => irA('contenido') });
  }
  if (novedades) {
    tareas.push({ etiqueta: 'Biblioteca', tono: 'primario', titulo: novedades === 1 ? '1 novedad para revisar' : `${novedades.toLocaleString('es-AR')} novedades para revisar`, detalle: 'Leyes y fallos nuevos de los sitios oficiales.', boton: 'Revisar', onPress: () => router.push('/administracion/novedades') });
  }
  const estado = respaldo === undefined ? null : estadoDelRespaldo(respaldo?.terminado_at ?? null);
  if (estado?.tono === 'urgente') {
    tareas.push({ etiqueta: 'Respaldo', tono: 'primario', titulo: respaldo ? 'Conviene hacer otro respaldo' : 'Hacé el primer respaldo', detalle: respaldo ? `${estado.texto.split('.')[0]}.` : 'Todavía no hay ninguna copia de la app en un disco tuyo.', boton: 'Hacer respaldo', onPress: () => router.push('/administracion/respaldo') });
  }

  const mes = hoyISO().slice(0, 7);
  return (
    <>
      <Columnas
        proporcion={1.6}
        izquierda={
          <View style={estilos.lista}>
            <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 2 }}>
              <Subtitulo>Para hacer hoy</Subtitulo>
              <TextoSuave>{tareas.length ? 'Primero, lo que le puede costar un plazo a un abogado.' : 'No hay nada pendiente.'}</TextoSuave>
            </View>
            {tareas.map((t, i) => (
              <Pendiente key={`${i}${t.titulo}`} {...t} primero={i === 0} />
            ))}
          </View>
        }
        derecha={
          <Panel titulo="¿Anda todo?">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {servicios ? <Icono nombre={caidos.length ? 'alerta' : 'bien'} tam={22} tinta={caidos.length ? color.urgenteFuerte : color.okFuerte} /> : null}
              <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>
                {!servicios ? 'Comprobando…' : caidos.length ? `No responde${caidos.length > 1 ? 'n' : ''}: ${caidos.map((s) => s.nombre).join(', ')}` : `Sí, responden los ${servicios.length} servicios`}
              </Text>
            </View>
            <TextoSuave>{resumen.fallas.hoy === 0 ? 'Sin errores nuevos en las últimas 24 horas.' : `${resumen.fallas.hoy.toLocaleString('es-AR')} ${resumen.fallas.hoy === 1 ? 'error' : 'errores'} en las últimas 24 horas.`}</TextoSuave>
            <View style={estilos.fila}>
              <Boton titulo="Ver el detalle" chico variante="secundario" onPress={() => irA('sistema')} />
            </View>
          </Panel>
        }
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <TarjetaNumero base="40%" icono="clientes" rotulo="Cuentas" valor={resumen.cuentas.total.toLocaleString('es-AR')} detalle={`${resumen.cuentas.activas.toLocaleString('es-AR')} entraron en los últimos 30 días`} onPress={() => irA('facturacion')} />
        <TarjetaNumero base="40%" icono="ia" rotulo="IA, este mes" valor={dolares(totalDe(resumen.uso.filter((u) => u.mes === mes)))} detalle="Ver en qué se fue" onPress={() => irA('ia')} />
      </View>
    </>
  );
}
