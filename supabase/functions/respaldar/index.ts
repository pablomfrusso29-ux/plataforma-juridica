// Función del servidor: entrega por partes todo lo que hay en la app, para que
// el administrador lo guarde cifrado en su computadora.
//
// Una función del servidor tiene 2 segundos de procesador y 256 MB de memoria,
// así que no arma el archivo: el navegador va pidiendo las partes, las cifra y
// las escribe en el disco. La clave del respaldo nunca llega hasta acá.
//
//   { accion: 'abrir', clave_cuenta }        confirma quién es y da un permiso de 3 horas
//   { accion: 'plan', respaldo }             estructura de la base y lista de tablas
//   { accion: 'tabla', respaldo, esquema, tabla, desde? }   filas en CSV, de a unos MB
//   { accion: 'archivos', respaldo, desde? } lista de archivos de los depósitos
//   { accion: 'enlaces', respaldo, deposito, rutas }  enlaces de descarga por 10 minutos
//   { accion: 'terminar', respaldo, bytes, filas, archivos, faltantes, comprobado }
//
// Quién es administrador se lee de la base en cada pedido, no de la sesión: si
// se le quita el permiso, se corta en el momento. No usa secretos propios.
// Todo en un único archivo para poder pegarlo en el editor del panel.

import postgres from 'npm:postgres@3.4.7';

/** Tamaño aproximado de cada parte de una tabla. */
const BYTES_POR_PARTE = 3_000_000;
const FILAS_POR_PARTE = 5000;
const ARCHIVOS_POR_PARTE = 1000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'x-siguiente, x-filas',
  'Cache-Control': 'no-store',
};

class ErrorPedido extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** Lee una clave de Supabase: el formato nuevo (JSON con nombre) o el anterior. */
function clave(nuevas: string, vieja: string): string {
  try {
    const k = JSON.parse(Deno.env.get(nuevas) ?? '{}') as Record<string, string>;
    const elegida = k.default ?? Object.values(k)[0];
    if (elegida) return elegida;
  } catch {
    // formato inesperado: probar la clave anterior
  }
  const v = Deno.env.get(vieja);
  if (!v) throw new Error('Falta la clave de Supabase.');
  return v;
}

const URL_BASE = () => Deno.env.get('SUPABASE_URL')!;
const claveServicio = () => clave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const clavePublica = () => clave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2, idle_timeout: 20, onnotice: () => {} });

// --- Quién pide --------------------------------------------------------------

type Usuario = { id: string; email: string };

async function dosPasosObligatorio(): Promise<boolean> {
  const [hay] = await sql`select to_regclass('public.ajustes_app') is not null as si`;
  if (!hay.si) return false; // la base todavía no tiene la migración
  const [fila] = await sql`select public.dos_pasos_obligatorio() as si`;
  return fila.si === true;
}

async function administrador(req: Request): Promise<Usuario> {
  const autorizacion = req.headers.get('Authorization') ?? '';
  const r = await fetch(`${URL_BASE()}/auth/v1/user`, { headers: { Authorization: autorizacion, apikey: clavePublica() } });
  if (!r.ok) {
    await r.body?.cancel();
    throw new ErrorPedido(401, 'Tu sesión venció. Volvé a ingresar.');
  }
  const u = (await r.json()) as {
    id: string;
    email?: string;
    app_metadata?: Record<string, unknown>;
    factors?: { status: string }[] | null;
  };
  if (u.app_metadata?.administrador !== true) throw new ErrorPedido(403, 'Solo el administrador puede hacer el respaldo.');
  // Si activó la verificación en dos pasos, o es obligatoria, la sesión tiene que haberla pasado.
  if (u.factors?.some((f) => f.status === 'verified') || (await dosPasosObligatorio())) {
    const parte = autorizacion.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/') ?? '';
    const datos = JSON.parse(atob(parte.padEnd(Math.ceil(parte.length / 4) * 4, '='))) as { aal?: string };
    if (datos.aal !== 'aal2') throw new ErrorPedido(403, 'Falta la verificación en dos pasos. Cerrá sesión y volvé a ingresar.');
  }
  return { id: u.id, email: u.email ?? '' };
}

