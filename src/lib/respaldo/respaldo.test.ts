import assert from 'node:assert/strict';
import { test } from 'node:test';

import { armarRespaldo } from './armar';
import { crearClave, problemaDeClave } from './clave';
import { comprobarRespaldo } from './comprobar';
import type { Servidor } from './servidor';

const CLAVE = 'K7QMR-ABCDE-FGHJK-MNPQR-STUVW';
const bytes = (s: string) => new TextEncoder().encode(s);

/** Servidor de mentira: una tabla en dos partes, otra vacía, un archivo y uno que ya no está. */
function servidor(cambios: Partial<Servidor> = {}): Servidor {
  return {
    plan: async () => ({
      tablas: [
        { esquema: 'public', tabla: 'hija', columnas: ['id', 'madre_id'] },
        { esquema: 'public', tabla: 'madre', columnas: ['id'] },
      ],
      estructura: { antes: 'create table …;', despues: 'alter table …;', sin_cubrir: [] },
    }),
    tabla: async (t, desde) =>
      t.tabla === 'madre'
        ? { csv: bytes('"id"\n'), filas: 0, siguiente: null }
        : desde
          ? { csv: bytes('"3","1"\n'), filas: 1, siguiente: null }
          : { csv: bytes('"id","madre_id"\n"1","1"\n"2","1"\n'), filas: 2, siguiente: ['2'] },
    archivos: async () => ({
      archivos: ['a/demanda.pdf', 'a/perdido.pdf'].map((ruta) => ({ deposito: 'documentos', ruta, bytes: 7, tipo: 'application/pdf' })),
      siguiente: null,
    }),
    enlaces: async (_, rutas) => new Map(rutas.map((r) => [r, r.includes('perdido') ? null : `https://ejemplo/${r}`])),
    bajar: async () => bytes('PDF-PDF'),
    terminar: async () => {},
    ...cambios,
  };
}

async function armar(s = servidor()) {
  const tubo = new TransformStream<Uint8Array, Uint8Array>();
  const blob = new Response(tubo.readable).blob();
  blob.catch(() => {});
  const r = await armarRespaldo({ servidor: s, clave: CLAVE, destino: tubo.writable, avisar: () => {} });
  return { r, blob: await blob };
}

test('la copia se abre con la clave y tiene todas las partes', async () => {
  const { r, blob } = await armar();
  assert.deepEqual({ filas: r.filas, archivos: r.archivos, faltantes: r.faltantes }, { filas: 3, archivos: 1, faltantes: 1 });
  assert.equal(r.bytes, blob.size);
  const c = await comprobarRespaldo({ archivo: blob, clave: CLAVE });
  assert.equal(c.filas, 3);
  assert.equal(c.tablas, 2);
  assert.deepEqual(c.faltantes, ['archivos/documentos/a/perdido.pdf']);
});

test('sin la clave no se ve nada, ni los nombres de los archivos', async () => {
  const { blob } = await armar();
  await assert.rejects(comprobarRespaldo({ archivo: blob, clave: 'otra-clave-cualquiera' }), /La clave no es la de este respaldo/);
  const crudo = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  for (const secreto of ['demanda', 'madre', 'create table', 'PDF-PDF', CLAVE]) assert.ok(!crudo.includes(secreto), secreto);
});

test('detecta una copia dañada o cortada', async () => {
  const { blob } = await armar();
  const danada = new Uint8Array(await blob.arrayBuffer());
  danada[Math.floor(danada.length / 2)] ^= 1;
  await assert.rejects(comprobarRespaldo({ archivo: new Blob([danada]), clave: CLAVE }), /dañado/);
  await assert.rejects(comprobarRespaldo({ archivo: blob.slice(0, blob.size - 50), clave: CLAVE }), /incompleto/);
  await assert.rejects(comprobarRespaldo({ archivo: new Blob(['hola']), clave: CLAVE }), /incompleto|no es un respaldo/);
});

test('si el servidor o el disco fallan, avisa y no termina', async () => {
  const roto = servidor({
    tabla: async () => {
      throw new Error('se cortó');
    },
  });
  await assert.rejects(armar(roto), /se cortó/);
  const destino = new WritableStream<Uint8Array>({
    write() {
      throw new Error('disco lleno');
    },
  });
  await assert.rejects(armarRespaldo({ servidor: servidor(), clave: CLAVE, destino, avisar: () => {} }), /disco lleno/);
});

test('las tablas se cargan en orden inverso: primero de las que dependen las demás', async () => {
  const { sqlDeRestauracion } = await import('./restaurar');
  const cargas = sqlDeRestauracion(await servidor().plan())['2-datos.sql'];
  assert.ok(cargas.indexOf('"madre"') < cargas.indexOf('"hija"'));
});

test('la clave que se crea sirve y no se repite', () => {
  const claves = new Set(Array.from({ length: 200 }, crearClave));
  assert.equal(claves.size, 200);
  for (const c of claves) {
    assert.match(c, /^([A-HJKMNP-Z2-9]{5}-){4}[A-HJKMNP-Z2-9]{5}$/);
    assert.equal(problemaDeClave(c), null);
  }
});

test('una clave propia tiene que ser larga y abrirse en cualquier computadora', () => {
  assert.match(problemaDeClave('corta') ?? '', /al menos/);
  assert.match(problemaDeClave('aaaaaaaaaaaaaaaaaaaa') ?? '', /repite/);
  assert.match(problemaDeClave('mañana llueve en ushuaia') ?? '', /sin acento/);
  assert.equal(problemaDeClave('faro lenga trineo canal'), null);
});
