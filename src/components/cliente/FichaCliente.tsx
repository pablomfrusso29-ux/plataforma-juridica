// Ficha del cliente: sus casos por lo próximo que hay que hacer, lo último que
// pasó, cómo contactarlo, sus consultas y los honorarios.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { CifrasDelMes, Cronometro } from '@/components/Honorarios';
import { Enlace, Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Etiqueta, Fila, Lista, Pantalla, TextoSuave } from '@/components/ui';
import { cuidadosDelCliente } from '@/lib/avisosCliente';
import { casosPorUrgencia, sucesosDelCaso, type CasoConProximo, type CasoDeLista, type ConsultaDeLista } from '@/lib/clientes';
import { borrarCliente, clienteConPendientes, honorariosDeCliente, paraContactar } from '@/lib/datos';
import { nombreDeEtapa } from '@/lib/etapas';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { numeroDeWhatsApp } from '@/lib/mensajeCliente';
import { mesDe, nombreMes, resumenDelMes } from '@/lib/honorarios';
import { NOMBRE_RESULTADO, NOMBRE_TIPO_CLIENTE, type Cliente } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { CajaFecha } from './CajaFecha';
import { CuidadoAlContactar } from './CuidadoAlContactar';

export function FichaCliente({ clienteId, alBorrar }: { clienteId: string; alBorrar: () => void }) {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [cliente, honorarios] = await Promise.all([clienteConPendientes(clienteId), honorariosDeCliente(clienteId)]);
    return { cliente, honorarios };
  }, clienteId);
  const contacto = useCarga(async () => ({ clienteId, ...(await paraContactar(clienteId)) }), clienteId);
  /** El enlace que tocó y no se abrió, y de qué cliente era. */
  const [frenado, setFrenado] = useState<{ clienteId: string; url: string } | null>(null);
  const [verCerrados, setVerCerrados] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.cliente) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El cliente no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const c = datos.cliente;
  const params = { clienteId };
  const abiertos = casosPorUrgencia(c.casos, hoyISO());
  const cerrados = c.casos.filter((k) => k.etapa === 'cerrado');
  const sucesos = c.casos
    .flatMap(sucesosDelCaso)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 5);
  const mes = mesDe(hoyISO());
  const resumen = resumenDelMes({ mes, ...datos.honorarios });
  const telefono = c.telefono?.replace(/[^\d+]/g, '') ?? '';

  // Mientras no se sepa si es seguro, no se abre: el panel dice qué falta.
  const cuidados = contacto.datos?.clienteId === clienteId && !contacto.error ? cuidadosDelCliente(contacto.datos.casos, contacto.datos.sinCaso) : null;
  const libre = !!cuidados && !cuidados.porAcordar.length && !cuidados.acordados.length && !cuidados.consulta;
  const contactar = (url: string) => (libre ? Linking.openURL(url) : setFrenado({ clienteId, url }));

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={c.nombre}
      detalle={
        <TextoSuave>
          {[NOMBRE_TIPO_CLIENTE[c.tipo], cuantosCasos(abiertos.length), c.documento].filter(Boolean).join(' · ')}
        </TextoSuave>
      }
      acciones={
        <>
          {telefono ? (
            <Boton
              titulo="WhatsApp"
              variante="secundario"
              chico
              onPress={() => contactar(`https://wa.me/${numeroDeWhatsApp(c.telefono) ?? telefono.replace('+', '')}`)}
            />
          ) : null}
          {telefono ? (
            <Boton titulo="Llamar" variante="secundario" chico onPress={() => contactar(`tel:${telefono}`)} />
          ) : null}
          <Boton
            titulo="Nuevo caso"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/nuevo', params })}
          />
          <Boton titulo="Analizar un caso" chico onPress={() => router.push({ pathname: '/clientes/analizar', params })} />
        </>
      }>
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {frenado?.clienteId === clienteId ? (
        <CuidadoAlContactar
          key={frenado.url}
          url={frenado.url}
          cuidados={cuidados}
          error={contacto.error}
          recargar={contacto.recargar}
          onCerrar={() => setFrenado(null)}
        />
      ) : null}

      <Lista titulo="Sus casos, por lo próximo que hay que hacer">
        {abiertos.length === 0 ? (
          <Fila>
            <TextoSuave>No hay casos abiertos. Se abren desde una consulta, o a mano con «Nuevo caso».</TextoSuave>
          </Fila>
        ) : null}
        {abiertos.map((x) => (
          <FilaCaso key={x.caso.id} x={x} clienteId={clienteId} />
        ))}
        {verCerrados ? cerrados.map((k) => <FilaCerrado key={k.id} k={k} clienteId={clienteId} />) : null}
        {cerrados.length > 0 ? (
          <Fila>
            <Enlace
              texto={verCerrados ? 'Ocultar los cerrados' : `Ver ${cerrados.length === 1 ? 'el caso cerrado' : `los ${cerrados.length} casos cerrados`}`}
              onPress={() => setVerCerrados(!verCerrados)}
            />
          </Fila>
        ) : null}
      </Lista>

      <Par>
        <Seccion titulo="Consultas">
          {c.consultas.length === 0 ? (
            <TextoSuave>
              Subí el audio de WhatsApp o la entrevista: la consulta te propone los problemas jurídicos y el camino para cada uno.
            </TextoSuave>
          ) : null}
          {c.consultas.map((q) => (
            <FilaConsulta key={q.id} q={q} clienteId={clienteId} />
          ))}
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="Nueva consulta"
              variante="secundario"
              chico
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/nueva', params })}
            />
          </View>
        </Seccion>
        <Contacto c={c} />
      </Par>

      <Par>
        <Seccion titulo="Últimos movimientos">
          {sucesos.length === 0 ? <TextoSuave>Todavía no hay movimientos.</TextoSuave> : null}
          {sucesos.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <Text style={{ width: 90, fontSize: 14, lineHeight: 21, color: color.textoSuave, fontVariant: ['tabular-nums'] }}>
                {formatoCorto(s.fecha)}
              </Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{s.titulo}</Text>
                <TextoSuave>{s.caso}</TextoSuave>
              </View>
            </View>
          ))}
        </Seccion>
        <Seccion titulo={`Honorarios y tiempo · ${nombreMes(mes)}`}>
          <CifrasDelMes r={resumen} />
          {datos.honorarios.acuerdos.length === 0 ? (
            <TextoSuave chico>Todavía no cargaste cómo le cobrás a este cliente.</TextoSuave>
          ) : null}
          <Cronometro clienteId={clienteId} enMarcha={resumen.cronometro} onCambio={recargar} />
          <Enlace texto="Ver honorarios y tiempo" onPress={() => router.push({ pathname: '/clientes/[clienteId]/honorarios', params })} />
        </Seccion>
      </Par>

      <View style={{ marginTop: 16, gap: 6 }}>
        <TextoSuave chico>
          Borrar el cliente elimina todas sus consultas, casos, expedientes, audios, archivos, honorarios y cobros.
        </TextoSuave>
        <BotonBorrar
          titulo="Borrar cliente"
          onConfirmar={async () => {
            try {
              await borrarCliente(clienteId);
              alBorrar();
            } catch (e) {
              setErrorAccion(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    </Pantalla>
  );
}

/** Dos paneles a la par si entran; si no, uno debajo del otro. */
function Par({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: 320, minWidth: 0 }}>{children[0]}</View>
      <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: 280, minWidth: 0 }}>{children[1]}</View>
    </View>
  );
}