/** Una sesión abierta no alcanza para llevarse los datos de todos: pide la contraseña. */
async function confirmarContrasena(u: Usuario, contrasena: unknown) {
  if (typeof contrasena !== 'string' || !contrasena) throw new ErrorPedido(400, 'Escribí la contraseña de tu cuenta.');
  const r = await fetch(`${URL_BASE()}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: clavePublica(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: u.email, password: contrasena }),
  });
  if (!r.ok) {
    await r.body?.cancel();
    if (r.status === 429) throw new ErrorPedido(429, 'Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.');
    if (r.status >= 500) throw new ErrorPedido(502, 'No se pudo comprobar la contraseña. Probá de nuevo.');
    throw new ErrorPedido(400, 'Esa no es la contraseña de tu cuenta.');
  }
  const { access_token } = (await r.json()) as { access_token: string };
  // La sesión que se abrió para comprobar no se usa: se cierra.
  await fetch(`${URL_BASE()}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, apikey: clavePublica() },
  })
    .then((x) => x.body?.cancel())
    .catch(() => {});
}

async function permiso(u: Usuario, id: unknown): Promise<string> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw new ErrorPedido(400, 'Falta el permiso del respaldo.');
  const [fila] = await sql`select 1 from public.respaldos
    where id = ${id} and user_id = ${u.id} and terminado_at is null and vence_at > now()`;
  if (!fila) throw new ErrorPedido(403, 'El permiso para este respaldo venció. Empezá uno nuevo.');
  return id;
}

// --- La base -----------------------------------------------------------------

/** Esquemas que maneja Supabase o Postgres: un proyecto nuevo ya los trae. */
const ESQUEMAS_AJENOS = [
  'information_schema', 'auth', 'storage', 'realtime', 'vault', 'extensions', 'graphql', 'graphql_public', 'pgbouncer',
  'supabase_migrations', 'supabase_functions', 'cron', 'net', 'pgsodium', 'pgsodium_masks', 'pgmq',
];
/** De las cuentas se copia lo que hace falta para volver a entrar; las sesiones abiertas, no. */
const TABLAS_DE_CUENTAS = ['users', 'identities', 'mfa_factors'];

type Tabla = { esquema: string; tabla: string; columnas: string[]; pk: string[]; tipos: string[] };

const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;
const nombre = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Todas las tablas a copiar, primero las que dependen de otras: si algo cambia en el medio, lo que nombran ya va a estar. */
async function tablas(): Promise<Tabla[]> {
  const filas = await sql<(Tabla & { oid: number; padres: number[] })[]>`
    select c.oid::int as oid, n.nspname as esquema, c.relname as tabla,
      array(select a.attname::text from pg_attribute a
        where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' order by a.attnum) as columnas,
      array(select a.attname::text from pg_index i cross join unnest(i.indkey) with ordinality k(n, orden)
        join pg_attribute a on a.attrelid = c.oid and a.attnum = k.n where i.indrelid = c.oid and i.indisprimary order by k.orden) as pk,
      array(select format_type(a.atttypid, a.atttypmod) from pg_index i cross join unnest(i.indkey) with ordinality k(n, orden)
        join pg_attribute a on a.attrelid = c.oid and a.attnum = k.n where i.indrelid = c.oid and i.indisprimary order by k.orden) as tipos,
      array(select f.confrelid::int from pg_constraint f where f.conrelid = c.oid and f.contype = 'f' and f.confrelid <> c.oid) as padres
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and (
      (n.nspname !~ '^pg_' and n.nspname <> all (${ESQUEMAS_AJENOS}))
      or (n.nspname = 'auth' and c.relname = any (${TABLAS_DE_CUENTAS})))
    order by 2, 3`;
  const porOid = new Map(filas.map((f) => [f.oid, f]));
  const orden: Tabla[] = [];
  const vistas = new Set<number>();
  const visitar = (f: (typeof filas)[number]) => {
    if (vistas.has(f.oid)) return;
    vistas.add(f.oid);
    for (const p of f.padres) if (porOid.has(p)) visitar(porOid.get(p)!);
    orden.push({ esquema: f.esquema, tabla: f.tabla, columnas: f.columnas, pk: f.pk, tipos: f.tipos });
  };
  filas.forEach(visitar);
  return orden.reverse();
}

