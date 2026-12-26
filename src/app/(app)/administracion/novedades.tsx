import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Fila, Lista, Pantalla, Subtitulo, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { useVePanel } from '@/lib/administracion';
import { diasEntre, fechaDeInstante, formatoCorto, hoyISO } from '@/lib/fechas';
import { anotarRevisionAMano, cargarNovedades, resolverNovedades, revisarFuente } from '@/lib/novedades';
import { A_MANO, accionDe, agrupar, fraseEstado, FUENTES, haceCuanto, ultimaBusqueda, type Novedad } from '@/lib/novedadesTextos';
import { useCarga } from '@/lib/useCarga';

const POR_GRUPO = 10;

type Paso = { estado: 'espera' | 'buscando' | 'listo' | 'error'; texto?: string };

const hace = (instante: string) => haceCuanto(diasEntre(fechaDeInstante(instante), hoyISO()));
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Leyes y fallos nuevos de los sitios oficiales: se buscan con un botón y el editor decide qué se agrega. */
export default function Novedades() {
  const puede = useVePanel();
  const { datos, error, cargando, recargar } = useCarga(cargarNovedades);
  const [pasos, setPasos] = useState<Record<string, Paso> | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [abiertos, setAbiertos] = useState<Record<string, number>>({});
  const [verResueltas, setVerResueltas] = useState(false);
  const [errorGrupo, setErrorGrupo] = useState<string | null>(null);

  if (!puede) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto="Esta pantalla es solo para quienes administran la app." />
      </Pantalla>
    );
  }

  async function buscar() {
    setBuscando(true);
    const p: Record<string, Paso> = Object.fromEntries(FUENTES.map((f) => [f.fuente, { estado: 'espera' as const }]));
    const poner = (fuente: string, paso: Paso) => {
      p[fuente] = paso;
      setPasos({ ...p });
    };
    // De a una: si un sitio no responde, se sigue con los demás.
    for (const { fuente } of FUENTES) {
      poner(fuente, { estado: 'buscando' });
      try {
        const n = await revisarFuente(fuente);
        poner(fuente, { estado: 'listo', texto: n === 0 ? 'Sin novedades' : n === 1 ? '1 novedad' : `${n} novedades` });
      } catch (e) {
        poner(fuente, { estado: 'error', texto: mensajeDe(e) });
      }
    }
    await recargar();
    setBuscando(false);
  }

  const ultima = datos ? ultimaBusqueda(datos.fuentes) : null;
  const grupos = agrupar(datos?.nuevas ?? []);

  return (
    <Pantalla
      arriba={false}
      titulo="Novedades"
      detalle={<TextoSuave>Leyes y fallos nuevos de los sitios oficiales. Vos decidís qué se agrega a la Biblioteca.</TextoSuave>}>
      {error ? <Aviso texto={`No se pudieron cargar las novedades: ${error}`} /> : null}

      <Tarjeta>
        {datos ? (
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600', color: color.texto }}>
            {fraseEstado(datos.totalNuevas, ultima ? diasEntre(fechaDeInstante(ultima), hoyISO()) : null)}
          </Text>
        ) : null}
        <Boton titulo={buscando ? 'Buscando…' : 'Buscar novedades'} deshabilitado={buscando} onPress={buscar} />
        {pasos ? (
          <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
            {FUENTES.map((f) => (
              <PasoDeBusqueda key={f.fuente} nombre={f.nombre} paso={pasos[f.fuente] ?? { estado: 'espera' }} />
            ))}
          </View>
        ) : (
          <TextoSuave chico>Tarda unos minutos. No usa inteligencia artificial ni tiene costo.</TextoSuave>
        )}
      </Tarjeta>

      {cargando && !datos ? <Cargando /> : null}
      {errorGrupo ? <Aviso texto={errorGrupo} /> : null}

      {grupos.map((g) => {
        const mostrar = abiertos[g.titulo] ?? POR_GRUPO;
        return (
          <View key={g.titulo} style={{ gap: 12 }}>
            <View style={[estilos.fila, { alignItems: 'center', justifyContent: 'space-between' }]}>
              <Subtitulo>{`${g.titulo} (${g.filas.length})`}</Subtitulo>
              {g.filas.length > 3 ? (
                <BotonBorrar
                  titulo={`Descartar las ${g.filas.length}`}
                  onConfirmar={async () => {
                    setErrorGrupo(null);
                    await resolverNovedades('descartar', g.filas.map((n) => n.id)).catch((e) => setErrorGrupo(mensajeDe(e)));
                    await recargar();
                  }}
                />
              ) : null}
            </View>
            {g.filas.slice(0, mostrar).map((n) => (
              <TarjetaNovedad key={n.id} n={n} onHecha={recargar} />
            ))}
            {g.filas.length > mostrar ? (
              <Boton
                titulo={`Mostrar más (${g.filas.length - mostrar})`}
                variante="secundario"
                onPress={() => setAbiertos({ ...abiertos, [g.titulo]: mostrar + 20 })}
              />
            ) : null}
          </View>
        );
      })}

      {datos && datos.porCargar.length > 0 ? (
        <Lista titulo={`Falta cargar o actualizar el texto (${datos.porCargar.length})`}>
          {datos.porCargar.map((n) => (
            <FilaResuelta key={n.id} n={n}>
              <Accion titulo="Ya está cargado" hacer={() => resolverNovedades('cargada', [n.id])} onHecha={recargar} />
            </FilaResuelta>
          ))}
        </Lista>
      ) : null}

      {datos ? (
        <Lista titulo="Para mirar a mano">
          {A_MANO.map((s) => {
            const revisada = datos.fuentes.find((f) => f.fuente === s.fuente)?.revisada_el;
            return (
              <Fila key={s.fuente}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{s.nombre}</Text>
                <TextoSuave chico>{`${s.porque} ${revisada ? `Lo miraste ${hace(revisada)}.` : 'Todavía no lo miraste.'}`}</TextoSuave>
                <View style={[estilos.fila, { gap: 8, paddingTop: 4 }]}>
                  <Boton titulo="Abrir el sitio" variante="secundario" chico accesible={`Abrir el sitio: ${s.nombre}`} onPress={() => abrirAparte(s.url)} />
                  <Accion titulo="Ya lo miré" discreto accesible={`Ya lo miré: ${s.nombre}`} hacer={() => anotarRevisionAMano(s.fuente)} onHecha={recargar} />
                </View>
              </Fila>
            );
          })}
        </Lista>
      ) : null}

      {datos && datos.resueltas.length > 0 ? (
        verResueltas ? (
          <Lista titulo="Últimas resueltas">
            {datos.resueltas.map((n) => (
              <FilaResuelta key={n.id} n={n}>
                {n.estado === 'descartada' ? (
                  <Accion titulo="Recuperar" hacer={() => resolverNovedades('volver', [n.id])} onHecha={recargar} />
                ) : null}
              </FilaResuelta>
            ))}
          </Lista>
        ) : (
          <Boton titulo="Ver las últimas resueltas" variante="texto" onPress={() => setVerResueltas(true)} />
        )
      ) : null}
    </Pantalla>
  );
}

