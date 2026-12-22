import { Link } from 'expo-router';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';

const HERRAMIENTAS = [
  {
    href: '/herramientas/plazos' as const,
    titulo: 'Calculadora de plazos',
    texto: 'Vencimiento de plazos judiciales y administrativos de Tierra del Fuego, día por día y con la norma de cada paso.',
  },
  {
    href: '/herramientas/dias-habiles' as const,
    titulo: 'Contador de días hábiles',
    texto: 'Cuántos días hábiles judiciales o administrativos hay entre dos fechas, con los feriados y la feria judicial.',
  },
];

export default function Herramientas() {
  return (
    <Pantalla>
      <Titulo>Herramientas gratuitas</Titulo>
      <TextoSuave>Para abogados de Tierra del Fuego. Se usan sin cuenta; el control final es siempre del profesional.</TextoSuave>
      {HERRAMIENTAS.map((h) => (
        <Link key={h.href} href={h.href} asChild>
          <Tarjeta>
            <Text style={{ fontSize: 16, fontWeight: '600', color: color.primario }}>{h.titulo}</Text>
            <TextoSuave chico>{h.texto}</TextoSuave>
          </Tarjeta>
        </Link>
      ))}
      <TextoSuave chico>
        Con una cuenta, además, agendás los vencimientos, subís la cédula para que se lea sola y armás escritos.
      </TextoSuave>
      <Link href="/" style={{ color: color.primario, fontSize: 14 }}>
        Ingresar o crear una cuenta
      </Link>
      <Link href="/privacidad" style={{ color: color.primario, fontSize: 14 }}>
        Política de privacidad
      </Link>
    </Pantalla>
  );
}
