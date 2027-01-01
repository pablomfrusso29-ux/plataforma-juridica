// Si cada servicio responde, el respaldo y cuánto ocupa todo.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Boton, Columnas, estilos, TextoSuave } from '@/components/ui';
import { estadoDelRespaldo, tamano, type RespaldoHecho } from '@/lib/administracion';
import { diasEntre, fechaDeInstante, hoyISO } from '@/lib/fechas';
import { haceCuanto } from '@/lib/novedadesTextos';
import type { Resumen, Servicio } from '@/lib/tableroAdmin';

import { Dato, Panel } from './piezas';

const cuando = (instante: string | null) => (instante ? haceCuanto(diasEntre(fechaDeInstante(instante), hoyISO())) : 'nunca');

export function Sistema({
  resumen,
  respaldo,
  servicios,
  comprobar,
}: {
  resumen: Resumen;
  /** undefined si no se pudo leer. */
  respaldo: RespaldoHecho | null | undefined;
  servicios: Servicio[] | null;
  comprobar: () => void;
}) {
  const s = resumen.sistema;
  const estado = respaldo === undefined ? null : estadoDelRespaldo(respaldo?.terminado_at ?? null);
  return (
    <Columnas
      izquierda={
        <Panel titulo="Servicios" bajada="Comprueba que cada uno conteste. No gasta IA.">
          <View>
            <Dato nombre="Base de datos" valor="Responde" anda />
            {servicios?.map((x) => <Dato key={x.nombre} nombre={x.nombre} valor={x.anda ? 'Responde' : 'No responde'} anda={x.anda} />)}
          </View>
          <View style={estilos.fila}>
            <Boton titulo="Comprobar de nuevo" icono="reiterar" chico variante="secundario" cargando={!servicios} onPress={comprobar} />
          </View>
        </Panel>
      }
      derecha={
        <>
          <Panel titulo="Último uso de la IA" bajada="Que un servicio responda no asegura que la IA conteste: esto dice cuándo terminó bien un pedido.">
            <View>
              <Dato nombre="Análisis, escritos y lecturas" valor={cuando(s.ultima_ia)} />
              <Dato nombre="Transcripción de audio" valor={cuando(s.ultimo_audio)} />
            </View>
          </Panel>
          <Panel titulo="Respaldo" bajada="Una copia de toda la app en un disco tuyo, cerrada con clave.">
            <Dato nombre={estado?.texto ?? 'No se pudo ver el último respaldo'} valor={respaldo?.bytes ? tamano(respaldo.bytes) : ''} anda={estado?.tono === 'ok'} />
            <View style={estilos.fila}>
              <Boton titulo="Hacer respaldo" chico variante="secundario" onPress={() => router.push('/administracion/respaldo')} />
            </View>
          </Panel>
          <Panel titulo="Cuánto ocupa">
            <View>
              <Dato nombre="Base de datos" valor={tamano(s.base_bytes)} />
              <Dato nombre={`Archivos (${s.archivos.toLocaleString('es-AR')})`} valor={tamano(s.archivos_bytes)} />
            </View>
          </Panel>
          <Panel titulo="Seguridad">
            <Dato nombre="Verificación en dos pasos" valor={s.dos_pasos_obligatorio ? 'Obligatoria para todos' : 'Optativa'} />
            <TextoSuave chico>Este panel lo ve solo el administrador. No muestra clientes ni expedientes de los abogados.</TextoSuave>
          </Panel>
        </>
      }
    />
  );
}
