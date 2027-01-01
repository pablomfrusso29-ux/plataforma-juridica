import assert from 'node:assert/strict';
import { test } from 'node:test';

import { strToU8, unzipSync, zipSync } from 'fflate';

import { partirContrato } from '../../supabase/functions/_shared/contrato';
import { separarAviso, textoDeWord, WordIlegible } from '../../supabase/functions/_shared/word';

const raiz = (n: string, x: string) => `<?xml version="1.0"?><w:${n} xmlns:w="w">${x}</w:${n}>`;
const word = (cuerpo: string, otras: Record<string, string> = {}) =>
  zipSync(Object.fromEntries(Object.entries({ 'word/document.xml': raiz('document', `<w:body>${cuerpo}</w:body>`), ...otras }).map(([k, v]) => [k, strToU8(v)])));
const r = (t: string, formato = '') => `<w:r><w:rPr>${formato}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
const p = (t: string, pPr = '') => `<w:p><w:pPr>${pPr}</w:pPr>${t.startsWith('<') ? t : r(t)}</w:p>`;
const en = (lista: number, nivel = 0) => `<w:numPr><w:ilvl w:val="${nivel}"/><w:numId w:val="${lista}"/></w:numPr>`;
const leer = (b: Uint8Array) => textoDeWord(b, unzipSync);
const lvl = (i: number, fmt: string, texto: string, mas = '') => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/>${mas}<w:lvlText w:val="${texto}"/></w:lvl>`;

const NUMERACION = raiz(
  'numbering',
  `<w:abstractNum w:abstractNumId="0">${lvl(0, 'ordinalText', '%1:', '<w:pStyle w:val="Clausula"/>')}${lvl(1, 'decimal', '%1.%2.', '<w:isLgl/>')}${lvl(2, 'lowerLetter', '%3)')}</w:abstractNum>
   <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
   <w:num w:numId="2"><w:abstractNumId w:val="0"/></w:num>
   <w:num w:numId="3"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`,
);
const ESTILOS = raiz(
  'styles',
  `<w:style w:type="paragraph" w:styleId="Clausula"><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style>
   <w:style w:type="paragraph" w:styleId="Hija"><w:basedOn w:val="Clausula"/></w:style>`,
);
const conLista = { 'word/numbering.xml': NUMERACION, 'word/styles.xml': ESTILOS };

test('lee los párrafos, con sus tildes, y quedan como tramos del contrato', () => {
  const t = leer(word(p('CONTRATO DE LOCACIÓN') + p(r('PRIMERA: La locadora ') + r('cede &amp; alquila &#171;el local&#187;.')) + p('') + p('SEGUNDA: El plazo es de 36 meses.')));
  assert.equal(t, 'CONTRATO DE LOCACIÓN\n\nPRIMERA: La locadora cede & alquila «el local».\n\nSEGUNDA: El plazo es de 36 meses.');
  assert.deepEqual(partirContrato(t).map((x) => [x.pagina, x.texto.slice(0, 8)]), [[null, 'CONTRATO'], [null, 'PRIMERA:'], [null, 'SEGUNDA:']]);
});

test('escribe la numeración automática, también la que viene del estilo', () => {
  const t = leer(
    word(
      p('Objeto', en(1)) + p('El local', en(1, 1)) + p('El depósito', en(1, 1)) + p('Uno', en(1, 2)) + p('Dos', en(1, 2)) +
        p('Plazo', '<w:pStyle w:val="Hija"/>') + p('Otro', en(1, 1)) + p('Sigue la cuenta', en(2)) + p('Sin número', `<w:pStyle w:val="Clausula"/>${en(0)}`) + p('Anexo', en(3)),
      conLista,
    ),
  );
  assert.deepEqual(t.split('\n\n'), ['Primero: Objeto', '1.1. El local', '1.2. El depósito', 'a) Uno', 'b) Dos', 'Segundo: Plazo', '2.1. Otro', 'Tercero: Sigue la cuenta', 'Sin número', 'Primero: Anexo']);
});

test('los cambios marcados se leen como aceptados, y se avisa', () => {
  const t = leer(
    word(
      p(r('El plazo es de ') + '<w:del><w:r><w:delText>24</w:delText></w:r></w:del>' + `<w:ins>${r('36')}</w:ins>` + r(' meses.')) +
        p(`<w:moveFrom>${r('Se fue.')}</w:moveFrom>`, '<w:rPr><w:del/></w:rPr>' + en(1)) + p('Sigue.', en(1)),
      conLista,
    ),
  );
  const x = separarAviso(t);
  assert.equal(x.texto, 'El plazo es de 36 meses.\n\nPrimero: Sigue.');
  assert.match(x.aviso!, /cambios marcados sin aceptar/);
  assert.deepEqual(separarAviso('[Página 1]\n\nHola'), { aviso: null, texto: '[Página 1]\n\nHola' });
});

test('avisa los comentarios, el texto oculto y las imágenes, y suma las notas al pie', () => {
  const foto = (cm: number) => `<w:r><w:drawing><wp:inline><wp:extent cx="${cm * 360000}" cy="${cm * 360000}"/><a:blip r:embed="x"/></wp:inline></w:drawing></w:r>`;
  const partes = { 'word/comments.xml': raiz('comments', `<w:comment>${p('Ojo')}</w:comment>`), 'word/footnotes.xml': raiz('footnotes', `<w:footnote w:id="2">${p('Según índice.')}</w:footnote>`) };
  const x = separarAviso(leer(word(p(r('El precio') + '<w:r><w:footnoteReference w:id="2"/></w:r>' + r('secreto', '<w:vanish/>') + r(' se ajusta.') + foto(15)), partes)));
  assert.equal(x.texto, 'El precio [nota 1] se ajusta.\n\n[Nota 1] Según índice.');
  assert.match(x.aviso!, /comentarios.*oculto.*imágenes/);
  assert.equal(separarAviso(leer(word(p(r('Con logo') + foto(3))))).aviso, null);
});

test('las tablas de datos van por fila; las que acomodan el texto, por párrafo; los cuadros, una vez', () => {
  const tabla = (...celdas: string[]) => `<w:tbl><w:tr>${celdas.map((c) => `<w:tc>${c}</w:tc>`).join('')}</w:tr></w:tbl>`;
  const cuadro = `<w:r><mc:AlternateContent><mc:Choice><w:txbxContent>${p('Cuadro')}</w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent>${p('Cuadro')}</w:txbxContent></mc:Fallback></mc:AlternateContent></w:r>`;
  const t = leer(word(tabla(p('Mes 1'), p('$ 100')) + tabla(p('PRIMERA: a') + p('SEGUNDA: b'), p('Firma')) + p(r('Antes') + cuadro)));
  assert.deepEqual(t.split('\n\n'), ['Mes 1 | $ 100', 'PRIMERA: a', 'SEGUNDA: b', 'Firma', 'Antes', 'Cuadro']);
});

test('dice por qué no se puede leer', () => {
  const falla = (b: Uint8Array, m: RegExp) => assert.throws(() => leer(b), (e) => e instanceof WordIlegible && m.test(e.message));
  falla(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), /contraseña/);
  falla(strToU8('no es un zip'), /dañado/);
  falla(zipSync({ 'otra.xml': strToU8('<a/>') }), /dañado/);
  falla(word(p('')), /no tiene texto/);
  falla(word(p('x'.repeat(41 * 1024 * 1024))), /demasiado grande/);
});