function PasoDeBusqueda({ nombre, paso }: { nombre: string; paso: Paso }) {
  const signo = { espera: '○', buscando: '', listo: '✓', error: '!' }[paso.estado];
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 20, minHeight: 20, alignItems: 'center' }}>
        {paso.estado === 'buscando' ? (
          <ActivityIndicator size="small" color={color.primario} />
        ) : (
          <Text style={{ fontSize: 15, fontWeight: '700', color: { espera: color.textoAyuda, listo: color.ok, error: color.urgente }[paso.estado] }}>
            {signo}
          </Text>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, lineHeight: 20, color: color.texto }}>{nombre}</Text>
        {paso.texto ? <Text style={{ fontSize: 13, color: paso.estado === 'error' ? color.urgente : color.textoSuave }}>{paso.texto}</Text> : null}
      </View>
    </View>
  );
}

function TarjetaNovedad({ n, onHecha }: { n: Novedad; onHecha: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState<'agregar' | 'descartar' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function hacer(accion: 'agregar' | 'descartar') {
    setOcupado(accion);
    setError(null);
    try {
      await resolverNovedades(accion, [n.id]);
      await onHecha();
    } catch (e) {
      setError(mensajeDe(e));
    }
    setOcupado(null);
  }

  return (
    <Tarjeta>
      {n.fecha ? <TextoSuave chico>{`${n.clase === 'fallo' ? 'Fallo del' : 'Publicada el'} ${formatoCorto(n.fecha)}`}</TextoSuave> : null}
      <Text selectable style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{n.titulo}</Text>
      {n.detalle ? <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{n.detalle}</Text> : null}
      {error ? <Aviso texto={error} /> : null}
      <View style={[estilos.fila, { gap: 8 }]}>
        <Boton titulo={accionDe(n.clase)} accesible={`${accionDe(n.clase)}: ${n.titulo}`} chico cargando={ocupado === 'agregar'} deshabilitado={!!ocupado} onPress={() => hacer('agregar')} />
        <Boton titulo="Ver original" accesible={`Ver original: ${n.titulo}`} variante="secundario" chico onPress={() => abrirAparte(n.url)} />
        <Boton titulo="No me interesa" accesible={`No me interesa: ${n.titulo}`} variante="texto" chico cargando={ocupado === 'descartar'} deshabilitado={!!ocupado} onPress={() => hacer('descartar')} />
      </View>
    </Tarjeta>
  );
}

function FilaResuelta({ n, children }: { n: Novedad; children: ReactNode }) {
  return (
    <Fila>
      <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{n.titulo}</Text>
      <TextoSuave chico>{n.estado === 'descartada' ? 'Descartada.' : (n.resultado ?? 'Agregada.')}</TextoSuave>
      <View style={[estilos.fila, { gap: 8, paddingTop: 4 }]}>
        {children}
        {n.norma_id ? (
          <Boton
            titulo="Ver en la Biblioteca"
            accesible={`Ver en la Biblioteca: ${n.titulo}`}
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.norma_id}` } })}
          />
        ) : (
          <Boton titulo="Ver original" accesible={`Ver original: ${n.titulo}`} variante="secundario" chico onPress={() => abrirAparte(n.url)} />
        )}
      </View>
    </Fila>
  );
}

/** Un botón que llama al servidor y muestra ahí mismo si falló. */
function Accion({ titulo, accesible, discreto, hacer, onHecha }: { titulo: string; accesible?: string; discreto?: boolean; hacer: () => Promise<void>; onHecha: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Boton
        titulo={titulo}
        accesible={accesible}
        variante={discreto ? 'texto' : 'secundario'}
        chico
        cargando={ocupado}
        onPress={async () => {
          setOcupado(true);
          setError(null);
          try {
            await hacer();
            await onHecha();
          } catch (e) {
            setError(mensajeDe(e));
          }
          setOcupado(false);
        }}
      />
      {error ? <Aviso texto={error} /> : null}
    </>
  );
}
