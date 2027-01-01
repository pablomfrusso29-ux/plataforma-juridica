// La aclaratoria y la reposición con IA: cada plazo con el artículo que lo funda,
// y lo que se controla de lo que devuelve la IA.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  controlarRecurso,
  fuentesDelRecurso,
  INSTRUCCIONES_RECURSOS,
  MODELO_RECURSOS,
  numeroOficial,
  pedidoDelRecurso,
  RECURSOS,
  textoDelArticulo,
  tituloDelArticulo,
  type DatosDelRecurso,
} from '../../../supabase/functions/_shared/recursos';
import { elegirArticulos } from '../../../supabase/functions/_shared/convenios';
import { buscarPlazo } from '../plazos/regimenes';
import { comoResolucion, CON_IA, conEncabezado, MODELOS, OTRO_FUERO, plazoPorFuero, plazosDelRecurso } from './modelos';
import { rellenar } from './rellenar';

const PROVINCIAS = ['tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza'];
const reposicion = MODELOS.find((m) => m.id === 'reposicion')!;

test('todo plazo que ofrece la app tiene en el servidor el artículo que lo funda, y al revés', () => {
  const ofrecidos = new Set<string>();
  for (const tipo of ['aclaratoria', 'reposicion'] as const) {
    for (const j of PROVINCIAS) {
      const plazos = plazosDelRecurso(tipo, j);
      assert.ok(plazos.length > 0, `${tipo} en ${j}`);
      for (const { valor } of plazos) {
        ofrecidos.add(valor);
        const f = fuentesDelRecurso(tipo, valor, j);
        assert.ok(f, `${valor} en ${j}`);
        const norma = buscarPlazo(valor)!.regla.fuente.norma;
        const numeros = [...norma.split(/, arts?\. /)[1].matchAll(/\d+/g)].map((m) => m[0]);
        const cargados = f.articulos.map((id) => numeroOficial(f.norma, String(Number(id.slice(f.norma.length + 1)))));
        assert.ok(cargados.includes(numeros[0]), `${valor}: ${norma} no está en ${cargados.join(', ')}`);
      }
    }
  }
  assert.deepEqual([...ofrecidos].sort(), Object.keys(RECURSOS).sort());
});

test('nunca se usan normas de otra provincia ni de otro recurso', () => {
  for (const j of ['mendoza', 'cordoba', 'pba', 'otra']) assert.equal(fuentesDelRecurso('reposicion', 'civ-reposicion', j), null);
  assert.equal(fuentesDelRecurso('aclaratoria', 'civ-reposicion', 'tdf'), null);
  assert.equal(fuentesDelRecurso('reposicion', OTRO_FUERO, 'tdf'), null);
  assert.equal(fuentesDelRecurso('reposicion', 'constructor', 'tdf'), null);
  assert.ok(fuentesDelRecurso('reposicion', 'nac-reposicion', 'caba'));
  assert.deepEqual(plazosDelRecurso('reposicion', 'otra'), []);
});

test('el fuero del expediente elige el plazo; si hay duda, lo elige el abogado', () => {
  const elegir = (tipo: string, j: string, fuero: string | null) => plazoPorFuero(plazosDelRecurso(tipo, j), j, fuero);
  assert.equal(elegir('reposicion', 'tdf', null), 'civ-reposicion');
  assert.equal(elegir('reposicion', 'tdf', 'Laboral'), 'civ-reposicion');
  assert.equal(elegir('reposicion', 'tdf', 'Contencioso administrativo'), '');
  assert.equal(elegir('reposicion', 'pba', 'Laboral'), 'pba-lab-reposicion');
  assert.equal(elegir('reposicion', 'pba', 'Civil y Comercial'), 'pba-reposicion');
  assert.equal(elegir('reposicion', 'pba', null), '');
  assert.equal(elegir('aclaratoria', 'mendoza', 'Civil'), '');
  assert.equal(elegir('reposicion', 'otra', 'Civil'), OTRO_FUERO);
});

