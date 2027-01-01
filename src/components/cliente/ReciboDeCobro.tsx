// Lo que se hace con un cobro ya registrado: bajar el recibo o avisarle al
// cliente que se recibió.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { Aviso, Boton, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { misDatos } from '@/lib/datos';
import { exportarPdf } from '@/lib/exportar';
import type { Cobro } from '@/lib/honorarios';
import { mensajeDeCobro, reciboHtml, tituloDelRecibo } from '@/lib/recibos';

import { MensajeDePago } from './MensajeDePago';

export function ReciboDeCobro({ cobro, cliente, caso }: { cobro: Cobro; cliente: { id: string; nombre: string; documento: string | null; telefono: string | null }; caso?: string | null }) {
  const { sesion } = useAuth();
  const [armando, setArmando] = useState(false);
  const [avisando, setAvisando] = useState(false);
  const [sinNombre, setSinNombre] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function bajar() {
    setArmando(true);
    setError(null);
    setSinNombre(false);
    try {
      const yo = await misDatos(sesion!.user.id);
      const nombre = yo.nombre?.trim();
      if (!nombre) setSinNombre(true);
      else {
        const d = { cobro, cliente, caso, abogado: { ...yo, nombre } };
        await exportarPdf(reciboHtml(d), tituloDelRecibo(d));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setArmando(false);
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={estilos.fila}>
        <Boton titulo="Recibo en PDF" icono="documento" variante="secundario" chico cargando={armando} onPress={bajar} />
        {avisando ? null : <Boton titulo="Avisar que lo recibiste" icono="whatsapp" variante="exito" chico onPress={() => setAvisando(true)} />}
      </View>
      {sinNombre ? (
        <>
          <Aviso texto="Falta tu nombre para el recibo. Cargalo una vez en Cuenta y se completa solo." />
          <BotonSuave texto="Cargar mis datos" onPress={() => router.push('/cuenta')} />
        </>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      {avisando ? <MensajeDePago cliente={cliente} inicial={mensajeDeCobro(cobro)} onCerrar={() => setAvisando(false)} /> : null}
    </View>
  );
}
