#!/usr/bin/env python3
"""Propone voces del tesauro para las leyes que arma leyes-nacionales-desde-argentina.py.

Uso:
  python3 scripts/voces-nacionales.py salida

Sigue el criterio de voces-provincias.py, de donde salen el método y las reglas
generales: a cada ley, las voces de su materia (origen «ia»); a cada artículo, las
que nombran su epígrafe, el comienzo de su texto o su capítulo (origen
«automatica»), tres como mucho. Todo queda como «sugerida».
"""

import importlib.util
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True


def modulo(nombre):
    spec = importlib.util.spec_from_file_location(nombre.replace('-', '_'), Path(__file__).with_name(nombre + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


prov = modulo('voces-provincias')
leyes = modulo('leyes-nacionales-desde-argentina')

# Leyes que usan las mismas reglas que una provincial de la misma materia.
EQUIVALE = {'18345': 'mza-2144', '24635': 'mza-2144', '19549': 'mza-9003', '25164': 'cba-7233', '11683': 'cba-6006', '26854': 'mza-3918',
            '24660': 'mza-8465', '25188': 'mza-8993', '26589': 'cba-10543', '24417': 'mza-9120', '26485': 'caba-1688', '26061': 'cba-9944',
            '27801': 'pba-13634', '23098': 'nada', '24156': 'nada'}

LCT = {'20744', '26727', '26844', '22250', '24013', '27802', '25877'}
RIESGOS = {'24557', '26773', '27348', '19587'}
SOC = {'19550', '27349'}
PREV = {'24241', '26425', '24463'}
IMP = {'11683', '824', '280', '23966', '24977', '27430', '27799', '19640'}

# (voz, expresión sobre el texto en minúscula y sin acentos, leyes).
REGLAS = [
    # Trabajo
    (1214, r'^(contrato|relacion) de trabajo\b|concepto de trabajo|ambito de aplicacion', {'20744'}),
    (1215, r'presuncion de la existencia|presunciones|omision de registracion|omision de formalidades', LCT),
    (1216, r'fraude|simulacion|nulidad por fraude', LCT),
    (1217, r'no registrad|registro del contrato|registracion|empleo no registrado|libro especial|trabajo (prohibido|ilegal)', LCT),
    (1218, r'plazo fijo|temporada|eventual|tiempo parcial|periodo de prueba|contrato de trabajo de grupo|modalidades|aprendizaje|permanente discontinuo|trabajador (temporario|permanente)|indeterminacion del plazo', LCT),
    (1219, r'interposicion|intermediacion|mediacion\. solidaridad|subcontratacion|delegacion\. solidaridad|empresas (subordinadas|relacionadas)|solidaridad|cesion del personal|transferencia del (contrato|establecimiento)|empresas de servicios eventuales', LCT),
    (1220, r'remuneraci|salario(?! minimo)|sueldo|viaticos|comision(es)? (individual|colectiva)|propinas|recibos?\b|beneficios sociales|adelantos|gratificaciones', LCT - {'24013'}),
    (1221, r'salario minimo', LCT),
    (1222, r'sueldo anual complementario|aguinaldo', LCT),
    (1223, r'vacaciones|licencia anual', LCT), (1224, r'\bjornada\b|horas (suplementarias|extra)|trabajo nocturno|descanso (diario|semanal|entre)|feriados|banco de horas', LCT | {'11544'}),
    (1225, r'licencias?\b(?! anual)', LCT), (1226, r'enfermedad inculpable|accidentes? y enfermedades inculpables|conservacion del empleo|incapacidad absoluta|plazo\. remuneracion|aviso al empleador|(accidente|enfermedad)(es)? inculpable|reincorporacion|control\W*$', {'20744', '26844', '26727'}),
    (1227, r'modificar las formas|modalidades del trabajo|ius variandi', LCT), (1228, r'disciplinari|suspension(es)?\b(?! preventiva)', {'20744', '26844', '27802'}),
    (1229, r'\bdespido\b|extincion del contrato|estabilidad|justa causa|cesantia', LCT - {'24013'}),
    (1230, r'despido indirecto', LCT), (1231, r'justa causa|comunicacion\. invariabilidad', {'20744', '26844'}),
    (1232, r'indemnizacion por (antiguedad|despido|extincion)|despido indirecto|monto de la indemnizacion|fondo de (cese|asistencia) laboral', LCT),
    (1233, r'preaviso', LCT), (1234, r'integracion', {'20744', '26844'}), (1235, r'discriminat|discriminacion|igualdad de trato|despido por causa de (matrimonio|embarazo)', LCT),
    (1236, r'maternidad|embarazo|lactancia|estado de excedencia|excedencia|trabajo de mujeres', LCT), (1237, r'renuncia\b(?! al empleo de)', {'20744', '26844', '26727'}),
    (1238, r'mutuo acuerdo|voluntad concurrente', LCT), (1239, r'certificado', LCT - {'24013'}), (1240, r'intimacion|telegrama|forma\W*$', {'20744', '26844'}),
    (1245, r'teletrabajo', LCT), (1248, r'convenci(on|ones) colectivas?|convenios? colectivos?|negociacion colectiva|comisi(on|ones) paritarias?', LCT | {'14250', '23546', '23551'}),
    (1250, r'\bhuelga\b|conflictos? colectivos?|servicios? esencial', LCT | {'14786'}), (1251, r'conciliacion', LCT | {'14786'}), (1253, r'prescripcion|caducidad', LCT | RIESGOS),
    (1255, r'jubilacion|trabajador jubilado', {'20744'}), (1264, r'(prestacion(es)?|seguro|sistema integral) (de|por) desempleo|desempleo', {'24013', '25371'}),
    (1285, r'concurso|quiebra', {'20744'}), (1060, r'privilegio', {'20744'}), (1292, r'pronto pago|concurso preventivo|cese de la suspension', {'20744'}),
    (1006, r'menores|trabajo (adolescente|infantil|de los menores)|prohibicion del trabajo|proteccion del trabajo', {'20744', '26844', '26727'}),
    (1249, r'tutela sindical|derechos sindicales|representacion sindical|delegados|practicas desleales|personeria gremial|asociaciones sindicales|encuadramiento|afiliacion', LCT | {'23551'}),
    (1241, r'contingencias|incapacidad|prestaciones|deberes|empleador|prevencion|higiene|seguridad', RIESGOS),
    (1242, r'comisi(on|ones) medicas?|determinacion.{0,30}incapacidades|instancia administrativa', RIESGOS),
    (1243, r'responsabilidad civil|accion(es)? judicial|via civil|opcion', RIESGOS),
    (1246, r'.', {'26844'}), (1247, r'.', {'26727'}),
    # Sociedades, concursos y comercio
    (1271, r'sociedad(es)? anonimas?|acciones|accionistas?|asamblea|dividendos', {'19550'}), (1272, r'responsabilidad limitada|cuotas|gerencia', {'19550'}),
    (1273, r'\bs\.?a\.?s\b|sociedad(es)? por acciones simplificada|.', {'27349'}),
    (1274, r'no constituidas? (regularmente|segun)|seccion iv|irregulares|sociedades de hecho', {'19550'}), (1275, r'directorio|administracion|representacion|gobierno|asamblea|sindicatura|consejo de vigilancia|organos?', {'19550', '27349'}),
    (1276, r'impugnacion', {'19550'}), (1277, r'responsabilidad.{0,30}(administradores|directores|gerentes|solidaria)|mal desempeno|accion (social|individual) de responsabilidad|diligencia del administrador|accion de responsabilidad', {'19550', '27349'}),
    (1278, r'inoponibilidad', {'19550'}), (1279, r'disolucion|liquidacion|liquidador', {'19550', '27349'}),
    (1286, r'verificacion|informe (individual|general)|insinuacion|resolucion judicial', {'24522'}), (1287, r'\bacuerdo|propuesta|conformidades|homologacion|categoriz', {'24522'}),
    (1285, r'concurso preventivo|concurso en caso|apertura', {'24522'}), (1288, r'\bquiebra\b|desapoderamiento|inhabilitacion|liquidacion|conclusion|clausura', {'24522'}),
    (1289, r'pedido (de quiebra|de(l)? acreedor)|peticion (de|del) (acreedor|deudor)|acreedor(es)? legitimado', {'24522'}), (1290, r'ineficacia|ineficaces|accion revocatoria|periodo de sospecha|fecha de cesacion|extension|responsabilidad de terceros|responsabilidad de representantes', {'24522'}),
    (1291, r'fuero de atraccion|juicios contra', {'24522'}), (1292, r'pronto pago|contratos? de trabajo|trabajadores', {'24522'}), (1060, r'privilegio|creditos con', {'24522'}),
    (1353, r'honorarios|regulacion', {'24522'}), (1360, r'perencion', {'24522'}),
    (1282, r'.', {'24452'}), (1283, r'pagare|vale', {'5965'}), (1284, r'letra de cambio|aval|endoso|aceptacion|vencimiento|protesto|intervencion|duplicados|copias', {'5965'}), (1346, r'accion(es)? (cambiaria|ejecutiva)|recursos por falta', {'5965', '24452'}),
    (1030, r'prescripci', {'5965', '24452', '17418', '24481', '20094', '19550', '24522'}), (1134, r'informacion|resumen|contenido del', {'25065'}), (1070, r'clausulas|nulidad(es)?', {'25065'}), (1045, r'interes', {'25065', '5965'}), (1142, r'impugnacion|cuestionamiento', {'25065'}),
    (1137, r'.^', {'25065'}), (1158, r'hipotecari|hipoteca|letras hipotecarias', {'24441', '21526'}), (1428, r'.^', {'24441'}), (1096, r'leasing', {'24441'}), (1097, r'fideicomiso|fiduciari', {'24441'}),
    (1100, r'.', {'17418'}), (1316, r'citacion|accion directa|damnificado', {'17418'}), (1111, r'accidentes?|responsabilidad', {'24449'}), (1100, r'seguro', {'24449'}), (1396, r'faltas|sanciones|penas|infraccion', {'24449'}),
    (1294, r'.', {'22362'}), (1293, r'.', {'27442'}), (1165, r'.', {'6582'}), (1164, r'.', {'17801'}), (1160, r'usucapion|adquisicion del dominio|posesion', {'14159', '24374'}), (1159, r'prenda', {'6582'}), (1312, r'competencia', {'11723', '17418', '24522'}),
    (1008, r'nombre', {'26413', '26743'}), (1176, r'nacimiento', {'26413'}), (1168, r'matrimonio', {'26413'}), (1010, r'ausencia', {'26413'}),
    (1450, r'habeas data|accion de proteccion|derechos? de (acceso|rectificacion)|derecho de', {'25326'}), (1007, r'consentimiento|datos sensibles', {'25326', '26529', '26657', '26743'}),
    (1025, r'.', {'25506'}), (1026, r'.^', {'25506'}), (1048, r'.^', {'23928'}),
    # Tributario y seguridad social
    (1298, r'hecho imponible|objeto|sujetos?\W*$', IMP), (1299, r'determinacion|verificacion y fiscalizacion', IMP), (1301, r'repeticion|devoluci', IMP), (1300, r'ejecucion fiscal|cobro judicial', IMP),
    (1302, r'infracciones|sanciones|multa|delitos|evasion|clausura|ilicitos|defraudacion|apropiacion indebida', IMP), (1303, r'prescripcion', IMP), (1304, r'responsables', IMP), (1309, r'.', {'19640'}),
    (1255, r'jubilacion|prestacion basica universal|prestacion (compensatoria|adicional)|requisitos|haber', PREV), (1257, r'pension', PREV), (1258, r'invalidez|comisiones medicas', PREV), (1267, r'aportes?|contribuciones|base imponible|remuneracion', PREV),
    (1256, r'movilidad|reajuste', PREV), (1259, r'no contributiva|adulto mayor', PREV), (1268, r'impugnacion|recurso|demanda|judicial', {'24463'}), (1260, r'computo de servicios|servicios con aportes', PREV), (1262, r'reciprocidad', PREV),
    (1263, r'.', {'24714'}), (1265, r'.', {'23660', '23661'}), (1146, r'.', {'26682'}), (1266, r'.', {'22431', '24901'}),
    # Administración, familia, penal y ambiente
    (1416, r'.', {'27275', '25831'}), (1431, r'.', {'25188'}), (1115, r'.', {'26944'}), (1441, r'.', {'26854'}), (1428, r'.', {'21499'}), (1395, r'.', {'23098'}), (1447, r'.', {'16986'}),
    (1398, r'.^', set()), (1422, r'concesi(on|ones)', {'27742'}), (1407, r'procedimiento', {'27742'}), (1421, r'obra publica', {'27742'}), (1214, r'periodo de prueba|contrato de trabajo|trabajadores independientes', {'27742'}), (1232, r'fondo de cese|sistema de cese', {'27742'}), (1217, r'empleo no registrado|regularizacion', {'27742'}),
    (1006, r'.', {'26061'}), (1191, r'interes superior', {'26061'}), (1192, r'opinar|ser oid|garantias minimas', {'26061'}), (1190, r'medidas? (de proteccion|excepcional)', {'26061'}), (1007, r'derecho a la (vida|dignidad|identidad|intimidad)', {'26061'}),
    (1189, r'.', {'26485'}), (1190, r'medidas (preventivas|cautelares)|medidas', {'26485', '24417'}), (1004, r'internacion|internaciones|incapacidad', {'26657'}), (1456, r'.', {'26657', '26529', '26862', '27610'}), (1390, r'.', {'27372'}),
    (1385, r'.', {'23737'}), (1394, r'.', {'24660'}), (1397, r'.', {'27801'}), (1460, r'.', {'25675', '24051', '26331', '26639'}), (1128, r'dano ambiental|responsabilidad', {'25675', '24051'}),
]
# Otras leyes de materia única: la voz de la ley vale para todo su articulado.
REGLAS += [(voz, '.', {ley}) for ley, voz in {
    '11544': 1224, '23551': 1249, '14250': 1248, '23546': 1248, '14786': 1251, '19587': 1241, '24557': 1241, '26773': 1241, '27348': 1241,
    '18345': 1252, '24635': 1251, '11867': 1280, '25065': 1095, '20091': 1100, '13246': 1084, '23928': 1048, '24283': 1048, '26589': 1318,
    '27423': 1353, '23898': 1308, '23592': 1453, '24374': 1160, '26743': 1007, '24417': 1188, '24270': 1183,
}.items()]
REGLAS = [(v, re.compile(e), f) for v, e, f in REGLAS if e != '.^' and f]
# La regla «.» repite en cada artículo la voz de una ley de materia única: es la
# de menor puntaje, para que primero entren las que nombra el artículo.
UNICA = 1


def voces_del_articulo(clave, a):
    puntos = Counter()
    for valor, lugar in [(4, prov.plano(a['epigrafe'])), (3, prov.plano(prov.comienzo(a['texto_vigente'] or ''))), (2, prov.capitulo(a['ubicacion']))]:
        if not lugar:
            continue
        for voz, expresion, familia in REGLAS:
            if clave in familia and expresion.pattern != '.' and expresion.search(lugar):
                puntos[voz] = max(puntos[voz], valor)
        for voz, expresion, familia in prov.REGLAS:
            if (familia is None or EQUIVALE.get(clave) in familia) and expresion.search(lugar):
                puntos[voz] = max(puntos[voz], valor)
    for voz, expresion, familia in REGLAS:
        if clave in familia and expresion.pattern == '.':
            puntos[voz] = max(puntos[voz], UNICA)
    return sorted(puntos.items(), key=lambda p: (-p[1], p[0]))[:prov.POR_ARTICULO]


def main():
    carpeta = Path(sys.argv[1])
    articulos = json.loads((carpeta / 'articulos.json').read_text(encoding='utf-8'))
    normas = {n['id'] for n in json.loads((carpeta / 'normas.json').read_text(encoding='utf-8'))}
    clave = {leyes.id_de(k): k for k in leyes.CONFIG}
    filas = [{'fuente_tipo': 'norma', 'fuente_id': i, 'voz_id': int(v), 'origen': 'ia', 'puntaje': None}
             for i, k in clave.items() if i in normas for v in leyes.CONFIG[k]['voces'].split()]
    for a in articulos:
        if a['derogado'] or not a['texto_vigente'] or prov.DE_FORMA.match(prov.plano(a['texto_vigente'])):
            continue
        filas += [{'fuente_tipo': 'articulo', 'fuente_id': a['id'], 'voz_id': v, 'origen': 'automatica', 'puntaje': p}
                  for v, p in voces_del_articulo(clave[a['norma_id']], a)]
    if malas := {f['voz_id'] for f in filas} & prov.MATERIAS:
        raise SystemExit(f'son materias, no voces: {malas}')
    (carpeta / 'fuente_voces.json').write_text(json.dumps(filas, ensure_ascii=False, indent=0), encoding='utf-8')
    con = len({f['fuente_id'] for f in filas if f['fuente_tipo'] == 'articulo'})
    print(f"{len(filas)} asociaciones: {sum(f['fuente_tipo'] == 'norma' for f in filas)} de leyes; {con} artículos de {len(articulos)} con voz")


if __name__ == '__main__':
    main()
