import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { bloqueDeDefensas, conDecision, conDefensa, defensasDelCaso, llevaDefensas, ordenarDefensas } from '../../supabase/functions/_shared/defensas';

const d = (titulo: string, rol: string) => ({ titulo, rol, sostiene: `Sostiene ${titulo}.`, requiere: '', en_contra: `Contra ${titulo}.` });
const estrategia = [
  { paso: 'Contestar', escrito: 'contestacion-demanda', defensas: [d('Prescripción', 'aparte'), d('Los telegramas', 'subsidiaria'), d('El contrato venció', 'principal'), d('Los montos', 'subsidiaria')] },
  { paso: 'Pedir recibos', escrito: null, defensas: [] },
];
const ver = (dec: Record<string, string> | null) => defensasDelCaso(estrategia, dec).map((x) => `${x.titulo}/${x.sacada ? 'sacada' : x.rol}`);

test('van la principal, las subsidiarias en su orden y las que no dependen de ninguna', () => {
  assert.deepEqual(ver(null), ['El contrato venció/principal', 'Los telegramas/subsidiaria', 'Los montos/subsidiaria', 'Prescripción/aparte']);
  // Dos principales, repetidas y basura: queda una sola principal.
  assert.deepEqual(ordenarDefensas([d('A', 'principal'), d('B', 'principal'), d('a', 'aparte'), null, {}]).map((x) => x.rol), ['principal', 'subsidiaria']);
  assert.deepEqual(defensasDelCaso(['texto viejo', { paso: 'x' }], {}), []);
});

test('al sacar la principal, la que sigue ocupa su lugar, y se puede volver atrás', () => {
  const sin = conDefensa({ Otra: 'x' }, 'El contrato venció', true);
  assert.deepEqual(ver(sin), ['Los telegramas/principal', 'Los montos/subsidiaria', 'Prescripción/aparte', 'El contrato venció/sacada']);
  assert.deepEqual(conDefensa(sin, 'el contrato  VENCIÓ', false), { Otra: 'x' });
});

test('quien redacta recibe las que van, en orden, y sabe cuáles se sacaron', () => {
  const t = bloqueDeDefensas(estrategia, conDefensa({}, 'Los montos', true));
  assert.match(t, /1\. Principal: El contrato venció\.[\s\S]*2\. En subsidio: Los telegramas\.[\s\S]*3\. Aparte: Prescripción\./);
  assert.match(t, /sacó estas: no las plantees, ni siquiera en subsidio: «Los montos»/);
  assert.equal(bloqueDeDefensas([], {}), '');
  assert.ok(llevaDefensas(estrategia, 'contestacion-demanda') && !llevaDefensas(estrategia, 'nota') && !llevaDefensas([], 'contestacion-demanda'));
  const redactar = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  assert.match(redactar, /llevaDefensas\(p\.estrategia, e\.tipo\) && bloqueDeDefensas/);
});

test('una defensa que admite deber algo espera al abogado, y el escrito sigue lo elegido', () => {
  const con = [{ ...estrategia[0], defensas: [...estrategia[0].defensas, { ...d('La indemnización menor', 'subsidiaria'), admite: 'Media indemnización.', si_va: 'Baja el riesgo.', si_se_calla: 'No concede nada.' }] }];
  const pendientes = (dec: Record<string, string>) => defensasDelCaso(con, dec).filter((x) => x.por_decidir).map((x) => x.titulo);
  assert.deepEqual(pendientes({}), ['La indemnización menor']);
  assert.match(bloqueDeDefensas(con, {}), /Falta que el abogado decida si plantea «La indemnización menor»[\s\S]*No la plantees ni la insinúes/);
  assert.doesNotMatch(bloqueDeDefensas(con, {}), /En subsidio: La indemnización menor/);
  const va = conDecision({}, 'La indemnización menor', true);
  assert.deepEqual(pendientes(va), []);
  assert.match(bloqueDeDefensas(con, va), /En subsidio: La indemnización menor/);
  assert.match(bloqueDeDefensas(con, conDecision(va, 'La indemnización menor', false)), /sacó estas[^\n]*«La indemnización menor»/);
  // Las que no conceden nada y los análisis viejos no preguntan.
  assert.equal(defensasDelCaso(estrategia, {}).some((x) => x.por_decidir), false);
});

test('el análisis pide las defensas sin porcentajes de éxito y recuerda las sacadas', () => {
  const fn = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  assert.match(fn, /   - defensas: solo en el paso en que se contesta/);
  assert.match(fn, /No pongas porcentajes ni probabilidades de éxito/);
  assert.equal(fn.match(/defensasSacadas\(/g)?.length, 3);
});
