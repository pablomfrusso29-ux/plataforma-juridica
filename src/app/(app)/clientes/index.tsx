// Clientes, pensada para que ande igual con cinco casos que con miles: abre con
// lo que hay que atender, y las listas completas van en renglones, de a una
// página. El buscador de arriba busca en todo, esté donde esté.
import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Opcion, Opciones } from '@/components/cliente/Opciones';
import { Paginas, TablaDeCasos, TablaDeClientes } from '@/components/cliente/Tablas';
import { TarjetaCliente } from '@/components/cliente/TarjetaCliente';
import { Pestanas } from '@/components/Pestanas';
import { Enlace } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import {
  clientesConAsuntos,
  filasCerradas,
  filasDeCasos,
  filtrarCasos,
  filtrarClientes,
  MOSTRAR_CASOS,
  MOSTRAR_CLIENTES,
  NOMBRE_VIA,
  ordenarCasos,
  paraAtender,
  POCOS,
  POR_PAGINA,
  type FiltrosDeCasos,
  type MostrarClientes,
  type OrdenDeCasos,
  type Via,
} from '@/lib/asuntos';
import { cuidadosDelCliente } from '@/lib/avisosCliente';
import { clientesConPendientes, honorariosDeTodos, paraContactarA } from '@/lib/datos';
import { hoyISO } from '@/lib/fechas';
import { mesDe } from '@/lib/honorarios';
import { useCarga } from '@/lib/useCarga';

type Vista = 'atender' | 'casos' | 'clientes';

const SIN_HONORARIOS = { acuerdos: [], cobros: [], registros: [] };
const VIAS = Object.entries(NOMBRE_VIA) as [Via, string][];
/** Las tarjetas ocupan más que un renglón. */
const TARJETAS_POR_PAGINA = 20;
/** Al buscar, los clientes van arriba y no tienen que tapar los casos. */
const CLIENTES_AL_BUSCAR = 5;

