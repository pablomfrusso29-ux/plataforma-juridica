import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Valores } from './bloques';
import { clavesDeLosHechos, conDatosDeLosHechos, datosDeLosHechos, faltantesDeLosHechos } from './de-los-hechos';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
const leer = (modelo: string, texto: string, conocidos = {}): Valores =>
  datosDeLosHechos([texto], ESCRITOS_POR_BLOQUES.find((e) => e.modelo === modelo)!, conocidos, HOY);
const incluye = (v: Valores, esperado: Valores) => assert.deepEqual(Object.fromEntries(Object.keys(esperado).map((c) => [c, v[c]])), esperado);

const RELATO = `La clienta, Persona A de Ejemplo, consulta por los alimentos de su hija. Se casó con Persona B de Ejemplo el 10 de marzo de 2012 en Ushuaia. Tienen una hija, Niña Ejemplo, nacida el 14 de agosto de 2017, que tiene 9 años y va a la escuela primaria en Ushuaia.

Se separaron el 1 de febrero de 2026, cuando él se fue de la casa. Desde ese día la niña vive con la madre en Calle Uno 100, Ushuaia. El padre vive en Calle Dos 200, Ushuaia. La ve algunos fines de semana, sin días fijos.

Desde marzo de 2026 el padre no aporta nada para la hija. Nunca hubo una cuota fijada por un juez ni un convenio firmado.

El padre trabaja en un comercio de Ushuaia, con empleo registrado, y gana alrededor de $ 2.000.000 por mes. También tiene un auto.

La clienta trabaja medio día y gana $ 700.000 por mes. Se ocupa sola de llevar a la niña a la escuela, de los turnos médicos y de las comidas. Gasta por mes unos $ 220.000 en comida y $ 40.000 en salud. Paga un alquiler y debe dos meses.

El 5 de octubre de 2026 presentó el formulario de mediación. La mediación terminó sin acuerdo el 2 de noviembre de 2026. No le mandó carta documento.

Quiere reclamar una cuota de $ 500.000 por mes, que se actualice cada tres meses por inflación, y una cuota provisoria mientras dura el juicio. Una vecina y la maestra pueden declarar que ella cuida a la niña todos los días.

Tiene la partida de nacimiento, la constancia de mediación, los mensajes, los recibos de la farmacia y el contrato de alquiler.`;

test('la demanda de alimentos toma del relato todo lo que ya se contó', () => {
  assert.deepEqual(leer('alim-demanda-bloques', RELATO, { cliente: 'Persona A de Ejemplo' }), {
    domicilio_real: 'Calle Uno 100, Ushuaia',
    otra_parte: 'Persona B de Ejemplo',
    otra_como: 'el demandado',
    domicilio_otra: 'Calle Dos 200, Ushuaia',
    cuantos: 'Uno',
    hijo: 'Niña Ejemplo',
    hijo_como: 'la niña',
    nacimiento: '14/08/2017',
    ciudad: 'Ushuaia',
    cuota: '$ 500.000',
    actualizacion: 'cada tres meses por inflación',
    mediacion_fecha: '05/10/2026',
    mediacion_fin: 'sin acuerdo el 02/11/2026',
    aporta: 'No aporta nada',
    aporte_desde: 'marzo de 2026',
    gasto_comida: '$ 220.000',
    gasto_salud: '$ 40.000',
    prueba_gastos: 'los recibos de la farmacia y el contrato de alquiler',
    trabajo: 'un comercio de Ushuaia, con empleo registrado',
    ingresos: '$ 2.000.000',
    bienes: 'un auto',
    tareas: 'llevar a la niña a la escuela, de los turnos médicos y de las comidas',
    urgencia: 'se deben dos meses de alquiler',
  });
});

test('el mismo relato completa el divorcio y el cuidado, con lo que pide cada uno', () => {
  incluye(leer('divorcio-demanda-bloques', RELATO), {
    matrimonio_fecha: '10/03/2012', matrimonio_lugar: 'Ushuaia', separacion_fecha: '01/02/2026', hijos_menores: 'Tienen', hijos_como: 'la hija',
    hijos: 'Niña Ejemplo, DNI [completar: DNI], de 9 años', ingresos: undefined as unknown as string,
  });
  incluye(leer('cuidado-demanda-bloques', RELATO), {
    convivencia: 'Estuvieron casados', separados_desde: 'el 1 de febrero de 2026', vive_con: 'Quien demanda', vive_domicilio: 'Calle Uno 100, Ushuaia',
    ve_al_otro: 'Tienen contacto', ve_dias: 'algunos fines de semana, sin días fijos',
  });
});

