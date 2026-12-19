# Plataforma jurídica

App para abogados, en celular y web: agenda de expedientes, cálculo de plazos,
escritos precargados, buscador jurídico por voz, Resolver un caso y toma de
apuntes de entrevistas. La desarrollan Pablo Russo y Claude. Primera
jurisdicción: Tierra del Fuego.

**Etapa actual (1 de 6): base.** Ingreso de usuarios, expedientes, partes,
movimientos con adjuntos, notas y vencimientos cargados a mano.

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
  (app)/cuenta.tsx       datos de la cuenta y cierre de sesión
src/components/          piezas de interfaz y paleta (tomada de la maqueta)
src/lib/                 cliente de Supabase, sesión, consultas, fechas y tipos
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

## Puesta en marcha

1. Creá un proyecto en [Supabase](https://supabase.com/dashboard).
2. Aplicá las migraciones en orden: pegá cada archivo de `supabase/migrations/`
   en el editor SQL del panel, o con la CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROYECTO
   npx supabase db push
   ```
3. Copiá `.env.example` como `.env` y completá la URL y la clave publicable
   (Project Settings → API).
4. Instalá y arrancá:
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
psql -d pjtest -f supabase/tests/10-seguridad-por-usuario.sql
```

Las líneas marcadas «debe fallar» tienen que terminar en error.

## Controles antes de subir cambios

```bash
npx tsc --noEmit
npx expo lint
```

## Reglas del proyecto

- La app se escribe desde cero, sin material, datos ni código del Tribunal de Cuentas.
- Cada regla de plazos lleva su norma. Nunca se inventan fallos, normas ni citas.
- En ejemplos se usan partes inventadas o roles, nunca personas reales.
