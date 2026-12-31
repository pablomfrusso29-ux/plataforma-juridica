import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  armarCuadro,
  avisosDelCuadro,
  bloqueDelCuadro,
  conCambio,
  conEleccion,
  demandaNumerada,
  documentosDeLaDemanda,
  fuenteDelCuadro,
  partirDemanda,
  puntosDelCuadro,
  sacarMarcas,
  type SalidaDelCuadro,
} from '../../supabase/functions/_shared/cuadro';
import { cuadroEnCurso, cuadroViejo, resumenDelCuadro } from './cuadro';

const relleno = (n: number) => `Sostiene la parte actora el hecho número ${n} con el detalle que sigue. `.repeat(5);
const DEMANDA = `[Página 1]
PROMUEVE DEMANDA. Señor Juez: ${relleno(1)}
[Página 2]
El 7 de enero envié un telegrama, que no se entregó por domicilio cerrado. ${relleno(2)}
[Página 3 (escaneada)]
Funda su derecho en el art. 94 de la Ley 20.744. ${relleno(3)}`;
const tramos = partirDemanda(DEMANDA);

const punto = (x: Partial<SalidaDelCuadro['puntos'][number]>): SalidaDelCuadro['puntos'][number] => ({
  titulo: 'Punto', dice: 'Dice.', cita: '', tramos: [], peso: 'importante', postura: 'niega', respuesta: 'Se niega.', prueba: '', confirmar: '', fuentes: [], ...x,
});
const salida = (puntos: SalidaDelCuadro['puntos'], x: Partial<SalidaDelCuadro> = {}): SalidaDelCuadro => ({ puntos, fallas: [], aparte: [], ...x });
const FUENTES = [{ id: 'a', clave: 'articulo:a', cita: 'Norma a', texto: 'Ley de Contrato de Trabajo, art. 90' }, { id: 'b', clave: 'articulo:b', cita: 'Norma b', texto: 'Ley 20.744, art. 243' }];

test('la demanda se parte sin perder texto y cada tramo sabe su página', () => {
  const sinEspacios = (t: string) => t.replace(/\s+/g, '');
  assert.equal(sinEspacios(tramos.map((t) => t.texto).join('')), sinEspacios(DEMANDA.replace(/^\[Página.*\]$/gm, '')));
  assert.deepEqual([...new Set(tramos.map((t) => t.pagina))], [1, 2, 3]);
  assert.ok(tramos.every((t) => t.texto.length <= 900));
  assert.match(demandaNumerada(tramos), /^\[T1\] PROMUEVE/);
  // Un escaneo sin un solo punto también se corta, y un texto sin páginas anda igual.
  const corrido = partirDemanda('palabra '.repeat(500));
  assert.ok(corrido.length > 3 && corrido.every((t) => t.texto.length <= 900 && t.pagina === null));
  assert.deepEqual(partirDemanda(''), []);
});

test('lo que no quedó en ningún punto ni aparte se avisa, aunque la IA no lo diga', () => {
  const de = (n: number) => tramos.flatMap((t, i) => (t.pagina === n ? [i + 1] : []));
  const c = armarCuadro(salida([punto({ tramos: [...de(2), 999, -1] })], { aparte: [{ desde: 1, hasta: de(2)[0], motivo: 'Encabezado' }] }), tramos, FUENTES);
  assert.equal(c.aparte.length, de(1).length);
  assert.deepEqual(c.sueltos.map((t) => t.pagina), de(3).map(() => 3));
  assert.equal(c.puntos[0].pagina, 2);
  assert.match(avisosDelCuadro(c, {}, ['P1'])[0], /no qued(ó|aron) en el cuadro/);
});

test('las citas se verifican, las fuentes tienen que existir y se ordena por peso', () => {
  const c = armarCuadro(
    salida([
      punto({ titulo: 'Menor', peso: 'menor', cita: 'esto no lo dice la demanda' }),
      punto({ titulo: 'Decisivo', peso: 'decisivo', cita: '«no se entregó por domicilio cerrado»', fuentes: ['F2', '[[F2]]', 'F9', 'x'] }),
      punto({ titulo: '', respuesta: 'Sin título' }),
    ]),
    tramos,
    FUENTES,
  );
  assert.deepEqual(c.puntos.map((p) => [p.id, p.titulo, p.cita, p.fuentes]), [['P1', 'Decisivo', 'no se entregó por domicilio cerrado', ['b']], ['P2', 'Menor', '', []]]);
});

