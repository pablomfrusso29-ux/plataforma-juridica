import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

import { AVISO_AL_RETOMAR, datosAlRetomar } from '../../supabase/functions/_shared/retomar';

const AHORA = '2027-01-02T11:00:00.000Z';
const datos = { respuestas_hasta: '2027-01-02T10:00:00.000Z', huecos: ['otro'], cubre: { 'fallo:x': { reclamos: ['Despido'] } } };

test('con respuestas posteriores sigue donde quedó, las incluye y lo avisa', () => {
  const r = datosAlRetomar(datos, 'estrategia', '2027-01-02T10:30:00+00:00', AHORA);
  assert.deepEqual(r, { ...datos, respuestas_hasta: AHORA, huecos: ['otro', AVISO_AL_RETOMAR] });
  // Si se corta otra vez, el aviso no se repite.
  assert.deepEqual(datosAlRetomar(r!, 'estrategia', '2027-01-02T11:30:00Z', '2027-01-02T12:00:00.000Z')?.huecos, ['otro', AVISO_AL_RETOMAR]);
});

test('sin respuestas nuevas no cambia nada', () => {
  assert.equal(datosAlRetomar(datos, 'estrategia', null, AHORA), null);
  assert.equal(datosAlRetomar(datos, 'web', '2027-01-02T10:00:00+00:00', AHORA), null);
});

test('si no había buscado nada, no hay de qué avisar', () => {
  assert.deepEqual(datosAlRetomar({ solo_elegidas: true }, 'estrategia', '2027-01-02T10:30:00Z', AHORA)?.huecos, []);
  assert.deepEqual(datosAlRetomar({}, 'voces', '2027-01-02T10:30:00Z', AHORA), { respuestas_hasta: AHORA, huecos: [] });
});

test('al analizar de nuevo sigue desde la estrategia o empieza de cero, según qué cambió', async () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const desde = fn.indexOf('async function prepararBorrador');
  const codigo = ts.transpile(fn.slice(desde, fn.indexOf('\n}\n', desde) + 2), { target: ts.ScriptTarget.ES2022 });
  const preparar = new Function('HORAS_DEL_BORRADOR', 'datosAlRetomar', `${codigo}; return prepararBorrador;`)(24, datosAlRetomar);
  const correr = async (modelo: string, ultima: string, vigente = true) => {
    const hecho: { que: string; fila: any }[] = [];
    const borrador = { paso: 'estrategia', datos: { ...datos, modelo: 'sonnet' } };
    const admin = {
      from: (tabla: string) => {
        const q: any = { then: (ok: (x: unknown) => unknown) => Promise.resolve({ data: vigente ? [{}] : [], error: null }).then(ok) };
        for (const m of ['select', 'eq', 'order', 'limit', 'gt']) q[m] = () => q;
        q.maybeSingle = async () => ({ data: tabla === 'tablero_borradores' ? borrador : { updated_at: ultima } });
        q.update = (fila: unknown) => (hecho.push({ que: 'sigue', fila }), q);
        q.upsert = async (fila: unknown) => (hecho.push({ que: 'de cero', fila }), { error: null });
        return q;
      },
    };
    assert.equal(await preparar(admin, 'p', false, modelo), null);
    return hecho.at(-1)!;
  };
  const conRespuesta = await correr('sonnet', '2027-01-02T10:30:00Z');
  assert.equal(conRespuesta.que, 'sigue');
  assert.deepEqual(conRespuesta.fila.datos.cubre, datos.cubre);
  assert.ok(conRespuesta.fila.datos.huecos.includes(AVISO_AL_RETOMAR));
  const sinRespuesta = await correr('sonnet', '2027-01-02T09:00:00Z');
  assert.equal(sinRespuesta.que, 'sigue');
  assert.equal('datos' in sinRespuesta.fila, false);
  // Con otro modelo, o pasado un día, empieza de nuevo.
  for (const r of [await correr('haiku', '2027-01-02T10:30:00Z'), await correr('sonnet', '2027-01-02T10:30:00Z', false)]) {
    assert.equal(r.que, 'de cero');
    assert.equal(r.fila.paso, 'voces');
  }
});
