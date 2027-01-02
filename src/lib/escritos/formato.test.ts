import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Packer } from 'docx';
import { strFromU8, unzipSync } from 'fflate';

import { paraImprimir } from '../imprimir';
import { APODERADO, CON_PATROCINIO, PODER_PRESENTADO, presentacionSugerida } from './bloques';
import { admiteApoderado, MODELOS } from './modelos';
import { separarFallos } from './citas-al-pie';
import { escritoHtml, esTitulo, rellenar } from './rellenar';
import { documentoWord } from './word';

/** Datos inventados. */
const DATOS = {
  cliente: 'Organismo A', rol_cliente: 'parte actora', letrado: 'Letrada C', matricula: 'Matrícula N 000 (Colegio)', domicilio: 'Calle Tres 300',
  caratula: 'Organismo A c/ Demandado B s/ cobro', numero: '00/2026', organismo: 'Juzgado 0',
};
const modelo = (id: string) => MODELOS.find((m) => m.id === id)!;
const primero = (id: string, v: Record<string, string>) => rellenar(modelo(id), { ...DATOS, ...v }).cuerpo.split('\n')[0];

test('con patrocinio se presenta el cliente y la matrícula no se repite', () => {
  assert.equal(
    primero('impulsa-proceso', {}),
    'Organismo A, en su carácter de parte actora, con el patrocinio letrado de Letrada C (matrícula N 000, Colegio), con domicilio constituido en Calle Tres 300, en los autos caratulados "Organismo A c/ Demandado B s/ cobro" (expediente 00/2026), ante Juzgado 0 me presento y digo:',
  );
  assert.equal(primero('impulsa-proceso', { presentacion: CON_PATROCINIO }), primero('impulsa-proceso', {}));
});

test('como apoderado se presenta el abogado, en representación del cliente', () => {
  assert.equal(
    primero('impulsa-proceso', { presentacion: PODER_PRESENTADO }),
    'Letrada C (matrícula N 000, Colegio), con domicilio constituido en Calle Tres 300, en representación de Organismo A, parte actora, según el poder ya presentado, en los autos caratulados "Organismo A c/ Demandado B s/ cobro" (expediente 00/2026), ante Juzgado 0 me presento y digo:',
  );
  const r = rellenar(modelo('presentacion'), { ...DATOS, presentacion: APODERADO });
  assert.match(r.cuerpo, /Acredito la personería invocada con el poder que se acompaña\./);
  assert.match(r.cuerpo, /en el carácter invocado, por parte y/);
  assert.deepEqual(r.faltan, []);
});

test('todos los modelos con patrocinio se pueden presentar como apoderado', () => {
  for (const m of MODELOS) {
    const t = rellenar(m, { ...DATOS, presentacion: APODERADO }).cuerpo;
    assert.equal(admiteApoderado(m), m.cuerpo.includes('con el patrocinio letrado'), m.id);
    if (admiteApoderado(m)) assert.ok(t.startsWith('Letrada C (') && !t.includes('patrocinio letrado'), m.id);
  }
});

test('el escrito nuevo arranca como el anterior del expediente o del cliente', () => {
  const e = (expediente_id: string | null, presentacion: string | null, presentado_el: string | null = null) => ({ expediente_id, presentacion, presentado_el });
  assert.equal(presentacionSugerida([], 'x'), CON_PATROCINIO);
  assert.equal(presentacionSugerida([e('x', APODERADO)], 'x'), APODERADO);
  assert.equal(presentacionSugerida([e('x', APODERADO), e('x', APODERADO, '2026-12-01')], 'x'), PODER_PRESENTADO);
  // En otro expediente, el poder se acompaña de nuevo.
  assert.equal(presentacionSugerida([e('y', PODER_PRESENTADO)], 'x'), APODERADO);
  assert.equal(presentacionSugerida([e('y', APODERADO), e('x', CON_PATROCINIO)], 'x'), CON_PATROCINIO);
});

test('llevan sangría los párrafos, no los títulos', () => {
  for (const t of ['I. OBJETO', 'II. Hechos', '1. Necesidades de la niña', 'Señor Juez:', 'SOLICITA VISTA.']) assert.ok(esTitulo(t), t);
  for (const t of ['Que vengo a pedir:', '1. Se tenga por presentado.', 'SERÁ JUSTICIA.', 'Saludo atentamente.']) assert.ok(!esTitulo(t), t);
  assert.match(escritoHtml('S', 'I. OBJETO\nQue pido.'), /text-indent:1\.25cm[^]*<p class="titulo">I\. OBJETO<\/p><p>Que pido\.<\/p>/);
});

test('el Word lleva la sangría en los párrafos', async () => {
  const xml = strFromU8(unzipSync(new Uint8Array(await Packer.toBuffer(documentoWord('S', 'I. OBJETO\nQue pido.\n\nQue insisto.'))))['word/document.xml']);
  assert.equal(xml.match(/w:firstLine="709"/g)?.length, 2);
});

test('al imprimir, la hoja no deja margen para lo que agrega el navegador', () => {
  const h = paraImprimir(escritoHtml('S', 'Cuesta $& y $1.'));
  assert.equal(h.match(/@page/g)?.length, 1);
  assert.match(h, /@page\{size:A4;margin:0\}/);
  assert.match(h, /padding:0 2cm 0 3cm/);
  // Sin esto, Chrome no repite las franjas a partir de la segunda página.
  assert.equal(h.match(/group;break-inside:avoid/g)?.length, 2);
  assert.match(h, /Cuesta \$&amp; y \$1\./);
});

const FALLO = 'Cámara Uno de Ejemplo, sentencia del 1/2/2020, "ACTOR A C/ DEMANDADO B P/ D. Y P. (ACC. DE TRÁNSITO)", expte. 10, p. 8';

test('los datos del fallo van al pie y las normas quedan en el texto', () => {
  const p = `La Cámara hizo lugar (${FALLO}) al reclamo (LCT, art. 245), con costas ("ACTOR A C/ DEMANDADO B P/ D. Y P. (ACC.…", ya citado, p. 9). Sigue.`;
  const t = separarFallos(p);
  assert.equal(t.map((x) => x.texto).join('|'), 'La Cámara hizo lugar| al reclamo (LCT, art. 245), con costas.| Sigue.');
  assert.deepEqual(t.map((x) => x.nota), [`${FALLO}.`, '"ACTOR A C/ DEMANDADO B P/ D. Y P. (ACC.…", ya citado, p. 9.', undefined]);
  // Un expediente cargado con paréntesis de más.
  assert.equal(separarFallos(`Así se resolvió (${FALLO.replace('expte. 10', 'expte. 10-8( (')}), y sigue.`)[0].texto, 'Así se resolvió,');
  for (const igual of ['Pido (a) y (b', 'El "sobre" (según la encargada, "pasá a buscarlo").', '', '(Ley 147, art. 644)']) assert.deepEqual(separarFallos(igual), [{ texto: igual }]);
});

test('el Word pone las notas solo si se piden', async () => {
  const de = async (alPie?: boolean) => unzipSync(new Uint8Array(await Packer.toBuffer(documentoWord('', `Se hizo lugar (${FALLO}).`, alPie))));
  const con = await de(true);
  assert.match(strFromU8(con['word/document.xml']), /footnoteReference w:id="1"/);
  assert.ok(!strFromU8(con['word/document.xml']).includes('expte. 10') && strFromU8(con['word/footnotes.xml']).includes('expte. 10'));
  assert.ok(strFromU8((await de())['word/document.xml']).includes('expte. 10'));
});
