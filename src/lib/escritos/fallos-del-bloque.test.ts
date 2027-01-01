import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { conCitas, deOtraProvincia, guardarCitas, leerCitas, ordenarFallos, textoDeLaCita, VOCES_POR_BLOQUE, type FalloDelBloque } from './fallos-del-bloque';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

test('cada búsqueda es de un bloque que existe y usa voces del tesauro', () => {
  const carpeta = new URL('../../../supabase/migrations/', import.meta.url);
  const sql = readdirSync(carpeta).map((f) => readFileSync(new URL(f, carpeta), 'utf8')).join('\n');
  for (const [modelo, bloques] of Object.entries(VOCES_POR_BLOQUE)) {
    const d = ESCRITOS_POR_BLOQUES.find((e) => e.modelo === modelo);
    assert.ok(d, modelo);
    for (const [id, { voces }] of Object.entries(bloques)) {
      assert.ok(d.bloques.some((b) => b.id === id), `${modelo}: ${id}`);
      for (const v of voces) assert.ok(sql.includes(`'${v}'`), v);
    }
  }
});

test('primero los de Tierra del Fuego, después los nacionales', () => {
  const f = (id: string, jurisdiccion: string, tema: string | null = null, fecha = '2025-01-01'): FalloDelBloque => ({ id, jurisdiccion, tema, fecha, cita: id, voces: ['Alimentos'], voces_oficiales: null, resumen_oficial: null });
  const orden = ordenarFallos([f('mza', 'Mendoza', 'cuota provisoria', '2026-01-01'), f('tdf-costas', 'Tierra del Fuego', 'costas', '2026-01-01'), f('nac', 'Nación'), f('tdf-pro', 'Tierra del Fuego', 'cuota provisoria')], { voces: [], antes: /provisori/ });
  assert.deepEqual(orden.map((x) => x.id), ['tdf-pro', 'tdf-costas', 'nac', 'mza']);
  assert.equal(deOtraProvincia('Nación'), false);
});

test('la cita marcada va al final de su bloque, y se va con él', () => {
  const d = ESCRITOS_POR_BLOQUES.find((e) => e.modelo === 'cuidado-demanda-bloques')!;
  const v = guardarCitas({}, [{ bloque: 'reg', id: 'x-1', cita: 'Tribunal de Ejemplo, «A. c/ B.», expte. 1, 01/02/2025.', dice: 'el contacto se debe sostener.' }]);
  const con = conCitas(d.armar(v, { reg: true }), leerCitas(v));
  assert.match(con.cuerpo, /El contacto se debe sostener \(Tribunal de Ejemplo, "A\. c\/ B\.", expte\. 1, 01\/02\/2025\)\./);
  const i = con.renglones.findIndex((r) => r.partes[0]?.texto.startsWith('El contacto se debe'));
  assert.equal(con.renglones[i - 1].bloque, 'reg');
  assert.notEqual(con.renglones[i + 1].bloque, 'reg');
  assert.equal(conCitas(d.armar(v, { com: true }), leerCitas(v)).cuerpo.includes('Tribunal de Ejemplo'), false);
  assert.equal(textoDeLaCita({ cita: 'Tribunal de Ejemplo, expte. 1.', dice: '' }), 'Sobre este punto se cita: Tribunal de Ejemplo, expte. 1.');
  assert.deepEqual(leerCitas({ citas: 'roto' }), []);
});