test('la plantilla sin IA cita la norma de la provincia', () => {
  assert.match(rellenar(reposicion, { regla_id: 'mza-reposicion' }).cuerpo, /CPCCT Mendoza \(Ley 9001\), art\. 131/);
  assert.match(rellenar(reposicion, {}).cuerpo, /Ley 147 \(TDF\)/);
  const sinNorma = rellenar(reposicion, { regla_id: OTRO_FUERO }).cuerpo;
  assert.match(sinNorma, /\[completar: norma del plazo\]/);
  assert.doesNotMatch(sinNorma, /Ley 147/);
});

test('el encabezado y la firma los pone la app, con los datos ya cargados', () => {
  const r = rellenar(conEncabezado(reposicion, { sumilla: 'INTERPONE REPOSICIÓN.', cuerpo: 'I. OBJETO\nTexto.' }), { caratula: 'Actor A c/ Demandado B' }, { numero: 'Número de expediente' });
  assert.equal(r.sumilla, 'INTERPONE REPOSICIÓN.');
  assert.match(r.cuerpo, /"Actor A c\/ Demandado B" \(expediente \[completar: Número de expediente\]\)/);
  assert.match(r.cuerpo, /me presento y digo:\n\nI\. OBJETO\nTexto\.\n\nProveer de conformidad, que SERÁ JUSTICIA\.$/);
  assert.equal(comoResolucion({ fecha: '2026-11-27', titulo: 'Tiene por desistida', descripcion: null }), 'del 27/11/2026: Tiene por desistida');
});

const DATOS: DatosDelRecurso = {
  tipo: 'reposicion',
  jurisdiccion: 'tdf',
  expediente: { tipo: 'judicial', fuero: 'Civil', rol_cliente: 'actora' },
  resolucion: 'del 27/11/2026',
  pedido: 'El domicilio ya estaba informado',
  apelacion: false,
  movimientos: [{ fecha: '2026-11-24', tipo: 'escrito_propio', titulo: 'Denuncia nuevo domicilio', descripcion: null }],
  hoy: '2026-12-02',
  fuentes: [{ cita: 'Ley 147, art. 268', texto: 'Procedencia.' }],
};

test('la apelación en subsidio va solo si el abogado la elige', () => {
  assert.match(pedidoDelRecurso(DATOS, ''), /Apelación en subsidio: no va/);
  assert.match(pedidoDelRecurso({ ...DATOS, apelacion: true }, ''), /Apelación en subsidio: sí/);
  assert.doesNotMatch(pedidoDelRecurso({ ...DATOS, tipo: 'aclaratoria' }, ''), /Apelación en subsidio/);
  assert.match(pedidoDelRecurso(DATOS, ''), /- 24\/11\/2026 \(escrito propio\): Denuncia nuevo domicilio/);
  assert.match(pedidoDelRecurso({ ...DATOS, fuentes: [] }, ''), /vacía: no hay normas cargadas/);
});

test('las citas salen de la lista y lo que la IA nombra por su cuenta se avisa', () => {
  const bien = controlarRecurso({ sumilla: 'X', cuerpo: 'I. OBJETO\nProcede [[F1]] [[F2]].\n\nII. PETITORIO\nPido.', avisos: ['Confirmá: el monto.'] }, [...DATOS.fuentes, { cita: 'Ley 147, art. 269', texto: '' }], '');
  assert.match(bien.cuerpo, /Procede \(Ley 147, arts\. 268 y 269\)\./);
  assert.deepEqual(bien.avisos, ['Confirmá: el monto.']);
  const mal = controlarRecurso({ sumilla: 'X', cuerpo: 'I. OBJETO\nSegún el art. 999 y Fallos: 300:100 [[F7]].\n\nII. PETITORIO\nPido.', avisos: [] }, DATOS.fuentes, '');
  assert.match(mal.cuerpo, /\[completar: cita\]/);
  assert.match(mal.avisos.join(' '), /«art\. 999», «Fallos: 300»/);
  // Lo que ya escribió el abogado no se le avisa.
  assert.deepEqual(controlarRecurso({ sumilla: 'X', cuerpo: 'El art. 999.\n\nII. PETITORIO\nPido.', avisos: [] }, DATOS.fuentes, 'cita el art. 999').avisos, []);
  assert.match(controlarRecurso({ sumilla: 'X', cuerpo: 'I. OBJETO\nPido.', avisos: [] }, DATOS.fuentes, '').avisos[0], /sin petitorio/);
  assert.match(controlarRecurso({ sumilla: 'X', cuerpo: 'II. PETITORIO\nPido.', avisos: [] }, [], '').avisos[0], /No hay normas cargadas/);
});