export default function Clientes() {
  const ancha = useEscritorio();
  const [vista, setVista] = useState<Vista>('atender');
  const [escrito, setEscrito] = useState('');
  const [filtros, setFiltros] = useState<Omit<FiltrosDeCasos, 'busqueda'>>({ mostrar: 'todos', via: null });
  const [cuales, setCuales] = useState<MostrarClientes>('todos');
  const [orden, setOrden] = useState<OrdenDeCasos>('urgencia');
  const [pagina, setPagina] = useState(0);
  const [verClientes, setVerClientes] = useState(false);
  // Con miles de casos, primero se ve la letra que se escribió y después la lista.
  const busqueda = useDeferredValue(escrito.trim());

  const { datos, error, cargando } = useCarga(clientesConPendientes);
  // Van aparte: si fallan, los clientes y sus casos se ven igual.
  const honorarios = useCarga(() => honorariosDeTodos(mesDe(hoyISO())));
  const hoy = hoyISO();

  const todos = useMemo(() => clientesConAsuntos(datos ?? [], honorarios.datos ?? SIN_HONORARIOS, hoy), [datos, honorarios.datos, hoy]);
  const abiertos = useMemo(() => filasDeCasos(todos), [todos]);
  const cerrados = useMemo(() => filasCerradas(todos), [todos]);
  const atender = useMemo(() => paraAtender(todos, hoy), [todos, hoy]);
  const tarjetas = vista === 'atender' ? atender.slice(pagina * TARJETAS_POR_PAGINA, (pagina + 1) * TARJETAS_POR_PAGINA) : [];
  const idsALaVista = tarjetas.map((x) => x.cliente.id);
  const contactos = useCarga(() => paraContactarA(idsALaVista), idsALaVista.join());
  const casos = useMemo(() => ordenarCasos(filtrarCasos(abiertos, cerrados, { ...filtros, busqueda }, hoy), orden), [abiertos, cerrados, filtros, busqueda, hoy, orden]);
  const clientes = useMemo(() => filtrarClientes(todos, busqueda, busqueda ? 'todos' : cuales), [todos, busqueda, cuales]);
  /** Cuántos quedan con cada opción, para no elegir a ciegas. */
  const cuentas = useMemo(() => {
    const n = (f: Partial<FiltrosDeCasos>) => filtrarCasos(abiertos, cerrados, { ...filtros, busqueda, ...f }, hoy).length;
    return {
      mostrar: new Map(MOSTRAR_CASOS.map((m) => [m.valor, n({ mostrar: m.valor })])),
      via: new Map(VIAS.map(([v]) => [v, n({ via: v })])),
      clientes: new Map(MOSTRAR_CLIENTES.map((m) => [m.valor, filtrarClientes(todos, '', m.valor).length])),
    };
  }, [abiertos, cerrados, todos, filtros, busqueda, hoy]);

  /** Todo lo que cambia la lista la muestra desde el principio. */
  const desdeElPrincipio = <T,>(poner: (v: T) => void) => (v: T) => {
    poner(v);
    setPagina(0);
  };
  const irA = desdeElPrincipio(setVista);
  const filtrarPor = desdeElPrincipio(setFiltros);
  const deLaPagina = <T,>(l: T[]) => l.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  const vacio = (texto: string) => (
    <Tarjeta>
      <TextoSuave>{texto}</TextoSuave>
    </Tarjeta>
  );

  const listaDeCasos = (
    <>
      <View style={{ gap: 8 }}>
        <Opciones titulo="Mostrar">
          {MOSTRAR_CASOS.map((m) => (
            <Opcion key={m.valor} texto={m.etiqueta} cuenta={cuentas.mostrar.get(m.valor)} activa={filtros.mostrar === m.valor} onPress={() => filtrarPor({ ...filtros, mostrar: m.valor })} />
          ))}
        </Opciones>
        <Opciones titulo="Vía">
          <Opcion texto="Todas" activa={!filtros.via} onPress={() => filtrarPor({ ...filtros, via: null })} />
          {VIAS.map(([via, nombre]) => (
            <Opcion key={via} texto={nombre} cuenta={cuentas.via.get(via)} activa={filtros.via === via} onPress={() => filtrarPor({ ...filtros, via })} />
          ))}
        </Opciones>
      </View>
      {casos.length > 0 ? <TablaDeCasos filas={deLaPagina(casos)} orden={orden} onOrdenar={desdeElPrincipio(setOrden)} /> : vacio('Ningún caso coincide con lo que elegiste.')}
      <Paginas total={casos.length} pagina={pagina} onPagina={setPagina} />
    </>
  );

  let contenido: ReactNode;
  if (busqueda) {
    const cerradosQueCoinciden = cuentas.mostrar.get('cerrados') ?? 0;
    contenido = (
      <>
        {clientes.length > 0 ? (
          <>
            <Subtitulo>Clientes ({clientes.length.toLocaleString('es-AR')})</Subtitulo>
            <TablaDeClientes filas={clientes.slice(0, verClientes ? POR_PAGINA : CLIENTES_AL_BUSCAR)} />
            {!verClientes && clientes.length > CLIENTES_AL_BUSCAR ? <Enlace texto="Ver más clientes" onPress={() => setVerClientes(true)} /> : null}
            {verClientes && clientes.length > POR_PAGINA ? <TextoSuave>Se ven los primeros {POR_PAGINA}. Escribí algo más para acercarte.</TextoSuave> : null}
          </>
        ) : null}
        <Subtitulo>Casos ({casos.length.toLocaleString('es-AR')})</Subtitulo>
        {casos.length === 0 && filtros.mostrar !== 'cerrados' && cerradosQueCoinciden > 0 ? (
          <Enlace texto={`Hay ${cerradosQueCoinciden} entre los cerrados`} onPress={() => filtrarPor({ ...filtros, mostrar: 'cerrados' })} />
        ) : null}
        {listaDeCasos}
      </>
    );
  } else if (vista === 'casos') {
    contenido = listaDeCasos;
  } else if (vista === 'clientes') {
    contenido = (
      <>
        <Opciones titulo="Mostrar">
          {MOSTRAR_CLIENTES.map((m) => (
            <Opcion key={m.valor} texto={m.etiqueta} cuenta={cuentas.clientes.get(m.valor)} activa={cuales === m.valor} onPress={() => desdeElPrincipio(setCuales)(m.valor)} />
          ))}
        </Opciones>
        {clientes.length > 0 ? <TablaDeClientes filas={deLaPagina(clientes)} /> : vacio('Ningún cliente coincide con lo que elegiste.')}
        <Paginas total={clientes.length} pagina={pagina} onPagina={setPagina} />
      </>
    );
  } else {
    const aLaVista = atender.reduce((n, x) => n + x.asuntos.length, 0);
    const resto = abiertos.length - aLaVista;
    contenido = (
      <>
        {abiertos.length > POCOS ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
            <TextoSuave>
              {aLaVista === 0 ? 'Nada vence en los próximos 7 días.' : 'Lo que ya venció y lo que vence en los próximos 7 días, por cliente.'}
            </TextoSuave>
            {resto > 0 ? <Enlace texto={`Ver los otros ${resto.toLocaleString('es-AR')} casos abiertos`} onPress={() => irA('casos')} /> : null}
          </View>
        ) : null}
        {tarjetas.map((x) => {
          const de = contactos.error ? null : contactos.datos?.de(x.cliente.id);
          return (
            <TarjetaCliente
              key={x.cliente.id}
              x={x}
              cuidados={de ? cuidadosDelCliente(de.casos, de.sinCaso) : null}
              errorCuidados={contactos.error}
              recargarCuidados={contactos.recargar}
            />
          );
        })}
        <Paginas total={atender.length} pagina={pagina} de={TARJETAS_POR_PAGINA} onPagina={setPagina} />
      </>
    );
  }

  return (
    <Pantalla
      titulo="Clientes"
      doble
      vista={`${vista}-${pagina}`}
      pestanas={
        todos.length > 0 ? (
          <Pestanas<Vista | ''>
            items={[
              { id: 'atender', titulo: 'Para atender' },
              { id: 'casos', titulo: 'Casos' },
              { id: 'clientes', titulo: 'Clientes' },
            ]}
            // Al buscar se mira en todo: no hay una pestaña elegida.
            valor={busqueda ? '' : vista}
            onCambio={(v) => {
              if (!v) return;
              setEscrito('');
              irA(v);
            }}
          />
        ) : undefined
      }
      acciones={<Boton titulo="Nuevo cliente" chico onPress={() => router.push('/clientes/nuevo')} />}>
      {error ? <Aviso texto={`No se pudieron cargar los clientes: ${error}`} /> : null}
      {honorarios.error ? <Aviso texto={`No se pudo cargar cómo paga cada cliente: ${honorarios.error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {todos.length > 0 ? (
        <>
          <Campo
            etiqueta="Buscar en todos los clientes y casos"
            value={escrito}
            onChangeText={(t) => {
              setVerClientes(false);
              desdeElPrincipio(setEscrito)(t);
            }}
            placeholder={ancha ? 'Nombre, DNI o CUIT, caso, contraparte o número de expediente' : 'Nombre, DNI, caso o expediente'}
            autoCorrect={false}
          />
          {contenido}
        </>
      ) : null}
      {datos && todos.length === 0 ? (
        <Tarjeta style={{ gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Todavía no cargaste clientes</Text>
          <TextoSuave>Tocá «Nuevo cliente» para cargar el primero. Después le abrís un caso por cada asunto, aunque todavía no haya expediente.</TextoSuave>
        </Tarjeta>
      ) : null}
    </Pantalla>
  );
}