test('avisa si la respuesta nombra una norma que no está en el análisis ni en la demanda', () => {
  const con = (respuesta: string) => armarCuadro(salida([punto({ respuesta })]), tramos, FUENTES).puntos[0].norma_sin_fuente;
  assert.ok(!con('El art. 94 de la Ley 20.744 no se aplica y el artículo 243 tampoco.'));
  assert.ok(con('Rige el artículo 1078.'));
  assert.ok(con('Según los arts. 90 y 91.'));
  assert.ok(con('Lo dice la Ley 99.999.'));
  assert.ok(!con('Se pagaron $1.250.000 el 4/12/2026.'));
});

const cuadro = armarCuadro(
  salida([
    punto({ titulo: 'La fecha de ingreso', postura: 'niega', fuentes: ['F1'], confirmar: 'Mirar el libro de sueldos.' }),
    punto({ titulo: 'El depósito', postura: 'reconoce', respuesta: 'Se depositó.' }),
  ]),
  [],
  FUENTES,
);

test('lo que corrige el abogado manda, y volver a lo propuesto borra el cambio', () => {
  const cambios = conCambio(cuadro, {}, 'P1', { postura: 'discute', respuesta: 'Se niega.' });
  assert.deepEqual(cambios, { P1: { postura: 'discute' } });
  assert.deepEqual(puntosDelCuadro(cuadro, cambios).map((p) => [p.postura, p.corregido]), [['discute', true], ['reconoce', false]]);
  assert.deepEqual(conCambio(cuadro, cambios, 'P1', { postura: 'niega', respuesta: ' ' }), {});
  assert.equal(resumenDelCuadro(puntosDelCuadro(cuadro, cambios)), '2 puntos: 1 se reconoce y 1 se discute.');
});

test('el escrito recibe los puntos, y las marcas dicen cuál quedó sin contestar', () => {
  const b = bloqueDelCuadro(cuadro, {}, (id) => (id === 'a' ? '[[F7]]' : null));
  assert.match(b, /\[\[P1\]\] La fecha de ingreso[\s\S]*Se niega: [\s\S]*Fuentes: \[\[F7\]\]\nSolo para vos, no va en el escrito: Mirar/);
  const { texto, contestados } = sacarMarcas('Niego la fecha. [[P1]]\n\nNiego lo demás [[ p1 ]].');
  assert.equal(texto, 'Niego la fecha.\n\nNiego lo demás.');
  assert.deepEqual(contestados, ['P1']);
  const avisos = avisosDelCuadro(cuadro, {}, contestados);
  assert.match(avisos[0], /no contestó: «El depósito»\./);
  assert.match(avisos[1], /^Confirmá: el escrito reconoce «El depósito»/);
  assert.deepEqual(avisosDelCuadro(cuadro, { P2: { postura: 'niega' } }, ['P1', 'P2']), []);
});

test('reconoce cuál es la demanda por el nombre o por cómo empieza', () => {
  const d = (id: string, nombre: string, comienzo?: string) => ({ id, nombre, comienzo });
  assert.deepEqual(documentosDeLaDemanda([d('1', 'Demanda.pdf'), d('2', 'Contesta demanda.pdf'), d('3', 'Cédula demanda.pdf'), d('4', 'ampliación_demanda.pdf')]), ['1', '4']);
  assert.deepEqual(documentosDeLaDemanda([d('1', 'escaneo1.pdf', 'PROMUEVE DEMANDA LABORAL. Señor Juez'), d('2', 'recibos.pdf', 'Recibo de haberes')]), ['1']);
  assert.deepEqual(documentosDeLaDemanda([d('1', 'escaneo1.pdf')]), []);
});

