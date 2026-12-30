-- Generado por scripts/acuerdos-uom-afarte.py: no editar a mano.

begin;

insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, publicacion, nota, url, orden) values
  ('res-nac-620-10', 'Resolución', 'Resolución 620/2010 — Acuerdo UOM y AFARTE para Tierra del Fuego: contratos a plazo fijo, eventuales y de prestación discontinua (convenio 260/75)', 'Tierra del Fuego', '14/05/2010', '17/08/2010', 'Acuerdo de la Unión Obrera Metalúrgica con AFARTE. Alcanza a las ramas 4 (autopartista) y 8 (electrónica) del convenio 260/75 en la Provincia, con las seccionales de Ushuaia y Río Grande. La cláusula 3 exige una causa objetiva escrita en cada contrato a plazo fijo o eventual. Registro 643/10. Es el texto homologado en 2010: antes de citarlo, cotejá si otro acuerdo lo cambió. No se cargaron las escalas de 2010. Fuente: argentina.gob.ar/normativa.', 'https://www.argentina.gob.ar/normativa/nacional/norma-170602/texto', 260),
  ('dis-nac-2537-25', 'Disposición', 'Disposición 2537/2025 — Escalas UOM y AFARTE, electrónica de Río Grande, noviembre de 2024 a marzo de 2025 (convenio 260/75)', 'Tierra del Fuego', '04/11/2025', '27/01/2026', 'Acuerdo de la Unión Obrera Metalúrgica con AFARTE. Rige solo para los establecimientos de Río Grande (art. 1.1): no nombra a Ushuaia. Las escalas se pasaron a mano del anexo escaneado y se controló que cada suma cierre: antes de usar un importe, cotejalo con el PDF. Se cargó la rama 8; la 4 está en el PDF. Fuente: argentina.gob.ar/normativa.', 'https://www.argentina.gob.ar/normativa/nacional/norma-422660/texto', 261),
  ('dis-nac-34-26', 'Disposición', 'Disposición 34/2026 — Escalas UOM y AFARTE, electrónica de Río Grande, abril a septiembre de 2025 (convenio 260/75)', 'Tierra del Fuego', '08/01/2026', '19/05/2026', 'Acuerdo de la Unión Obrera Metalúrgica con AFARTE. Rige solo para los establecimientos de Río Grande (art. 1.1): no nombra a Ushuaia. Las escalas se pasaron a mano del anexo escaneado y se controló que cada suma cierre: antes de usar un importe, cotejalo con el PDF. Se cargó la rama 8; la 4 está en el PDF. Fuente: argentina.gob.ar/normativa.', 'https://www.argentina.gob.ar/normativa/nacional/norma-425893/texto', 262)
on conflict (id) do update set tipo = excluded.tipo, titulo = excluded.titulo, ambito = excluded.ambito, sancion = excluded.sancion,
  publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url, orden = excluded.orden;

insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, texto_vigente, vigente_segun, url) values
  ('res-nac-620-10-001', 'res-nac-620-10', 1, '1', 'Efectivizaciones', 'Las empresas integrantes de la Mesa Laboral de AFARTE efectivizarán, en su conjunto a partir del 1 de febrero de 2010, la cantidad de 200 trabajadores que han sido con anterioridad contratados bajo cualquier modalidad. El detalle de la cantidad de efectivizaciones correspondiente a cada empresa se comunica a la UOM en este acto según resulta en el Anexo I. La nómina de los trabajadores con nombre y apellido será informada a la UOM a través de los cuerpos de delegados a más tardar el 28 de enero. Las empresas tomarán a los electos del cómputo del SAC las vacaciones, como fecha reconocida de ingreso el 1 de enero de 2010.
La UOM realizará las gestiones necesarias ante el resto de las empresas metalúrgicas de las ramas 4 y 8 y las autoridades del Ministerio de Trabajo de la Provincia de Tierra del Fuego, para que apliquen una política de efectivizaciones similar a la de las empresas representadas por AFARTE.
En los casos de incorporación de personal contratado con anterioridad por la misma empresa, conforme a lo establecido por la LCT, se le reconocerá la antigüedad anterior a todos sus efectos.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('res-nac-620-10-002', 'res-nac-620-10', 2, '2', 'Trabajadores permanentes de prestación discontinua', 'En atención a las particulares circunstancias en que se desarrolla la actividad de la industria metalúrgica ramas 4 y 8, que hacen necesaria la utilización de mayor cantidad de trabajadores en determinadas épocas del año, las partes acuerdan la utilización de la modalidad de trabajador permanente con prestación discontinua, con las siguientes características y condiciones:
a) Los trabajadores serán incorporados como permanentes con la modalidad de prestación discontinua gozando de la totalidad de los derechos laborales que establece la normativa vigente.
b) Las empresas incorporarán como mínimo en el año 2010 a 500 trabajadores, que hayan formado parte de los planteles durante el año 2009.
c) Para tal fin las empresas concretarán a partir del mes de abril todas las reuniones necesarias con los respectivas Cuerpos de Delegados a los fines de considerar fechas de convocatoria.
d) Las empresas se obligan a comunicar a la UOM la estimación de las cantidades de trabajadores a incorporar por establecimiento, cifras que serán precisadas antes de la finalización del mes de mayo de 2010.
e) Las empresas ofrecerán a los trabajadores indicados en el punto b) anterior una dación de trabajo efectiva como mínimo de cuatro (4) meses, continuos en el año calendario.
f) Las empresas alcanzadas por este acuerdo con el objeto de colaborar con la asistencia en materia de obra social habida cuenta de los períodos de suspensión del contrato de trabajo y a fin de mantener en forma continua la prestación del servicio de salud realizarán una compensación parcial de acuerdo al siguiente detalle:
1.— durante el año 2010 tres cuotas mensuales iguales y consecutivas de $ 200 por cada trabajador de prestación discontinua.
2.— durante el año 2011 tres cuotas mensuales iguales y consecutivas de $ 300 por cada trabajador de prestación discontinua.
Los montos indicados serán depositados mensualmente en la cuenta perteneciente a la OSUOMRA CBU 01105995-20000051441836.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('res-nac-620-10-003', 'res-nac-620-10', 3, '3', 'Contratos eventuales y a plazo fijo', 'Las empresas metalúrgicas en toda la Provincia de Tierra del Fuego, correspondientes al Rama 4 y Rama 8 del CCT 260/75, en caso de necesitar incorporar trabajadores eventuales (temporarios), lo harán para cubrir picos de producción extraordinarios o imprevistos, para sustituir transitoriamente personal o a plazo fijo en caso de existir una causa objetiva que lo justifique, debiendo consignarse, en todos los casos, la causa o fin específico que le diera origen, por la cual serán contratados los trabajadores.
Las empresas comunicarán anticipadamente a sus respectivos Cuerpos de Delegados de las incorporaciones con esta modalidad.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('res-nac-620-10-004', 'res-nac-620-10', 4, '4', 'Caso Audivic', 'Las empresas Asociadas a AFARTE recurrirán en caso de considerarlo necesario a la mano de obra calificada que ofrecen los trabajadores de la Cooperativa Audivic para la concreción de sus producciones.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('res-nac-620-10-005', 'res-nac-620-10', 5, '5', 'Relaciones laborales', 'Entendiendo la necesidad de mejorar el nivel de competitividad de la industria, las partes se comprometen a concretar reuniones entre los representantes empresarios y las Comisiones internas, para analizar y producir cambios positivos en los actuales niveles de ausentismo y otros aspectos relevantes.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('res-nac-620-10-006', 'res-nac-620-10', 6, '6', 'Paz social', 'Las partes acuerdan mantener armoniosas y ordenadas relaciones laborales a fin de mantener la continuidad y normalidad de las tareas.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', null),
  ('dis-nac-2537-25-001', 'dis-nac-2537-25', 1, '1.1 (enero de 2025)', 'Ámbito de aplicación', 'Dentro de la normativa vigente y en el marco de la autonomía colectiva de negociación otorgada, la Comisión de Seguimiento Salarial, creada por Acuerdo de fecha 16 de septiembre de 2004 que obra en el Expediente N° 1.076.115/03, homologada por Resolución ST N° 297 del Ministerio de Trabajo, Empleo y Seguridad Social de la Nación e integrada por el Secretariado Nacional y la Seccional Río Grande de la UOMRA, en representación del sector gremial y por la AFARTE en representación del sector empresario, han arribado al presente acuerdo que se aplicará exclusivamente para sus establecimientos sitos en la Ciudad de Río Grande, Provincia de Tierra del Fuego, con actividad en las ramas 4 (autopartista) y 8 (electrónica) del CCT 260/75.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/422660_disp2537-anexo1_pdf/archivo#page=5'),
  ('dis-nac-2537-25-002', 'dis-nac-2537-25', 2, '2.2, inc. b (enero de 2025)', 'Reliquidación de los contratos a plazo fijo vencidos', 'En el caso de Trabajadores y Trabajadoras que hayan prestado servicios con la modalidad de contratos a Plazo Fijo y que hayan tenido vencimiento de su relación laboral en los meses de Noviembre 2024 y/o Diciembre 2024, y/o durante el mes de Enero 2025, Las Empresas reliquidaran los montos de liquidaciones finales ajustando y abonando en su caso, los valores proporcionales que correspondieren en concepto de Haberes mensuales; SAC; Vacaciones no gozadas; Adicionales; y Horas Extras.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/422660_disp2537-anexo1_pdf/archivo#page=5'),
  ('dis-nac-2537-25-003', 'dis-nac-2537-25', 3, 'Anexo I', 'Escala salarial de la rama 8, electrónica', 'Desde el 1/11/2024. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 447.930 | $ 1.024.204 | $ 1.472.134
Medio Oficial | $ 478.417 | $ 1.063.588 | $ 1.542.005
Especializado | $ 510.449 | $ 1.105.630 | $ 1.616.079
Especializado Múltiple | $ 543.146 | $ 1.146.594 | $ 1.689.740
Oficial | $ 564.717 | $ 1.174.876 | $ 1.739.593
Oficial Múltiple | $ 610.879 | $ 1.229.534 | $ 1.840.413
Administrativo 1º | $ 398.341 | $ 963.621 | $ 1.361.962
Administrativo 2º | $ 435.449 | $ 1.022.919 | $ 1.458.367
Administrativo 3º | $ 508.641 | $ 1.107.573 | $ 1.616.213
Administrativo 4º | $ 548.645 | $ 1.173.000 | $ 1.721.645
Técnico 1º | $ 420.499 | $ 970.996 | $ 1.391.494
Técnico 2º | $ 422.737 | $ 1.021.245 | $ 1.443.981
Técnico 3º | $ 462.378 | $ 1.062.533 | $ 1.524.910
Técnico 4º | $ 547.461 | $ 1.148.108 | $ 1.695.569
Técnico 5º | $ 569.624 | $ 1.175.931 | $ 1.745.556
Técnico 6º | $ 647.260 | $ 1.250.178 | $ 1.897.437
Auxiliar de 1ra. | $ 383.921 | $ 941.298 | $ 1.325.219
Auxiliar de 2da. | $ 417.829 | $ 984.199 | $ 1.402.029
Desde el 1/12/2024. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 456.889 | $ 1.044.688 | $ 1.501.576
Medio Oficial | $ 487.985 | $ 1.084.860 | $ 1.572.845
Especializado | $ 520.658 | $ 1.127.743 | $ 1.648.401
Especializado Múltiple | $ 554.009 | $ 1.169.526 | $ 1.723.535
Oficial | $ 576.011 | $ 1.198.373 | $ 1.774.385
Oficial Múltiple | $ 623.097 | $ 1.254.125 | $ 1.877.222
Administrativo 1º | $ 406.308 | $ 982.894 | $ 1.389.202
Administrativo 2º | $ 444.157 | $ 1.043.377 | $ 1.487.535
Administrativo 3º | $ 518.813 | $ 1.129.724 | $ 1.648.538
Administrativo 4º | $ 559.618 | $ 1.196.460 | $ 1.756.077
Técnico 1º | $ 428.908 | $ 990.416 | $ 1.419.324
Técnico 2º | $ 431.191 | $ 1.041.670 | $ 1.472.861
Técnico 3º | $ 471.625 | $ 1.083.783 | $ 1.555.409
Técnico 4º | $ 558.411 | $ 1.171.070 | $ 1.729.480
Técnico 5º | $ 581.017 | $ 1.199.450 | $ 1.780.467
Técnico 6º | $ 660.205 | $ 1.275.181 | $ 1.935.386
Auxiliar de 1ra. | $ 391.599 | $ 960.124 | $ 1.351.723
Auxiliar de 2da. | $ 426.186 | $ 1.003.883 | $ 1.430.069
Desde el 1/1/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 465.113 | $ 1.063.492 | $ 1.528.605
Medio Oficial | $ 496.769 | $ 1.104.387 | $ 1.601.156
Especializado | $ 530.030 | $ 1.148.042 | $ 1.678.072
Especializado Múltiple | $ 563.982 | $ 1.190.577 | $ 1.754.559
Oficial | $ 586.380 | $ 1.219.944 | $ 1.806.323
Oficial Múltiple | $ 634.312 | $ 1.276.699 | $ 1.911.012
Administrativo 1º | $ 413.622 | $ 1.000.586 | $ 1.414.207
Administrativo 2º | $ 452.152 | $ 1.062.158 | $ 1.514.310
Administrativo 3º | $ 528.152 | $ 1.150.059 | $ 1.678.211
Administrativo 4º | $ 569.691 | $ 1.217.996 | $ 1.787.687
Técnico 1º | $ 436.629 | $ 1.008.243 | $ 1.444.872
Técnico 2º | $ 438.953 | $ 1.060.420 | $ 1.499.373
Técnico 3º | $ 480.115 | $ 1.103.291 | $ 1.583.406
Técnico 4º | $ 568.462 | $ 1.192.149 | $ 1.760.611
Técnico 5º | $ 591.475 | $ 1.221.040 | $ 1.812.515
Técnico 6º | $ 672.089 | $ 1.298.134 | $ 1.970.223
Auxiliar de 1ra. | $ 398.648 | $ 977.406 | $ 1.376.054
Auxiliar de 2da. | $ 433.857 | $ 1.021.953 | $ 1.455.810
Desde el 1/2/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 472.089 | $ 1.079.444 | $ 1.551.534
Medio Oficial | $ 504.220 | $ 1.120.953 | $ 1.625.173
Especializado | $ 537.980 | $ 1.165.263 | $ 1.703.243
Especializado Múltiple | $ 572.441 | $ 1.208.436 | $ 1.780.877
Oficial | $ 595.175 | $ 1.238.243 | $ 1.833.418
Oficial Múltiple | $ 643.827 | $ 1.295.850 | $ 1.939.677
Administrativo 1º | $ 419.826 | $ 1.015.594 | $ 1.435.420
Administrativo 2º | $ 458.935 | $ 1.078.090 | $ 1.537.025
Administrativo 3º | $ 536.074 | $ 1.167.310 | $ 1.703.384
Administrativo 4º | $ 578.236 | $ 1.236.266 | $ 1.814.502
Técnico 1º | $ 443.178 | $ 1.023.367 | $ 1.466.545
Técnico 2º | $ 445.537 | $ 1.076.326 | $ 1.521.863
Técnico 3º | $ 487.316 | $ 1.119.841 | $ 1.607.157
Técnico 4º | $ 576.989 | $ 1.210.031 | $ 1.787.020
Técnico 5º | $ 600.347 | $ 1.239.355 | $ 1.839.703
Técnico 6º | $ 682.170 | $ 1.317.606 | $ 1.999.776
Auxiliar de 1ra. | $ 404.628 | $ 992.067 | $ 1.396.695
Auxiliar de 2da. | $ 440.365 | $ 1.037.282 | $ 1.477.648
Desde el 1/3/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 476.810 | $ 1.090.239 | $ 1.567.049
Medio Oficial | $ 509.262 | $ 1.132.163 | $ 1.641.425
Especializado | $ 543.360 | $ 1.176.915 | $ 1.720.275
Especializado Múltiple | $ 578.166 | $ 1.220.520 | $ 1.798.686
Oficial | $ 601.127 | $ 1.250.625 | $ 1.851.752
Oficial Múltiple | $ 650.265 | $ 1.308.808 | $ 1.959.074
Administrativo 1º | $ 424.024 | $ 1.025.750 | $ 1.449.775
Administrativo 2º | $ 463.524 | $ 1.088.871 | $ 1.552.395
Administrativo 3º | $ 541.435 | $ 1.178.983 | $ 1.720.418
Administrativo 4º | $ 584.019 | $ 1.248.628 | $ 1.832.647
Técnico 1º | $ 447.610 | $ 1.033.601 | $ 1.481.211
Técnico 2º | $ 449.993 | $ 1.087.089 | $ 1.537.082
Técnico 3º | $ 492.189 | $ 1.131.039 | $ 1.623.229
Técnico 4º | $ 582.759 | $ 1.222.132 | $ 1.804.890
Técnico 5º | $ 606.351 | $ 1.251.749 | $ 1.858.100
Técnico 6º | $ 688.992 | $ 1.330.783 | $ 2.019.774
Auxiliar de 1ra. | $ 408.674 | $ 1.001.988 | $ 1.410.662
Auxiliar de 2da. | $ 444.769 | $ 1.047.655 | $ 1.492.424', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/422660_disp2537-anexo1_pdf/archivo#page=7'),
  ('dis-nac-34-26-001', 'dis-nac-34-26', 1, '1.1', 'Ámbito de aplicación', 'Dentro de la normativa vigente y en el marco de la autonomía colectiva de negociación otorgada, la Comisión de Seguimiento Salarial, creada por Acuerdo de fecha 16 de septiembre de 2004 que obra en el Expediente N° 1.076.115/03, homologada por Resolución ST N° 297 del Ministerio de Trabajo, Empleo y Seguridad Social de la Nación e integrada por el Secretariado Nacional y la Seccional Río Grande de la UOMRA, en representación del sector gremial y por la AFARTE en representación del sector empresario, han arribado al presente acuerdo que se aplicará exclusivamente para sus establecimientos sitos en la Ciudad de Río Grande, Provincia de Tierra del Fuego, con actividad en las ramas 4 (autopartistas) y 8 (electrónica) del CCT 260/75.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/425893_disp34-1_pdf/archivo#page=2'),
  ('dis-nac-34-26-002', 'dis-nac-34-26', 2, 'Anexo II', 'Gratificación extraordinaria no remunerativa', 'Pesos setenta mil ($ 70.000) correspondientes al mes de abril 2025; pesos setenta mil ($ 70.000) correspondientes al mes de mayo 2025; pesos setenta mil ($ 70.000) correspondientes al mes de junio 2025; pesos setenta mil ($ 70.000) correspondientes al mes de julio 2025; pesos setenta mil ($ 70.000) correspondientes al mes de agosto 2025.', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/425893_disp34-1_pdf/archivo#page=6'),
  ('dis-nac-34-26-003', 'dis-nac-34-26', 3, 'Anexo I', 'Escala salarial de la rama 8, electrónica', 'Desde el 1/4/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 492.545 | $ 1.126.217 | $ 1.618.762
Medio Oficial | $ 526.068 | $ 1.169.524 | $ 1.695.592
Especializado | $ 561.291 | $ 1.215.754 | $ 1.777.045
Especializado Múltiple | $ 597.245 | $ 1.260.797 | $ 1.858.043
Oficial | $ 620.964 | $ 1.291.896 | $ 1.912.860
Oficial Múltiple | $ 671.724 | $ 1.351.999 | $ 2.023.723
Administrativo 1º | $ 438.017 | $ 1.059.600 | $ 1.497.617
Administrativo 2º | $ 478.820 | $ 1.124.804 | $ 1.603.624
Administrativo 3º | $ 559.303 | $ 1.217.890 | $ 1.777.192
Administrativo 4º | $ 603.291 | $ 1.289.833 | $ 1.893.125
Técnico 1º | $ 462.381 | $ 1.067.709 | $ 1.530.091
Técnico 2º | $ 464.842 | $ 1.122.963 | $ 1.587.805
Técnico 3º | $ 508.432 | $ 1.168.364 | $ 1.676.795
Técnico 4º | $ 601.990 | $ 1.262.462 | $ 1.864.452
Técnico 5º | $ 626.360 | $ 1.293.057 | $ 1.919.417
Técnico 6º | $ 711.728 | $ 1.374.698 | $ 2.086.427
Auxiliar de 1ra. | $ 422.160 | $ 1.035.053 | $ 1.457.214
Auxiliar de 2da. | $ 459.446 | $ 1.082.228 | $ 1.541.674
Desde el 1/5/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 498.455 | $ 1.139.731 | $ 1.638.187
Medio Oficial | $ 532.381 | $ 1.183.558 | $ 1.715.939
Especializado | $ 568.026 | $ 1.230.343 | $ 1.798.369
Especializado Múltiple | $ 604.412 | $ 1.275.927 | $ 1.880.339
Oficial | $ 628.416 | $ 1.307.399 | $ 1.935.815
Oficial Múltiple | $ 679.785 | $ 1.368.223 | $ 2.048.008
Administrativo 1º | $ 443.273 | $ 1.072.315 | $ 1.515.589
Administrativo 2º | $ 484.566 | $ 1.138.302 | $ 1.622.868
Administrativo 3º | $ 566.014 | $ 1.232.504 | $ 1.798.518
Administrativo 4º | $ 610.531 | $ 1.305.311 | $ 1.915.842
Técnico 1º | $ 467.930 | $ 1.080.522 | $ 1.548.452
Técnico 2º | $ 470.420 | $ 1.136.439 | $ 1.606.859
Técnico 3º | $ 514.533 | $ 1.182.384 | $ 1.696.917
Técnico 4º | $ 609.214 | $ 1.277.612 | $ 1.886.825
Técnico 5º | $ 633.877 | $ 1.308.573 | $ 1.942.450
Técnico 6º | $ 720.269 | $ 1.391.195 | $ 2.111.464
Auxiliar de 1ra. | $ 427.226 | $ 1.047.474 | $ 1.474.700
Auxiliar de 2da. | $ 464.959 | $ 1.095.215 | $ 1.560.174
Desde el 1/6/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 503.938 | $ 1.152.268 | $ 1.656.207
Medio Oficial | $ 538.237 | $ 1.196.578 | $ 1.734.815
Especializado | $ 574.275 | $ 1.243.876 | $ 1.818.151
Especializado Múltiple | $ 611.061 | $ 1.289.962 | $ 1.901.023
Oficial | $ 635.328 | $ 1.321.780 | $ 1.957.109
Oficial Múltiple | $ 687.263 | $ 1.383.273 | $ 2.070.536
Administrativo 1º | $ 448.149 | $ 1.084.111 | $ 1.532.260
Administrativo 2º | $ 489.896 | $ 1.150.823 | $ 1.640.719
Administrativo 3º | $ 572.240 | $ 1.246.062 | $ 1.818.302
Administrativo 4º | $ 617.247 | $ 1.319.670 | $ 1.936.916
Técnico 1º | $ 473.077 | $ 1.092.408 | $ 1.565.485
Técnico 2º | $ 475.595 | $ 1.148.940 | $ 1.624.535
Técnico 3º | $ 520.193 | $ 1.195.390 | $ 1.715.583
Técnico 4º | $ 615.915 | $ 1.291.665 | $ 1.907.580
Técnico 5º | $ 640.849 | $ 1.322.968 | $ 1.963.817
Técnico 6º | $ 728.192 | $ 1.406.498 | $ 2.134.690
Auxiliar de 1ra. | $ 431.926 | $ 1.058.996 | $ 1.490.922
Auxiliar de 2da. | $ 470.074 | $ 1.107.262 | $ 1.577.336
Desde el 1/7/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 508.978 | $ 1.163.791 | $ 1.672.769
Medio Oficial | $ 543.619 | $ 1.208.543 | $ 1.752.163
Especializado | $ 580.018 | $ 1.256.315 | $ 1.836.333
Especializado Múltiple | $ 617.171 | $ 1.302.862 | $ 1.920.033
Oficial | $ 641.682 | $ 1.334.998 | $ 1.976.680
Oficial Múltiple | $ 694.135 | $ 1.397.106 | $ 2.091.241
Administrativo 1º | $ 452.631 | $ 1.094.952 | $ 1.547.583
Administrativo 2º | $ 494.795 | $ 1.162.331 | $ 1.657.127
Administrativo 3º | $ 577.963 | $ 1.258.522 | $ 1.836.485
Administrativo 4º | $ 623.419 | $ 1.332.866 | $ 1.956.285
Técnico 1º | $ 477.808 | $ 1.103.332 | $ 1.581.139
Técnico 2º | $ 480.351 | $ 1.160.429 | $ 1.640.780
Técnico 3º | $ 525.395 | $ 1.207.344 | $ 1.732.739
Técnico 4º | $ 622.074 | $ 1.304.582 | $ 1.926.656
Técnico 5º | $ 647.258 | $ 1.336.197 | $ 1.983.455
Técnico 6º | $ 735.474 | $ 1.420.563 | $ 2.156.037
Auxiliar de 1ra. | $ 436.245 | $ 1.069.586 | $ 1.505.831
Auxiliar de 2da. | $ 474.775 | $ 1.118.335 | $ 1.593.109
Desde el 1/8/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 514.068 | $ 1.175.429 | $ 1.689.497
Medio Oficial | $ 549.056 | $ 1.220.629 | $ 1.769.684
Especializado | $ 585.818 | $ 1.268.878 | $ 1.854.696
Especializado Múltiple | $ 623.343 | $ 1.315.890 | $ 1.939.233
Oficial | $ 648.099 | $ 1.348.348 | $ 1.996.446
Oficial Múltiple | $ 701.076 | $ 1.411.077 | $ 2.112.154
Administrativo 1º | $ 457.157 | $ 1.105.901 | $ 1.563.059
Administrativo 2º | $ 499.743 | $ 1.173.955 | $ 1.673.698
Administrativo 3º | $ 583.742 | $ 1.271.108 | $ 1.854.850
Administrativo 4º | $ 629.653 | $ 1.346.195 | $ 1.975.848
Técnico 1º | $ 482.586 | $ 1.114.365 | $ 1.596.951
Técnico 2º | $ 485.154 | $ 1.172.033 | $ 1.657.188
Técnico 3º | $ 530.649 | $ 1.219.417 | $ 1.750.066
Técnico 4º | $ 628.295 | $ 1.317.628 | $ 1.945.923
Técnico 5º | $ 653.730 | $ 1.349.559 | $ 2.003.290
Técnico 6º | $ 742.829 | $ 1.434.768 | $ 2.177.597
Auxiliar de 1ra. | $ 440.607 | $ 1.080.282 | $ 1.520.889
Auxiliar de 2da. | $ 479.523 | $ 1.129.518 | $ 1.609.040', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/425893_disp34-1_pdf/archivo#page=4'),
  ('dis-nac-34-26-004', 'dis-nac-34-26', 4, 'Anexo III', 'Base de cálculo desde septiembre de 2025, rama 8, electrónica', 'Desde el 1/9/2025. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)
Calificado | $ 530.518 | $ 1.213.043 | $ 1.743.561
Medio Oficial | $ 566.625 | $ 1.259.689 | $ 1.826.314
Especializado | $ 604.564 | $ 1.309.482 | $ 1.914.046
Especializado Múltiple | $ 643.290 | $ 1.357.999 | $ 2.001.289
Oficial | $ 668.838 | $ 1.391.495 | $ 2.060.333
Oficial Múltiple | $ 723.511 | $ 1.456.232 | $ 2.179.742
Administrativo 1º | $ 471.786 | $ 1.141.290 | $ 1.613.076
Administrativo 2º | $ 515.735 | $ 1.211.521 | $ 1.727.256
Administrativo 3º | $ 602.422 | $ 1.311.783 | $ 1.914.205
Administrativo 4º | $ 649.802 | $ 1.389.273 | $ 2.039.075
Técnico 1º | $ 498.029 | $ 1.150.025 | $ 1.648.053
Técnico 2º | $ 500.679 | $ 1.209.538 | $ 1.710.218
Técnico 3º | $ 547.629 | $ 1.258.439 | $ 1.806.068
Técnico 4º | $ 648.400 | $ 1.359.792 | $ 2.008.192
Técnico 5º | $ 674.650 | $ 1.392.745 | $ 2.067.395
Técnico 6º | $ 766.599 | $ 1.480.681 | $ 2.247.280
Auxiliar de 1ra. | $ 454.707 | $ 1.114.851 | $ 1.569.558
Auxiliar de 2da. | $ 494.867 | $ 1.165.663 | $ 1.660.530', 'Texto homologado, según argentina.gob.ar, consultado el 30/12/2026.', 'https://www.argentina.gob.ar/normativa/425893_disp34-1_pdf/archivo#page=7')
on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe,
  texto_vigente = excluded.texto_vigente, vigente_segun = excluded.vigente_segun, url = excluded.url;

commit;
