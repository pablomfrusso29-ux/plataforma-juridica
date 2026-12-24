import { useState } from 'react';
import { View } from 'react-native';

import { NOMBRE_TIPO_CASO } from '@/lib/etapas';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { opciones, type Cliente, type DatosCaso, type TipoCaso } from '@/lib/tipos';

import { Aviso, Boton, Campo, Selector } from './ui';

export function FormularioCaso({
  inicial,
  clientes,
  elegirTipo,
  textoBoton,
  onGuardar,
}: {
  inicial: Partial<DatosCaso> & { cliente_id: string };
  /** Si se pasa, permite mover el caso a otro cliente. */
  clientes?: Pick<Cliente, 'id' | 'nombre'>[];
  /** En el alta se puede elegir el tipo; después se cambia desde la ficha del caso. */
  elegirTipo?: boolean;
  textoBoton: string;
  onGuardar: (datos: DatosCaso, tipo: TipoCaso | null) => Promise<void>;
}) {
  const [clienteId, setClienteId] = useState(inicial.cliente_id);
  const [tipo, setTipo] = useState<TipoCaso | null>(null);
  const [titulo, setTitulo] = useState(inicial.titulo ?? '');
  const [materia, setMateria] = useState(inicial.materia ?? '');
  const [contraparte, setContraparte] = useState(inicial.contraparte ?? '');
  const [descripcion, setDescripcion] = useState(inicial.descripcion ?? '');
  const [fecha, setFecha] = useState(formatoCorto(inicial.fecha_inicio ?? hoyISO()));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setError(null);
    if (!titulo.trim()) return setError('Poné un título que te ayude a reconocer el caso.');
    const iso = leerFecha(fecha);
    if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
    setGuardando(true);
    try {
      await onGuardar({
        cliente_id: clienteId,
        titulo: titulo.trim(),
        materia: materia.trim() || null,
        contraparte: contraparte.trim() || null,
        descripcion: descripcion.trim() || null,
        fecha_inicio: iso,
      }, tipo);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      {clientes && clientes.length > 1 ? (
        <Selector
          etiqueta="Cliente"
          opciones={clientes.map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
          valor={clienteId}
          onCambio={(v) => v && setClienteId(v)}
        />
      ) : null}
      <Campo
        etiqueta="De qué se trata"
        value={titulo}
        onChangeText={setTitulo}
        placeholder="Ej.: Despido sin causa, reclamo a proveedor…"
      />
      {elegirTipo ? (
        <Selector
          etiqueta="Tipo de caso (opcional: define sus etapas)"
          opciones={opciones(NOMBRE_TIPO_CASO)}
          valor={tipo}
          onCambio={setTipo}
          permitirVacio
        />
      ) : null}
      <Campo etiqueta="Materia" value={materia} onChangeText={setMateria} placeholder="Ej.: Laboral" />
      <Campo
        etiqueta="Contraparte"
        value={contraparte}
        onChangeText={setContraparte}
        placeholder="Frente a quién (empleador, organismo, aseguradora…)"
      />
      <Campo
        etiqueta="Lo que cuenta el cliente"
        value={descripcion}
        onChangeText={setDescripcion}
        multiline
        placeholder="Un resumen breve. Los audios y entrevistas se suben desde la ficha del caso."
      />
      <Campo
        etiqueta="Fecha de la primera consulta"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo={textoBoton} onPress={guardar} cargando={guardando} />
    </View>
  );
}
