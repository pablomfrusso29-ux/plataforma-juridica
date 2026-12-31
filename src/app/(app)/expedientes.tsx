// «Expedientes»: todos los juicios en trámite, con el semáforo de caducidad por
// inactividad y el próximo paso. Primero, lo que no puede esperar.
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { BarraSuperior } from '@/components/BarraSuperior';
import { Buscador } from '@/components/Buscador';
import { FilaDeFiltros, Opcion, Opciones } from '@/components/cliente/Opciones';
import { Paginas } from '@/components/cliente/Tablas';
import { DialogoDeJuicio, type Dialogo } from '@/components/expedientes/Dialogos';
import { TarjetaJuicio } from '@/components/expedientes/TarjetaJuicio';
import type { NombreIcono } from '@/components/Icono';
import { TarjetaNumero } from '@/components/TarjetaNumero';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando, Pantalla, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { juiciosEnSeguimiento, marcarImpulso } from '@/lib/datos';
import { hoyISO, marcaDeEntrada } from '@/lib/fechas';
import { coincide, cumpleNumero, filaDe, NOMBRE_LUZ, NOMBRE_PASO, ordenar, type FilaDeSeguimiento, type Luz, type Numero } from '@/lib/seguimiento';
import type { EstadoPaso } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

const POR_PAGINA = 15;
const NUMEROS: { id: Numero; rotulo: string; detalle: string; icono: NombreIcono; tinta: string; fondo: string }[] = [
  { id: 'caducar', rotulo: 'Por caducar', detalle: '30 días o menos para impulsar', icono: 'alerta', tinta: '#DC2626', fondo: color.peligroSuave },
  { id: 'vencen', rotulo: 'Vencen en 7 días', detalle: 'O ya vencieron', icono: 'hoy', tinta: color.urgenteFuerte, fondo: color.urgenteSuave },
  { id: 'esperan', rotulo: 'Esperan respuesta', detalle: 'Del cliente, un tercero o el juzgado', icono: 'plazos', tinta: color.textoSuave, fondo: color.neutroSuave },
  { id: 'pedir', rotulo: 'Podés pedir la caducidad', detalle: 'La otra parte no impulsó', icono: 'judicial', tinta: color.primarioVivo, fondo: color.primarioSuave },
];
type Filtros = { numero: Numero | null; luz: Luz | null; paso: EstadoPaso | null };
const SIN_FILTRO: Filtros = { numero: null, luz: null, paso: null };

const importar = () => router.push({ pathname: '/importar-causas', params: { nueva: marcaDeEntrada() } });

