// Lo que va adentro del respaldo para poder volver atrás: los archivos .sql que
// rehacen la base en un proyecto nuevo de Supabase y las instrucciones.
import type { Contenido } from './armar';
import type { Plan } from './servidor';

const nombre = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function sqlDeRestauracion({ tablas, estructura }: Plan): Record<string, string> {
  // Se copian primero las que dependen de otras; se cargan al revés, porque las
  // cuentas ya tienen sus claves puestas en el proyecto nuevo.
  const cargas = [...tablas].reverse().map(
    (t) =>
      // \copy no acepta saltos de línea.
      `\\copy ${nombre(t.esquema)}.${nombre(t.tabla)} (${t.columnas.map(nombre).join(', ')}) from 'datos/${t.esquema}.${t.tabla}.csv' with (format csv, header true, encoding 'UTF8')`,
  );
  return {
    'restaurar.sql': `-- Rehace la base completa en un proyecto NUEVO y vacío de Supabase.
-- Si algo falla no queda nada a medias. Ver LEEME.txt.
\\set ON_ERROR_STOP on
\\encoding UTF8
begin;
set local check_function_bodies = off;
set local search_path = '';
set local statement_timeout = 0;
\\ir 1-estructura.sql
\\ir 2-datos.sql
\\ir 3-cierre.sql
commit;
`,
    '1-estructura.sql': estructura.antes,
    '2-datos.sql': cargas.join('\n') + '\n',
    '3-cierre.sql': estructura.despues,
  };
}

export function instructivo(c: Pick<Contenido, 'creado' | 'tablas' | 'archivos' | 'faltantes' | 'avisos'>): string {
  const problemas = [...c.avisos, ...c.faltantes.map((f) => `No se pudo bajar: ${f}`)];
  return `RESPALDO DE LA PLATAFORMA JURÍDICA
Hecho el ${c.creado}

Este archivo contiene datos de clientes protegidos por el secreto profesional.
Si lo descomprimís, borrá la carpeta cuando termines.

QUÉ HAY ADENTRO
- base/datos/      ${c.tablas.length} tablas, una por archivo .csv (UTF-8, separado por comas: se importan en Excel)
- archivos/        ${c.archivos.length} documentos, audios y fallos, en las mismas carpetas que en la app
- base/*.sql       para rehacer la base completa
- contenido.json   lista de todo lo que se copió
${problemas.length ? `\nATENCIÓN\n${problemas.map((p) => `- ${p}`).join('\n')}\n` : ''}
QUÉ NO HAY
- El código de la app: está en GitHub.
- Las claves de los servicios (IA y transcripción): se cargan de nuevo en Supabase.
- Las sesiones abiertas: cada usuario vuelve a ingresar con su contraseña de siempre.

CÓMO SE RESTAURA (lo hace una persona con conocimientos técnicos)
1. Crear un proyecto nuevo y vacío en Supabase.
2. Abrir una terminal en la carpeta «base» y correr, con psql 15 o superior:
     psql "CADENA_DE_CONEXION_DEL_PROYECTO_NUEVO" -f restaurar.sql
3. Subir lo que hay en cada carpeta de «archivos» al depósito del mismo nombre,
   con la misma ruta. Los depósitos ya los crea el paso 2.
4. Publicar las funciones del servidor desde el código, cargar las claves de los
   servicios y apuntar la app al proyecto nuevo.
`;
}
