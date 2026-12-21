/// <reference types="node" />
// Pruebas de avisos y calendario. Correr con: npm run test:avisos
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calendarioIcs, MAXIMO_AVISOS, planDeAvisos, type VencimientoParaAviso } from './plan';

const v = (id: string, fecha: string, titulo = 'Contestar traslado'): VencimientoParaAviso => ({
  id,
  titulo,
  fecha,
  norma: 'Ley 147 (TDF), art. 172.1',
  caso: 'Despido de un chofer',
  cliente: 'Transportes del Sur SA',
});

describe('planDeAvisos', () => {
  it('programa la víspera a las 9 y el día a las 8', () => {
    const p = planDeAvisos([v('a', '2027-03-10')], new Date(2027, 2, 1, 12));
    assert.equal(p.length, 2);
    assert.deepEqual(
      p.map((x) => [x.cuando.getDate(), x.cuando.getHours()]),
      [
        [9, 9],
        [10, 8],
      ],
    );
    assert.match(p[0].titulo, /^Mañana vence/);
    assert.match(p[1].cuerpo, /Transportes del Sur SA · Despido de un chofer/);
  });

  it('no programa avisos que ya pasaron', () => {
    const p = planDeAvisos([v('a', '2027-03-10')], new Date(2027, 2, 9, 10));
    assert.deepEqual(p.map((x) => x.id), ['a:dia']);
  });

  it('respeta el máximo y deja los más cercanos', () => {
    const muchos = Array.from({ length: 40 }, (_, i) => v(`v${i}`, `2027-04-${String((i % 28) + 1).padStart(2, '0')}`));
    const p = planDeAvisos(muchos, new Date(2027, 2, 1));
    assert.equal(p.length, MAXIMO_AVISOS);
    assert.ok(p.every((x, i) => i === 0 || x.cuando >= p[i - 1].cuando));
  });
});

describe('calendarioIcs', () => {
  it('arma un evento de día completo por vencimiento', () => {
    const ics = calendarioIcs([v('a', '2027-12-31', 'Apelar; sentencia, definitiva')], new Date(Date.UTC(2027, 0, 1)));
    assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
    assert.match(ics, /DTSTART;VALUE=DATE:20271231\r\n/);
    assert.match(ics, /DTEND;VALUE=DATE:20280101\r\n/);
    assert.match(ics, /SUMMARY:Vence: Apelar\\; sentencia\\, definitiva/);
    assert.match(ics, /UID:a@plataforma-juridica/);
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
    assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
  });
});
