import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { Aviso, Boton, BotonBorrar, Campo, Etiqueta, Selector, TextoSuave } from '@/components/ui';
import {
  cambiarRol,
  crearEstudio,
  crearInvitacion,
  mensajeDeInvitacion,
  NOMBRE_ROL,
  obtenerMiEstudio,
  quitarDelEstudio,
  salirDelEstudio,
  unirseAlEstudio,
  type MiEstudio,
  type RolEstudio,
} from '@/lib/estudio';

type Mensaje = { texto: string; tono: 'urgente' | 'primario' } | null;
type RolInvitable = Exclude<RolEstudio, 'titular'>;

const ROLES_INVITABLES: { valor: RolInvitable; etiqueta: string }[] = [
  { valor: 'abogado', etiqueta: NOMBRE_ROL.abogado },
  { valor: 'secretaria', etiqueta: NOMBRE_ROL.secretaria },
];

async function compartir(texto: string) {
  if (Platform.OS === 'web') {
    const nav = globalThis.navigator as Navigator | undefined;
    if (nav?.share) {
      try {
        await nav.share({ text: texto });
        return 'compartido';
      } catch {
        // el usuario canceló: se copia igual
      }
    }
    await Clipboard.setStringAsync(texto);
    return 'copiado';
  }
  await Share.share({ message: texto });
  return 'compartido';
}

/** Sección de Cuenta: crear un estudio, sumarse con un código o administrarlo. */
export function SeccionEstudio({ userId }: { userId: string }) {
  const [estudio, setEstudio] = useState<MiEstudio | null | undefined>(undefined);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    obtenerMiEstudio(userId)
      .then(setEstudio)
      .catch((e: Error) => setMensaje({ texto: e.message, tono: 'urgente' }));
  }, [userId]);
  useEffect(cargar, [cargar]);

  async function hacer(accion: () => Promise<unknown>, ok?: string) {
    setOcupado(true);
    setMensaje(null);
    try {
      await accion();
      if (ok) setMensaje({ texto: ok, tono: 'primario' });
      cargar();
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : String(e), tono: 'urgente' });
    } finally {
      setOcupado(false);
    }
  }

  if (estudio === undefined) {
    return (
      <Seccion titulo="Estudio">
        {mensaje ? <Aviso texto={mensaje.texto} tono={mensaje.tono} /> : <TextoSuave chico>Cargando…</TextoSuave>}
      </Seccion>
    );
  }

  if (estudio === null) {
    return <SinEstudio ocupado={ocupado} mensaje={mensaje} hacer={hacer} />;
  }

  const titular = estudio.miRol === 'titular';
  return (
    <Seccion titulo={`Estudio: ${estudio.nombre}`}>
      <TextoSuave chico>
        Todos los miembros ven y trabajan los clientes, consultas, casos, expedientes, vencimientos y entrevistas del
        estudio. La secretaría no ve los honorarios, cobros ni el tiempo de los demás.
      </TextoSuave>
      {estudio.miembros.map((m) => (
        <View key={m.user_id} style={{ gap: 6, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <TextoSuave>{m.nombre || 'Sin nombre cargado'}{m.user_id === userId ? ' (vos)' : ''}</TextoSuave>
            <Etiqueta texto={NOMBRE_ROL[m.rol]} />
          </View>
          {titular && m.rol !== 'titular' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Selector
                opciones={ROLES_INVITABLES}
                valor={m.rol as RolInvitable}
                onCambio={(r) => r && r !== m.rol && hacer(() => cambiarRol(m.user_id, r), 'Rol cambiado.')}
              />
              <BotonBorrar titulo="Quitar del estudio" onConfirmar={() => hacer(() => quitarDelEstudio(m.user_id))} />
            </View>
          ) : null}
        </View>
      ))}
      {titular ? <Invitar estudio={estudio} hacer={hacer} ocupado={ocupado} /> : null}
      {mensaje ? <Aviso texto={mensaje.texto} tono={mensaje.tono} /> : null}
      <TextoSuave chico>
        {titular
          ? 'Si salís, la titularidad pasa al abogado más antiguo. Lo que cargaste sigue siendo tuyo y deja de verse en el estudio.'
          : 'Si salís, lo que cargaste sigue siendo tuyo y deja de verse en el estudio.'}
      </TextoSuave>
      <View style={{ flexDirection: 'row' }}>
        <BotonBorrar titulo="Salir del estudio" onConfirmar={() => hacer(salirDelEstudio, 'Saliste del estudio.')} />
      </View>
    </Seccion>
  );
}

