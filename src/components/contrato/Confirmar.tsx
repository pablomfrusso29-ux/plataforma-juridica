// Lo que la app entendió de lo que mandó el cliente. El abogado lo confirma o lo
// corrige: recién ahí se gasta en la revisión.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { BotonSuave, Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, estilos, Selector, TextoSuave } from '@/components/ui';
import { enlaceDocumento } from '@/lib/datos';
import type { DocumentoConsulta, Entrevista } from '@/lib/tipos';

import type { DatosDelContrato, Lectura, Parte } from '../../../supabase/functions/_shared/contrato';

const nombreDe = (p: Parte) => (p.nombre ? `${p.rol} (${p.nombre})` : p.rol);
const OTRA = 'otra';

export function ConfirmarLoQuePide({
  clienteId,
  consultaId,
  lectura,
  previos,
  mensaje,
  documentos,
  audios,
  ocupado,
  onRevisar,
  onCaso,
  onVolver,
}: {
  clienteId: string;
  consultaId: string;
  lectura: Lectura;
  /** Lo que confirmó antes, si vuelve a cambiarlo. */
  previos: DatosDelContrato | null;
  mensaje: string | null;
  documentos: DocumentoConsulta[];
  audios: Entrevista[];
  ocupado: boolean;
  onRevisar: (d: DatosDelContrato) => void;
  onCaso: () => void;
  onVolver?: () => void;
}) {
  const leidos = documentos.filter((d) => d.estado === 'listo');
  const [pide, setPide] = useState<'contrato' | 'caso' | null>(previos || lectura.pide === 'revisar_contrato' ? 'contrato' : lectura.pide === 'no_se_sabe' ? null : 'caso');
  const [elegidos, setElegidos] = useState<string[]>(previos?.documentos ?? lectura.documentos.filter((d) => d.es_contrato).map((d) => d.id));
  const [tipo, setTipo] = useState(previos?.tipo ?? lectura.tipo);
  const [preocupa, setPreocupa] = useState(previos?.preocupa ?? lectura.preocupa);
  const partes = lectura.partes.map(nombreDe);
  const antes = previos ? partes.indexOf(previos.representa) : -1;
  const [parte, setParte] = useState<string | null>(previos ? (antes >= 0 ? String(antes) : OTRA) : partes.length === 0 ? OTRA : lectura.representa === null ? null : String(lectura.representa));
  const [otra, setOtra] = useState(previos && antes < 0 ? previos.representa : '');
  const [error, setError] = useState<string | null>(null);

  const representa = parte === OTRA ? otra.trim() : parte === null ? '' : partes[Number(parte)];
  const falta = !elegidos.length ? 'Marcá cuál es el contrato.' : !representa ? 'Elegí a quién representás.' : null;

  const abrir = (d: DocumentoConsulta) =>
    enlaceDocumento(d.storage_path)
      .then((u) => Linking.openURL(u))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));

  return (
    <>
      <Seccion titulo="Te pide">
        <Text style={{ fontSize: 16, lineHeight: 23, color: color.texto }}>{lectura.resumen}</Text>
        {lectura.avisos.map((a) => (
          <Aviso key={a} texto={a} />
        ))}
        <Selector
          etiqueta="Entonces esto es"
          opciones={[
            { valor: 'contrato', etiqueta: 'Un contrato para revisar' },
            { valor: 'caso', etiqueta: 'Un caso' },
          ]}
          valor={pide}
          onCambio={(v) => v && setPide(v)}
        />
        {pide === 'caso' && lectura.pide === 'hacer_contrato' ? <TextoSuave>Quiere que le hagas un contrato. Eso todavía no está en la app: podés seguirlo como un caso.</TextoSuave> : null}
        {pide === 'caso' && lectura.pide === 'cedula' ? <TextoSuave>Parece una cédula. Para agendar el plazo, cargala desde «Llegó una cédula», en Hoy.</TextoSuave> : null}
      </Seccion>

      <Seccion titulo="Lo que mandó">
        {mensaje ? (
          <Item>
            <TextoSuave>Su mensaje</TextoSuave>
            <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{mensaje}</Text>
          </Item>
        ) : null}
        {audios.map((a) => (
          <Audio key={a.id} a={a} />
        ))}
        {documentos.map((d) => (
          <Item key={d.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icono nombre="documento" tam={20} tinta={color.primario} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{d.nombre}</Text>
                <TextoSuave>{d.estado === 'error' ? (d.error ?? 'No se pudo leer.') : (lectura.documentos.find((x) => x.id === d.id)?.que_es ?? '')}</TextoSuave>
              </View>
              <Boton titulo="Abrir" accesible={`Abrir ${d.nombre}`} variante="suave" chico onPress={() => abrir(d)} />
            </View>
            {pide === 'contrato' && leidos.includes(d) ? (
              <Casilla
                marcada={elegidos.includes(d.id)}
                onCambio={(v) => setElegidos(v ? leidos.map((x) => x.id).filter((x) => x === d.id || elegidos.includes(x)) : elegidos.filter((x) => x !== d.id))}
                texto={leidos.length > 1 ? 'Es el contrato, o una de sus hojas' : 'Es el contrato'}
              />
            ) : null}
          </Item>
        ))}
        {error ? <Aviso texto={error} /> : null}
        <BotonSuave texto="+ Sumar otro archivo" onPress={() => router.replace({ pathname: '/clientes/[clienteId]/lo-que-mando', params: { clienteId, consultaId } })} />
      </Seccion>

      {pide === 'contrato' ? (
        <Seccion titulo="Antes de revisarlo">
          <View style={{ gap: 6 }}>
            <Selector etiqueta="Representás a" opciones={[...partes.map((p, i) => ({ valor: String(i), etiqueta: p })), { valor: OTRA, etiqueta: partes.length ? 'Otra parte' : 'Escribirlo' }]} valor={parte} onCambio={setParte} />
            {parte === String(lectura.representa) && lectura.por_que_representa ? <TextoSuave>{lectura.por_que_representa}</TextoSuave> : null}
            <TextoSuave>De esto depende qué cláusulas son un riesgo.</TextoSuave>
          </View>
          {parte === OTRA ? <Campo etiqueta="¿Qué parte es?" value={otra} onChangeText={setOtra} placeholder="Ej.: comprador, franquiciado" /> : null}
          <Campo etiqueta="Tipo de contrato" value={tipo} onChangeText={setTipo} ayuda={lectura.usual ? undefined : 'No es un contrato usual: se revisa con las reglas generales.'} />
          <Campo etiqueta="Lo que le preocupa" value={preocupa} onChangeText={setPreocupa} multiline ayuda="Si no dijo nada, dejalo vacío." />
          <Boton
            titulo="Revisar el contrato"
            cargando={ocupado}
            deshabilitado={!!falta}
            onPress={() =>
              onRevisar({
                documentos: elegidos,
                tipo: tipo.trim(),
                representa,
                otra_parte: partes.filter((p) => p !== representa).join(', '),
                preocupa: preocupa.trim(),
              })
            }
          />
          {falta ? <TextoSuave>{falta}</TextoSuave> : null}
        </Seccion>
      ) : null}
      <View style={estilos.fila}>
        {pide === 'caso' ? <Boton titulo="Seguir como un caso" cargando={ocupado} onPress={onCaso} /> : null}
        {onVolver ? <Boton titulo="Volver a la revisión" variante="secundario" onPress={onVolver} /> : null}
      </View>
    </>
  );
}

function Audio({ a }: { a: Entrevista }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Item>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icono nombre="microfono" tam={20} tinta={color.primario} />
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{a.titulo}</Text>
        {a.transcripcion ? <Boton titulo={abierto ? 'Cerrar' : 'Leerlo'} accesible={`${abierto ? 'Cerrar' : 'Leer'} ${a.titulo}`} variante="suave" chico onPress={() => setAbierto(!abierto)} /> : null}
      </View>
      {a.estado === 'error' ? <TextoSuave>{a.error_mensaje ?? 'No se pudo pasar a texto.'}</TextoSuave> : null}
      {abierto ? <Text style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{a.transcripcion}</Text> : null}
    </Item>
  );
}
