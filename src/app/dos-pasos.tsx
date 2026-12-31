import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorDeDosPasos, leerCodigo } from '@/lib/dosPasos';
import { supabase } from '@/lib/supabase';

type Alta = { factorId: string; qr: string; secreto: string; uri: string };

/** El QR de Supabase viene como SVG sin codificar; se pasa a base64 para que lo muestre cualquier plataforma. */
function qrEnBase64(qr: string): string {
  const coma = qr.indexOf(',');
  if (coma < 0 || qr.includes(';base64,')) return qr;
  const svg = qr.slice(coma + 1);
  const bytes = new TextEncoder().encode(svg);
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return `data:image/svg+xml;base64,${btoa(binario)}`;
}

/** Si ya hay una app vinculada devuelve su id; si no, arranca el alta y devuelve el QR y la clave. */
async function prepararFactor(inscribir: boolean): Promise<{ factorId: string; alta: Alta | null }> {
  const lista = await supabase.auth.mfa.listFactors();
  if (lista.error) throw lista.error;
  if (!inscribir) {
    const verificado = lista.data.totp[0];
    if (!verificado) throw new Error('No se encontró la app autenticadora vinculada.');
    return { factorId: verificado.id, alta: null };
  }
  // Altas que quedaron a medias (se cerró la app antes de confirmar el código).
  for (const f of lista.data.all) {
    if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const r = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Plataforma jurídica',
    friendlyName: `App autenticadora ${new Date().toISOString().slice(0, 19)}`,
  });
  if (r.error) throw r.error;
  return {
    factorId: r.data.id,
    alta: {
      factorId: r.data.id,
      qr: qrEnBase64(r.data.totp.qr_code),
      secreto: r.data.totp.secret,
      uri: r.data.totp.uri,
    },
  };
}

/**
 * Segundo paso del ingreso. Si el abogado todavía no vinculó una app
 * autenticadora (Google Authenticator, Microsoft Authenticator, 1Password,
 * etc.), la vincula acá; si ya la tiene, ingresa el código de 6 dígitos.
 */
export default function DosPasos() {
  const { dosPasos, actualizarDosPasos } = useAuth();
  // Se fija al entrar: si no, al terminar el alta el estado cambia y la pantalla arrancaría de nuevo.
  const [optativa] = useState(dosPasos === 'optativa');
  const [inscribir] = useState(dosPasos === 'inscribir' || dosPasos === 'optativa');

  const [alta, setAlta] = useState<Alta | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [preparando, setPreparando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  // Al entrar (y al tocar "Probar de nuevo") busca la app ya vinculada o arranca el alta.
  useEffect(() => {
    let activo = true;
    prepararFactor(inscribir)
      .then((r) => {
        if (!activo) return;
        setError(null);
        setFactorId(r.factorId);
        setAlta(r.alta);
      })
      .catch((e: unknown) => {
        if (activo) setError(errorDeDosPasos(e instanceof Error ? e.message : String(e)));
      })
      .finally(() => {
        if (activo) setPreparando(false);
      });
    return () => {
      activo = false;
    };
  }, [inscribir, intento]);

  async function confirmar() {
    if (!factorId) return;
    const limpio = leerCodigo(codigo);
    if (!limpio) {
      setError('El código tiene 6 números.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const r = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: limpio,
      });
      if (r.error) throw r.error;
      await actualizarDosPasos();
      if (optativa) router.dismissTo('/cuenta');
      else router.replace('/');
    } catch (e) {
      setError(errorDeDosPasos(e instanceof Error ? e.message : String(e)));
      setCodigo('');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <View
          style={{
            maxWidth: 420,
            width: '100%',
            alignSelf: 'center',
            gap: 16,
            paddingTop: 24,
          }}>
          <View style={{ gap: 4 }}>
            <Titulo>Verificación en dos pasos</Titulo>
            <TextoSuave>
              {inscribir
                ? 'Para proteger los datos de tus clientes, la cuenta pide además de la contraseña un código que cambia cada 30 segundos. Vinculá una app autenticadora una sola vez.'
                : 'Ingresá el código de 6 números que muestra tu app autenticadora.'}
            </TextoSuave>
          </View>

          {preparando ? <Cargando /> : null}

          {inscribir && alta ? (
            <Tarjeta>
              <Text style={{ fontWeight: '600', color: color.texto }}>1. Agregá la cuenta en la app autenticadora</Text>
              <TextoSuave chico>
                {Platform.OS === 'web'
                  ? 'Abrí la app en tu teléfono, elegí agregar una cuenta y escaneá este código QR.'
                  : 'Si la app está en este mismo teléfono, tocá el botón. Si no, escaneá el código QR con el otro teléfono.'}
              </TextoSuave>
              {Platform.OS !== 'web' ? (
                <Boton
                  titulo="Abrir en la app autenticadora"
                  variante="secundario"
                  chico
                  onPress={() =>
                    Linking.openURL(alta.uri).catch(() =>
                      setError(
                        'No se encontró una app autenticadora en este teléfono. Instalá una o cargá la clave a mano.',
                      ),
                    )
                  }
                />
              ) : null}
              <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                <Image
                  source={{ uri: alta.qr }}
                  style={{
                    width: 180,
                    height: 180,
                    backgroundColor: '#FFFFFF',
                  }}
                  contentFit="contain"
                  accessibilityLabel="Código QR para la app autenticadora"
                />
              </View>
              <TextoSuave chico>O cargá esta clave a mano:</TextoSuave>
              <Text
                selectable
                style={{
                  fontFamily: Platform.select({
                    ios: 'Menlo',
                    default: 'monospace',
                  }),
                  fontSize: 15,
                  color: color.texto,
                  letterSpacing: 1,
                }}>
                {alta.secreto}
              </Text>
              <Text style={{ fontWeight: '600', color: color.texto, marginTop: 8 }}>
                2. Escribí el código que te muestra
              </Text>
            </Tarjeta>
          ) : null}

          {!preparando && factorId ? (
            <>
              <Campo
                etiqueta="Código de 6 números"
                value={codigo}
                onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                onSubmitEditing={confirmar}
              />
              <Boton titulo={inscribir ? 'Vincular y entrar' : 'Entrar'} onPress={confirmar} cargando={enviando} />
            </>
          ) : null}

          {error ? <Aviso texto={error} /> : null}
          {!preparando && !factorId ? (
            <Boton
              titulo="Probar de nuevo"
              variante="secundario"
              onPress={() => {
                setPreparando(true);
                setIntento((n) => n + 1);
              }}
            />
          ) : null}

          {!inscribir ? (
            <TextoSuave chico>
              ¿Perdiste el teléfono o la app autenticadora? Pedile al administrador que desvincule la app de tu cuenta;
              después vas a poder vincular una nueva.
            </TextoSuave>
          ) : null}

          {optativa ? (
            <Boton titulo="Ahora no" variante="texto" onPress={() => router.dismissTo('/cuenta')} />
          ) : (
            <Boton titulo="Salir" variante="texto" onPress={() => supabase.auth.signOut()} />
          )}
        </View>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