test('el armado cortado se puede volver a pedir y se nota si el análisis cambió', () => {
  const c = { estado: 'generando' as const, iniciado_at: '2026-01-01T10:00:00Z' };
  const a = (m: number) => Date.parse(c.iniciado_at) + m * 60_000;
  assert.ok(cuadroEnCurso(c, a(6)) && !cuadroEnCurso(c, a(8)) && !cuadroEnCurso({ ...c, estado: 'listo' }, a(1)));
  assert.ok(cuadroViejo({ hecho_at: '2026-01-01T10:00:00Z' }, { tablero_at: '2026-01-02T10:00:00Z' }));
  const servidor = readFileSync('supabase/functions/cuadro-demanda/index.ts', 'utf8');
  assert.match(servidor, /MINUTOS_REINTENTO = 7;/);
});

test('si el análisis se rehace, la fuente se encuentra por su clave aunque tenga otro id', () => {
  const c = armarCuadro(salida([punto({ fuentes: ['F2'] })]), tramos, FUENTES);
  assert.deepEqual(c.citadas, [{ id: 'b', clave: 'articulo:b', cita: 'Norma b' }]);
  const nuevas = [{ id: 'z', clave: 'articulo:a' }, { id: 'y', clave: 'articulo:b' }];
  assert.equal(fuenteDelCuadro(c, 'b', nuevas)?.id, 'y');
  assert.equal(fuenteDelCuadro(c, 'b', [{ id: 'b', clave: 'articulo:b' }])?.id, 'b');
  assert.equal(fuenteDelCuadro(c, 'b', nuevas.slice(0, 1)), null);
  // Los primeros cuadros no guardaban la clave.
  assert.equal(fuenteDelCuadro({ ...c, citadas: undefined }, 'b', nuevas), null);
});

test('lo que solo sabe el cliente se pregunta, y el punto toma la respuesta elegida', () => {
  const c = armarCuadro(
    salida([
      punto({
        titulo: 'El telegrama', postura: 'discute', respuesta: 'Se discuten sus efectos.', pregunta: '¿Recibió el telegrama?',
        si: { postura: 'reconoce', respuesta: 'Se reconoce la recepción.' }, no: { postura: 'niega', respuesta: 'Se niega la recepción (art. 1078).' },
      }),
      punto({ titulo: 'Sin las dos respuestas', pregunta: '¿Y esto?', si: { postura: 'niega', respuesta: 'Se niega.' }, no: { postura: 'niega', respuesta: '' } }),
    ]),
    tramos,
    FUENTES,
  );
  assert.deepEqual(puntosDelCuadro(c, {}).map((p) => p.pendiente), [true, false]);
  // Una norma inventada en cualquiera de las dos también se marca.
  assert.ok(c.puntos[0].norma_sin_fuente);
  const sin = bloqueDelCuadro(c, {}, () => null);
  assert.match(sin, /Falta que el abogado conteste: «¿Recibió el telegrama\?»[^\n]*\[completar: Recibió el telegrama\]/);
  assert.match(avisosDelCuadro(c, {}, ['P1', 'P2'])[0], /^Confirmá: ¿Recibió el telegrama\? El escrito lo dejó para completar/);

  const no = conEleccion(c, {}, 'P1', 'no');
  assert.deepEqual(puntosDelCuadro(c, no).map((p) => [p.postura, p.elegida, p.pendiente])[0], ['niega', 'no', false]);
  assert.match(bloqueDelCuadro(c, no, () => null), /Se niega \(lo decidió el abogado\): Se niega la recepción/);
  assert.ok(!avisosDelCuadro(c, no, ['P1', 'P2']).some((x) => x.includes('telegrama')));
  assert.deepEqual(conEleccion(c, no, 'P1', null), {});
  // Corregirlo a mano también la contesta, aunque deje el mismo texto.
  assert.equal(puntosDelCuadro(c, conCambio(c, {}, 'P1', { postura: 'discute', respuesta: 'Se discuten sus efectos.' }))[0].pendiente, false);
});

test('el servidor pide la pregunta antes de escribir la respuesta', () => {
  const fn = readFileSync('supabase/functions/cuadro-demanda/index.ts', 'utf8');
  assert.match(fn, /confirmar: texto,\s+pregunta: texto,\s+si: OPCION,\s+no: OPCION,\s+respuesta: texto,/);
});
