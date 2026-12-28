import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { miles } from '@/components/biblioteca/Filtros';
import { color } from '@/components/tema';
import { TextoMarcado } from '@/components/TextoMarcado';
import { Aviso, Campo, Cargando, Fila, Lista, Pantalla, Selector, Tarjeta, TextoSuave } from '@/components/ui';
import { LUGARES, buscarFallos, tipoYNumero, vocesDeFallos, type FalloEncontrado, type Lugar } from '@/lib/fallos';
import { formatoCorto } from '@/lib/fechas';
import { palabrasMarcadas, partirExtracto } from '@/lib/marcas';
import { useCarga } from '@/lib/useCarga';

/** Fallos con texto completo de todas las jurisdicciones, por nombre o por palabras. */
export default function Fallos() {
  const params = useLocalSearchParams<{ lugar?: string }>();
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [voz, setVoz] = useState<string | null>(null);
  const [lugar, setLugar] = useState<Lugar | null>(LUGARES.find((l) => l === params.lugar) ?? null);

  // Busca sola cuando se deja de escribir.
  useEffect(() => {
    const t = setTimeout(() => setBuscado(texto.trim()), 350);
    return () => clearTimeout(t);
  }, [texto]);

  const { datos: voces } = useCarga(() => vocesDeFallos(lugar), lugar ?? '');
  const { datos, error, cargando } = useCarga(
    () => buscarFallos(buscado, voz ? Number(voz) : null, lugar),
    `${buscado}|${voz ?? ''}|${lugar ?? ''}`,
  );
  const opciones = (voces ?? []).slice(0, 8);
  const lista = datos ?? [];
  const deNombre = lista.filter((f) => f.por === 'nombre');
  const deTexto = lista.filter((f) => f.por === 'texto');
  const todos = lista.filter((f) => f.por === 'todos');
  const total = lista[0]?.total ?? 0;

  return (
    <Pantalla
      arriba={false}
      titulo="Fallos"
      detalle={
        <TextoSuave>
          De la Corte Suprema, la Cámara Contencioso Administrativo Federal y los tribunales de las provincias, con el texto completo y el enlace
          oficial.
        </TextoSuave>
      }>
      <Campo
        etiqueta="Buscar"
        value={texto}
        onChangeText={setTexto}
        placeholder="Nombre del fallo o palabras del texto"
        ayuda="No hace falta escribir el nombre exacto."
        autoCorrect={false}
        returnKeyType="search"
      />
      {/* Mientras se busca, los resultados van primero: las voces solo quedan si hay una elegida. */}
      {opciones.length > 0 && (!texto.trim() || voz) ? (
        <Selector
          etiqueta="Voz"
          opciones={opciones.map((v) => ({ valor: String(v.id), etiqueta: `${v.nombre} · ${miles(v.cantidad)}` }))}
          valor={voz}
          onCambio={setVoz}
          permitirVacio
        />
      ) : null}
      <Selector
        etiqueta="Jurisdicción"
        opciones={LUGARES.map((l) => ({ valor: l, etiqueta: l }))}
        valor={lugar}
        onCambio={(l) => {
          setLugar(l);
          setVoz(null);
        }}
        permitirVacio
      />
      {error ? <Aviso texto={`No se pudo buscar: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay fallos que coincidan</Text>
          <TextoSuave>Puede que el fallo todavía no esté cargado.</TextoSuave>
        </Tarjeta>
      ) : null}
      <Grupo titulo={`Por el nombre · ${deNombre.length}`} fallos={deNombre} />
      <Grupo titulo={`En el texto del fallo · ${miles(total - deNombre.length)}`} fallos={deTexto} />
      <Grupo titulo={total === 1 ? '1 fallo' : `${miles(total)} fallos`} fallos={todos} />
      {total > lista.length ? (
        <TextoSuave chico>
          {todos.length ? `Son los ${lista.length} más nuevos.` : `Mostramos los ${lista.length} que mejor coinciden, de ${miles(total)}.`} Escribí algo más
          para acotar.
        </TextoSuave>
      ) : null}
    </Pantalla>
  );
}

function Grupo({ titulo, fallos }: { titulo: string; fallos: FalloEncontrado[] }) {
  if (fallos.length === 0) return null;
  return (
    <Lista titulo={titulo}>
      {fallos.map((f) => (
        <Fila
          key={f.id}
          onPress={() =>
            router.push({
              pathname: '/biblioteca/fallos/[id]',
              params: { id: f.id, ...(f.pagina ? { pagina: String(f.pagina), marcas: palabrasMarcadas(f.extracto).join(',') } : {}) },
            })
          }>
          <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{f.caratula}</Text>
          <TextoSuave chico>{`${f.tribunal} · ${tipoYNumero(f)} · ${formatoCorto(f.fecha)}`}</TextoSuave>
          {f.extracto ? (
            <>
              <TextoMarcado
                style={{ fontSize: 14, lineHeight: 20, color: color.texto }}
                tramos={partirExtracto(`…${f.extracto.replace(/\s+/g, ' ')}…`)}
              />
              <TextoSuave chico>{`${f.con_paginas ? 'Página' : 'Parte'} ${f.pagina}`}</TextoSuave>
            </>
          ) : f.tema || f.voces_oficiales ? (
            <Text numberOfLines={2} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
              {f.tema ?? f.voces_oficiales?.replaceAll(' || ', ' ')}
            </Text>
          ) : null}
        </Fila>
      ))}
    </Lista>
  );
}
