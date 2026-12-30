import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leerPapeles, lugarDe, ordenarPapeles } from '../../supabase/functions/_shared/papeles';

// Datos inventados.
const docs = [
  { nombre: 'Demanda.pdf', esPdf: true },
  { nombre: 'Recibo.jpg', esPdf: false },
];
const dato = (documento: string, valor: string, pasaje = 'frase') => ({ documento, dato: 'Fecha de ingreso', valor, quien: 'contraparte', pasaje, aclaracion: '' });

test('guarda la hoja si la frase está, y avisa si no se encontró', () => {
  const p = ordenarPapeles({ datos: [dato('D1', '1 de marzo'), dato('D1', '3 de mayo', 'no está')], contradicciones: [] }, docs, (_, t) => (t === 'frase' ? 2 : null));
  assert.deepEqual([p.datos[0].id, p.datos[0].pagina, p.datos[0].pasaje, p.datos[0].nota], ['D1', 2, 'frase', null]);
  assert.equal(lugarDe(p.datos[0]), 'Demanda.pdf, hoja 2');
  assert.equal(p.datos[1].pasaje, null);
  assert.match(p.datos[1].nota!, /controlalo en el original/);
});

test('un documento que no existe se saca y las contradicciones siguen al dato correcto', () => {
  const p = ordenarPapeles(
    { datos: [dato('D9', 'x'), dato('D1', '1 de marzo'), dato('D2', '1 de junio')], contradicciones: [{ tema: 'Ingreso', datos: [2, 3] }, { tema: 'Otro', datos: [1, 2] }] },
    docs,
    () => 1,
  );
  assert.deepEqual(p.datos.map((d) => d.valor), ['1 de marzo', '1 de junio']);
  assert.deepEqual(p.contradicciones, [{ tema: 'Ingreso', datos: ['D1', 'D2'] }]);
  // Una foto no tiene hojas.
  assert.equal(p.datos[1].pagina, null);
});

test('dos datos iguales no son una contradicción', () => {
  assert.deepEqual(ordenarPapeles({ datos: [dato('D1', 'Marzo'), dato('D2', 'marzo')], contradicciones: [{ tema: 'Ingreso', datos: [1, 2] }] }, docs, () => 1).contradicciones, []);
});

test('un caso anterior, o sin la migración, no trae nada', () => {
  assert.deepEqual(leerPapeles(undefined), { datos: [], contradicciones: [] });
  assert.deepEqual(leerPapeles({}), { datos: [], contradicciones: [] });
});