export default function Expedientes() {
  const { width } = useWindowDimensions();
  const { datos, error, cargando, recargar } = useCarga(juiciosEnSeguimiento);
  const [escrito, setEscrito] = useState('');
  const busqueda = useDeferredValue(escrito.trim());
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTRO);
  const [pagina, setPagina] = useState(0);
  const [dialogo, setDialogo] = useState<{ id: string; cual: Dialogo } | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const hoy = hoyISO();

  const todas = useMemo(() => ordenar((datos ?? []).map((x) => filaDe(x, hoy))), [datos, hoy]);
  const { luz, paso, numero } = filtros;
  const deLuz = (f: FilaDeSeguimiento, x: Luz | null) => !x || f.s.luz === x;
  const dePaso = (f: FilaDeSeguimiento, x: EstadoPaso | null) => !x || f.juicio.paso_estado === x;
  const buscadas = todas.filter((f) => (!busqueda || coincide(f.juicio, busqueda)) && (!numero || cumpleNumero[numero](f)));
  const filas = buscadas.filter((f) => deLuz(f, luz) && dePaso(f, paso));
  // Al resolver el último de una página, la lista se acorta.
  const actual = Math.min(pagina, Math.max(0, Math.ceil(filas.length / POR_PAGINA) - 1));
  const abierta = dialogo && todas.find((f) => f.juicio.id === dialogo.id);

  function filtrar(f: Partial<Filtros>) {
    setFiltros((x) => ({ ...x, ...f }));
    setPagina(0);
  }
  async function confirmarImpulso(id: string, impulsa: boolean) {
    setErrorAccion(null);
    try {
      await marcarImpulso(id, impulsa);
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Pantalla
      doble
      barra={<BarraSuperior titulo="Expedientes" bajada="Tus juicios en trámite" />}
      acciones={
        todas.length > 0 ? (
          <>
            <Boton titulo="Pegar proveído" icono="pegar" chico onPress={() => router.push({ pathname: '/proveido', params: { nueva: marcaDeEntrada() } })} />
            <Boton titulo="Importar planilla" icono="adjunto" variante="secundario" chico onPress={importar} />
          </>
        ) : null
      }>
      {error ? <Aviso texto={error} /> : null}
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos && todas.length === 0 ? (
        <Tarjeta style={{ gap: 8 }}>
          <Subtitulo>Todavía no tenés juicios en trámite</Subtitulo>
          <TextoSuave>Cuando cargues un expediente judicial en un caso, aparece acá con su semáforo de caducidad y su próximo paso. Si ya los tenés en una planilla, podés traerlos todos juntos.</TextoSuave>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Boton titulo="Ir a Clientes" chico onPress={() => router.navigate('/clientes')} />
            <Boton titulo="Importar planilla" icono="adjunto" variante="secundario" chico onPress={importar} />
          </View>
        </Tarjeta>
      ) : null}
      {todas.length > 0 ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {NUMEROS.map((n) => {
              const cuantos = todas.filter(cumpleNumero[n.id]).length;
              return (
                <TarjetaNumero
                  key={n.id}
                  rotulo={n.rotulo}
                  valor={cuantos.toLocaleString('es-AR')}
                  detalle={numero === n.id ? 'Tocá para ver todos' : n.detalle}
                  tono={numero === n.id ? color.primario : undefined}
                  icono={n.icono}
                  tinta={n.tinta}
                  fondo={n.fondo}
                  base={width >= 1024 ? '23%' : width < 600 ? '45%' : '48%'}
                  onPress={() => {
                    setFiltros({ ...SIN_FILTRO, numero: numero === n.id ? null : n.id });
                    setPagina(0);
                  }}
                />
              );
            })}
          </View>
          <Tarjeta style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row' }}>
              <Buscador
                etiqueta="Buscar un expediente"
                valor={escrito}
                onCambio={(t) => {
                  setEscrito(t);
                  setPagina(0);
                }}
                ejemplo={width < 600 ? 'Carátula, número o cliente' : 'Carátula, número, juzgado, cliente o próximo paso'}
              />
            </View>
            <FilaDeFiltros>
              <Opciones titulo="Semáforo">
                <Opcion texto="Todos" activa={!luz} onPress={() => filtrar({ luz: null })} />
                {(Object.keys(NOMBRE_LUZ) as Luz[]).map((x) => (
                  <Opcion key={x} texto={NOMBRE_LUZ[x]} cuenta={buscadas.filter((f) => deLuz(f, x) && dePaso(f, paso)).length} activa={luz === x} onPress={() => filtrar({ luz: x })} />
                ))}
              </Opciones>
            </FilaDeFiltros>
            <FilaDeFiltros>
              <Opciones titulo="Próximo paso">
                <Opcion texto="Todos" activa={!paso} onPress={() => filtrar({ paso: null })} />
                {(Object.keys(NOMBRE_PASO) as EstadoPaso[]).map((x) => (
                  <Opcion key={x} texto={NOMBRE_PASO[x]} cuenta={buscadas.filter((f) => deLuz(f, luz) && dePaso(f, x)).length} activa={paso === x} onPress={() => filtrar({ paso: x })} />
                ))}
              </Opciones>
            </FilaDeFiltros>
          </Tarjeta>
          {filas.length === 0 ? (
            <Tarjeta style={{ gap: 8 }}>
              <TextoSuave>Ningún expediente coincide con lo que elegiste.</TextoSuave>
              <View style={{ flexDirection: 'row' }}>
                <Boton
                  titulo="Ver todos"
                  variante="secundario"
                  chico
                  onPress={() => {
                    setEscrito('');
                    setFiltros(SIN_FILTRO);
                  }}
                />
              </View>
            </Tarjeta>
          ) : null}
          {filas.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA).map((f) => (
            <TarjetaJuicio key={f.juicio.id} fila={f} onDialogo={(cual) => setDialogo({ id: f.juicio.id, cual })} onImpulso={confirmarImpulso} />
          ))}
          <Paginas total={filas.length} pagina={actual} de={POR_PAGINA} onPagina={setPagina} />
          <TextoSuave chico>
            El semáforo mide la caducidad por inactividad: rojo si quedan 30 días o menos para impulsar, amarillo hasta 60 y verde si queda más. Esos días son un criterio de la app; el plazo de cada juicio sale de
            la norma que figura en su tarjeta.
          </TextoSuave>
        </>
      ) : null}
      {dialogo && abierta ? <DialogoDeJuicio key={`${dialogo.id} ${dialogo.cual}`} cual={dialogo.cual} fila={abierta} onCerrar={() => setDialogo(null)} onListo={recargar} /> : null}
    </Pantalla>
  );
}
