// Lo que la app consulta: normas, fallos, voces, calendario e índices.
import { router } from 'expo-router';
import { View } from 'react-native';

import { TarjetaNumero } from '@/components/TarjetaNumero';
import { Boton, Columnas, estilos, TextoSuave } from '@/components/ui';
import { diasEntre, fechaDeInstante, formatoCorto, hoyISO } from '@/lib/fechas';
import { feriasQueFaltan, feriasUrgentes } from '@/lib/feriasQueFaltan';
import { A_MANO, fraseEstado, FUENTES, haceCuanto, ultimaBusqueda, type FuenteRevisada } from '@/lib/novedadesTextos';
import type { Resumen } from '@/lib/tableroAdmin';

import { Dato, Panel } from './piezas';

const n = (x: number) => x.toLocaleString('es-AR');
const NOMBRES = Object.fromEntries([...FUENTES, ...A_MANO].map((f) => [f.fuente, f.nombre]));

export function Contenido({ resumen, novedades }: { resumen: Resumen; novedades: { nuevas: number; fuentes: FuenteRevisada[] } | null }) {
  const c = resumen.contenido;
  const ultima = novedades ? ultimaBusqueda(novedades.fuentes) : null;
  const conError = novedades?.fuentes.filter((f) => f.error) ?? [];
  const faltan = feriasQueFaltan(hoyISO());
  const urgentes = feriasUrgentes(hoyISO());
  // Una fila por feria, con las provincias en las que falta.
  const ferias = [...new Set(faltan.map((f) => f.feria))].map((feria) => ({
    feria,
    donde: faltan.filter((f) => f.feria === feria).map((f) => f.provincia),
    urgente: urgentes.some((f) => f.feria === feria),
  }));
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <TarjetaNumero base="30%" icono="biblioteca" rotulo="Normas" valor={n(c.normas)} detalle={`${n(c.articulos)} artículos`} />
        <TarjetaNumero base="30%" icono="judicial" rotulo="Fallos" valor={n(c.fallos)} />
        <TarjetaNumero base="30%" icono="guardar" rotulo="Voces sin confirmar" valor={n(c.voces_sin_confirmar)} detalle={`${n(c.voces_confirmadas)} confirmadas`} />
      </View>
      <Columnas
        izquierda={
          <Panel titulo="Novedades" bajada="Leyes y fallos nuevos de los sitios oficiales.">
            <View>
              <Dato nombre="Para revisar" valor={novedades ? fraseEstado(novedades.nuevas, ultima ? diasEntre(fechaDeInstante(ultima), hoyISO()) : null) : 'No se pudo ver'} />
              <Dato nombre="Aceptadas, con el texto sin cargar" valor={n(c.novedades_por_cargar)} />
              {conError.map((f) => (
                <Dato key={f.fuente} nombre={NOMBRES[f.fuente] ?? f.fuente} valor={`Falló la última búsqueda${f.revisada_el ? ` (${haceCuanto(diasEntre(fechaDeInstante(f.revisada_el), hoyISO()))})` : ''}`} anda={false} />
              ))}
            </View>
            <View style={estilos.fila}>
              <Boton titulo="Abrir Novedades" chico variante="secundario" onPress={() => router.push('/administracion/novedades')} />
            </View>
          </Panel>
        }
        derecha={
          <Panel titulo="Calendario e índices" bajada="De esto dependen los plazos y las cuentas.">
            <View>
              {ferias.length ? (
                ferias.map((f) => (
                  <View key={f.feria}>
                    <Dato nombre={`Feria de ${f.feria}`} valor={f.urgente ? 'Hay que cargarla' : 'Sin cargar'} anda={f.urgente ? false : undefined} />
                    <TextoSuave chico>{`Falta en ${f.donde.join(', ')}.`}</TextoSuave>
                  </View>
                ))
              ) : (
                <Dato nombre="Ferias judiciales de los próximos meses" valor="Cargadas" anda />
              )}
              <Dato
                nombre="Índices del Banco Central"
                valor={c.indices_hasta ? `Hasta el ${formatoCorto(c.indices_hasta)}` : 'Sin cargar'}
                anda={!!c.indices_hasta && diasEntre(c.indices_hasta, hoyISO()) <= 10}
              />
            </View>
            {ferias.length ? <TextoSuave chico>Las ferias se cargan cuando cada tribunal dicta su acordada. Mientras falten, la ficha del plazo lo avisa.</TextoSuave> : null}
          </Panel>
        }
      />
    </>
  );
}
