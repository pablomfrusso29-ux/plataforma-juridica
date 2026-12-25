/// <reference types="node" />
// Pruebas de avisos y calendario. Correr con: npm run test:avisos
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calendarioIcs, impulsosComoVencimientos, MAXIMO_AVISOS, planDeAvisos, type CaducidadParaAviso, type VencimientoParaAviso } from './plan';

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

describe('caducidad de instancia', () => {
  const c = (lado: 'impulsar' | 'pedir', dudas = false): CaducidadParaAviso => ({
    id: 'e1',
    lado,
    fecha: '2027-05-10',
    dudas,
    norma: 'Ley 147 (TDF), art. 326.2',
    caso: 'Cobro de un pagaré',
    cliente: 'Comercio del Sur SA',
  });

  it('a quien impulsa le avisa 60, 30 y 10 días antes, la víspera y el mismo día', () => {
    const p = planDeAvisos([], new Date(2027, 1, 1), [c('impulsar')]);
    assert.deepEqual(
      p.map((x) => [x.cuando.getMonth() + 1, x.cuando.getDate()]),
      [[3, 11], [4, 10], [4, 30], [5, 9], [5, 10]],
    );
    assert.equal(p[0].titulo, 'Mové el expediente: quedan 60 días');
  });

  it('a la otra parte le avisa una vez, el día en que ya puede pedirla', () => {
    const p = planDeAvisos([], new Date(2027, 1, 1), [c('pedir')]);
    assert.deepEqual(p.map((x) => x.titulo), ['Ya podés pedir la caducidad']);
    assert.match(planDeAvisos([], new Date(2027, 1, 1), [c('pedir', true)])[0].titulo, /^Revisá/);
  });

  it('al calendario va solo lo que hay que impulsar', () => {
    assert.deepEqual(impulsosComoVencimientos([c('impulsar'), { ...c('pedir'), id: 'e2' }]).map((v) => v.id), ['caducidad-e1']);
  });
});