test('se redacta con Sonnet, sin nombrar una provincia en las instrucciones', () => {
  assert.equal(MODELO_RECURSOS, 'claude-sonnet-5-6');
  assert.doesNotMatch(INSTRUCCIONES_RECURSOS, /Tierra del Fuego|Ley 147/);
  assert.deepEqual(CON_IA.map((id) => MODELOS.find((m) => m.id === id)?.campos.length), [2, 2]);
  assert.match(readFileSync('supabase/functions/redactar-recurso/index.ts', 'utf8'), /\.in\('user_id', await colegasDe\(admin, userId\)\)/);
  assert.equal(textoDelArticulo('(ex artículo 53 renumerado por Ley 13.101).\n1. Procede.'), '1. Procede.');
});

test('el nombre completo del código va una sola vez', () => {
  const fuentes = [268, 269].map((n) => ({ cita: `Ley provincial N.º 147 — Código Procesal Civil, Comercial, art. ${n}`, texto: '' }));
  const r = controlarRecurso({ sumilla: 'X', cuerpo: 'I. OBJETO\nProcede [[F1]]. En plazo [[F2]]. Las dos [[F1]][[F2]].\n\nII. PETITORIO\nPido.', avisos: ['Confirmá: el plazo [[F2]].'] }, fuentes, '');
  assert.match(r.cuerpo, /Procede \(Ley provincial N\.º 147 — Código Procesal Civil, Comercial, art\. 268\)\. En plazo \(Ley provincial N\.º 147, art\. 269\)\. Las dos \(Ley provincial N\.º 147, arts\. 268 y 269\)\./);
  assert.deepEqual(r.avisos, ['Confirmá: el plazo (Ley provincial N.º 147, art. 269).']);
});

test('un artículo cuyo título trata del caso gana, aunque el código no tenga epígrafes', () => {
  const art = (id: string, texto_vigente: string) => ({ id, epigrafe: null, texto_vigente });
  const largo = art('largo', 'Recepción de la prueba. En la audiencia el Tribunal oirá a la testigo y a la parte, y si la testigo no concurre, la parte lo hará saber en la audiencia.');
  const titulado = art('titulado', 'Citación del testigo. Serán citados con tres días de anticipación, por cédula, con el deber de comparecer y la sanción para el caso de desobediencia, sin descuento de salario por el tiempo que estuvo a disposición.');
  const otros = ['Prueba pericial', 'Alegatos', 'Careo', 'Absolución de posiciones', 'Conciliación', 'Vista de causa'].map((t, i) => art(`otro-${i}`, `${t}. Se hará en la audiencia.`));
  const elegir = (...titulo: [] | [{ de: typeof tituloDelArticulo; peso: number }]) => elegirArticulos([largo, titulado, ...otros], 'la testigo no fue a la audiencia', 1, ...titulo)[0].id;
  assert.equal(elegir({ de: tituloDelArticulo, peso: 2.5 }), 'titulado');
  // Sin mirar el título gana el largo: es lo que hacen los demás escritos, que no cambian.
  assert.equal(elegir(), 'largo');
  assert.equal(tituloDelArticulo(titulado), 'Citación del testigo');
  assert.equal(tituloDelArticulo(art('x', `${'palabra '.repeat(30)}.`)), '');
});
