import assert from 'node:assert/strict';
import { test } from 'node:test';

import { limpiarOriginal, sitioOriginal } from '../../supabase/functions/norma-original/limpiar';
import { tieneCopia, ubicarArticulos } from './ubicarArticulos';

const URL_LEY = 'https://www.argentina.gob.ar/normativa/provincial/ley-1/actualizacion';
const pagina = (cuerpo: string) =>
  `<html><body><nav>Menú</nav><main><!-- <time datetime="<!?= $x ?>"> --><h1 class="h5"> Ley 1 </h1><h2>Ley de prueba</h2>
  <article class="m-t-2"><h3 class="sr-only">Norma</h3>${cuerpo}</article><footer>Pie</footer></main></body></html>`;
const LARGO = 'La presente ley rige en todo el territorio de la provincia y se aplica a los organismos que ella nombra.';

test('la app y el servidor aceptan los mismos sitios', () => {
  for (const u of [
    URL_LEY,
    'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm',
    'http://www.argentina.gob.ar/x',
    'https://www.argentina.gob.ar.ejemplo.com/x',
    'https://alguien@www.argentina.gob.ar/x',
    'https://www.legistdf.gob.ar/x.pdf',
    '',
    null,
  ]) {
    assert.equal(tieneCopia(u), sitioOriginal(u) !== null, String(u));
  }
  assert.equal(tieneCopia(URL_LEY), true);
});

test('del original queda la norma, sin menús ni código', () => {
  const h = limpiarOriginal(
    pagina(
      `<p class='titulo-particion'>CAPÍTULO I</p><p class='texto-articulo' onclick="x()">Artículo 1º.- ${LARGO}<br>a) uno;</p>` +
        `<script>alert(1)</script><img src=x onerror=alert(1)><p>Monto &lt; 10 & 5 < 6</p><a href="/anexo.pdf">Anexo</a><a href="javascript:x()">malo</a>`,
    ),
    URL_LEY,
  );
  assert.match(h, /^<h1> Ley 1 <\/h1>/);
  assert.match(h, /<p class="titulo">CAPÍTULO I<\/p>/);
  assert.match(h, /nombra\.<\/p><p>a\) uno;<\/p>/);
  assert.match(h, /<a href="https:\/\/www\.argentina\.gob\.ar\/anexo\.pdf" target="_blank"/);
  assert.match(h, /Monto &lt; 10 & 5 &lt; 6/);
  assert.doesNotMatch(h, /script|onclick|onerror|img|Menú|Pie|time|javascript/);
});

test('InfoLEG: todo el cuerpo, con las tablas enteras', () => {
  const h = limpiarOriginal(
    `<HTML><HEAD><TITLE>x</TITLE></HEAD><BODY BGCOLOR=white><P><B>Ley 2</B><BR>ARTICULO 1º — ${LARGO}<TABLE border=1><TR><TD colspan="2">a<BR>b</TD></TR></TABLE></BODY></HTML>`,
    'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/1/texact.htm',
  );
  assert.match(h, /<b>Ley 2<\/b><\/p><p>ARTICULO 1º/);
  assert.match(h, /<td colspan="2">a<br>b<\/td>/);
});

test('el título del sitio no se confunde con el de la norma', () => {
  const h = limpiarOriginal(
    `<body><header><h1>Presidencia</h1></header><nav>Menú</nav><main><p>Inicio</p><article><p>Artículo 1º.- ${LARGO}</p></article></main></body>`,
    URL_LEY,
  );
  assert.doesNotMatch(h, /Presidencia|Menú|Inicio/);
  assert.match(h, /^<p>Artículo 1º/);
});

test('una página sin la norma no se guarda', () => {
  assert.throws(() => limpiarOriginal('<html><body>Mantenimiento</body></html>', URL_LEY));
  assert.throws(() => limpiarOriginal(pagina('<p></p>'), URL_LEY));
});

test('cada artículo en su párrafo, sin confundirlo con el de otra ley', () => {
  const parrafos = [
    'LEY 1',
    'Artículo 1º.- Sustitúyese el artículo 2º de la Ley 9, que queda redactado así:',
    '«Artículo 2º.- El registro es público y gratuito para toda persona.»',
    'Artículo 2º.- Derógase toda norma que se oponga a la presente ley.',
    'ARTICULO 3º.-',
    'Los gastos se atienden con las partidas del presupuesto general.',
    'Artículo 4º.- La autoridad de aplicaci n ser  la que designe el Poder Ejecutivo.',
    'Artículo 5º.- Comuníquese.',
  ];
  const articulos = [
    ['1', 'Sustitúyese el artículo 2º de la Ley 9, que queda\nredactado así:'],
    ['2', 'Derógase toda norma que se oponga a la presente ley.'],
    ['3', 'Los gastos se atienden con las partidas del presupuesto general.'],
    ['4', 'La autoridad de aplicación será la que designe el Poder Ejecutivo.'],
    ['5', 'Comuníquese.'],
    ['6', 'Este artículo no figura en la página oficial.'],
    ['7', null],
  ].map(([numero, texto_vigente]) => ({ numero: numero!, texto_vigente }));
  assert.deepEqual(ubicarArticulos(parrafos, articulos), [1, 3, 4, 6, 7, null, null]);
});