function FilaCaso({ x, clienteId }: { x: CasoConProximo; clienteId: string }) {
  const { caso, proximo, ultimo } = x;
  const abrir = (vista?: 'analisis') =>
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: caso.id, ...(vista && { vista }) } });
  return (
    <Fila>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <CajaFecha p={proximo} />
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 230, minWidth: 0, gap: 1 }}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: proximo.urgente ? color.urgente : color.neutroTexto }}>
              {proximo.cuando}
            </Text>
            <Text style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>{proximo.titulo}</Text>
            <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
              {caso.titulo} <Text style={{ color: color.textoSuave }}>({nombreDeEtapa(caso)})</Text>
            </Text>
            <TextoSuave>
              Último movimiento: {ultimo.titulo}, {formatoCorto(ultimo.fecha)}
            </TextoSuave>
            {proximo.norma ? <TextoSuave>{proximo.norma}</TextoSuave> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Boton titulo="Ver análisis" variante="texto" chico onPress={() => abrir('analisis')} />
            <Boton titulo="Abrir caso" variante="secundario" chico onPress={() => abrir()} />
          </View>
        </View>
      </View>
    </Fila>
  );
}

function FilaCerrado({ k, clienteId }: { k: CasoDeLista; clienteId: string }) {
  return (
    <Fila onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: k.id } })}>
      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.primario }}>{k.titulo}</Text>
      <TextoSuave>
        {[k.fecha_cierre ? `Cerrado el ${formatoCorto(k.fecha_cierre)}` : 'Cerrado', k.resultado && NOMBRE_RESULTADO[k.resultado]]
          .filter(Boolean)
          .join(' · ')}
      </TextoSuave>
    </Fila>
  );
}

