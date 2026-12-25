import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calcularCaducidad, valoresParaEscrito, type Corre } from '../plazos/caducidad';
import { REGLAS } from '../plazos/reglas';
import { MODELOS, reglaDelModelo } from './modelos';
import { camposUsados, escritoHtml, rellenar } from './rellenar';

test('cada modelo con regla apunta a una regla cargada con fuente oficial', () => {
  for (const m of MODELOS) {
    if (!m.reglaId) {
      assert.ok(!m.cuerpo.includes('{{norma}}'), `${m.id} cita norma sin regla`);
      continue;
    }
    const r = reglaDelModelo(m);
    assert.ok(r, `${m.id}: regla ${m.reglaId} no existe`);
    assert.equal(r!.fuero, m.fuero);
    assert.ok(r!.fuente.oficial);
  }
  assert.equal(new Set(MODELOS.map((m) => m.id)).size, MODELOS.length);
});

test('los campos propios están declarados', () => {
  const comunes = ['organismo', 'caratula', 'numero', 'cliente', 'rol_cliente', 'letrado', 'matricula', 'domicilio'];
  for (const m of MODELOS) {
    const declarados = new Set([...comunes, ...m.campos.map((c) => c.clave)]);
    for (const c of camposUsados(m)) assert.ok(declarados.has(c), `${m.id}: falta declarar ${c}`);
  }
});

test('rellenar pone la norma de la regla y marca lo que falta', () => {
  const m = MODELOS.find((x) => x.id === 'reposicion')!;
  const r = rellenar(m, { cliente: 'Parte Actora', caratula: 'Actora c/ Demandada s/ cobro' }, { providencia: 'Providencia recurrida' });
  const norma = REGLAS.find((x) => x.id === 'civ-reposicion')!.fuente.norma;
  assert.ok(r.cuerpo.includes(`(${norma})`));
  assert.ok(r.cuerpo.includes('[completar: Providencia recurrida]'));
  assert.ok(r.faltan.includes('agravios'));
  assert.ok(!r.faltan.includes('cliente'));
});

test('el HTML escapa el texto', () => {
  const h = escritoHtml('SUMILLA', 'a <b> & "c"');
  assert.ok(h.includes('a &lt;b&gt; &amp; &quot;c&quot;'));
});

test('el pedido de caducidad se completa con el cálculo y su norma', () => {
  const m = MODELOS.find((x) => x.id === 'pide-caducidad')!;
  const datos = {
    tipo_proceso: 'ejecutivo' as const, instancia: 'primera' as const, promovio: null, rol_cliente: 'demandada',
    fecha_inicio: '2027-02-10', pausas: [],
    movimientos: [{ id: 'm', fecha: '2027-05-20', titulo: 'Pide sentencia', impulsa: true }],
  };
  const e = calcularCaducidad(datos, '2027-05-24') as Corre;
  // La actuación tardía no cambia el plazo que se invoca: el que ya se había cumplido.
  const r = rellenar(m, valoresParaEscrito(e));
  assert.ok(r.cuerpo.includes('(Ley 147 (TDF), arts. 326.2, 327 y 331.1)'));
  assert.ok(r.cuerpo.includes('la demanda, del 10 de febrero de 2027'));
  assert.ok(r.cuerpo.includes('se cumplió el 10 de mayo de 2027'));
  for (const c of m.campos) assert.ok(!r.faltan.includes(c.clave), c.clave);
});