test('dos hijos, cada uno con sus datos, y un aporte parcial', () => {
  const v = leer('alim-demanda-bloques', 'La clienta tiene dos hijos con Persona Ejemplo Dos: Ana Ejemplo, nacida el 03/05/2012, DNI 50.000.001, y Juan Ejemplo, nacido el 7 de julio de 2018. El padre vive en Av. Ejemplo 1500, Río Grande. Los chicos viven con ella en Calle Tres 50, depto. 2, Río Grande. El padre aporta $ 100 mil por mes desde mayo de 2026. Trabaja en la construcción y gana 1 millón de pesos. La clienta paga $ 300.000 de alquiler y $ 50.000 de luz.');
  incluye(v, {
    cuantos: 'Dos', hijo: 'Ana Ejemplo', hijo_dni: '50.000.001', hijo_como: 'la adolescente', nacimiento: '03/05/2012', hijo_2: 'Juan Ejemplo', hijo_como_2: 'el niño', nacimiento_2: '07/07/2018',
    otra_parte: 'Persona Ejemplo Dos', domicilio_otra: 'Av. Ejemplo 1500, Río Grande', domicilio_real: 'Calle Tres 50, depto. 2, Río Grande', ciudad: 'Río Grande',
    aporta: 'Aporta una parte', aporte_monto: '$ 100.000', aporte_desde: 'mayo de 2026', trabajo: 'la construcción', ingresos: '$ 1.000.000', gasto_vivienda: '$ 350.000',
  });
  assert.equal(v.hijo_dni_2, undefined);
});

test('demanda el padre: los domicilios y el contacto se leen al revés', () => {
  incluye(leer('cuidado-demanda-bloques', 'El cliente consulta porque la madre no le deja ver a su hijo. Convivieron sin casarse hasta que se separaron en junio de 2025. El hijo, Niño Ejemplo, de 6 años, vive con la madre en Calle Cinco 10, Tolhuin. No lo ve desde agosto de 2026.'), {
    convivencia: 'Convivieron sin casarse', separados_desde: 'junio de 2025', vive_con: 'El otro progenitor', domicilio_otra: 'Calle Cinco 10, Tolhuin', ciudad: 'Tolhuin', ve_al_otro: 'No tienen contacto', sin_contacto: 'agosto de 2026', hijos_como: 'el hijo',
  });
});

const PADRE = `El cliente, Persona C de Ejemplo, consulta porque la madre no le deja ver a su hijo. Convivió con Persona D de Ejemplo sin casarse, en Río Grande. Tienen un hijo, Niño Ejemplo, nacido el 20 de mayo de 2019, DNI 50.000.002, que tiene 7 años y va a la escuela primaria en Río Grande.

Se separaron el 15 de enero de 2026. Desde ese día el niño vive con la madre en Calle Cuatro 400, Río Grande. El cliente vive en Calle Cinco 500, Río Grande, a diez cuadras, y tiene una habitación preparada para el niño.

Hasta julio de 2026 el niño pasaba con él los martes y jueves después de la escuela, y fines de semana por medio. No lo ve desde agosto de 2026. La madre le contestó por mensajes que el niño está mejor sin verlo. No hay ninguna prohibición de contacto ni denuncias.

La madre lo lleva a la escuela. El cliente trabaja en un taller mecánico, de lunes a viernes de 8 a 16. Le transfiere a la madre $ 250.000 por mes para los gastos del niño.

El 10 de septiembre de 2026 presentó el formulario de mediación. La mediación terminó sin acuerdo el 13 de octubre de 2026.

Quiere un régimen de comunicación de los martes y jueves de 17 a 20, y fines de semana por medio. Quiere hablar con él los demás días por videollamada, a las 19. Pide que las vacaciones, los feriados y los cumpleaños se repartan por mitades y de manera alternada. Mientras dure el juicio pide un régimen de comunicación provisorio de los sábados de 10 a 18.

Tiene los mensajes, los comprobantes de transferencia, la constancia de la escuela y la constancia de mediación. La abuela paterna y un vecino pueden declarar cómo era el contacto.`;

