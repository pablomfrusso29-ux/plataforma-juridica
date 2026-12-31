import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Insignia } from '@/components/biblioteca/Insignias';
import { ChipVoz } from '@/components/SelectorVoces';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Selector, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { listarFuentes, type FuenteConCasos } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { normalizar } from '@/lib/tesauro';
import { NOMBRE_TIPO_FUENTE, opciones, type TipoFuente } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Estado = 'cotejadas' | 'sin_cotejar';

/** Las fuentes que guardó el abogado (su biblioteca personal). */
export function MisFuentes() {
  const { datos, error, cargando } = useCarga(listarFuentes);
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState<TipoFuente | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [voz, setVoz] = useState<string | null>(null);

  const q = normalizar(busqueda);
  const lista = (datos ?? []).filter(
    (f) =>
      (!tipo || f.tipo === tipo) &&
      (!estado || f.verificada === (estado === 'cotejadas')) &&
      (!voz || f.voces.includes(voz)) &&
      (!q || coincide(f, q)),
  );
  const tiposPresentes = new Set((datos ?? []).map((f) => f.tipo));
  const hayFiltro = !!(busqueda || tipo || estado || voz);

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <TextoSuave>
            Las fuentes que guardaste, cada una con su enlace a la fuente pública. Las consultas también buscan acá.
          </TextoSuave>
        </View>
        <Boton titulo="Nueva" chico onPress={() => router.push('/biblioteca/mias/nueva')} />
      </View>

      <Campo
        etiqueta="Buscar"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Cita, tribunal, voz o palabra"
        autoCorrect={false}
      />
      {datos && datos.length > 0 ? (
        <>
          <Selector
            opciones={opciones(NOMBRE_TIPO_FUENTE).filter((o) => tiposPresentes.has(o.valor))}
            valor={tipo}
            onCambio={setTipo}
            permitirVacio
          />
          <Selector<Estado>
            opciones={[
              { valor: 'cotejadas', etiqueta: 'Cotejadas' },
              { valor: 'sin_cotejar', etiqueta: 'Sin cotejar' },
            ]}
            valor={estado}
            onCambio={setEstado}
            permitirVacio
          />
        </>
      ) : null}
      {voz ? (
        <View style={estilos.fila}>
          <TextoSuave>Voz:</TextoSuave>
          <ChipVoz voz={voz} onQuitar={() => setVoz(null)} />
        </View>
      ) : null}

      {error ? <Aviso texto={`No se pudo cargar la biblioteca: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && hayFiltro ? (
        <TextoSuave chico>
          {lista.length} de {datos.length} {datos.length === 1 ? 'fuente' : 'fuentes'}
        </TextoSuave>
      ) : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {hayFiltro ? 'No hay fuentes que coincidan' : 'Tu biblioteca está vacía'}
          </Text>
          {!hayFiltro ? (
            <TextoSuave>
              Guardá acá las fuentes que encuentres al analizar una consulta («Guardar en la biblioteca»), o cargalas a mano
              con «Nueva». Cada una necesita su enlace a la fuente pública.
            </TextoSuave>
          ) : null}
        </Tarjeta>
      ) : null}

      {lista.length > 0 ? (
        <View style={{ gap: 10 }}>
          {lista.map((f) => (
            <Tarjeta key={f.id} onPress={() => router.push({ pathname: '/biblioteca/mias/[fuenteId]', params: { fuenteId: f.id } })}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                <Insignia texto={NOMBRE_TIPO_FUENTE[f.tipo]} tono="tipo" />
                {f.verificada ? <Insignia texto="Cotejada" tono="ok" icono="hecho" /> : <Insignia texto="Sin cotejar" tono="aviso" icono="alerta" />}
                {f.caso_fuentes.length > 0 ? (
                  <View style={{ marginLeft: 'auto' }}>
                    <Insignia texto={`Agregada a ${f.caso_fuentes.length} ${f.caso_fuentes.length === 1 ? 'caso' : 'casos'}`} tono="uso" />
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: color.texto }}>{f.titulo}</Text>
              {f.organismo || f.fecha ? (
                <TextoSuave chico>{[f.organismo, f.fecha && formatoCorto(f.fecha)].filter(Boolean).join(' · ')}</TextoSuave>
              ) : null}
              {f.sumario ? (
                <Text numberOfLines={2} style={{ fontSize: 14, color: color.texto }}>
                  {f.sumario}
                </Text>
              ) : null}
              {f.voces.length > 0 ? (
                <View style={[estilos.fila, { marginTop: 4 }]}>
                  {f.voces.map((v) => (
                    <ChipVoz key={v} voz={v} onPress={() => setVoz(v)} />
                  ))}
                </View>
              ) : null}
            </Tarjeta>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function coincide(f: FuenteConCasos, q: string) {
  const textos = [f.titulo, f.organismo, f.jurisdiccion, f.identificador, f.sumario, f.texto, ...f.voces];
  return textos.some((t) => t && normalizar(t).includes(q));
}