/** Una parte de una tabla en CSV (con encabezado solo en la primera) y desde dónde sigue. */
async function parteDeTabla(esquema: unknown, tabla: unknown, desde: unknown) {
  const t = (await tablas()).find((x) => x.esquema === esquema && x.tabla === tabla);
  if (!t) throw new ErrorPedido(404, 'Esa tabla no está en la base.');
  const origen = `${nombre(t.esquema)}.${nombre(t.tabla)}`;
  const claves = t.pk.map(nombre).join(', ');
  const tupla = (v: string[]) => `(${v.map((x, i) => `${literal(x)}::${t.tipos[i]}`).join(', ')})`;
  const sigue = Array.isArray(desde) && desde.length === t.pk.length && t.pk.length > 0 && desde.every((x) => typeof x === 'string');
  if (desde != null && !sigue) throw new ErrorPedido(400, 'El punto de partida no es válido.');
  const condiciones = sigue ? [`(${claves}) > ${tupla(desde as string[])}`] : [];

  return await sql.begin('isolation level repeatable read read only', async (tx) => {
    let filas: number;
    let siguiente: string[] | null = null;
    if (t.pk.length) {
      const donde = condiciones.length ? `where ${condiciones[0]}` : '';
      const [corte] = await tx.unsafe(`
        with parte as (
          select ${claves}, row_number() over (order by ${claves}) as n,
            sum(octet_length(t::text)) over (order by ${claves}) as bytes
          from (select * from ${origen} ${donde} order by ${claves} limit ${FILAS_POR_PARTE}) t
        ), entra as (select * from parte where n = 1 or bytes <= ${BYTES_POR_PARTE})
        select n::int as filas, array[${t.pk.map((p) => `${nombre(p)}::text`).join(', ')}] as hasta,
          n < (select max(n) from parte) or n = ${FILAS_POR_PARTE} as mas
        from entra order by n desc limit 1`);
      filas = corte?.filas ?? 0;
      if (corte?.mas) siguiente = corte.hasta;
      if (corte) condiciones.push(`(${claves}) <= ${tupla(corte.hasta)}`);
    } else {
      const [c] = await tx.unsafe(`select count(*)::int as filas from ${origen}`);
      filas = c.filas;
    }
    // El CSV lo escribe Postgres y llega en una sola respuesta. No se usa COPY: con
    // esta librería, leer su resultado puede dejar trabada la conexión.
    // Sin comillas es nulo; con comillas y vacío es un texto vacío, igual que en COPY.
    const celda = (x: string) => `case when ${x} is null then '' else '"' || replace(${x}::text, '"', '""') || '"' end`;
    const donde = condiciones.length ? `where ${condiciones.join(' and ')}` : '';
    const [r] = await tx.unsafe(
      `select string_agg(${t.columnas.map((x) => celda(nombre(x))).join(` || ',' || `)}, E'\\n' ${claves ? `order by ${claves}` : ''}) as csv from ${origen} ${donde}`,
    );
    const encabezado = sigue ? '' : `${t.columnas.map(nombre).join(',')}\n`;
    return { csv: encabezado + (r.csv === null ? '' : `${r.csv}\n`), filas, siguiente };
  });
}

/**
 * Lo necesario para volver a crear la base en un proyecto nuevo de Supabase:
 * `antes` de cargar los datos (tipos, funciones, tablas) y `despues` (claves,
 * índices, vistas, disparadores, políticas de seguridad y permisos).
 */
