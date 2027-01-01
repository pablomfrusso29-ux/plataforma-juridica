import assert from 'node:assert/strict';
import test from 'node:test';

import { citaDelComentario, type Comentario, comentarioLeido, enlaceDelComentario, paginaImpresa, pedidoDeComentarios } from '../../supabase/functions/_shared/comentarios-ccyc';
import { fueLeida } from '../../supabase/functions/_shared/fuente-leida';
import { modoVisor } from './citas';
import { acortarCitas, citadasEnElTexto, sinCitasDe } from './citas-cortas';

const conjunto: Comentario = {
  tomo: 2,
  articulos: ['658', '659', '660'],
  autor: 'Autora Inventada',
  actualizado: null,
  paginas: [
    { pdf: 531, pagina: 508, texto: 'La primera página trata otra cosa.' },
    { pdf: 532, pagina: 509, texto: 'Antes. El plazo corre desde el cese. Después.' },
  ],
};
const literalEn = (p: string, textos: string[]) => (textos.some((t) => t.includes(p)) ? p : null);
const lectura = { comentario: 1, pagina: 508, pasaje: 'El plazo corre desde el cese.', por_que: 'Fija desde cuándo corre.', posicion: 'a_favor' };

test('la página que se cita es la impresa, no la hoja del PDF', () => {
  assert.equal(paginaImpresa(2, 530), 507);
  const f = comentarioLeido(conjunto, lectura, literalEn)!;
  assert.equal(f.pagina, 509, 'la del texto donde está, aunque la IA diga otra');
  assert.equal(f.url, enlaceDelComentario(2, 532));
  const visor = modoVisor({ ...f, regla: null, origen: 'ccyc' }, true);
  assert.equal(visor.tipo === 'embebido' && visor.url, enlaceDelComentario(2, 532), 'el PDF se abre en su hoja');
  assert.ok(fueLeida(f));
});

test('un pasaje que sigue en la otra hoja se cita donde empieza', () => {
  const f = comentarioLeido(conjunto, { ...lectura, pasaje: 'trata otra cosa. Antes.' }, literalEn)!;
  assert.equal(f.pagina, 508);
});

test('sin un pasaje que esté en el comentario no hay cita', () => {
  assert.equal(comentarioLeido(conjunto, { ...lectura, pasaje: 'El plazo es de diez años.' }, literalEn), null);
  assert.equal(comentarioLeido(conjunto, { ...lectura, pasaje: ' ' }, literalEn), null);
});

test('la cita nombra a quien firma y, si es conjunto, todos los artículos', () => {
  assert.match(citaDelComentario(conjunto), /^Autora Inventada, comentario a los arts\. 658 a 660, en Herrera/);
  assert.match(citaDelComentario({ ...conjunto, articulos: ['41', '42'] }), /a los arts\. 41 y 42,/);
  assert.match(citaDelComentario({ ...conjunto, articulos: ['702'], actualizado: 'Otro Inventado' }), /^Autora Inventada \(act\. Otro Inventado\), comentario al art\. 702,/);
  assert.equal(comentarioLeido(conjunto, lectura, literalEn)!.titulo, 'CCyC comentado, arts. 658 a 660');
});

test('en el escrito la segunda cita del Código comentado va abreviada, y se puede sacar', () => {
  const base = { id: '1', clase: 'Doctrina' as const, titulo: 'CCyC comentado', pagina: 509 };
  const a = { ...base, cita: citaDelComentario(conjunto) };
  const b = { ...base, id: '2', pagina: 244, cita: citaDelComentario({ ...conjunto, articulos: ['525'], autor: 'Otra Inventada' }) };
  const corto = acortarCitas(`Uno (${a.cita}, p. 509). Dos (${b.cita}, p. 244).`, [a, b]);
  assert.match(corto, /Dos \(Otra Inventada, comentario al art\. 525, en CCyC comentado, p\. 244\)\.$/);
  assert.equal(acortarCitas(corto, [a, b]), corto);
  assert.equal(citadasEnElTexto(corto, [a, b]).length, 2);
  assert.equal(sinCitasDe(corto, [a, b]), 'Uno. Dos.');
});

test('el pedido lleva cada comentario con su número y sus páginas impresas', () => {
  const p = pedidoDeComentarios('Problema', [conjunto]);
  assert.match(p, /<comentario numero="1" trata="comentario a los arts\. 658 a 660">/);
  assert.match(p, /<pagina numero="509">/);
});
