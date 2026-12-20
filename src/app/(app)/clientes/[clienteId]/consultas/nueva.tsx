import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Aviso, Boton, Campo, Pantalla, TextoSuave } from '@/components/ui';
import { crearConsulta } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';

export default function NuevaConsulta() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const [titulo, setTitulo] = useState(`Consulta del ${formatoCorto(hoyISO())}`);
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [relato, setRelato] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        Creá la consulta y después subí los audios de WhatsApp o la grabación de la entrevista. Cuando estén
        transcriptos, la consulta se analiza y te propone los problemas jurídicos y el camino para cada uno.
      </TextoSuave>
      <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} />
      <Campo
        etiqueta="Fecha"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      <Campo
        etiqueta="Lo que cuenta el cliente (opcional)"
        value={relato}
        onChangeText={setRelato}
        multiline
        placeholder="Si no hay audio, escribilo acá. Si hay audios, podés dejarlo vacío."
      />
      {error ? <Aviso texto={error} /> : null}
      <Boton
        titulo="Crear consulta"
        cargando={guardando}
        onPress={async () => {
          const iso = leerFecha(fecha);
          if (!titulo.trim()) return setError('Poné un título.');
          if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
          setGuardando(true);
          try {
            const c = await crearConsulta({ cliente_id: clienteId, titulo: titulo.trim(), fecha: iso, relato: relato.trim() || null });
            router.replace({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId: c.id } });
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
            setGuardando(false);
          }
        }}
      />
    </Pantalla>
  );
}