async function estructura(): Promise<{ antes: string; despues: string; sin_cubrir: string[] }> {
  return await sql.begin('isolation level repeatable read read only', async (tx) => {
    // Con el camino vacío, Postgres escribe todos los nombres con su esquema.
    await tx`select set_config('search_path', '', true)`;
    const lista = async (consulta: string) => (await tx.unsafe(consulta)).map((f) => String(f.s));
    const ajenos = `array[${ESQUEMAS_AJENOS.map(literal).join(',')}]::text[]`;
    const propio = (n: string) => `(${n}.nspname !~ '^pg_' and ${n}.nspname <> all (${ajenos}))`;
    // Nada que pertenezca a una extensión: lo crea la propia extensión.
    const suelto = (clase: string, oid: string) =>
      `not exists (select 1 from pg_catalog.pg_depend d where d.classid = 'pg_catalog.${clase}'::regclass and d.objid = ${oid} and d.deptype = 'e')`;
    const rel = `format('%I.%I', n.nspname, c.relname)`;

    const esquemas = await lista(`select format('create schema if not exists %I;', n.nspname) s from pg_namespace n where ${propio('n')} order by 1`);
    const extensiones = await lista(`select format('create schema if not exists %1$I; create extension if not exists %2$I with schema %1$I;', n.nspname, e.extname) s
      from pg_extension e join pg_namespace n on n.oid = e.extnamespace
      where e.extname not in ('plpgsql', 'supabase_vault', 'pg_stat_statements', 'pg_cron', 'pg_net') order by 1`);
    const enumerados = await lista(`select format('create type %I.%I as enum (%s);', n.nspname, t.typname,
        (select string_agg(quote_literal(e.enumlabel), ', ' order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid)) s
      from pg_type t join pg_namespace n on n.oid = t.typnamespace where t.typtype = 'e' and ${propio('n')} and ${suelto('pg_type', 't.oid')} order by 1`);
    const secuencias = await lista(`select format('create sequence %s as %s increment %s minvalue %s maxvalue %s start %s cache %s%s;', ${rel},
        format_type(q.seqtypid, null), q.seqincrement, q.seqmin, q.seqmax, q.seqstart, q.seqcache, case when q.seqcycle then ' cycle' else '' end) s
      from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_sequence q on q.seqrelid = c.oid
      where ${propio('n')} and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'i') order by 1`);
    // Una función que recibe o devuelve filas de una tabla va después de crearla.
    const usaTabla = `exists (select 1 from unnest(p.proargtypes::oid[] || coalesce(p.proallargtypes, '{}') || p.prorettype) a(t)
      join pg_type ty on ty.oid = a.t left join pg_type el on el.oid = ty.typelem
      where ty.typrelid <> 0 or coalesce(el.typrelid, 0) <> 0)`;
    const funciones = (conTabla: boolean) =>
      lista(`select pg_get_functiondef(p.oid) || ';' s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where p.prokind in ('f', 'p') and ${propio('n')} and ${suelto('pg_proc', 'p.oid')} and ${conTabla ? '' : 'not '}${usaTabla} order by p.oid`);
    const creadas = await lista(`select format(E'create table %s (\\n%s\\n);', ${rel}, (
        select string_agg(format('  %I %s%s%s%s', a.attname, format_type(a.atttypid, a.atttypmod),
          case when a.attcollation <> ty.typcollation then (select format(' collate %I.%I', cn.nspname, co.collname)
            from pg_collation co join pg_namespace cn on cn.oid = co.collnamespace where co.oid = a.attcollation) else '' end,
          case when a.attgenerated = 's' then ' generated always as (' || pg_get_expr(ad.adbin, ad.adrelid) || ') stored'
               when a.attidentity <> '' then (select format(' generated %s as identity (increment %s minvalue %s maxvalue %s start %s)',
                 case a.attidentity when 'a' then 'always' else 'by default' end, q.seqincrement, q.seqmin, q.seqmax, q.seqstart)
                 from pg_sequence q where q.seqrelid = pg_get_serial_sequence(${rel}, a.attname)::regclass)
               when ad.adbin is not null then ' default ' || pg_get_expr(ad.adbin, ad.adrelid) else '' end,
          case when a.attnotnull then ' not null' else '' end), E',\\n' order by a.attnum)
        from pg_attribute a join pg_type ty on ty.oid = a.atttypid left join pg_attrdef ad on ad.adrelid = a.attrelid and ad.adnum = a.attnum
        where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)) s
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and ${propio('n')} order by c.oid`);
    const depositos = await lista(`select format('insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (%L, %L, %L, %L, %L::text[]) on conflict (id) do nothing;',
        id, name, public, file_size_limit, allowed_mime_types) s from storage.buckets order by id`);

    const valores: string[] = [];
    for (const q of await tx.unsafe(`select format('%I.%I', schemaname, sequencename) as s, last_value::text as v from pg_sequences
        where last_value is not null and schemaname !~ '^pg_' and schemaname <> all (${ajenos}) order by 1`)) {
      valores.push(`select pg_catalog.setval(${literal(q.s)}, ${q.v}, true);`);
    }
    const restricciones = (foraneas: boolean) =>
      lista(`select format('alter table %s add constraint %I %s;', ${rel}, k.conname, pg_get_constraintdef(k.oid)) s
        from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
        where ${propio('n')} and k.contype in (${foraneas ? "'f'" : "'p', 'u', 'x', 'c'"})
        order by position(k.contype::text in 'puxcf'), k.oid`);
    const indices = await lista(`select pg_get_indexdef(i.indexrelid) || ';' s from pg_index i join pg_class c on c.oid = i.indrelid join pg_namespace n on n.oid = c.relnamespace
      where ${propio('n')} and c.relkind = 'r' and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid and k.contype in ('p', 'u', 'x')) order by i.indexrelid`);
    // Las opciones de la vista importan: security_invoker es lo que respeta la seguridad por filas.
    const vistas = await lista(`select format(E'create view %s%s as\\n%s', ${rel},
        case when c.reloptions is null then '' else ' with (' || array_to_string(c.reloptions, ', ') || ')' end, pg_get_viewdef(c.oid)) s
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'v' and ${propio('n')} and ${suelto('pg_class', 'c.oid')} order by c.oid`);
    // Los propios, y los que la app puso sobre las cuentas y los archivos.
    const disparadores = await lista(`select pg_get_triggerdef(t.oid) || ';' || case t.tgenabled when 'D' then format(' alter table %s disable trigger %I;', ${rel}, t.tgname) else '' end s
      from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
        join pg_proc p on p.oid = t.tgfoid join pg_namespace pn on pn.oid = p.pronamespace
      where not t.tgisinternal and ${propio('pn')} order by t.oid`);
    const seguridad = await lista(`select format('alter table %s enable row level security;', ${rel}) || case when c.relforcerowsecurity then format(' alter table %s force row level security;', ${rel}) else '' end s
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and c.relrowsecurity and ${propio('n')} order by c.oid`);
    const politicas = await lista(`select format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd,
        (select string_agg(case when r = 'public' then 'public' else quote_ident(r) end, ', ') from unnest(roles) r),
        case when qual is null then '' else ' using (' || qual || ')' end, case when with_check is null then '' else ' with check (' || with_check || ')' end) s
      from pg_policies where schemaname = 'storage' or (schemaname !~ '^pg_' and schemaname <> all (${ajenos})) order by schemaname, tablename, policyname`);

    // Permisos: se quita todo lo que el proyecto nuevo dé solo y se otorga lo que había.
    const quienes = `(x.grantee = 0 or r.rolname in ('anon', 'authenticated', 'service_role'))`;
    const aQuien = `case when x.grantee = 0 then 'public' else quote_ident(r.rolname) end`;
    const todos = 'public, anon, authenticated, service_role';
    const quitados = await lista(`
      select format('revoke all on schema %I from ${todos};', n.nspname) s from pg_namespace n where ${propio('n')}
      union all select format('revoke all on %s %s from ${todos};', case c.relkind when 'S' then 'sequence' else 'table' end, ${rel})
        from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'v', 'S') and ${propio('n')} and ${suelto('pg_class', 'c.oid')}
      union all select format('revoke all on routine %s from ${todos};', p.oid::regprocedure)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prokind in ('f', 'p') and ${propio('n')} and ${suelto('pg_proc', 'p.oid')}`);
    const otorgados = await lista(`
      select format('grant %s on schema %I to %s;', x.privilege_type, n.nspname, ${aQuien}) s
        from pg_namespace n cross join aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) x left join pg_roles r on r.oid = x.grantee where ${propio('n')} and ${quienes}
      union all select format('grant %s on %s %s to %s;', string_agg(x.privilege_type, ', '), case c.relkind when 'S' then 'sequence' else 'table' end, ${rel}, ${aQuien})
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
          cross join aclexplode(coalesce(c.relacl, acldefault(case c.relkind when 'S' then 's' else 'r' end::"char", c.relowner))) x left join pg_roles r on r.oid = x.grantee
        where c.relkind in ('r', 'v', 'S') and ${propio('n')} and ${suelto('pg_class', 'c.oid')} and ${quienes} group by c.relkind, n.nspname, c.relname, x.grantee, r.rolname
      union all select format('grant %s (%I) on table %s to %s;', x.privilege_type, a.attname, ${rel}, ${aQuien})
        from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace cross join aclexplode(a.attacl) x left join pg_roles r on r.oid = x.grantee
        where a.attacl is not null and not a.attisdropped and ${propio('n')} and ${quienes}
      union all select format('grant execute on routine %s to %s;', p.oid::regprocedure, ${aQuien})
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x left join pg_roles r on r.oid = x.grantee
        where p.prokind in ('f', 'p') and ${propio('n')} and ${suelto('pg_proc', 'p.oid')} and ${quienes}`);

    const comentarios = await lista(`
      select format('comment on %s %s is %L;', case c.relkind when 'v' then 'view' else 'table' end, ${rel}, d.description) s
        from pg_description d join pg_class c on c.oid = d.objoid and d.classoid = 'pg_class'::regclass and d.objsubid = 0 join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'v') and ${propio('n')}
      union all select format('comment on column %s.%I is %L;', ${rel}, a.attname, d.description)
        from pg_description d join pg_class c on c.oid = d.objoid and d.classoid = 'pg_class'::regclass and d.objsubid > 0 join pg_attribute a on a.attrelid = c.oid and a.attnum = d.objsubid join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'v') and ${propio('n')}
      union all select format('comment on function %s is %L;', p.oid::regprocedure, d.description)
        from pg_description d join pg_proc p on p.oid = d.objoid and d.classoid = 'pg_proc'::regclass join pg_namespace n on n.oid = p.pronamespace where p.prokind = 'f' and ${propio('n')} and ${suelto('pg_proc', 'p.oid')}`);

    // Si un día la base usa algo que esta copia no sabe rehacer, que avise en vez de perderlo.
    const sin_cubrir = await lista(`
      select format('%s %s', case c.relkind when 'm' then 'vista materializada' when 'p' then 'tabla particionada' when 'f' then 'tabla externa' else 'tipo compuesto' end, ${rel}) s
        from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('m', 'p', 'f', 'c') and ${propio('n')} and ${suelto('pg_class', 'c.oid')}
      union all select format('tipo %I.%I', n.nspname, t.typname) from pg_type t join pg_namespace n on n.oid = t.typnamespace where t.typtype in ('d', 'r') and ${propio('n')} and ${suelto('pg_type', 't.oid')}
      union all select format('función de agregado %s', p.oid::regprocedure) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prokind in ('a', 'w') and ${propio('n')} and ${suelto('pg_proc', 'p.oid')}
      union all select format('columna generada %s.%I', ${rel}, a.attname) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace where a.attgenerated not in ('', 's') and ${propio('n')}
      union all select format('regla %I', w.rulename) from pg_rewrite w join pg_class c on c.oid = w.ev_class join pg_namespace n on n.oid = c.relnamespace where w.rulename <> '_RETURN' and ${propio('n')}`);

    const juntar = (...grupos: string[][]) => grupos.map((g) => g.join('\n')).filter(Boolean).join('\n\n') + '\n';
    return {
      antes: juntar(esquemas, extensiones, enumerados, secuencias, await funciones(false), creadas, await funciones(true), depositos),
      despues: juntar(valores, await restricciones(false), indices, await restricciones(true), vistas, disparadores, seguridad, politicas, quitados, otorgados, comentarios),
      sin_cubrir,
    };
  });
}

