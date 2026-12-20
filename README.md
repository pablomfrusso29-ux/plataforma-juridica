# Plataforma jurídica

App para abogados, en celular y web: agenda de expedientes, cálculo de plazos,
escritos precargados, buscador jurídico por voz, Resolver un caso y toma de
apuntes de entrevistas. La desarrollan Pablo Russo y Claude. Primera
jurisdicción: Tierra del Fuego.

**Etapa actual (2 de 6): plazos.** Sobre la base (ingreso de usuarios,
expedientes, partes, movimientos con adjuntos, notas y vencimientos), el motor
calcula vencimientos de Tierra del Fuego con su norma y los agenda en el
expediente.

## Tecnología

- React Native con Expo (TypeScript) y Expo Router, para Android, iPhone y web.
- Supabase: base de datos Postgres, ingreso de usuarios y archivos.
- La IA y la transcripción (etapas futuras) se llaman solo desde el servidor.

## Estructura

```
src/app/                 pantallas (cada archivo es una ruta)
  ingresar.tsx           ingreso y alta de cuenta
  (app)/index.tsx        Hoy: vencimientos atrasados, de hoy y de la semana
  (app)/expedientes/     lista, alta, ficha y edición del expediente
  (app)/plazos.tsx       cálculo de plazos con norma, día por día, y agendado
  (app)/cuenta.tsx       datos de la cuenta y cierre de sesión
src/components/          piezas de interfaz y paleta (tomada de la maqueta)
src/lib/                 cliente de Supabase, sesión, consultas, fechas y tipos
src/lib/plazos/          motor de plazos: reglas con su norma, calendario y pruebas
supabase/migrations/     esquema de la base, seguridad por filas y bucket de adjuntos
supabase/tests/          prueba de la seguridad por usuario en un Postgres común
```

## Modelo de datos

Un único proyecto de Supabase con tablas por módulo. En esta etapa:

| Tabla | Qué guarda |
|---|---|
| `perfiles` | Datos del abogado (se crea solo al registrarse) |
| `expedientes` | Carátula, número, tipo (judicial o administrativo), organismo, fuero, rol del cliente, estado |
| `partes` | Partes del expediente con su rol |
| `movimientos` | Historial: cédulas, providencias, escritos, audiencias |
| `adjuntos` | Archivos de cada movimiento, guardados en el bucket privado `adjuntos` |
| `notas` | Notas internas |
| `vencimientos` | Agenda. Hoy se cargan a mano; el motor de plazos va a completar los días, el tipo de días y la norma (la base exige la norma en todo vencimiento calculado) |

Cada abogado ve y modifica solo lo suyo: lo aseguran las políticas RLS de la
base, no la app.

## Seguridad de la cuenta

- **Verificación en dos pasos obligatoria.** Después de la contraseña, la app
  pide el código de una app autenticadora (Google Authenticator, Microsoft
  Authenticator, 1Password, etc.). La primera vez se vincula en la pantalla
  `dos-pasos`. La base no entrega ni acepta datos sin ese segundo paso:
  políticas restrictivas `aal2` en todas las tablas y en Storage
  (`supabase/migrations/20261220000000_dos_pasos.sql`).
- **Sesión cifrada en el celular.** La sesión se guarda en el Llavero (iPhone)
  o el Keystore (Android) con `expo-secure-store`, solo en ese dispositivo
  (`src/lib/almacenSeguro.ts`). En la web queda en el almacenamiento del
  navegador.
- **Si un abogado pierde el teléfono:** en el panel de Supabase,
  Authentication → Users → el usuario → borrar su factor MFA. Al volver a
  ingresar vincula una app nueva.

## Puesta en marcha

1. Creá un proyecto en [Supabase](https://supabase.com/dashboard).
2. Aplicá las migraciones en orden: pegá cada archivo de `supabase/migrations/`
   en el editor SQL del panel, o con la CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROYECTO
   npx supabase db push
   ```
3. Activá la verificación en dos pasos: Authentication → Multi-Factor →
   TOTP (app autenticadora), con alta y verificación habilitadas. Sin esto
   nadie puede pasar el segundo paso y la app no muestra datos.
4. Copiá `.env.example` como `.env` y completá la URL y la clave publicable
   (Project Settings → API).
5. Instalá y arrancá:
   ```bash
   npm install
   npx expo start        # celular con Expo Go, o tecla w para web
   ```

## Probar la seguridad de la base

Con un Postgres 15 o superior local:

```bash
createdb pjtest   # (00-esquema-simulado.sql también la crea)
psql -f supabase/tests/00-esquema-simulado.sql
psql -d pjtest -f supabase/migrations/20261219000000_base_expedientes.sql
psql -d pjtest -f supabase/migrations/20261219010000_permisos_usuarios.sql
psql -d pjtest -f supabase/migrations/20261220000000_dos_pasos.sql
psql -d pjtest -f supabase/tests/10-seguridad-por-usuario.sql
psql -d pjtest -f supabase/tests/30-dos-pasos.sql
```

Las líneas marcadas «debe fallar» tienen que terminar en error.

## Motor de plazos (Tierra del Fuego)

Todo el cálculo vive en `src/lib/plazos/` y no depende de la base ni de la red.

- `reglas.ts`: cada plazo con días, tipo de días, desde qué acto corre y su
  norma con enlace. Regímenes cargados: procedimiento administrativo (Ley 141),
  contencioso administrativo (Ley 133) y Código Procesal Civil, Comercial,
  Laboral, Rural y Minero (Ley 147). Las reglas cuya fuente no es el texto
  oficial quedan marcadas `oficial: false` y la app lo muestra.
- `calendario.ts`: feriados nacionales (Ley 27.399, con el traslado del art. 6
  y el Decreto 614/2025), feriado provincial (Ley 7), días turísticos por año
  y ferias judiciales por acordada del STJ.
- `motor.ts`: cuenta desde el día siguiente a la notificación sin días
  inhábiles, da el plazo de gracia y el recorrido día por día. Ante la duda
  (días no laborables, datos que faltan) cuenta el día como hábil y avisa, así
  el vencimiento nunca queda después del real.

**Mantenimiento anual** (en `calendario.ts`): días turísticos del año
(`TURISTICOS`), traslados de feriados que caen en fin de semana
(`TRASLADOS_FIN_DE_SEMANA`) y ferias judiciales de verano e invierno
(`FERIAS_JUDICIALES`). Mientras falten, el cálculo lo avisa.

```bash
npm run test:plazos
```

## Controles antes de subir cambios

```bash
npx tsc --noEmit
npx expo lint
```

## Reglas del proyecto

- La app se escribe desde cero, sin material, datos ni código del Tribunal de Cuentas.
- Cada regla de plazos lleva su norma. Nunca se inventan fallos, normas ni citas.
- En ejemplos se usan partes inventadas o roles, nunca personas reales.
