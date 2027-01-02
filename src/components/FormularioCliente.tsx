import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { mismoNombre } from '@/lib/cedula/expediente';
import { NOMBRE_TIPO_CLIENTE, opciones, type DatosCliente, type TipoCliente } from '@/lib/tipos';

import { Aviso, Boton, Campo, Selector } from './ui';

export function FormularioCliente({
  inicial,
  textoBoton,
  onGuardar,
  otros = [],
}: {
  inicial?: Partial<DatosCliente>;
  textoBoton: string;
  onGuardar: (datos: DatosCliente) => Promise<void>;
  /** Los que ya están cargados, para no crear dos veces el mismo. */
  otros?: { id: string; nombre: string; casos: number }[];
}) {
  const [tipo, setTipo] = useState<TipoCliente>(inicial?.tipo ?? 'persona');
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [documento, setDocumento] = useState(inicial?.documento ?? '');
  const [telefono, setTelefono] = useState(inicial?.telefono ?? '');
  const [email, setEmail] = useState(inicial?.email ?? '');
  const [domicilio, setDomicilio] = useState(inicial?.domicilio ?? '');
  const [contacto, setContacto] = useState(inicial?.contacto ?? '');
  const [observaciones, setObservaciones] = useState(inicial?.observaciones ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const empresa = tipo === 'empresa';
  const iguales = otros.filter((c) => mismoNombre(c.nombre, nombre)).slice(0, 3);

  async function guardar() {
    setError(null);
    if (!nombre.trim()) {
      setError(empresa ? 'La razón social es obligatoria.' : 'El nombre es obligatorio.');
      return;
    }
    setGuardando(true);
    try {
      await onGuardar({
        tipo,
        nombre: nombre.trim(),
        documento: documento.trim() || null,
        telefono: telefono.trim() || null,
        email: email.trim() || null,
        domicilio: domicilio.trim() || null,
        contacto: empresa ? contacto.trim() || null : null,
        observaciones: observaciones.trim() || null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Selector etiqueta="Es" opciones={opciones(NOMBRE_TIPO_CLIENTE)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
      <Campo
        etiqueta={empresa ? 'Razón social' : 'Nombre y apellido'}
        value={nombre}
        onChangeText={setNombre}
        placeholder={empresa ? 'Ej.: Transportes del Sur SA' : 'Ej.: Cliente Ejemplo'}
      />
      {iguales.length ? (
        <View style={{ gap: 8 }}>
          <Aviso texto={iguales.length === 1 ? 'Ya tenés un cliente con ese nombre o uno parecido. Si es el mismo, abrilo en vez de crear otro.' : 'Ya tenés clientes con ese nombre o uno parecido. Si es alguno de ellos, abrilo en vez de crear otro.'} />
          {iguales.map((c) => (
            <Boton
              key={c.id}
              titulo={`Abrir ${c.nombre} (${c.casos === 0 ? 'sin casos' : c.casos === 1 ? '1 caso' : `${c.casos.toLocaleString('es-AR')} casos`})`}
              variante="secundario"
              chico
              onPress={() => router.replace({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } })}
            />
          ))}
        </View>
      ) : null}
      <Campo
        etiqueta={empresa ? 'CUIT' : 'DNI o CUIT'}
        value={documento}
        onChangeText={setDocumento}
        keyboardType="numbers-and-punctuation"
      />
      <Campo etiqueta="Teléfono / WhatsApp" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
      <Campo
        etiqueta="Correo"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Campo etiqueta="Domicilio" value={domicilio} onChangeText={setDomicilio} />
      {empresa ? (
        <Campo
          etiqueta="Persona de contacto"
          value={contacto}
          onChangeText={setContacto}
          placeholder="Ej.: Gerencia de RR. HH."
        />
      ) : null}
      <Campo etiqueta="Observaciones" value={observaciones} onChangeText={setObservaciones} multiline />
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo={textoBoton} onPress={guardar} cargando={guardando} />
    </View>
  );
}