// --- Los archivos ------------------------------------------------------------

async function listarArchivos(desde: unknown) {
  const [deposito, ruta] = Array.isArray(desde) && desde.length === 2 ? desde.map(String) : ['', ''];
  const filas = await sql`
    select bucket_id as deposito, name as ruta, coalesce((metadata ->> 'size')::float8, 0) as bytes, metadata ->> 'mimetype' as tipo
    from storage.objects where (bucket_id, name) > (${deposito}, ${ruta}) order by bucket_id, name limit ${ARCHIVOS_POR_PARTE}`;
  const ultimo = filas.at(-1);
  return { archivos: filas, siguiente: filas.length === ARCHIVOS_POR_PARTE && ultimo ? [ultimo.deposito, ultimo.ruta] : null };
}

async function enlaces(deposito: unknown, rutas: unknown) {
  if (typeof deposito !== 'string' || !Array.isArray(rutas) || !rutas.length || rutas.length > 100 || !rutas.every((r) => typeof r === 'string')) {
    throw new ErrorPedido(400, 'La lista de archivos no es válida.');
  }
  const k = claveServicio();
  const r = await fetch(`${URL_BASE()}/storage/v1/object/sign/${encodeURIComponent(deposito)}`, {
    method: 'POST',
    // Las claves nuevas (sb_secret_…) van solo en apikey; la anterior es un JWT y va en los dos.
    headers: { apikey: k, ...(k.startsWith('sb_') ? {} : { Authorization: `Bearer ${k}` }), 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 600, paths: rutas }),
  });
  if (!r.ok) throw new Error(`Depósito ${deposito}: ${r.status} ${await r.text()}`);
  const lista = (await r.json()) as { path: string; signedURL: string | null }[];
  // Camino relativo: el navegador le pone la dirección pública del proyecto.
  return { enlaces: lista.map((x) => ({ ruta: x.path, camino: x.signedURL ? `/storage/v1${x.signedURL}` : null })) };
}

