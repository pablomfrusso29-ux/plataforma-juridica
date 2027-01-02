import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';

import { Logo } from '@/components/Marca';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Pantalla, Selector, Tarjeta, TextoSuave } from '@/components/ui';
import { pedirClaveNueva } from '@/lib/clave';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { textosListos, VERSION_LEGAL } from '@/lib/responsable';
import { faltaConfiguracion, supabase } from '@/lib/supabase';

type Modo = 'ingresar' | 'registrarse' | 'olvide';

export default function Ingresar() {
  const [modo, setModo] = useState<Modo>('ingresar');
  const [nombre, setNombre] = useState('');
  const [jurisdiccion, setJurisdiccion] = useState<Jurisdiccion | null>(null);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  function cambiar(m: Modo) {
    setModo(m);
    setError(null);
    setMensaje(null);
  }

  async function enviar() {
    setError(null);
    setMensaje(null);
    if (modo === 'olvide') {
      if (!email.trim()) return setError('Escribí el correo de tu cuenta.');
      setCargando(true);
      try {
        const { error } = await pedirClaveNueva(email.trim());
        if (error) setError(traducirError(error.message));
        else setMensaje('Si hay una cuenta con ese correo, te llega un enlace para elegir una contraseña nueva. Puede tardar unos minutos.');
      } finally {
        setCargando(false);
      }
      return;
    }
    if (!email.trim() || !clave) {
      setError('Completá el correo y la contraseña.');
      return;
    }
    setCargando(true);
    try {
      if (modo === 'ingresar') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
        if (error) setError(traducirError(error.message));
      } else {
        if (clave.length < 8) {
          setError('La contraseña tiene que tener al menos 8 caracteres.');
          return;
        }
        if (!jurisdiccion) {
          setError('Elegí en qué provincia trabajás.');
          return;
        }
        if (textosListos && !acepta) {
          setError('Para crear la cuenta, leé y aceptá los términos de uso y la política de privacidad.');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: clave,
          options: { data: { nombre: nombre.trim() || null, jurisdiccion, ...(textosListos ? { acepto_terminos: VERSION_LEGAL } : {}) } },
        });
        if (error) setError(traducirError(error.message));
        else if (!data.session) setMensaje('Te enviamos un correo para confirmar la cuenta. Después ingresá desde acá.');
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: 16, paddingTop: 40 }}>
          <View style={{ gap: 12 }}>
            <Logo />
            <TextoSuave>Agenda de expedientes y vencimientos.</TextoSuave>
          </View>

          {faltaConfiguracion ? (
            <Aviso texto="Falta configurar Supabase: copiá .env.example como .env y completá la URL y la clave publicable." />
          ) : null}

          <Tarjeta style={{ gap: 16 }}>
            <Selector
              opciones={[
                { valor: 'ingresar', etiqueta: 'Ingresar' },
                { valor: 'registrarse', etiqueta: 'Crear cuenta' },
              ]}
              valor={modo === 'olvide' ? null : modo}
              onCambio={(v) => v && cambiar(v)}
            />

            {modo === 'registrarse' ? (
              <Campo
                etiqueta="Nombre"
                value={nombre}
                onChangeText={setNombre}
                autoComplete="name"
                placeholder="Cómo querés que te llamemos"
              />
            ) : null}
            {modo === 'registrarse' ? (
              <SelectorJurisdiccion etiqueta="¿Dónde trabajás?" valor={jurisdiccion} onCambio={setJurisdiccion} />
            ) : null}
            <Campo
              etiqueta="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              inputMode="email"
            />
            {modo === 'olvide' ? (
              <TextoSuave>Te mandamos un enlace a ese correo para elegir una contraseña nueva.</TextoSuave>
            ) : (
              <Campo
                etiqueta="Contraseña"
                value={clave}
                onChangeText={setClave}
                secureTextEntry
                autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'}
                onSubmitEditing={enviar}
              />
            )}

            {modo === 'registrarse' && textosListos ? (
              <Casilla marcada={acepta} onCambio={setAcepta} texto="Leí y acepto los términos de uso y la política de privacidad." />
            ) : null}

            {error ? <Aviso texto={error} /> : null}
            {mensaje ? <Aviso texto={mensaje} tono="primario" /> : null}

            <Boton
              titulo={modo === 'ingresar' ? 'Ingresar' : modo === 'registrarse' ? 'Crear cuenta' : 'Mandarme el enlace'}
              onPress={enviar}
              cargando={cargando}
            />
            {modo === 'ingresar' ? <Boton titulo="Olvidé mi contraseña" variante="suave" chico onPress={() => cambiar('olvide')} /> : null}
          </Tarjeta>

          <Text style={{ fontSize: 12, color: color.textoSuave, lineHeight: 18 }}>
            Tus expedientes son privados: solo los ven tu cuenta y, si armás un estudio, tus colegas.{' '}
            <Link href="/privacidad" style={{ color: color.primario }}>
              Política de privacidad
            </Link>
            {' · '}
            <Link href="/terminos" style={{ color: color.primario }}>
              Términos de uso
            </Link>
          </Text>
          <Link href="/herramientas" style={{ color: color.primario, fontSize: 14 }}>
            Herramientas gratuitas, sin cuenta: plazos y días hábiles
          </Link>
        </View>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

function traducirError(m: string): string {
  if (/invalid login credentials/i.test(m)) return 'El correo o la contraseña no son correctos.';
  if (/email not confirmed/i.test(m)) return 'Todavía no confirmaste el correo. Revisá tu bandeja de entrada.';
  if (/already registered/i.test(m)) return 'Ya hay una cuenta con ese correo.';
  if (/rate limit|security purposes/i.test(m)) return 'Ya se pidió hace poco. Esperá unos minutos y probá de nuevo.';
  if (/network|fetch/i.test(m)) return 'No hay conexión con el servidor. Probá de nuevo.';
  return m;
}