function FilaConsulta({ q, clienteId }: { q: ConsultaDeLista; clienteId: string }) {
  const propuestos = q.problemas.filter((p) => p.estado === 'propuesto').length;
  const aceptados = q.problemas.filter((p) => p.estado === 'aceptado').length;
  return (
    <Item>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId: q.id } })
        }
        style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{q.titulo}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <TextoSuave chico>{formatoCorto(q.fecha)}</TextoSuave>
          {q.analisis_estado === 'generando' ? <Etiqueta texto="Analizando…" tono="primario" /> : null}
          {!q.analisis_estado ? <Etiqueta texto="Sin analizar" /> : null}
          {propuestos > 0 ? (
            <Etiqueta texto={`${propuestos} ${propuestos === 1 ? 'problema por decidir' : 'problemas por decidir'}`} tono="urgente" />
          ) : null}
          {aceptados > 0 ? <Etiqueta texto={`${aceptados} ${aceptados === 1 ? 'caso abierto' : 'casos abiertos'}`} tono="ok" /> : null}
        </View>
      </Pressable>
    </Item>
  );
}

function Contacto({ c }: { c: Cliente }) {
  const { email } = c;
  return (
    <Seccion titulo="Contacto">
      <Dato nombre="Con quién hablar" valor={c.contacto} />
      <Dato nombre="Teléfono" valor={c.telefono} />
      <Dato nombre="Correo" valor={email} />
      <Dato nombre="Domicilio" valor={c.domicilio} />
      <Dato nombre="Observaciones" valor={c.observaciones} />
      {!c.contacto && !c.telefono && !email && !c.domicilio && !c.observaciones ? (
        <TextoSuave>Todavía no cargaste sus datos de contacto.</TextoSuave>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
        {email ? <Enlace texto="Escribirle un correo" onPress={() => Linking.openURL(`mailto:${email}`)} /> : null}
        <Enlace
          texto="Editar datos"
          onPress={() => router.push({ pathname: '/clientes/[clienteId]/editar', params: { clienteId: c.id } })}
        />
      </View>
    </Seccion>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <View>
      <TextoSuave>{nombre}</TextoSuave>
      <Text selectable style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
        {valor}
      </Text>
    </View>
  );
}

function cuantosCasos(n: number) {
  if (n === 0) return 'Sin casos abiertos';
  return n === 1 ? '1 caso abierto' : `${n} casos abiertos`;
}
