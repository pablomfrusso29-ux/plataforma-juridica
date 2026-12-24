import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Pantalla, Selector, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { faltaConfiguracion, supabase } from '@/lib/supabase';

type Modo = 'ingresar' | 'registrarse';

export default function Ingresar() {
  const [modo, setModo] = useState<Modo>('ingresar');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function enviar() {
    setError(null);
    setMensaje(null);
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
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: clave,
          options: { data: { nombre: nombre.trim() || null } },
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
          <View style={{ gap: 4 }}>
            <Titulo>Plataforma jurídica</Titulo>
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
              valor={modo}
              onCambio={(v) => v && setModo(v)}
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
            <Campo
              etiqueta="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              inputMode="email"
            />
            <Campo
              etiqueta="Contraseña"
              value={clave}
              onChangeText={setClave}
              secureTextEntry
              autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'}
              onSubmitEditing={enviar}
            />

            {error ? <Aviso texto={error} /> : null}
            {mensaje ? <Aviso texto={mensaje} tono="primario" /> : null}

            <Boton titulo={modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta'} onPress={enviar} cargando={cargando} />
          </Tarjeta>

          <Text style={{ fontSize: 12, color: color.textoSuave, lineHeight: 18 }}>
            Tus expedientes son privados: solo los ven tu cuenta y, si armás un estudio, tus colegas.{' '}
            <Link href="/privacidad" style={{ color: color.primario }}>
              Política de privacidad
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
  if (/network|fetch/i.test(m)) return 'No hay conexión con el servidor. Probá de nuevo.';
  return m;
}
