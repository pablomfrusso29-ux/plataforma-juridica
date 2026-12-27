import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CONSTITUCION, grupoDe, LUGARES, lugarDe, lugarDeFallo, normasDe, valeEn, type NormaListada } from './gruposNormas';

const n = (id: string, tipo: string, titulo: string, ambito: string): NormaListada => ({ id, tipo, titulo, ambito, sancion: null });

const LISTA = [
  n('A', 'Ley', 'Ley N.º 9001 de Mendoza — Código Procesal Civil', 'Mendoza'),
  n('B', 'Decreto-Ley', 'Decreto-Ley N.º 7425/68 de la Provincia de Buenos Aires — Código procesal civil y comercial', 'Provincia de Buenos Aires'),
  n('C', 'Ley', 'Ley N.º 7 de la Ciudad de Buenos Aires — Ley Orgánica del Poder Judicial', 'Ciudad de Buenos Aires'),
  n('D', 'Constitución', 'Constitución de la Provincia de Córdoba', 'Córdoba'),
  n('E', 'Ley', 'Ley 24.240 — Defensa del Consumidor', 'Nacional'),
  n('F', 'Código', 'Código Penal de la Nación — Ley 11.179 (t.o. 1984)', 'Nacional'),
  n('G', 'Decreto', 'Decreto provincial 674/11 — Reglamento de contrataciones', 'Tierra del Fuego'),
];
const ids = (l: NormaListada[]) => l.map((x) => x.id).join('');

test('el código es la norma que lo dicta, no la que lo modifica', () => {
  const ley = (titulo: string) => grupoDe({ tipo: 'Ley', titulo });
  assert.equal(ley('Ley provincial N.º 1075 — Código Fiscal Unificado Texto Ordenado'), 'codigos');
  assert.equal(ley('Ley provincial N.º 1340 — Código Fiscal. Modificación de la ley 1075'), 'leyes');
  assert.equal(ley('Ley provincial N.º 1242 — Código fiscal: suspensión del impuesto inmobiliario'), 'leyes');
  assert.equal(ley('Ley N.º 11117 de Córdoba — Modifica el Código de Convivencia Ciudadana'), 'leyes');
  assert.equal(ley('Ley N.º 6505 de la Ciudad de Buenos Aires — Aprobación del Código Fiscal'), 'codigos');
  assert.equal(ley('Código Alimentario Argentino — Ley 18.284'), 'codigos');
  assert.equal(grupoDe({ tipo: 'Decreto', titulo: 'Código de Ética de la Función Pública — Decreto 41/1999' }), 'codigos');
  // Así figura en el catálogo de Tierra del Fuego.
  assert.equal(grupoDe({ tipo: 'Código Procesal Penal', titulo: 'Código Procesal Penal de la provincia' }), 'codigos');
});

test('cada norma aparece una sola vez', () => {
  const grupos = Object.keys(LUGARES) as (keyof typeof LUGARES)[];
  const todas = grupos.flatMap((g) => LUGARES[g].flatMap((l) => normasDe(LISTA, g, l)));
  assert.equal([...ids(todas)].sort().join(''), 'ABCDEFG');
  for (const l of LUGARES.constituciones) assert.ok(CONSTITUCION[l]);
});

test('lo nacional que aplica la provincia va con lo nacional', () => {
  assert.equal(lugarDe('Nacional / Tierra del Fuego'), 'nacion');
  assert.equal(lugarDe('Justicia nacional y federal'), 'nacion');
  assert.equal(lugarDe('Tierra del Fuego'), 'tdf');
});

test('los fallos se ubican por el tribunal', () => {
  assert.equal(lugarDeFallo('CSJN "O&G DEVELOPMENTS LTD S.A. C/SALTA, PROVINCIA DE S/ACCIÓN DECLARATIVA"'), 'nacion');
  assert.equal(lugarDeFallo('STJ TDF, «Actor c/ Provincia s/ Contencioso Administrativo»'), 'tdf');
  assert.equal(lugarDeFallo('TSJ CABA "METROVÍAS S.A. S/QUEJA"'), 'caba');
  assert.equal(lugarDeFallo('CPCA MAR DEL PLATA "WAYRO S.A. C/MUNICIPALIDAD DE OLAVARRÍA"'), 'pba');
  // El Superior Tribunal de otra provincia no se atribuye a ninguna de las cargadas.
  assert.equal(lugarDeFallo('STJN "SHELL ARGENTINA S.A. C/MUNICIPALIDAD DE SAN PATRICIO DEL CHAÑAR"'), null);
});

test('con una provincia elegida queda lo suyo y lo nacional', () => {
  assert.equal(valeEn('mendoza', 'mendoza'), true);
  assert.equal(valeEn('nacion', 'mendoza'), true);
  assert.equal(valeEn('tdf', 'mendoza'), false);
  assert.equal(valeEn('tdf', 'nacion'), false);
  assert.equal(valeEn('tdf', null), true);
});
