// Paso 3: el análisis. Los riesgos y lo que hay que decidir, antes del escrito;
// después, cada fundamento con su respuesta y de dónde sale.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Caja, Negrita, Parrafo, Renglon } from '@/components/recorrido/piezas';
import { Desplegable, Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Etiqueta, estilos, Selector, TextoSuave } from '@/components/ui';
import type { Cautelar } from '@/lib/cautelares';

import { decisionesTomadas, mapaCorregido, NOMBRE_CLASE, NOMBRE_REQUISITO, papelesQueFaltan, REQUISITOS, type CambiosDeCautelar, type PuntoDeCautelar } from '../../../supabase/functions/_shared/cautelar';

const conPunto = (t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`);

export function AnalisisDeCautelar({ c, onCambios }: { c: Cautelar; onCambios: (cambios: CambiosDeCautelar) => void }) {
  const original = c.mapa!;
  const m = mapaCorregido(original, c.cambios);
  const decisiones = decisionesTomadas(original, c.cambios);
  const normas = (p: PuntoDeCautelar) => p.fuentes.flatMap((f) => c.fuentes?.[Number(f.slice(1)) - 1]?.cita ?? []);
  const faltan = [...papelesQueFaltan(c.lectura!.papeles).map((x) => `${NOMBRE_CLASE[x.clase]}. ${x.para}`), ...m.puntos.filter((p) => p.falta).map((p) => `${conPunto(p.titulo)} ${p.falta}`)];
  const responder = (id: string, t: string) => onCambios({ ...c.cambios, respuestas: { ...c.cambios.respuestas, [id]: t } });
  const requisitos = REQUISITOS.filter((r) => m.puntos.some((p) => p.requisito === r));

  return (
    <>
      {m.avisos.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      <Caja titulo="Riesgos para mirar antes de firmar" detalle="Son solo para vos: no van al escrito.">
        {m.alertas.length === 0 ? <TextoSuave>No encontré ninguno. Eso no quiere decir que no haya: revisá los papeles.</TextoSuave> : null}
        {m.alertas.map((a) => (
          <Item key={a.texto}>
            <View style={{ flexDirection: 'row' }}>{a.grave ? <Etiqueta texto="Puede cambiar el resultado" tono="peligro" icono="alerta" /> : null}</View>
            <Parrafo>{a.texto}</Parrafo>
            {a.donde ? <TextoSuave>{a.donde}</TextoSuave> : null}
          </Item>
        ))}
      </Caja>

      {decisiones.length ? (
        <Caja titulo="Lo que tenés que decidir" detalle="Cambia el escrito. Si no elegís, sigue lo recomendado y te lo avisa.">
          {decisiones.map((d) => (
            <Item key={d.id}>
              <Parrafo>
                <Negrita>{d.pregunta}</Negrita> {d.por_que}
              </Parrafo>
              <Selector
                opciones={d.opciones.map((o, i) => ({ valor: String(i), etiqueta: `${o.texto}${i === d.recomendada ? ' (recomendada)' : ''}` }))}
                valor={d.eligio ? String(c.cambios.decisiones![d.id]) : null}
                onCambio={(v) => v !== null && onCambios({ ...c.cambios, decisiones: { ...c.cambios.decisiones, [d.id]: Number(v) } })}
              />
              <TextoSuave>{d.opcion.efecto}</TextoSuave>
            </Item>
          ))}
        </Caja>
      ) : null}

      {faltan.length ? (
        <Caja titulo="Qué falta para contestar mejor">
          {faltan.map((x) => (
            <Renglon key={x} tono="amarillo" texto={x} />
          ))}
        </Caja>
      ) : null}

      <Caja titulo={m.pedidos.length === 1 ? 'Qué pide' : `Qué pide: ${m.pedidos.length} medidas`}>
        {m.pedidos.map((p) => (
          <Item key={p.id}>
            <Parrafo>
              <Negrita>{conPunto(p.que)}</Negrita>
              {p.pagina ? ` Demanda, pág. ${p.pagina}.` : ''}
            </Parrafo>
            <Respuesta texto={p.respuesta} onGuardar={(t) => responder(p.id, t)} />
          </Item>
        ))}
      </Caja>

      {requisitos.map((r) => (
        <Caja key={r} titulo={NOMBRE_REQUISITO[r]}>
          {m.puntos
            .filter((p) => p.requisito === r)
            .map((p) => (
              <Item key={p.id}>
                <Text accessibilityRole="header" style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>
                  {p.titulo}
                </Text>
                <Parrafo>
                  <Negrita>Dice:</Negrita> {p.dice}
                  {p.pagina ? ` (demanda, pág. ${p.pagina})` : ''}
                </Parrafo>
                <Respuesta texto={p.respuesta} onGuardar={(t) => responder(p.id, t)} />
                {p.apoyos.map((a) => (
                  <TextoSuave key={`${a.nombre}${a.pagina}${a.cita}`}>
                    {a.nombre}
                    {a.pagina ? `, pág. ${a.pagina}` : ''}: «{a.cita}»{a.controlada ? '' : ' No la encontré igual en el papel: controlala.'}
                  </TextoSuave>
                ))}
                {!p.apoyos.length ? <TextoSuave>Sin respaldo en los papeles.</TextoSuave> : null}
                {normas(p).length ? <TextoSuave>{normas(p).join('; ')}</TextoSuave> : null}
              </Item>
            ))}
        </Caja>
      ))}

      {m.sueltos.length ? (
        <Caja titulo={m.sueltos.length === 1 ? 'Una parte del pedido quedó sin respuesta' : `${m.sueltos.length} partes del pedido quedaron sin respuesta`} detalle="Puede ser una fórmula o algo que se pasó por alto. Miralas.">
          <Desplegable titulo="Verlas">
            {() =>
              m.sueltos.map((t) => (
                <Parrafo key={t.texto}>
                  Pág. {t.pagina}: {t.texto}
                </Parrafo>
              ))
            }
          </Desplegable>
        </Caja>
      ) : null}
    </>
  );
}

function Respuesta({ texto, onGuardar }: { texto: string; onGuardar: (t: string) => void }) {
  const [nuevo, setNuevo] = useState<string | null>(null);
  if (nuevo === null) {
    return (
      <>
        <Parrafo>
          <Negrita>Se contesta:</Negrita> {texto}
        </Parrafo>
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Corregir" variante="texto" chico onPress={() => setNuevo(texto)} />
        </View>
      </>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo etiqueta="Se contesta" multiline value={nuevo} onChangeText={setNuevo} style={{ minHeight: 120 }} />
      <View style={estilos.fila}>
        <Boton
          titulo="Guardar"
          chico
          onPress={() => {
            onGuardar(nuevo.trim());
            setNuevo(null);
          }}
        />
        <Boton titulo="Cancelar" variante="texto" chico onPress={() => setNuevo(null)} />
      </View>
    </View>
  );
}