function SinEstudio({
  ocupado,
  mensaje,
  hacer,
}: {
  ocupado: boolean;
  mensaje: Mensaje;
  hacer: (a: () => Promise<unknown>, ok?: string) => Promise<void>;
}) {
  const [modo, setModo] = useState<'crear' | 'unirse' | null>(null);
  const [texto, setTexto] = useState('');
  return (
    <Seccion titulo="Estudio">
      <TextoSuave chico>
        Trabajás solo: nadie más ve tus clientes ni tus casos. Si trabajás con colegas o con una secretaría, creá un
        estudio e invitalos con un código, o sumate al de otro.
      </TextoSuave>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Boton titulo="Crear un estudio" chico variante={modo === 'crear' ? 'primario' : 'secundario'} onPress={() => setModo('crear')} />
        <Boton titulo="Tengo un código" chico variante={modo === 'unirse' ? 'primario' : 'secundario'} onPress={() => setModo('unirse')} />
      </View>
      {modo === 'crear' ? (
        <>
          <Campo etiqueta="Nombre del estudio" value={texto} onChangeText={setTexto} placeholder="Estudio Jurídico del Sur" />
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="Crear"
              chico
              cargando={ocupado}
              deshabilitado={texto.trim().length < 2}
              onPress={() => hacer(() => crearEstudio(texto), 'Estudio creado. Ahora podés invitar a tus colegas.')}
            />
          </View>
        </>
      ) : null}
      {modo === 'unirse' ? (
        <>
          <Campo
            etiqueta="Código de invitación"
            value={texto}
            onChangeText={(t) => setTexto(t.toUpperCase())}
            autoCapitalize="characters"
            placeholder="ABCD2345"
            ayuda="Al sumarte, el estudio va a ver lo que ya cargaste."
          />
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="Sumarme"
              chico
              cargando={ocupado}
              deshabilitado={texto.trim().length < 6}
              onPress={() => hacer(() => unirseAlEstudio(texto), 'Listo, ya formás parte del estudio.')}
            />
          </View>
        </>
      ) : null}
      {mensaje ? <Aviso texto={mensaje.texto} tono={mensaje.tono} /> : null}
    </Seccion>
  );
}

function Invitar({
  estudio,
  hacer,
  ocupado,
}: {
  estudio: MiEstudio;
  hacer: (a: () => Promise<unknown>, ok?: string) => Promise<void>;
  ocupado: boolean;
}) {
  const [rol, setRol] = useState<RolInvitable>('abogado');
  return (
    <View style={{ gap: 8, paddingTop: 8 }}>
      <Selector etiqueta="Invitar como" opciones={ROLES_INVITABLES} valor={rol} onCambio={(r) => r && setRol(r)} />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Generar código"
          chico
          cargando={ocupado}
          onPress={() =>
            hacer(async () => {
              const codigo = await crearInvitacion(rol);
              const como = await compartir(mensajeDeInvitacion(estudio.nombre, codigo));
              return como;
            }, 'Código generado. Si no se abrió el menú para compartir, el mensaje quedó copiado: pegáselo a tu colega.')
          }
        />
      </View>
      {estudio.invitaciones.map((i) => (
        <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <TextoSuave>{i.codigo}</TextoSuave>
          <Etiqueta texto={NOMBRE_ROL[i.rol]} />
          <TextoSuave chico>vence el {new Date(i.vence).toLocaleDateString('es-AR')}</TextoSuave>
          <Boton
            titulo="Compartir"
            variante="texto"
            chico
            onPress={() => hacer(() => compartir(mensajeDeInvitacion(estudio.nombre, i.codigo)))}
          />
        </View>
      ))}
    </View>
  );
}