const entero = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  try {
    const u = await administrador(req);
    const c = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    if (c.accion === 'abrir') {
      await confirmarContrasena(u, c.clave_cuenta);
      const [fila] = await sql`insert into public.respaldos (user_id) values (${u.id}) returning id`;
      return responder(200, { respaldo: fila.id });
    }

    const id = await permiso(u, c.respaldo);
    switch (c.accion) {
      case 'plan':
        return responder(200, {
          tablas: (await tablas()).map(({ esquema, tabla, columnas }) => ({ esquema, tabla, columnas })),
          estructura: await estructura(),
        });
      case 'tabla': {
        const p = await parteDeTabla(c.esquema, c.tabla, c.desde);
        return new Response(p.csv, {
          headers: {
            ...CORS,
            'Content-Type': 'text/csv; charset=utf-8',
            'x-filas': String(p.filas),
            ...(p.siguiente ? { 'x-siguiente': encodeURIComponent(JSON.stringify(p.siguiente)) } : {}),
          },
        });
      }
      case 'archivos':
        return responder(200, await listarArchivos(c.desde));
      case 'enlaces':
        return responder(200, await enlaces(c.deposito, c.rutas));
      case 'terminar':
        await sql`update public.respaldos set terminado_at = now(), bytes = ${entero(c.bytes)}, filas = ${entero(c.filas)},
          archivos = ${entero(c.archivos)}, faltantes = ${entero(c.faltantes)}, comprobado = ${c.comprobado === true} where id = ${id}`;
        return responder(200, { ok: true });
      default:
        return responder(400, { error: 'No se entiende el pedido.' });
    }
  } catch (e) {
    if (e instanceof ErrorPedido) return responder(e.estado, { error: e.message });
    console.error('respaldar', e instanceof Error ? e.message : String(e));
    return responder(500, { error: 'El servidor no pudo preparar esta parte del respaldo.' });
  }
});