test('el régimen de comunicación que pide un padre', () => {
  assert.deepEqual(leer('cuidado-demanda-bloques', PADRE, { cliente: 'Persona C de Ejemplo' }), {
    domicilio_real: 'Calle Cinco 500, Río Grande',
    otra_parte: 'Persona D de Ejemplo',
    domicilio_otra: 'Calle Cuatro 400, Río Grande',
    convivencia: 'Convivieron sin casarse',
    separados_desde: 'el 15 de enero de 2026',
    hijos: 'Niño Ejemplo, DNI 50.000.002, de 7 años',
    hijos_como: 'el hijo',
    ciudad: 'Río Grande',
    mediacion_fecha: '10/09/2026',
    mediacion_fin: 'sin acuerdo el 13/10/2026',
    vive_con: 'El otro progenitor',
    vive_domicilio: 'Calle Cuatro 400, Río Grande',
    rutina: 'Su madre lo lleva a la escuela',
    ve_al_otro: 'No tienen contacto',
    sin_contacto: 'agosto de 2026',
    prueba_actual: 'la constancia de la escuela',
    prohibicion: 'No',
    reg_dias: 'los martes y jueves de 17 a 20, y fines de semana por medio',
    reg_fechas: 'por mitades y de manera alternada',
    reg_medio: 'videollamada, a las 19',
    pro_que: 'un régimen de comunicación los sábados de 10 a 18',
  });
});

test('la cuota que ya se fijó no se confunde con la que se pide', () => {
  incluye(leer('alim-aumento-bloques', 'La clienta tiene una hija, Niña Ejemplo, de 9 años. El 3 de marzo de 2023 se fijó por sentencia una cuota de $ 80.000 por mes a cargo del padre. Quiere aumentar la cuota a $ 400.000.'), {
    cuota_actual: '$ 80.000', vig_origen: 'sentencia', vig_fecha: '03/03/2023', cuota: '$ 400.000', edad_ahora: '9',
  });
});

test('un viaje, con sus fechas y la negativa', () => {
  incluye(leer('viaje-pedido-bloques', 'La madre quiere viajar con su hija a Santiago, Chile, del 5 al 20 de enero de 2027. La niña nació en Ushuaia el 2 de abril de 2015. El padre se negó.'), {
    destino: 'Santiago, Chile', salida: '05/01/2027', regreso: '20/01/2027', nacimiento: '02/04/2015', hijo_como: 'la hija', consentimiento: 'Se negó',
  });
});

test('lo que no está claro queda vacío', () => {
  assert.deepEqual(leer('alim-demanda-bloques', 'Consulta por un tema de familia. No sabe qué hacer.'), {});
  // Lo de un tercero no es de las partes.
  const v = leer('alim-demanda-bloques', 'La clienta tiene una hija. El padre vive lejos. El dueño de la casa vive en Calle Nueve 9, Ushuaia, gana $ 900.000 y reclama $ 90.000 de alquiler. El 31 de febrero de 2026 presentó el formulario de mediación.');
  for (const c of ['domicilio_otra', 'domicilio_real', 'ingresos', 'gasto_vivienda', 'hijo', 'mediacion_fecha']) assert.equal(v[c], undefined, c);
  // Con dos madres no se supone quién es quién.
  assert.equal(leer('alim-demanda-bloques', 'La clienta reclama alimentos. La otra madre no aporta nada.').otra_como, undefined);
});

test('no pisa lo que ya está completo y anota qué salió de los hechos', () => {
  const v = { cuantos: 'Uno', otra_parte: 'Nombre corregido', hijo: '' };
  const nuevos = faltantesDeLosHechos({ cuantos: 'Dos', otra_parte: 'Otro nombre', hijo: 'Niña Ejemplo' }, v, { cuantos: 'Uno' });
  assert.deepEqual(nuevos, { cuantos: 'Dos', hijo: 'Niña Ejemplo' });
  const listo = conDatosDeLosHechos(v, nuevos);
  assert.deepEqual(clavesDeLosHechos(listo), ['cuantos', 'hijo']);
  assert.deepEqual(faltantesDeLosHechos({ cuantos: 'Tres' }, { ...listo }, { cuantos: 'Dos' }), { cuantos: 'Tres' });
});
