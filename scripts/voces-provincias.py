#!/usr/bin/env python3
"""Propone voces del tesauro para las leyes de Mendoza, Córdoba, Buenos Aires y la
Ciudad de Buenos Aires que arma normas-provincias-desde-argentina.py, y para los
códigos nacionales que arma codigos-nacionales-desde-argentina.py.

Uso:
  python3 scripts/voces-provincias.py salida

Lee normas.json y articulos.json de «salida» y escribe fuente_voces.json. Todo
queda como «sugerida»: ninguna asociación sale validada.

- A cada ley, las voces de su materia, elegidas una por una (origen «ia»).
- A cada artículo, las voces que nombran su epígrafe, el comienzo de su texto o
  el capítulo en el que está (origen «automatica»). La mayoría de los artículos
  no nombra ninguna voz y queda sin asociar: se llega a ellos por su ley.
- A las leyes provinciales de la segunda tanda (AMPLIACION), las voces que
  nombra su título y, si no nombra ninguna, los descriptores de SAIJ (origen
  «automatica»). Las que no hablan de ningún tema del tesauro quedan sin voz.
- El Código Penal no tiene epígrafes: sus artículos van elegidos por número.

No se usan las 17 voces que son materias (1001, 1035, 1065…). Renuncia (1237),
Licencias, Enfermedad inculpable, Ius variandi y Poder disciplinario (1225 a 1228)
son del empleo privado: el empleo público va a 1423.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

MATERIAS = {1001, 1035, 1065, 1103, 1131, 1147, 1167, 1197, 1213, 1254, 1269, 1295, 1311, 1366, 1398, 1434, 1446}
POR_ARTICULO = 3

# Voces de cada ley.
LEYES = {
    # Mendoza
    'ley-mza-4362': '1296 1310 1305 1306', 'ley-mza-560': '1423 1425',
    'cp-mza': '1452 1447 1399 1430', 'ley-mza-552': '1312', 'ley-mza-9001': '1344 1326 1332 1320', 'ley-mza-9003': '1407 1400 1409',
    'ley-mza-3918': '1435 1437', 'ley-mza-2144': '1252', 'ley-mza-9120': '1195 1188', 'ley-mza-6730': '1367 1387 1389', 'ley-mza-9099': '1396',
    'ley-mza-9131': '1353', 'ley-mza-4976': '1317', 'ley-mza-5059': '1255 1257', 'ley-mza-9139': '1006 1191', 'ley-mza-8008': '1367',
    'ley-mza-8928': '1367 1354', 'ley-mza-9314': '1132 1142', 'ley-mza-8706': '1417 1432', 'ley-mza-4416': '1421',
    'ley-mza-5892': '1423 1430', 'ley-mza-1079': '1430', 'ley-mza-1447': '1428', 'ley-mza-8465': '1394',
    'ley-mza-6879': '1187', 'ley-mza-9024': '1426 1396', 'ley-mza-5961': '1460', 'ley-mza-322': '1429', 'ley-mza-4035': '1429 1460',
    'ley-mza-8051': '1163 1460', 'ley-mza-9070': '1416', 'ley-mza-8993': '1431', 'ley-mza-9106': '1367', 'ley-mza-9017': '1241 1242',
    'ley-mza-9577': '1011 1270', 'ley-mza-3058': '1024', 'ley-mza-5094': '1312', 'ley-mza-9041': '1045 1046',
    'ley-mza-4341': '1163', 'ley-mza-8729': '1399', 'ley-mza-9263': '1244 1423', 'ley-mza-9040': '1312', 'ley-mza-5041': '1266',
    'ley-mza-3043': '1349', 'ley-mza-7372': '', 'ley-mza-7722': '1460', 'ley-mza-9529': '1407', 'ley-mza-5126': '1423', 'ley-mza-9103': '1424 1423',
    'ley-mza-8990': '1251', 'ley-mza-7363': '1142', 'ley-mza-9625': '1407 1025', 'ley-mza-9292': '1432 1433',
    # Córdoba
    'ley-cba-10155': '1417 1418',
    'cp-cba': '1452 1447 1399 1430', 'ley-cba-8465': '1344 1326 1332 1320', 'ley-cba-8435': '1312', 'ley-cba-7987': '1252', 'ley-cba-7182': '1435 1437',
    'ley-cba-5350': '1407 1400 1409', 'ley-cba-4915': '1447', 'ley-cba-8508': '1444', 'ley-cba-8123': '1367 1387 1389', 'ley-cba-10326': '1396', 'ley-cba-11117': '1396',
    'ley-cba-10543': '1318', 'ley-cba-10305': '1195', 'ley-cba-9283': '1188 1190', 'ley-cba-9944': '1006 1191 1397', 'ley-cba-9459': '1353',
    'ley-cba-5805': '1317', 'ley-cba-6468': '1255 1257', 'ley-cba-7826': '1367', 'ley-cba-7982': '1354', 'ley-cba-10247': '1132 1142',
    'ley-cba-6006': '1296 1310 1305 1306', 'ley-cba-8024': '1255 1257 1261', 'ley-cba-7233': '1423', 'ley-cba-8614': '1421', 'ley-cba-6394': '1428',
    'ley-cba-8102': '1430', 'ley-cba-7869': '1199 1285', 'ley-cba-5771': '1164', 'ley-cba-10454': '1151', 'ley-cba-4183': '1024',
    'ley-cba-8560': '1426 1396', 'ley-cba-10208': '1460', 'ley-cba-9848': '1456 1004', 'ley-cba-8892': '1187', 'ley-cba-8922': '1180',
    'ley-cba-9182': '1367', 'ley-cba-8878': '1394', 'ley-cba-10555': '1104 1345', 'ley-cba-8803': '1416', 'ley-cba-8835': '1407 1416',
    'ley-cba-10456': '1241 1242', 'ley-cba-7191': '1349', 'ley-cba-9445': '', 'ley-cba-5589': '1429', 'ley-cba-10915': '1367 1354',
    'ley-cba-9024': '1300 1312', 'ley-cba-8652': '1011 1012 1270', 'ley-cba-7565': '1251', 'ley-cba-9571': '', 'ley-cba-10618': '1407',
    'ley-cba-10835': '1432', 'ley-cba-6074': '1015', 'ley-cba-8000': '1312', 'ley-cba-8015': '1251 1427', 'ley-cba-7630': '1432 1433',
    # Provincia de Buenos Aires
    'cp-pba': '1452 1447 1399 1430', 'ley-pba-7425': '1344 1326 1332 1320', 'ley-pba-12008': '1435 1437', 'ley-pba-7647': '1407 1400 1409',
    'ley-pba-11922': '1367 1387 1389', 'ley-pba-12256': '1394', 'ley-pba-5177': '1317', 'ley-pba-14967': '1353', 'ley-pba-6716': '1255 1257',
    'ley-pba-5827': '1312', 'ley-pba-14442': '1367 1354', 'ley-pba-15057': '1252', 'ley-pba-13951': '1318', 'ley-pba-13928': '1447',
    'ley-pba-13133': '1132 1142', 'ley-pba-12569': '1188 1190', 'ley-pba-13298': '1006 1191', 'ley-pba-13634': '1195 1397', 'ley-pba-14528': '1180',
    'ley-pba-14568': '1192 1006', 'ley-pba-11453': '1195', 'ley-pba-13074': '1187', 'ley-pba-14214': '1450', 'ley-pba-7205': '1199 1285',
    'ley-pba-13406': '1300', 'ley-pba-5708': '1428', 'ley-pba-6021': '1421', 'ley-pba-13981': '1417', 'ley-pba-10430': '1423 1424',
    'ley-pba-14656': '1423 1430', 'ley-pba-6769': '1430', 'ley-pba-8031': '1396', 'ley-pba-8751': '1396 1430', 'ley-pba-9020': '1024',
    'ley-pba-10707': '1151', 'ley-pba-10397': '1296 1310 1305 1306', 'ley-pba-14078': '1008 1002', 'ley-pba-11643': '1164',
    'ley-pba-9650': '1255 1257 1261', 'ley-pba-10592': '1266', 'ley-pba-11723': '1460', 'ley-pba-11459': '1426 1460', 'ley-pba-12257': '1429',
    'ley-pba-8912': '1163', 'ley-pba-12475': '1416', 'ley-pba-13168': '1244 1423', 'ley-pba-13927': '1426 1396', 'ley-pba-10973': '1349',
    'ley-pba-10149': '1251 1427', 'ley-pba-11720': '1460', 'ley-pba-14432': '1015', 'ley-pba-15230': '1323 1407', 'ley-pba-7543': '1445',
    'ley-pba-13767': '1432', 'ley-pba-7322': '1211', 'ley-pba-14997': '1241 1242', 'ley-pba-9122': '1300', 'ley-pba-13661': '',
    'ley-pba-14543': '1367', 'ley-pba-15000': '1431', 'ley-pba-14449': '1457', 'ley-pba-14326': '1461', 'ley-pba-15184': '',
    # Ciudad de Buenos Aires
    'cp-caba': '1452 1447 1399', 'ley-caba-7': '1312', 'ley-caba-12': '1396', 'ley-caba-104': '1416', 'ley-caba-114': '1006 1191', 'ley-caba-123': '1460',
    'ley-caba-1510-97': '1407 1400 1409',
    'ley-caba-189': '1435 1437 1320', 'ley-caba-238': '1428', 'ley-caba-265': '1251 1427', 'ley-caba-269': '1187', 'ley-caba-327': '1308',
    'ley-caba-402': '1359 1451', 'ley-caba-404': '1024', 'ley-caba-448': '1456 1004', 'ley-caba-451': '1396', 'ley-caba-471': '1423',
    'ley-caba-757': '1142', 'ley-caba-941': '1153', 'ley-caba-1217': '1396', 'ley-caba-1225': '1244 1423', 'ley-caba-1265': '1188 1190',
    'ley-caba-1472': '1396', 'ley-caba-1688': '1188', 'ley-caba-1777': '1399', 'ley-caba-1845': '1461 1450', 'ley-caba-1903': '1367',
    'ley-caba-2095': '1417', 'ley-caba-2145': '1447', 'ley-caba-2148': '1426 1396', 'ley-caba-2303': '1367 1387 1389', 'ley-caba-2340': '',
    'ley-caba-2451': '1397', 'ley-caba-70': '1432', 'ley-caba-3706': '1457', 'ley-caba-4389': '1135 1132', 'ley-caba-5134': '1353',
    'ley-caba-6325': '1115', 'ley-caba-6357': '1431', 'ley-caba-6407': '1132 1142', 'ley-caba-6437': '1151', 'ley-caba-6451': '1367',
    'ley-caba-6505': '1296 1310 1305 1306', 'ley-caba-6790': '1252', 'ley-caba-6171': '1135 1132', 'ley-caba-6936': '1244',
    # Códigos nacionales
    'ley-nac-11179': '1368 1370 1371 1394', 'ley-nac-17454': '1344 1326 1332 1320', 'ley-nac-27063': '1367 1387 1389',
    'ley-nac-23984': '1367 1387 1389', 'ley-nac-22415': '1296 1302 1310', 'ley-nac-17285': '1088', 'ley-nac-1919': '1157 1163 1460',
    'ley-nac-19945': '', 'dto-nac-41-99': '1431', 'ley-nac-18284': '1426',
}

# Código Penal: voz y artículos.
PENAL_POR_ARTICULO = {
    1368: '2', 1369: '34', 1372: '34 35', 1130: '29', 1370: '42-44', 1371: '45-49', 1393: '59-67', 1391: '76 76bis 76ter 76quater', 1389: '73',
    1394: '6-11 13-18', 1373: '79-82', 1189: '80', 1374: '89-93', 1375: '84 84bis 94 94bis', 1376: '119 120 124 125 125bis 126-131', 1168: '134-137',
    1007: '109-117 117bis', 1377: '149bis 149ter', 1455: '161', 1249: '158', 1461: '157bis', 1378: '162 163 163bis', 1379: '164-167 167bis',
    1380: '172-175', 1381: '173', 1288: '176-180', 1382: '181', 1383: '237-281 281bis', 1431: '268-1 268-2 268-3', 1282: '302',
}


def penal_por_articulo():
    salida = {}
    for voz, lista in PENAL_POR_ARTICULO.items():
        for x in lista.split():
            m = re.match(r'^(\d+)-(\d+)$', x)
            if m and int(m[2]) > int(m[1]):
                nums = [f'{n:03d}' for n in range(int(m[1]), int(m[2]) + 1)]
            else:
                m = re.match(r'^(\d+)-?(\w*)$', x)
                nums = [f'{int(m[1]):03d}' + (f'-{m[2]}' if m[2] else '')]
            for n in nums:
                salida.setdefault(f'ley-nac-11179-{n}', []).append(voz)
    return salida


# Familias de leyes: hay palabras que nombran una voz solo en su materia.
CIVIL = set('mza-9001 cba-8465 pba-7425 caba-189 caba-6407 mza-9120 cba-10305 cba-10555 mza-2144 cba-7987 pba-15057 caba-6790 '
            'nac-17454 mza-3918 cba-7182 pba-12008 caba-402 pba-13406 pba-9122 caba-2145 cba-4915 pba-13928'.split())
CONTENCIOSO = set('mza-3918 cba-7182 pba-12008 caba-189'.split())
LABORAL = set('mza-2144 cba-7987 pba-15057 caba-6790'.split())
PENAL = set('nac-27063 nac-23984 mza-6730 cba-8123 pba-11922 caba-2303 caba-2451 mza-8465 cba-8878 pba-12256 mza-9106 cba-9182 pba-14543 caba-6451 pba-13634 cba-9944'.split())
ADMINISTRATIVO = set('caba-1510-97 mza-9003 cba-5350 pba-7647'.split())
CONTRATOS_PUBLICOS = set('cba-10155 mza-8706 mza-4416 cba-8614 pba-6021 pba-13981 caba-2095 mza-1079 cba-8102 pba-6769'.split())
FISCAL = set('mza-4362 nac-22415 mza-9001 cba-6006 pba-10397 caba-6505 pba-13406 pba-9122 caba-189 cba-9024'.split())
EMPLEO = set('mza-560 mza-5892 mza-9103 mza-5126 cba-7233 pba-10430 pba-14656 caba-471'.split())
PREVISIONAL = set('mza-5059 cba-6468 cba-8024 pba-6716 pba-9650'.split())
FAMILIA = set('nac-17454 mza-9120 cba-10305 pba-7425 pba-11453 cba-8922 pba-14528'.split())
CONSTITUCION = set('mza cba pba caba'.split())
PROCESALES = CIVIL | PENAL

# (voz, expresión sobre el texto en minúscula y sin acentos, familia o None si vale en todas).
REGLAS = [
    # Proceso
    (1312, r'\b(in)?competencias?( territorial| por | en razon| originaria| del juez|\W*$)|cuestion(es)? de competencia|declinatoria|inhibitoria|prorroga de (la )?(competencia|jurisdiccion)', PROCESALES),
    (1314, r'litisconsorcio', PROCESALES),
    (1315, r'intervencion (voluntaria|obligada|de terceros|coactiva|adhesiva)|citacion de terceros|\bterceros?( coadyuvante| interviniente| citado)|tercerias?', CIVIL),
    (1316, r'citacion (en garantia|de(l)? asegurador)', CIVIL),
    (1317, r'(representacion|personeria) (procesal|en juicio)|gestor|gestion procesal|apoderad|patrocinio (letrado|obligatorio)|justificacion de la personeria|revocacion del poder|renuncia del (mandatario|apoderado)', CIVIL),
    (1318, r'\bmediacion(es)?\b(?! familiar| penal)', CIVIL | {'cba-10543', 'pba-13951'}),
    (1319, r'audiencia de conciliacion|acuerdos? conciliatorio|^conciliacion', CIVIL - LABORAL),
    (1320, r'\b(plazos?|terminos?)\b.{0,40}(procesal|perentori|comun|judicial|computo|suspension|comienzo|ampliacion|vencimiento)|(computo|perentoriedad|suspension|comienzo|ampliacion|abreviacion|prorroga) de (los )?(plazos?|terminos?)|^plazos?( procesales)?\W*$', PROCESALES),
    (1321, r'(dias|horas) (y horas )?(in)?habiles|habilitacion de (dias|horas)|feria judicial', PROCESALES),
    (1322, r'plazo de gracia|cargo de los escritos|^cargos?\W*$|primeras horas', PROCESALES),
    (1323, r'notificacion|notificar|\bcedulas?\b|domicilio electronico|\bedictos\b', PROCESALES | {'pba-15230'}),
    (1324, r'\bnulidad(es)?\b(?! de la eleccion)', PROCESALES),
    (1325, r'rebeldia|\brebelde\b|incomparecencia del demandado', CIVIL),
    (1326, r'(forma|contenido|requisitos|modificacion|transformacion|ampliacion|traslado|interposicion|presentacion) de la demanda|^demanda\W*$|demanda y contestacion', CIVIL),
    (1327, r'contestacion( de la)?( demanda|\W*$)|contestar la demanda|falta de contestacion', CIVIL),
    (1328, r'reconvencion', CIVIL),
    (1329, r'excepciones (previas|dilatorias|admisibles|de previo)|defensas previas|(planteo|tramite|efectos?) de las excepciones', CIVIL - {'pba-13406', 'pba-9122'}),
    (1330, r'hechos? (nuevos?|sobrevinientes?|no invocados?|no alegados?)', CIVIL),
    (1331, r'audiencia (preliminar|inicial|de vista previa)', CIVIL),
    (1332, r'^(de la )?prueba\W*$|(ofrecimiento|apertura|apreciacion|valoracion|carga|admisibilidad|pertinencia|medios|negligencia|caducidad|clausura|recepcion|produccion|cuadernos?) (de|a|en la) (la )?prueba|medios probatorios|prueba en general|disposiciones generales sobre (la )?prueba', PROCESALES),
    (1333, r'(prueba )?documental|documentos (en poder|indubitados|privados)|exhibicion de documentos|cotejo', PROCESALES),
    (1334, r'testigos?\b|testimonial|testimonios\W*$|careo', PROCESALES),
    (1335, r'pericia|peritos?\b|dictamen pericial|consultores? tecnicos?', PROCESALES),
    (1336, r'absolucion de posiciones|confesional|\bposiciones\b|declaracion de (las )?partes|confesion (extrajudicial|ficta|judicial)', CIVIL),
    (1337, r'prueba (informativa|de informes)|informes y (requerimiento|expedientes)|^(prueba de )?informes\W*$', CIVIL),
    (1338, r'(prueba|documentos?|soporte)s? (electronic|digital)|evidencia digital|prueba informatica', PROCESALES),
    (1339, r'(medidas?|tutela|proteccion) (cautelar|precautori|preventiva)|contracautela|(medidas|embargo) precautori|cautelares', CIVIL - CONTENCIOSO),
    (1340, r'\bembargos?\b|embargad|inembargab', CIVIL),
    (1341, r'inhibicion (general|voluntaria de bienes)', CIVIL),
    (1342, r'no innovar|prohibicion de (innovar|contratar)|medida innovativa', CIVIL),
    (1343, r'autosatisfactiva|tutela anticipada|anticipacion de tutela|tutela de urgencia|procesos? urgentes?', CIVIL),
    (1344, r'(juicio|proceso) (ordinario|de conocimiento)', CIVIL),
    (1345, r'sumarisimo', CIVIL),
    (1346, r'(juicio|proceso|via|titulos?|accion) ejecutiv[oa]s?|intimacion de pago|procesos? de ejecucion', CIVIL - {'pba-13406', 'pba-9122'}),
    (1347, r'inhabilidad de(l)? titulo|excepciones.{0,40}(ejecuti|ejecucion)', CIVIL - {'pba-13406', 'pba-9122'}),
    (1348, r'(ejecucion|cumplimiento) (forzad[oa] )?de (la |las )?(sentencias?(?! de remate)|resoluciones judiciales)|sentencias? de tribunales extranjeros', CIVIL - CONTENCIOSO | {'caba-189'}),
    (1349, r'\bsubastas?\b|\bremates?\b|martillero', CIVIL),
    (1350, r'desalojos?\b|desahucio', CIVIL),
    (1351, r'^(de la )?sentencias?( definitiva| interlocutoria)?\W*$|(contenido|requisitos|forma|plazo).{0,20} (de la |para (dictar )?)sentencia|sentencias? (definitivas?|interlocutorias?|homologatorias?)', PROCESALES),
    (1352, r'\bcostas\b', PROCESALES),
    (1353, r'honorarios', None),
    (1354, r'litigar sin gastos|carta de pobreza|asistencia juridica gratuita', None),
    (1355, r'aclaratoria', PROCESALES),
    (1356, r'(recurso de )?(reposicion|revocatoria)\b', PROCESALES),
    (1357, r'\bapelacion(es)?\b|expresion de agravios|segunda instancia|apelables?\b', PROCESALES),
    (1358, r'\bqueja\b|recurso directo|apelacion denegada', PROCESALES),
    (1359, r'casacion|inaplicabilidad|recursos? extraordinarios?|recurso de inconstitucionalidad', PROCESALES),
    (1360, r'(caducidad|perencion) de (la )?(instancia|proceso)|perencion', CIVIL),
    (1361, r'desistimiento|allanamiento\b(?! del? domicilio| de morada)|modos anormales|transaccion', CIVIL),
    (1362, r'cosa juzgada', PROCESALES),
    (1363, r'acumulacion (de )?(procesos|autos|causas)|conexidad', PROCESALES),
    (1364, r'(diligencias|medidas) (preliminares|preparatorias)|prueba anticipada|produccion anticipada', CIVIL),
    (1365, r'(expediente|proceso|firma|presentacion(es)?|medios) (judicial )?(electronic|digital)[oa]?s?|actuaciones? digital', PROCESALES),
    # Penal
    (1367, r'garantias (constitucionales|procesales|del imputado)|juez natural|presuncion de inocencia|estado de inocencia|in dubio pro|non bis|persecucion unica|doble persecucion|derechos del imputado|defensa en juicio|juicio previo|declaracion del imputado', PENAL),
    (1386, r'\bdetencion\b|aprehension|flagrancia|arresto|incomunicacion', PENAL),
    (1387, r'prision preventiva|medidas? de coercion|alternativas a la prision', PENAL),
    (1388, r'excarcelacion|exencion de prision|eximicion|caucion(es)? (juratoria|personal|real)', PENAL),
    (1389, r'querell', PENAL),
    (1390, r'\bvictimas?\b', PENAL),
    (1391, r'suspension del (juicio|proceso) a prueba', PENAL),
    (1392, r'juicio abreviado|avenimiento|acuerdo de juicio abreviado', PENAL),
    (1393, r'extincion de la accion', PENAL),
    (1394, r'libertad (condicional|asistida)|salidas (transitorias|anticipadas)|semilibertad|ejecucion (de la |de las )?penas?|ejecucion penal|prision domiciliaria', PENAL),
    (1395, r'habeas corpus', None),
    (1397, r'penal juvenil|responsabilidad penal|personas? menores? de (dieciocho|18)|\bmenor imputado', PENAL),
    # Derecho administrativo
    (1400, r'\bactos? administrativos?\b', ADMINISTRATIVO | {'mza-3918'}),
    (1401, r'(elementos|requisitos) (esenciales )?del acto|(vicios?|defectos?) (del|en el|en la) (objeto|competencia|voluntad|forma)|objeto del acto', ADMINISTRATIVO),
    (1402, r'motivacion|\bmotivad[oa]s?\b', ADMINISTRATIVO),
    (1403, r'\bnulidad|anulab|inexistencia|acto (nulo|viciado)|\bvicios?\b', ADMINISTRATIVO),
    (1404, r'revocacion|revocar|revocad', ADMINISTRATIVO),
    (1405, r'presuncion de legitimidad|ejecutori(edad|o)', ADMINISTRATIVO),
    (1406, r'\bsilencio\b|denegatoria (tacita|por silencio)|pronto despacho|denegacion tacita', ADMINISTRATIVO | CONTENCIOSO | {'cba-8508'}),
    (1408, r'debido proceso|derecho a ser oido|vista de(l)? (las )?(expediente|actuaciones)|\bvistas?\W*$', ADMINISTRATIVO),
    (1409, r'\b(plazos?|terminos?)\b', ADMINISTRATIVO),
    (1410, r'reconsideracion|recurso de revocatoria', ADMINISTRATIVO | EMPLEO | FISCAL),
    (1411, r'recurso jerarquico', ADMINISTRATIVO | EMPLEO | FISCAL),
    (1412, r'recurso de alzada', ADMINISTRATIVO),
    (1413, r'reclamo (administrativo )?previo|reclamacion administrativa', None),
    (1414, r'denuncia de ilegitimidad', None),
    (1415, r'agotamiento de la (via|instancia)|(via|instancia) administrativa', CONTENCIOSO | ADMINISTRATIVO),
    (1416, r'acceso a la informacion|informacion publica', None),
    (1417, r'(contratacion|contrataciones|contratos?) (publicas?|del estado|administrativas?)|(procedimientos?|seleccion) (de seleccion|de contratacion|del contratista|del cocontratante)', CONTRATOS_PUBLICOS),
    (1418, r'licitacion(es)?\b(?! privada)|pliegos?\b|(pre)?adjudicacion|apertura de (las )?(ofertas|propuestas)', CONTRATOS_PUBLICOS),
    (1419, r'contratacion(es)? directas?|compra directa', CONTRATOS_PUBLICOS),
    (1421, r'\bobras? publicas?\b', None),
    (1422, r'concesion(es)? (de|del) (los )?servicios?|servicios? publicos?', CONTRATOS_PUBLICOS),
    (1424, r'sumario|prevencion sumaria', EMPLEO),
    (1425, r'personal (no permanente|temporari[oa]|transitori[oa]|contratado|de gabinete)|planta (temporaria|no permanente)', EMPLEO),
    (1423, r'ingreso|estabilidad|\bderechos\b|deberes|licencias?|carrera|cesantia|exoneracion|egreso|calificacion', EMPLEO),
    (1426, r'poder de policia(?! y (de )?disciplina)', None),
    (1428, r'\bexpropia\w*', None),
    (1429, r'(bienes|aguas) del? dominio publico|dominio publico', None),
    (1430, r'municipal(es)?\b|municipios|municipalidad(es)?', CONSTITUCION),
    (1431, r'etica publica|declaracion(es)? juradas? patrimonial|conflictos? de intereses?|incompatibilidades', set('mza-8993 pba-15000 caba-6357 41-99'.split())),
    (1432, r'tribunal de cuentas|contaduria|auditoria general|sindicatura general|control (interno|externo)', None),
    (1433, r'juicio (administrativo )?de (responsabilidad|cuentas)|responsabilidad patrimonial', None),
    (1445, r'fiscal(ia)? de estado(?!, contador)', None),
    (1166, r'tierras (fiscales|publicas)', None),
    (1460, r'\bambient(e|al(es)?)\b', CONSTITUCION),
    # Contencioso
    (1436, r'habilitacion de la instancia|admisibilidad de la (accion|demanda|pretension)|admision de la demanda', CONTENCIOSO),
    (1437, r'plazo (para|de) (interponer|deducir|promover|iniciar|la interposicion|caducidad|la demanda)|caducidad de la accion', CONTENCIOSO),
    (1438, r'lesividad', None),
    (1441, r'medidas? cautelar|suspension de la ejecucion|suspension del acto|cautelares', CONTENCIOSO),
    (1442, r'(ejecucion|cumplimiento) de (la |las )?sentencias?', CONTENCIOSO - {'caba-189'}),
    (1442, r'sentencias? contra (las? )?autoridad', {'caba-189'}),
    (1444, r'amparo por mora', None),
    (1451, r'(accion|demanda) (declarativa )?de inconstitucionalidad|accion (meramente )?declarativa|accion de certeza', None),
    (1452, r'inconstitucional|control de constitucionalidad', CONSTITUCION),
    (1447, r'\bamparo\b(?! por mora)', CONSTITUCION | {'mza-9001', 'pba-7425', 'cba-4915', 'pba-13928', 'caba-2145'}),
    (1450, r'habeas data', None),
    (1459, r'pueblos? (indigenas?|originarios?)|comunidades? indigenas?', None),
    (1456, r'derecho a la salud|^salud\W*$', CONSTITUCION),
    (1457, r'derecho a la vivienda|vivienda digna', None),
    (1453, r'discriminacion|^igualdad\W*$', CONSTITUCION),
    (1143, r'(accion(es)?|procesos?|demandas?) colectiv[oa]s?|incidencia colectiva|intereses (difusos|colectivos)', None),
    # Tributario
    (1298, r'hechos? imponibles?', FISCAL), (1299, r'determinacion (de oficio|impositiva)', FISCAL),
    (1300, r'\bapremio\b|ejecucion fiscal|cobro judicial', FISCAL | {'pba-7425', 'cba-8465'}),
    (1301, r'repeticion|devolucion de (tributos|impuestos)', FISCAL - {'mza-9001', 'caba-189'}),
    (1302, r'infraccion|evasion|defraudacion|omision de(l)? (pago|impuesto|tributo)|incumplimiento a los deberes', FISCAL - {'mza-9001', 'caba-189'}),
    (1303, r'prescripcion|prescriben', FISCAL - {'mza-9001', 'caba-189'}),
    (1304, r'responsables? (solidari|por deuda ajena)|solidaridad|responsabilidad solidaria', FISCAL - {'mza-9001', 'caba-189'}),
    (1305, r'ingresos brutos', FISCAL), (1306, r'impuesto inmobiliario|inmobiliario (basico|adicional)', FISCAL),
    (1308, r'tasas? (de justicia|retributivas?.{0,20}judicial|judicial)', None),
    # Trabajo y seguridad social
    (1249, r'(tutela|garantia|libertad) sindical|delegad[oa]s? gremial|asociaciones sindicales', LABORAL | EMPLEO),
    (1251, r'conciliacion', LABORAL | {'mza-8990', 'pba-10149', 'cba-7565', 'caba-265'}),
    (1242, r'comisiones? medicas?', None), (1241, r'riesgos del trabajo|accidentes? de trabajo|enfermedad(es)? profesional', None),
    (1244, r'violencia laboral|acoso laboral|acoso (sexual )?en el trabajo', None),
    (1255, r'jubilacion( ordinaria| por| extraordinaria| anticipada)?|haber jubilatorio', PREVISIONAL),
    (1256, r'movilidad|reajuste', PREVISIONAL), (1257, r'\bpension(es)?\b', PREVISIONAL), (1258, r'invalidez', PREVISIONAL),
    (1260, r'(reconocimiento|computo) de (los )?servicios', PREVISIONAL), (1267, r'\baportes?\b|contribuciones', PREVISIONAL),
    # Familia, niñez y sucesiones
    (1169, r'\bdivorcio', None), (1170, r'convenio regulador|propuesta reguladora', None), (1171, r'compensacion economica', FAMILIA),
    (1176, r'\bfiliacion\b', FAMILIA), (1180, r'\badopcion|adoptant|estado de adoptabilidad|guarda preadoptiva', FAMILIA),
    (1181, r'responsabilidad parental|patria potestad', None), (1182, r'cuidado personal', None), (1183, r'regimen de (comunicacion|visitas)', None),
    (1185, r'\balimentos\b|cuota alimentaria|alimentari[oa]', FAMILIA | {'cba-8465'}),
    (1187, r'deudor(es)? alimentari|alimentantes? moros', None),
    (1188, r'violencia (familiar|domestica|intrafamiliar)', None), (1189, r'violencia (de genero|contra (la|las) mujer)', None),
    (1190, r'medidas? (de proteccion(?! excepcional)|protectori?as?)|exclusion del hogar|prohibicion de acercamiento', set('mza-9120 cba-9283 pba-12569 caba-1688 caba-1265 cba-10305'.split())),
    (1191, r'interes superior', None), (1192, r'(derecho a|garantia de) ser oid|escucha del nin|abogado del nin', None),
    (1193, r'restitucion internacional', None), (1194, r'\btutela\b(?! (sindical|judicial|efectiva|anticipada|cautelar|de urgencia|preventiva|inhibitoria|jurisdiccional|administrativa))|\btutor(es)?\b', FAMILIA),
    (1196, r'mediacion', {'mza-9120', 'cba-10305'}),
    (1004, r'(declaracion|determinacion|proceso) (de|sobre) (la )?(incapacidad|capacidad)|restriccion(es)? a la capacidad|inhabilitacion judicial|capacidad restringida', CIVIL),
    (1199, r'(proceso|juicio) sucesorio|sucesiones?\W*$|sucesorio', CIVIL), (1200, r'declaratoria de herederos', None),
    (1201, r'sucesion testamentaria', CIVIL), (1202, r'testamento', CIVIL | set('mza-3058 cba-4183 pba-9020 caba-404'.split())),
    (1208, r'administrador (de la (sucesion|herencia)|judicial de la sucesion|provisional)|administracion de la (herencia|sucesion)', CIVIL),
    (1210, r'\bparticion\b|partidor', CIVIL), (1211, r'herencias? vacantes?|vacancia de la herencia|sucesion vacante', None),
    # Derechos reales, consumo y otros
    (1160, r'usucapion|prescripcion adquisitiva|posesion veinteanal|adquisicion del dominio por la posesion', None),
    (1161, r'interdictos?|acciones posesorias', CIVIL), (1157, r'servidumbre', None), (1153, r'propiedad horizontal|consorcios? de (propiedad|copropietarios)', None),
    (1158, r'(ejecucion )?hipotecari[oa]|\bhipotecas?\b', CIVIL), (1159, r'ejecucion prendaria|\bprenda\b', CIVIL),
    (1152, r'(division|particion) de (cosas|bienes|condominio)', CIVIL), (1015, r'bien de familia|(afectacion|proteccion) de la vivienda', None),
    (1132, r'\bconsumidor(es)?\b', CONSTITUCION), (1134, r'(deber|derecho)( de| a la) informacion|informacion al consumidor', set('mza-9314 cba-10247 pba-13133 caba-6407 caba-4389'.split())),
    (1135, r'trato digno', None), (1144, r'justicia gratuita|gratuidad', set('mza-9314 cba-10247 pba-13133 caba-6407'.split())),
    (1124, r'dano punitivo', None), (1145, r'sobreendeudamiento', None), (1140, r'revocacion', set('mza-9314 cba-10247 pba-13133'.split())),
    (1136, r'publicidad', set('mza-9314 cba-10247 pba-13133'.split())),
    (1115, r'responsabilidad del estado', None), (1048, r'(actualizacion|depreciacion) monetaria', None),
    (1045, r'intereses (moratorios|punitorios|resarcitorios)', None), (1266, r'discapacidad|discapacitad', CONSTITUCION),
    (1012, r'asociaciones civiles', set('mza-9577 cba-8652'.split())), (1013, r'\bfundaciones\b', set('mza-9577 cba-8652'.split())),
    # Códigos Aduanero, Aeronáutico y de Minería
    (1302, r'contrabando|delitos aduaneros|encubrimiento', {'nac-22415'}), (1296, r'derechos? de (importacion|exportacion)|\btributos?\b', {'nac-22415'}),
    (1310, r'procedimientos? (para|de impugnacion|de repeticion|especial|de ejecucion)', {'nac-22415'}), (1427, r'clausura|sancion(es)?|inhabilitacion|multa', {'nac-22415', 'nac-17285'}),
    (1088, r'transporte|pasajeros|equipajes|carga postal', {'nac-17285'}), (1100, r'\bseguros?\b', {'nac-17285'}),
    (1104, r'responsabilidad|danos', {'nac-17285'}), (1158, r'hipoteca', {'nac-17285'}), (1060, r'privilegios', {'nac-17285'}), (1340, r'embargo', {'nac-17285'}),
    (1128, r'proteccion ambiental|dano ambiental', {'nac-1919'}), (1460, r'\bambiental', {'nac-1919'}), (1084, r'arrendamiento', {'nac-1919'}),
    (1156, r'usufructo', {'nac-1919'}), (1080, r'compraventa|venta de minas', {'nac-1919'}),
    (1461, r'datos personales|proteccion de datos', None), (1025, r'firma (digital|electronica)', None),
]
REGLAS = [(v, re.compile(e), f) for v, e, f in REGLAS if f is None or f]

# Título de la ley, en minúscula y sin acentos: voces. Van en orden de
# importancia, porque a cada ley le tocan como mucho tres.
TEMAS = [
    ('1255 1257 1261', r'(?<!para )jubilaci|jubilad|prevision(al)? (social )?para|caja .{0,30}(prevision|jubilaci|seguridad social)|(regimen|sistema) previsional|prevision social|(retiros?|beneficio)[ ,].{0,20}(jubilaci|pension)|caja notarial|notarial de jubilaciones'),
    ('1257', r'\bpension(es)?\b'),
    ('1259', r'pension(es)? (social|no contributiva|graciable)'),
    ('1263', r'asignaciones familiares'),
    ('1265', r'obra social|\bobsba\b|\bosep\b|o\.s\.e\.p|\bioma\b|i\.o\.m\.a|obra medico|apross|seguro de salud'),
    ('1146', r'medicina prepaga'),
    ('1236', r'maternidad|embaraz|lactancia|gestante|parto'),
    ('1244', r'(acoso|violencia).{0,25}(laboral|trabajo|empleados)|violencia laboral'),
    ('1423', r'(estatuto|escalafon|carrera|personal|licencias?|estabilidad|concursos?).{0,60}(docente|personal|empleado|agentes|administracion publica|municipal|vialidad|legislativo|policia|profesional(es)? .{0,20}(salud|hospital)|hospitalari|enfermeria|medica|odontolog|bioquimic|obstetric|dietista|farmaceutic|kinesiolog|psicolog|trabajo social|fonoaudiolog|judicial|penitenciari|aeronautico|investigador)|empleo publico|empleado publico|funcion publica|estatuto del docente|licencias? .{0,40}(agentes|docente|personal)|carrera (docente|medica|hospitalaria|administrativa)|negociacion(es)? colectiva|regimen de la carrera|cargos publicos'),
    ('1424', r'(control|junta|regimen|tribunal) (de )?disciplin(a|ario)(?!.{0,20}notarial)'),
    ('1431', r'incompatib|etica|declaracion(es)? juradas?|declaracion jurada patrimonial|intereses publicos|responsabilidad empresaria|ley nacional 27\.401'),
    ('1248', r'negociacion(es)? colectiva|paritari|convenciones colectivas'),
    ('1241', r'accidentes? (de|y enfermedades de|del) trabajo|riesgos del trabajo|salud y seguridad en el empleo|higiene y seguridad en el trabajo(?! d)'),
    ('1247', r'trabajador rural'),
    ('1427 1251', r'trabajo infantil|inspeccion del trabajo'),
    ('1266', r'discapaci|disminuid|no videntes|braille|lengua de senas|lenguaje de senas|barreras|necesidades especiales|accesibilidad|autis|personas ciegas|sordos'),
    ('1456 1448', r'\bcobertura.{0,30}(salud|medic)|diabet|celia|fertiliza|epileps|oncolog|oncopediatr|trastornos? (de la )?aliment|obesidad'),
    ('1456', r'\bsalud\b|sanitari[ao]|hospital(es|aria)?\b|pacientes?\b|historia clinica|\bsida\b|\bvih\b|\bhiv\b|enfermedad|sangre|hemoterap|vacuna|inmuniza|trasplante|reproductiva|medicamentos|farmaci|cannabis|psicotropicos|psicofarmac|adiccion|drogad|toxicoman|sustancias psicoactivas|alcoholismo|diabet|celia|parto|lactancia|geriatric|cardiovascular|tabaco|estupefacientes y'),
    ('1004', r'salud mental|enfermos mentales|psiquiatr'),
    ('1007 1456', r'derechos? del? (paciente|enfermo)|decidir en forma anticipada|voluntad anticipada|muerte digna|bioetica|investigaciones? en salud|patrimonio genetico|consentimiento informado|contracepcion|reproductiva'),
    ('1006 1191', r'\bnin(ez|os?|as?|/)|\bninos/as|adolesc|infan(cia|til|to)|menores? de edad|minoridad'),
    ('1192', r'abogado del nino'),
    ('1397', r'penal juvenil|penales? del fuero de menores|(condenas|procesos penales).{0,40}(adolesc|nin)'),
    ('1180', r'\badopcion (de (menores|ninos)|legal)|adoptantes|guarda con fines|acogimiento familiar'),
    ('1187', r'deudores alimentarios'),
    ('1195', r'tribunales de familia|fuero de familia'),
    ('1188', r'violencia (familiar|domestica|intrafamiliar)|(abuso|maltrato).{0,30}(ninos|ninas|menores|mayores|infan)'),
    ('1189', r'violencia (de|contra).{0,15}(genero|mujer)|(tematica|perspectiva|capacitacion).{0,25}genero|26\.?485|trata de personas|acoso sexual en espacios'),
    ('1453', r'discriminaci|igualdad|paridad|equidad de genero|diversidad sexual|intersex|trans(exual|genero)|travesti|lesbian|participacion equivalente de generos|participacion politica equitativa|antisemitismo|derecho a ser diferente|cupo femenino'),
    ('1175', r'union civil|convivencial'),
    ('1176', r'identidad (de origen|suprimida)|derecho a la identidad'),
    ('1132 1142', r'consumidor|defensa del consumo|de consumo\b(?!.{0,10}(agua|sustan))|lealtad comercial|gondolas|exhibicion.{0,25}precios|publicidad de precios|devolucion de productos|telefonia (movil|celular)'),
    ('1138', r'energia electrica|agua potable|servicios? publicos? (domiciliari|esencial)|servicio electrico|saneamiento (?!definitivo)|electrodependiente|tarifa|marco regula\w* (electrico|de la energia|para la prestacion)|telefonicos'),
    ('1422', r'servicios? publicos?|marco regula\w* (electrico|de la energia|para la prestacion)|ente (unico )?regulador|concesion|transporte (publico|de pasajeros|automotor)|peaje|agua potable'),
    ('1111', r'accidentes? de transito|victimas? de transito'),
    ('1426 1396', r'(transito|seguridad vial|licencias? de conducir|conductor|verificacion tecnica|revision tecnica|estacionamiento)(?!.{0,15}(ganado|sustancias))|circulacion de vehiculos'),
    ('1165', r'automotores|vehiculos (abandonados|secuestrados|en deposito|que se encuentren)|autopartes|desarmado|ciclomotor'),
    ('1460', r'ambient(e|al)|residuos?\b|bosques?|fauna|flora\b|arbolado|areas? naturales|reservas? natural|\bcaza\b|\bpesca\b|efluentes?|contaminaci|agroquimic|fitosanitari|suelos\b|recursos naturales|glaciar|cambio climatico|energias? renovable|biocombustible|polietileno|biodegradable|pasivos? ambiental|manejo del fuego|incendios|calidad del cielo|minera\b.{0,20}ambient|aceites vegetales|plaguicid|herbicida|paisaje protegido|acustica|ruidos?'),
    ('1128', r'pasivos? ambiental|dano ambiental|recomposicion'),
    ('1429', r'aguas (subterraneas|publicas)|agua publica|\briego\b|recurso hidrico|cauces|dominio (municipal|publico)|gestion ambiental del agua|espacio publico|uso precario|canales|consorcios canaleros|playas maritimas|fuentes de provision'),
    ('1163', r'uso del suelo|codigo urbanistico|codigo de edificacion|ordenamiento territorial|fraccionamiento|urbaniza|loteo|desarrollo urbano|plan urbano|usos del suelo|barreras fitosanitarias|patrimonio (cultural|historico)|conservacion.{0,20}suelo'),
    ('1157', r'servidumbre|minero\b.{0,20}procedimiento|procedimiento minero|electroducto'),
    ('1457', r'vivienda|habitacional|habitat|villas|emergencia habitacional|co ?vivienda|creditos hipotecarios'),
    ('1015', r'inembargabilidad de la vivienda|vivienda unica'),
    ('1151 1164', r'escrituracion|titularidad (dominial|de (las )?viviendas)|regularizacion dominial|catastr|agrimensura|documentos notariales'),
    ('1158', r'deudas? hipotecaria|creditos? hipotecari'),
    ('1153', r'propiedad horizontal|consorcios de (propiedad|propietarios)|administradores de consorcio'),
    ('1084', r'\balquiler|locacion|arrendamiento|inmobiliarios?\b.{0,15}corredor|corredores inmobiliarios'),
    ('1160 1166', r'colonizacion|tierras fiscales'),
    ('1417', r'contratacion(es)?\b(?!.{0,15}(seguro|profesional))|compras y|compre (nacional|provincial|mendocino)|iniciativas? privadas?|redeterminacion de precios|publicidad oficial|participacion (publico|privada)|concesion(es)? de obras? publica|27\.?328|proveedores del estado'),
    ('1421', r'obras? publicas?|proyectos de obras|redeterminacion de precios'),
    ('1430', r'municip|comunas\b|comunal|coparticipaci'),
    ('1399', r'ley (organica )?de ministerios|estructura organica|reforma del estado|reorganizacion del sector|reconversion administrativa|escribania general|ley organica (de|del) (la )?(direccion|instituto|banco|asesoria|autoridad)|defensor(ia)? del pueblo|descentraliza|autarquic|regionalizacion|sociedad del estado|acefalia|carta organica|^instituto|agencia (gubernamental|cordoba)|administracion tributaria|administracion gubernamental'),
    ('1445', r'(ley organica )?(de )?fiscalia de estado|asesoria general de gobierno|procuracion general de la|procuracion del'),
    ('1432', r'tribunal de cuentas|contaduria|auditoria|ley de contabilidad|administracion financiera|responsabilidad fiscal|rendicion de cuentas|comportamiento fiscal|sindicatura'),
    ('1407', r'procedimientos? administrativ|expediente electronico|tramites?\b|gestion documental|firma digital|modernizacion|simplificacion|digitaliza|lenguaje claro|mesa de entradas|legalizacion de documentos|audiencias? publicas?|gestoria|silencio administrativo|fotocopias'),
    ('1025', r'firma digital|firma electronica'),
    ('1416', r'acceso a la informacion|informacion publica|transparencia|publicidad de los actos|boletin oficial|informacion ambiental'),
    ('1461', r'datos personales|identidad real en archivos|bases de datos|datos genetic|videocamaras|confidencialidad'),
    ('1399', r'referendum|consulta popular|iniciativa popular|elecciones|electoral|partidos politicos|voto\b|boleta unica|campanas electorales'),
    ('1312', r'consejo de la magistratura|jurado de enjuiciamiento|jury|enjuiciamiento de|mapa judicial|juicio politico|jueces de paz|seleccion de los jueces|competencia (judicial|en los procesos)|corte suprema|suprema corte|tribunales? (con competencia|de disciplina de los jueces)|juzgad'),
    ('1354 1367', r'defensa publica|defensoria oficial|defensores oficiales|ministerio publico(?! de la acus)'),
    ('1367', r'ministerio publico|policia judicial|fuero penal|procesal penal|acusatorio|extraccion de adn|registro de (huellas|condenados)|pedidos de captura|cuerpo medico forense|desaparicion de personas'),
    ('1318', r'\bmediaci(?!on penal)|metodos (participativos|alternativos)'),
    ('1393 1367', r'mediacion penal|resolucion alternativa de conflictos penales'),
    ('1353', r'honorarios?|arancel(es|aria|ario)?\b(?!.{0,20}(museo|registro))'),
    ('1349', r'martillero|\bremates?\b|corredor(es)? (publico|inmobiliario|de comercio)'),
    ('1335', r'peritos?\b|caligrafo'),
    ('1323', r'\bedictos?\b'),
    ('1308', r'tasas? (de justicia|judicial)|derecho fijo por juicios'),
    ('1340', r'inembargab|embargos? preventivo|deposito judicial|depositos judiciales'),
    ('1300', r'ejecuciones? (tributaria|fiscal)|apremio|cobro.{0,15}creditos fiscales'),
    ('1045', r'tasa legal de interes|desvalorizacion monetaria|tasa de interes'),
    ('1435', r'demandas y perjuicios|demandas contra (el|la) (estado|provincia)|contencioso'),
    ('1447', r'\bamparo\b'),
    ('1395', r'habeas corpus'),
    ('1394', r'penitenciari|ejecucion de la pena|carcelari|libertad condicional|liberados|conmutacion de penas|internos|penados|24\.?660'),
    ('1388', r'excarcelaci|eximicion de prision'),
    ('1390', r'victimas? (de|del) (delito|la delincuencia|violencia|trata)|querellantes y testigos|proteccion de las victimas|testigos'),
    ('1189 1376', r'explotacion sexual|abuso sexual|ciberacoso'),
    ('1385', r'narcotrafico|estupefaciente|narcomenudeo'),
    ('1396', r'contravenci|codigo de (faltas|convivencia)|\bfaltas\b|juegos? de azar|juegos? de apuesta|juego (ilegal|en linea|clandestino)|bebidas alcoholicas|espectaculos (deportivos|publicos|masivos)|eventos (futbol|masivos)|carreras (de perros|automovil)|ruidos'),
    ('1426', r'policia(?!.{0,5}judicial)|seguridad (publica|ciudadana|privada)|poder de policia|habilitaci(?!on (de (la )?instancia))|armas\b|bomberos|defensa civil|juegos? de azar|juegos? de apuesta|juego en linea|bebidas alcoholicas|espectaculos|eventos masivos|establecimientos|locales|boliches|discotecas|agencias de investigaciones|vigilancia|sanidad (animal|vegetal)|carnes|animales? peligros|bromatolog|alimentari[oa] argentino|tatuaje|guarderias|fiscalizacion|clausura|pirotecnia|cementerio|mortuoria|gastronomic|comerciales'),
    ('1427', r'regimen (sancionatorio|de penalidades)|sanciones|multas?|infraccion'),
    ('1296 1310', r'codigo (fiscal|tributario)|ley tributaria|procedimiento tributario|administracion tributaria|ingresos publicos|obligaciones tributarias'),
    ('1296', r'\btribut|impuestos?\b|gravamen|estimulos? fiscal|credito fiscal|beneficios fiscales|sellos|coparticipacion|regalias'),
    ('1305', r'ingresos brutos'), ('1306', r'inmobiliario rural|impuesto inmobiliario|avaluo fiscal|valuacion fiscal'),
    ('1307', r'tasas? (municipal|vial)|codigo tributario municipal'),
    ('1426', r'ejercicio (profesional|de (la|las) (profesion|medicina|odontolog|enfermer|psicolog|kinesiolog|obstetric|actividad))|colegio (de|profesional|publico|medico|provincial|odonto)|consejo profesional|regula\w* .{0,30}(profesional|profesion)|profesiones|matricul\w+ (de los )?profesional|(regimen|tecnicos?).{0,25}(profesion|ejercicio)|colegiacion'),
    ('1011', r'colegio (de|profesional|publico|medico|provincial)|consejo profesional|personas juridicas|colegiacion|asociaciones profesionales'),
    ('1012 1013', r'asociaciones civiles|fundaciones|entidades de bien publico|clubes de barrio'),
    ('1270', r'cooperativ|mutual|sociedades|empresas? recuperada|registro publico de comercio|economia social'),
    ('1024', r'notarial|escribanos?|escribania publica|ejercicio de la escribania'),
    ('1115', r'reparacion (economica|integral)|responsabilidad del estado|terrorismo de estado|presos politicos|indemnizacion para hijos de desaparecidos|reparacion historica'),
    ('1458', r'derechos humanos|tortura|memoria\b|genocidio|convencion (sobre|internacional)'),
    ('1459', r'pueblos? (indigenas?|originarios?)|aborigen|comunidades indigenas'),
    ('1455', r'libertad de (prensa|expresion)|publicidad oficial|periodis'),
    ('1428', r'expropiaci'),
    ('1211', r'herencias? vacantes?'),
    ('1285 1288', r'concursales|quiebra'),
    ('1249', r'sindical|gremial'),
    ('1214', r'legislacion laboral|promocion del empleo|promocion de empleo|insercion laboral|ley de empleo|reinsercion laboral|pacto federal del trabajo|conflictos laborales'),
    ('1293', r'defensa de la competencia|grandes superficies|desregulacion economica'),
    ('1294', r'indicaciones geograficas|denominacion(es)? de origen|marcas y sen'),
    ('1100', r'\bseguros\b.{0,20}(provincia|general)'),
    ('1191 1453', r'violencia escolar|acoso escolar|hostigamiento escolar'),
]
TEMAS = [([int(v) for v in vs.split()], re.compile(e)) for vs, e in TEMAS]
# Por los descriptores solos, estas voces salen de palabras sueltas.
SOLO_POR_TITULO = {1176, 1191, 1308, 1353, 1399, 1427, 1431}
# Familia de reglas de los artículos, según las voces de la ley.
FAMILIA_POR_VOZ = [(1423, EMPLEO), (1255, PREVISIONAL), (1367, PENAL), (1394, PENAL), (1397, PENAL), (1417, CONTRATOS_PUBLICOS),
                   (1421, CONTRATOS_PUBLICOS), (1310, FISCAL), (1300, FISCAL), (1180, FAMILIA)]


def voces_por_tema(texto):
    voces = []
    for vs, expresion in TEMAS:
        if expresion.search(texto):
            voces += [v for v in vs if v not in voces]
    return voces


def voces_de_la_ley(n):
    """(voz, puntaje) de una ley que no tiene voces elegidas a mano."""
    titulo = voces_por_tema(plano(n['titulo']).split(' — ', 1)[-1])[:3]
    if titulo:
        return [(v, 3) for v in titulo]
    return [(v, 2) for v in voces_por_tema(plano(n['descriptores'])) if v not in SOLO_POR_TITULO][:2]


PENAL_POR_ARTICULO_ID = penal_por_articulo()
DE_FORMA = re.compile(r'\W*(de forma|comuni(quese|car|cacion al)|registrese|publiquese|derog(ase|anse|uese))\b')


def plano(t):
    return re.sub(r'\s+', ' ', (t or '').lower().translate(str.maketrans('áéíóúü', 'aeiouu'))).strip()


def comienzo(texto):
    """El epígrafe que muchas leyes escriben al empezar el artículo («Plazo. El…»)."""
    primera = re.split(r'[.:;\n]', texto.strip(' .-–"“'), maxsplit=1)[0]
    return primera if len(primera) <= 90 else ''


def capitulo(ubicacion):
    return re.sub(r'^\W*(libro|parte|titulo|capitulo|seccion)\s+\S+\s*[\W]*', '', plano((ubicacion or '').split(' · ')[-1]))


def voces_del_articulo(clave, a):
    if clave == 'nac-11179':
        return [(v, 4) for v in PENAL_POR_ARTICULO_ID.get(a['id'], [])]
    puntos = Counter()
    for valor, lugar in [(4, plano(a['epigrafe'])), (3, plano(comienzo(a['texto_vigente'] or ''))), (2, capitulo(a['ubicacion']))]:
        if not lugar:
            continue
        for voz, expresion, familia in REGLAS:
            if (familia is None or clave in familia) and expresion.search(lugar):
                puntos[voz] = max(puntos[voz], valor)
    return sorted(puntos.items(), key=lambda p: (-p[1], p[0]))[:POR_ARTICULO]


def main():
    carpeta = Path(sys.argv[1])
    normas = json.loads((carpeta / 'normas.json').read_text(encoding='utf-8'))
    articulos = json.loads((carpeta / 'articulos.json').read_text(encoding='utf-8'))
    filas = []
    for n in normas:
        if n['id'] not in LEYES and 'descriptores' in n:
            elegidas = voces_de_la_ley(n)
            for v, familia in FAMILIA_POR_VOZ:
                if v in {x for x, _ in elegidas}:
                    familia.add(n['id'].removeprefix('ley-'))
            filas += [{'fuente_tipo': 'norma', 'fuente_id': n['id'], 'voz_id': v, 'origen': 'automatica', 'puntaje': p} for v, p in elegidas]
            continue
        if n['id'] not in LEYES:
            raise SystemExit(f"{n['id']} no tiene voces elegidas (si no lleva ninguna, poner '')")
        filas += [{'fuente_tipo': 'norma', 'fuente_id': n['id'], 'voz_id': int(v), 'origen': 'ia', 'puntaje': None} for v in LEYES[n['id']].split()]
    for a in articulos:
        if a['derogado'] or not a['texto_vigente'] or DE_FORMA.match(plano(a['texto_vigente'])):
            continue
        clave = re.sub(r'^(ley|cp|dto-nac)-', '', a['norma_id'])
        filas += [{'fuente_tipo': 'articulo', 'fuente_id': a['id'], 'voz_id': v, 'origen': 'automatica', 'puntaje': p}
                  for v, p in voces_del_articulo(clave, a)]
    if malas := {f['voz_id'] for f in filas} & MATERIAS:
        raise SystemExit(f'son materias, no voces: {malas}')
    (carpeta / 'fuente_voces.json').write_text(json.dumps(filas, ensure_ascii=False, indent=0), encoding='utf-8')
    con = len({f['fuente_id'] for f in filas if f['fuente_tipo'] == 'articulo'})
    print(f"{len(filas)} asociaciones: {sum(f['fuente_tipo'] == 'norma' for f in filas)} de leyes; {con} artículos de {len(articulos)} con voz")


if __name__ == '__main__':
    main()
