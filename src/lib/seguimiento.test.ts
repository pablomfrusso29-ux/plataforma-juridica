import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calcularCaducidad, type DatosCaducidad } from './plazos/caducidad';
import { coincide, cumpleNumero, filaDe, mensajeParaReiterar, ordenar, pasoNuevo, semaforo, textoReiteraciones, type JuicioSeguido } from './seguimiento';

// Ejecutivo del 10/2/2027: vence el 10/5/2027 (caducidad.test.ts).
const base: DatosCaducidad = { tipo_proceso: 'ejecutivo', instancia: 'primera', promovio: null, rol_cliente: 'actora', fecha_inicio: '2027-02-10', movimientos: [], pausas: [] };
const luz = (hoy: string, mas: Partial<DatosCaducidad> = {}) => semaforo(calcularCaducidad({ ...base, ...mas }, hoy), hoy);

const juicio = (mas: Partial<JuicioSeguido> = {}): JuicioSeguido => ({
  id: 'e1',
  user_id: 'u',
  caso_id: 'c',
  caratula: 'Actora c/ Demandada s/ cobro',
  numero: '10/2027',
  tipo: 'judicial',
  organismo: 'Juzgado Civil 1',
  fuero: null,
  jurisdiccion: 'tdf',
  estado: 'activo',
  enlace_kayen: null,
  enlace_portal: null,
  created_at: '',
  updated_at: '',
  ...base,
  rol_cliente: 'actora',
  movimientos: [],
  expediente_pausas: [],
  vencimientos: [],
  casos: { id: 'c', titulo: 'Cobro', cliente_id: 'k', materia: null, descripcion: null, medio_aviso: null, medio_aviso_detalle: null, clientes: { nombre: 'Cliente de prueba', tipo: 'persona', telefono: null, email: null }, problemas: [] },
  ...mas,
});
const fila = (mas: Partial<JuicioSeguido>, hoy = '2027-02-20') => {
  const j = juicio(mas);
  return filaDe({ juicio: j, estado: calcularCaducidad({ ...j, jurisdiccion: 'tdf', pausas: [] }, hoy) }, hoy);
};

describe('semáforo', () => {
  it('va de verde a rojo según lo que falta para impulsar', () => {
    assert.equal(luz('2027-03-10').luz, 'verde'); // 61 días
    assert.equal(luz('2027-03-11').luz, 'amarillo'); // 60
    assert.equal(luz('2027-04-09').luz, 'amarillo'); // 31
    assert.equal(luz('2027-04-10').luz, 'rojo'); // 30
    assert.equal(luz('2027-05-10').titulo, 'Último día para impulsarlo');
    assert.equal(luz('2027-05-11').titulo, 'Plazo cumplido');
  });

  it('si impulsa la otra parte es azul, y avisa cuando ya se puede pedir', () => {
    const d = { rol_cliente: 'demandada' };
    assert.deepEqual([luz('2027-05-10', d).luz, luz('2027-05-10', d).pedir], ['azul', false]);
    assert.deepEqual([luz('2027-05-11', d).luz, luz('2027-05-11', d).pedir], ['azul', true]);
  });

  it('nunca da verde lo que no puede controlar', () => {
    assert.equal(semaforo(null, '2027-02-20').luz, 'gris');
    assert.deepEqual([luz('2027-02-20', { tipo_proceso: null }).luz, luz('2027-02-20', { tipo_proceso: null }).completar], ['gris', true]);
    assert.equal(luz('2027-02-20', { tipo_proceso: 'laboral' }).titulo, 'No corre la caducidad');
    assert.equal(luz('2027-02-20', { tipo_proceso: 'laboral', jurisdiccion: 'cordoba' }).titulo, 'A confirmar');
  });
});

describe('próximo paso', () => {
  it('un paso nuevo arranca sin reiteraciones; al corregirlo se conservan', () => {
    const antes = { paso: 'Que informe el banco', paso_estado: 'tercero' as const, paso_reiteraciones: 2, paso_reiterado_el: '2027-02-15' };
    assert.equal(pasoNuevo('Que informe el banco', 'tercero', 'El banco', antes).paso_reiteraciones, 2);
    assert.deepEqual(pasoNuevo('Presentar la pericia', 'hacer', 'El banco', antes), { paso: 'Presentar la pericia', paso_estado: 'hacer', paso_de: null, paso_reiteraciones: 0, paso_reiterado_el: null });
    assert.equal(textoReiteraciones(antes), 'Lo reiteraste 2 veces, la última el 15/02/2027');
  });

  it('el mensaje sale de los datos, y en un caso de violencia no dice nada', () => {
    const j = juicio({ paso: 'Que traiga los recibos.', paso_estado: 'cliente' });
    assert.match(mensajeParaReiterar(j), /pendiente esto: Que traiga los recibos\.\n/);
    assert.match(mensajeParaReiterar({ ...j, paso_estado: 'tercero' }), /«Actora c\/ Demandada s\/ cobro», expediente 10\/2027/);
    const protegido = { ...j, casos: { ...j.casos, titulo: 'Violencia familiar' } };
    assert.equal(mensajeParaReiterar(protegido), 'Hola. Cuando puedas, llamame.');
  });
});

describe('lista', () => {
  it('primero lo que vence, después lo que falta completar, y al final lo que está bien', () => {
    const v = { id: 'v', titulo: 'Contestar', fecha: '2027-02-25', cumplido: false };
    const filas = [fila({ id: 'verde' }), fila({ id: 'dato', tipo_proceso: null }), fila({ id: 'vence', vencimientos: [v] }), fila({ id: 'cumplido', vencimientos: [{ ...v, cumplido: true }] })];
    assert.deepEqual(ordenar(filas).map((f) => f.juicio.id), ['vence', 'dato', 'verde', 'cumplido']);
    assert.deepEqual(filas.map(cumpleNumero.vencen), [false, false, true, false]);
  });

  it('un vencimiento no pinta el semáforo', () => {
    assert.equal(fila({ vencimientos: [{ id: 'v', titulo: 'Contestar', fecha: '2027-02-21', cumplido: false }] }).s.luz, 'verde');
  });

  it('busca sin acentos en la carátula, el cliente y el paso', () => {
    const j = juicio({ paso: 'Pedir la pericia médica' });
    assert.ok(coincide(j, 'demandada MEDICA'));
    assert.ok(!coincide(j, 'demandada otra'));
  });
});
