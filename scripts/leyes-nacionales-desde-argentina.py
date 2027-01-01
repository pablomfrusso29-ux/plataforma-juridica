#!/usr/bin/env python3
"""Pasa a artículos las leyes nacionales más usadas publicadas en argentina.gob.ar.

Uso:
  python3 scripts/leyes-nacionales-desde-argentina.py lista
  python3 scripts/leyes-nacionales-desde-argentina.py armar carpeta-de-paginas salida DD/MM/AAAA

- «lista» muestra el archivo y la dirección de cada página. Hay que guardarlas
  con ese nombre; el sitio pide 10 segundos entre una y otra. El script no
  descarga nada.
- «armar» escribe normas.json, articulos.json e informe.json. La fecha es el día
  en que se bajaron las páginas.

La lectura del articulado es la de codigos-nacionales-desde-argentina.py. Acá se
agrega lo que tienen estas leyes: muchas modifican a otras y transcriben entre
medio artículos con numeración ajena, que tienen que quedar adentro del suyo.
"""

import importlib.util
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('cod', Path(__file__).with_name('codigos-nacionales-desde-argentina.py'))
cod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cod)

NAC = 'Nacional'
# No se propone en los casos de una provincia: rige para la justicia o la
# Administración nacional.
FED = cod.TRIBUNALES
TDF = 'Nacional / Tierra del Fuego'
ADM = 'Rige para la Administración Pública Nacional; cada provincia tiene la suya.'
JUS = 'Rige en la justicia nacional y federal; en los tribunales provinciales se aplica la ley de cada provincia.'
# número · nombre · ámbito · voces de la ley · nota propia
LISTA = """
20744|Contrato de Trabajo (t.o. 1976)|NAC|1214 1220 1229 1232|Según informó la prensa el 22/12/2026, el Juzgado Nacional en lo Contencioso Administrativo Federal 11 suspendió por 90 días la redacción de los artículos 20 y 277 dada por la Ley 27.802, a pedido del Colegio de Abogados de la Provincia de Buenos Aires; la medida no está firme.
11544|Jornada de Trabajo|NAC|1224|
24013|Ley Nacional de Empleo|NAC|1217 1264 1221|
25877|Ordenamiento del Régimen Laboral|NAC|1248 1250|
26844|Contrato de Trabajo en Casas Particulares|NAC|1246|
26727|Régimen de Trabajo Agrario|NAC|1247|
22250|Régimen Laboral de la Industria de la Construcción|NAC|1218 1229|
27802|Modernización Laboral|NAC|1214 1229 1232|Según informó la prensa el 22/12/2026, el Juzgado Nacional en lo Contencioso Administrativo Federal 11 suspendió por 90 días los artículos 10 y 56, a pedido del Colegio de Abogados de la Provincia de Buenos Aires; la medida no está firme.
23551|Asociaciones Sindicales|NAC|1249|
14250|Convenciones Colectivas de Trabajo (t.o. 2004)|NAC|1248|
23546|Procedimiento para la Negociación Colectiva (t.o. 2004)|NAC|1248|
14786|Conciliación Obligatoria en los Conflictos Colectivos de Trabajo|NAC|1250 1251|
19587|Higiene y Seguridad en el Trabajo|NAC|1241|
24557|Riesgos del Trabajo|NAC|1241 1242|
26773|Reparación de los Daños por Accidentes de Trabajo y Enfermedades Profesionales|NAC|1241 1243|
27348|Complementaria de la Ley de Riesgos del Trabajo|NAC|1241 1242|
18345|Organización y Procedimiento de la Justicia Nacional del Trabajo|FED|1252|Rige en la justicia nacional del trabajo; en los tribunales provinciales se aplica la ley de cada provincia.
24635|Conciliación Laboral Obligatoria Previa|FED|1251|Rige para los reclamos que van a la justicia nacional del trabajo; en las provincias se aplica la ley de cada una.
19550|Ley General de Sociedades|NAC|1270 1271 1272 1275|
27349|Apoyo al Capital Emprendedor — Sociedad por Acciones Simplificada|NAC|1273|
24522|Concursos y Quiebras|NAC|1285 1288 1286|
11867|Transferencia de Fondo de Comercio|NAC|1280|
24452|Ley de Cheques|NAC|1282|
5965|Letra de Cambio y Pagaré|NAC|1284 1283|
25065|Tarjetas de Crédito|NAC|1095 1132|
21526|Entidades Financieras|NAC|1095|
17418|Ley de Seguros|NAC|1100|
20091|Entidades de Seguros y su Control|NAC|1100|
24441|Financiamiento de la Vivienda y la Construcción|NAC|1158|
20337|Ley de Cooperativas|NAC|1011|
22362|Marcas y Designaciones|NAC|1294|
11723|Propiedad Intelectual|NAC||
24481|Patentes de Invención y Modelos de Utilidad (t.o. 1996)|NAC||
27442|Defensa de la Competencia|NAC|1293|
24449|Ley Nacional de Tránsito|NAC|1111|Cada provincia decide su adhesión. Tierra del Fuego adhirió por la Ley provincial 376 a los Títulos I a VI, con excepción de los artículos 26, 48 inciso a), 53 y 68.
17801|Registro de la Propiedad Inmueble|NAC|1164|
6582|Régimen Jurídico del Automotor|NAC|1165|
14159|Catastro Nacional y Usucapión|NAC|1160|El artículo 24 regula el juicio de adquisición del dominio por la posesión continuada.
24374|Regularización Dominial de Inmuebles|NAC|1160 1457|
13246|Arrendamientos y Aparcerías Rurales|NAC|1084|
26413|Registro del Estado Civil y Capacidad de las Personas|NAC|1002|
25506|Firma Digital|NAC|1025|
25326|Protección de los Datos Personales|NAC|1461 1450|
23928|Convertibilidad — Prohibición de indexar|NAC|1048|Lo que hoy más se usa son los artículos 7 y 10, que prohíben la actualización monetaria.
24283|Límite a la Actualización de Valores|NAC|1048|
26589|Mediación y Conciliación|FED|1318|Rige la mediación previa a los juicios en la justicia nacional; en las provincias se aplica la ley de cada una.
27423|Honorarios Profesionales de Abogados, Procuradores y Auxiliares de la Justicia Nacional y Federal|FED|1353|JUS
23898|Tasas Judiciales|FED|1308|JUS
48|Jurisdicción y Competencia de los Tribunales Nacionales|NAC|1312 1359|El recurso extraordinario federal (artículos 14 a 16) procede también contra sentencias de los superiores tribunales de provincia.
16986|Acción de Amparo|FED|1447|Rige para el amparo contra actos de autoridad nacional; en las provincias se aplica la ley de cada una.
23098|Hábeas Corpus|NAC|1395|Las provincias pueden aplicar la suya cuando da una protección más eficiente (artículo 1).
23592|Actos Discriminatorios|NAC|1453 1235|
19549|Procedimientos Administrativos|FED|1407 1400 1409|ADM
25164|Marco de Regulación de Empleo Público Nacional|FED|1423|ADM
24156|Administración Financiera y Sistemas de Control del Sector Público Nacional|FED|1432|ADM
25188|Ética en el Ejercicio de la Función Pública|NAC|1431|
27275|Derecho de Acceso a la Información Pública|FED|1416|Rige para el Estado nacional; cada provincia tiene la suya.
26944|Responsabilidad del Estado|FED|1115|Rige para el Estado nacional; invita a las provincias a adherir (artículo 11), y hay que confirmar si la provincia lo hizo.
26854|Medidas Cautelares contra el Estado Nacional|FED|1441|Rige en los juicios contra el Estado nacional.
21499|Expropiaciones|FED|1428|Rige para las expropiaciones del Estado nacional; cada provincia tiene la suya.
27742|Ley de Bases y Puntos de Partida para la Libertad de los Argentinos|NAC|1407 1422 1214|
23775|Provincialización de Tierra del Fuego|TDF|1399|
19640|Régimen Especial Fiscal y Aduanero de Tierra del Fuego|TDF|1309|
25871|Ley de Migraciones|NAC||
346|Ciudadanía y Naturalización|NAC||
11683|Procedimiento Tributario (t.o. 1998)|NAC|1310 1299 1302 1303|
824|Impuesto a las Ganancias — Ley 20.628 (t.o. 2019)|NAC|1296|
280|Impuesto al Valor Agregado — Ley 23.349 (t.o. 1997)|NAC|1296|
23966|Impuestos sobre los Combustibles y sobre los Bienes Personales|NAC|1296|
24977|Régimen Simplificado para Pequeños Contribuyentes (Monotributo)|NAC|1296|
27430|Régimen Penal Tributario (artículo 279)|NAC|1302|Es el régimen que aprueba el artículo 279 de la Ley 27.430. El resto de esa ley, que modifica otras normas tributarias, no está cargado.
27799|Inocencia Fiscal|NAC|1310 1302|
24241|Sistema Integrado de Jubilaciones y Pensiones|NAC|1255 1257 1258 1267|
26425|Sistema Integrado Previsional Argentino|NAC|1255|
24463|Solidaridad Previsional|NAC|1256 1268|
24714|Asignaciones Familiares|NAC|1263|
23660|Obras Sociales|NAC|1265|
23661|Sistema Nacional del Seguro de Salud|NAC|1265 1456|
26682|Medicina Prepaga|NAC|1146|
22431|Protección Integral de las Personas con Discapacidad|NAC|1266|
24901|Prestaciones Básicas para Personas con Discapacidad|NAC|1266 1448|
26061|Protección Integral de los Derechos de las Niñas, Niños y Adolescentes|NAC|1006 1191 1192|
26485|Protección Integral a las Mujeres|NAC|1189 1190|El procedimiento judicial del Capítulo II del Título III rige en las provincias que adhirieron. Tierra del Fuego adhirió por la Ley provincial 1013 a los artículos 19 a 32 y 34 a 40.
24417|Protección contra la Violencia Familiar|FED|1188 1190|Rige en la justicia nacional; en las provincias se aplica la ley de cada una.
26743|Identidad de Género|NAC|1007 1008|
26657|Salud Mental|NAC|1004 1456|
26529|Derechos del Paciente|NAC|1007 1456|
26862|Reproducción Médicamente Asistida|NAC|1456 1176|
27610|Interrupción Voluntaria del Embarazo|NAC|1456|
27372|Derechos y Garantías de las Personas Víctimas de Delitos|NAC|1390|
24270|Impedimento de Contacto de Hijos Menores con Padres no Convivientes|NAC|1183|
23737|Estupefacientes|NAC|1385|
24660|Ejecución de la Pena Privativa de la Libertad|NAC|1394|
27801|Régimen Penal Juvenil|NAC|1397|
27401|Responsabilidad Penal de las Personas Jurídicas|NAC|1011 1383|
25246|Encubrimiento y Lavado de Activos|NAC||
26364|Prevención y Sanción de la Trata de Personas|NAC|1390|
14346|Malos Tratos y Actos de Crueldad contra los Animales|NAC||
25675|Ley General del Ambiente|NAC|1460 1128|
24051|Residuos Peligrosos|NAC|1460 1128|
26331|Protección Ambiental de los Bosques Nativos|NAC|1460|
26639|Preservación de los Glaciares y del Ambiente Periglacial|NAC|1460|
25831|Acceso a la Información Pública Ambiental|NAC|1416 1460|
"""

MARCA = '\u2060'
INTRODUCE = re.compile(r'\b(sustit|incorp|modif|reempl|agr[eé]g|interc|inclu|restabl)', re.I)
SIN_NUMERO = re.compile(r'^\W*ART[IÍ]CULO\.?\s*(…|\.\.|[-—–]|s/n|sin n)', re.I)
APARTADO = re.compile(MARCA + r'?\dº\. (De|Del|De las?|De los|De su) [A-Za-zÁÉÍÓÚáéíóúñ ]+$')
CIERRE = re.compile(r'^\W*(DAD[AO] EN LA SALA|INDICE DEL ORDENAMIENTO)', re.I)


def apartar(filas, c):
    """Marca los artículos transcriptos de otra ley para que no cuenten como propios,
    y prepara lo que la lectura de los códigos no contempla."""
    salida, previo, adentro, sin_numero = [], '', False, False
    if 'inicio' in c:
        filas = filas[next(i for i, (t, _) in enumerate(filas) if re.match(c['inicio'], t)):]
    for t, u in filas:
        if 'fin' in c and re.match(c['fin'], t):
            break
        # Un impuesto entero transcripto adentro de un artículo.
        if 'transcribe' in c:
            adentro = (adentro or bool(re.match(c['transcribe'][0], previo))) and not re.match(c['transcribe'][1], t)
        if c['series'] == [cod.CODIGO] and CIERRE.match(t):
            break
        # Títulos cortados en dos renglones, y uno mal escrito.
        if t in ('Nativos', 'Sostenible', 'Conservación de los Bosques'):
            salida[-1] = (salida[-1][0] + ' ' + t, salida[-1][1])
            continue
        t = t.replace('Cápitulo', 'Capítulo')
        if APARTADO.match(t):
            t = MARCA + t
        # «Art. 189. Bis»
        t = re.sub(r'^(Art[ií]?c?u?l?o?\.? \d+)\. (Bis|Ter)\b', r'\1 \2', t, flags=re.I)
        t = t.replace('ART.ICULO', 'ARTICULO')
        # «ARTICULO 1Oº», «Art. l°»
        t = re.sub(r'^(ART[IÍ]CULO) (\d)O', r'\1 \g<2>0', t)
        t = re.sub(r'^(ART[IÍ]CULO|Art\.) l([O°º])', lambda x: x[1] + (' 10' if x[2] == 'O' else ' 1º'), t)
        m = cod.ARTICULO.match(t)
        ajeno = m and (adentro or re.match(r'^\s*["“‘\'«”]', t) or (previo.rstrip().endswith(':') and INTRODUCE.search(previo)) or ('propio' in c and not re.match(c['propio'], t)))
        if m and not ajeno and c['epigrafe'] == 'arriba' and salida and es_epigrafe(salida[-1][0]):
            salida[-1] = (salida[-1][0].rstrip(' .'), salida[-1][1])
        if m and not ajeno:
            sin_numero = False
        elif SIN_NUMERO.match(t):
            sin_numero = True
        # La nota de vigencia de un artículo sin número no es la del artículo que lo contiene.
        if sin_numero:
            t = re.sub(r'\((?=(Art[ií]culo|Texto|Nota)\b)', '(' + MARCA, t)
        encabezado = adentro and cod.nivel_de(t) is not None
        # Un artículo de un renglón seguido por su «bis» se tomaría como epígrafe de este.
        if m and not ajeno:
            t = t.ljust(90, MARCA)
        salida.append((MARCA + t if ajeno or encabezado else t, u))
        previo = t.rstrip(MARCA + ' ')
    return salida


# Subtítulos que van arriba del epígrafe y no se reconocen por su forma.
SUBTITULOS = {'Granizo', 'Helada', 'Seguro de mortalidad', 'Sociedades cooperativas', 'Prestación Básica Universal', 'Módulo previsional',
              'HABITUALIDAD EN LA COMPRAVENTA DE BIENES USADOS', 'DETERMINACION DE LA BASE DE IMPOSICION', 'RESPONSABLES INSCRIPTOS',
              'Disposiciones comunes, eximición y reducción de sanciones', '- Obligaciones a cargo del Tesoro', '- Servicio de la Deuda Pública'}
_nivel_de = cod.nivel_de
# «Libro de registro de acciones» o «Título de la acción» son epígrafes.
NO_ES_NIVEL = re.compile(r'\W*(libro|parte|t[ií]tulo|cap[ií]tulo|secci[oó]n) (de|del|y|que|en|al?|para|o|por|con|sin|ejecutiv[oa]|matrimonio)\b', re.I)
cod.nivel_de = lambda t: 5 if t in SUBTITULOS or APARTADO.match(t) else None if NO_ES_NIVEL.match(t) else _nivel_de(t)


_es_rubro = cod.es_rubro
# Un párrafo sin punto final no es un subtítulo.
cod.es_rubro = lambda t, c: len(t) < 100 and not re.match(r'(S[oó]lo|El importe|No son|Los laudos|Cuando|Sin perjuicio|Todos los)\b', t) and _es_rubro(t, c)


def cerrar(a, c, dia, tildes):
    """Los derogados o vetados que conservan solo el epígrafe."""
    a['partes'] = [p for x in a['partes'] if (p := x.rstrip(MARCA + ' '))]
    fila = cod.cerrar(a, c, dia, tildes)
    texto = fila['texto_vigente'] or ''
    nota = re.search(r'\. (Art[ií]culo (?:derogado|vetado) por .*)$', fila['vigente_segun'], re.S)
    if not fila['derogado'] and nota and len(texto) < 80 or re.match(r'\W*(Vetad[oa] por|Derogado\W*$)', texto):
        fila |= {'derogado': True, 'epigrafe': texto.strip(' .') or None, 'texto_vigente': f'({nota[1].rstrip(".")})'} if nota else {'derogado': True}
    return fila


def es_epigrafe(t):
    return len(t) < 170 and t[:1].isupper() and t.endswith('.') and not cod.ARTICULO.match(t) and cod.nivel_de(t) is None


# número · id · página (el último número es el de InfoLEG) · sanción · publicación
PAGINAS = """
20744|ley-nac-20744|ley-20744-25552/actualizacion|05/09/1974|27/09/1974
11544|ley-nac-11544|ley-11544-63368/actualizacion|29/08/1929|17/09/1929
24013|ley-nac-24013|ley-24013-412/actualizacion|13/11/1991|17/12/1991
25877|ley-nac-25877|ley-25877-93595/actualizacion|02/03/2004|19/03/2004
26844|ley-nac-26844|ley-26844-210489/actualizacion|13/03/2013|12/04/2013
26727|ley-nac-26727|ley-26727-192152/actualizacion|21/12/2011|28/12/2011
22250|ley-nac-22250|ley-22250-27238/actualizacion|11/07/1980|17/07/1980
27802|ley-nac-27802|ley-27802-423680/texto|27/02/2026|06/03/2026
23551|ley-nac-23551|ley-23551-20993/actualizacion|23/03/1988|22/04/1988
14250|ley-nac-14250|ley-14250-46379/actualizacion|29/09/1953|20/10/1953
23546|ley-nac-23546|ley-23546-21112/actualizacion|22/12/1987|15/01/1988
14786|ley-nac-14786|ley-14786-115423/texto|22/12/1958|09/01/1959
19587|ley-nac-19587|ley-19587-17612/texto|21/04/1972|28/04/1972
24557|ley-nac-24557|ley-24557-27971/actualizacion|13/09/1995|04/10/1995
26773|ley-nac-26773|ley-26773-203798/actualizacion|24/10/2012|26/10/2012
27348|ley-nac-27348|ley-27348-272119/actualizacion|15/02/2017|24/02/2017
18345|ley-nac-18345|ley-18345-45628/actualizacion|12/09/1969|24/09/1969
24635|ley-nac-24635|ley-24635-36739/texto|10/04/1996|03/05/1996
19550|ley-nac-19550|ley-19550-25553/actualizacion|03/04/1972|25/04/1972
27349|ley-nac-27349|ley-27349-273567/actualizacion|29/03/2017|12/04/2017
24522|ley-nac-24522|ley-24522-25379/actualizacion|20/07/1995|09/08/1995
11867|ley-nac-11867|ley-11867-25829/texto|09/08/1934|20/08/1934
24452|ley-nac-24452|ley-24452-14733/actualizacion|08/02/1995|02/03/1995
5965|dl-nac-5965-63|decreto-ley-5965-69687/actualizacion|19/07/1963|25/07/1963
25065|ley-nac-25065|ley-25065-55556/actualizacion|07/12/1998|14/01/1999
21526|ley-nac-21526|ley-21526-16071/actualizacion|14/02/1977|21/02/1977
17418|ley-nac-17418|ley-17418-39520/actualizacion|30/08/1967|06/09/1967
20091|ley-nac-20091|ley-20091-20965/actualizacion|11/01/1973|07/02/1973
24441|ley-nac-24441|ley-24441-812/actualizacion|22/12/1994|16/01/1995
20337|ley-nac-20337|ley-20337-18462/actualizacion|02/05/1973|15/05/1973
22362|ley-nac-22362|ley-22362-18803/actualizacion|22/12/1980|02/01/1981
11723|ley-nac-11723|ley-11723-42755/actualizacion|26/09/1933|30/09/1933
24481|ley-nac-24481|ley-24481-27289/texto|23/05/1995|20/09/1995
27442|ley-nac-27442|ley-27442-310241/texto|09/04/2018|15/05/2018
24449|ley-nac-24449|ley-24449-818/actualizacion|23/12/1994|10/02/1995
17801|ley-nac-17801|ley-17801-53050/actualizacion|28/06/1968|10/07/1968
6582|dl-nac-6582-58|decreto-ley-6582-38822/actualizacion|30/04/1958|22/05/1958
14159|ley-nac-14159|ley-14159-227217/actualizacion|29/09/1952|10/10/1952
24374|ley-nac-24374|ley-24374-755/actualizacion|07/09/1994|27/09/1994
13246|ley-nac-13246|ley-13246-66159/actualizacion|08/09/1948|18/09/1948
26413|ley-nac-26413|ley-26413-145345/actualizacion|10/09/2008|06/10/2008
25506|ley-nac-25506|ley-25506-70749/actualizacion|14/11/2001|14/12/2001
25326|ley-nac-25326|ley-25326-64790/actualizacion|04/10/2000|02/11/2000
23928|ley-nac-23928|ley-23928-328/actualizacion|27/03/1991|28/03/1991
24283|ley-nac-24283|ley-24283-681/texto|24/11/1993|21/12/1993
26589|ley-nac-26589|ley-26589-166999/actualizacion|15/04/2010|06/05/2010
27423|ley-nac-27423|ley-27423-305057/actualizacion|30/11/2017|22/12/2017
23898|ley-nac-23898|ley-23898-298/actualizacion|29/09/1990|29/10/1990
48|ley-nac-48|ley-48-116296/actualizacion|25/08/1863|
16986|ley-nac-16986|ley-16986-46871/texto|18/10/1966|20/10/1966
23098|ley-nac-23098|ley-23098-48612/texto|28/09/1984|25/10/1984
23592|ley-nac-23592|ley-23592-20465/actualizacion|03/08/1988|05/09/1988
19549|ley-nac-19549|ley-19549-22363/actualizacion|03/04/1972|27/04/1972
25164|ley-nac-25164|ley-25164-60458/actualizacion|15/09/1999|08/10/1999
24156|ley-nac-24156|ley-24156-554/actualizacion|30/09/1992|29/10/1992
25188|ley-nac-25188|ley-25188-60847/actualizacion|29/09/1999|01/11/1999
27275|ley-nac-27275|ley-27275-265949/actualizacion|14/09/2016|29/09/2016
26944|ley-nac-26944|ley-26944-233216/texto|02/07/2014|08/08/2014
26854|ley-nac-26854|ley-26854-212680/texto|24/04/2013|30/04/2013
21499|ley-nac-21499|ley-21499-37292/actualizacion|17/01/1977|21/01/1977
27742|ley-nac-27742|ley-27742-401266/texto|27/06/2024|08/07/2024
23775|ley-nac-23775|ley-23775-176/actualizacion|26/04/1990|15/05/1990
19640|ley-nac-19640|ley-19640-28185/texto|16/05/1972|02/06/1972
25871|ley-nac-25871|ley-25871-92016/actualizacion|17/12/2003|21/01/2004
346|ley-nac-346|ley-346-48854/actualizacion|01/10/1869|
11683|ley-nac-11683|ley-11683-18771/actualizacion|30/12/1932|12/01/1933
824|ley-nac-20628|decreto-824-2019-332890/actualizacion|05/12/2019|06/12/2019
280|ley-nac-23349|decreto-280-1997-42701/actualizacion|26/03/1997|15/04/1997
23966|ley-nac-23966|ley-23966-365/actualizacion|01/08/1991|20/08/1991
24977|ley-nac-24977|ley-24977-51609/actualizacion|03/06/1998|06/07/1998
27430|ley-nac-27430|ley-27430-305262/actualizacion|27/12/2017|29/12/2017
27799|ley-nac-27799|ley-27799-422008/actualizacion|26/12/2025|02/01/2026
24241|ley-nac-24241|ley-24241-639/actualizacion|23/09/1993|18/10/1993
26425|ley-nac-26425|ley-26425-148141/actualizacion|20/11/2008|09/12/2008
24463|ley-nac-24463|ley-24463-16102/actualizacion|08/03/1995|30/03/1995
24714|ley-nac-24714|ley-24714-39880/actualizacion|02/10/1996|18/10/1996
23660|ley-nac-23660|ley-23660-62/actualizacion|29/12/1988|20/01/1989
23661|ley-nac-23661|ley-23661-63/actualizacion|29/12/1988|20/01/1989
26682|ley-nac-26682|ley-26682-182180/actualizacion|04/05/2011|17/05/2011
22431|ley-nac-22431|ley-22431-20620/actualizacion|16/03/1981|20/03/1981
24901|ley-nac-24901|ley-24901-47677/actualizacion|05/11/1997|05/12/1997
26061|ley-nac-26061|ley-26061-110778/actualizacion|28/09/2005|26/10/2005
26485|ley-nac-26485|ley-26485-152155/actualizacion|11/03/2009|14/04/2009
24417|ley-nac-24417|ley-24417-93554/texto|07/12/1994|03/01/1995
26743|ley-nac-26743|ley-26743-197860/actualizacion|09/05/2012|24/05/2012
26657|ley-nac-26657|ley-26657-175977/texto|25/11/2010|03/12/2010
26529|ley-nac-26529|ley-26529-160432/actualizacion|21/10/2009|20/11/2009
26862|ley-nac-26862|ley-26862-216700/texto|05/06/2013|26/06/2013
27610|ley-nac-27610|ley-27610-346231/texto|30/12/2020|15/01/2021
27372|ley-nac-27372|ley-27372-276819/texto|21/06/2017|13/07/2017
24270|ley-nac-24270|ley-24270-668/texto|03/11/1993|26/11/1993
23737|ley-nac-23737|ley-23737-138/actualizacion|21/09/1989|11/10/1989
24660|ley-nac-24660|ley-24660-37872/actualizacion|19/06/1996|16/07/1996
27801|ley-nac-27801|ley-27801-423722/texto|27/02/2026|09/03/2026
27401|ley-nac-27401|ley-27401-296846/actualizacion|08/11/2017|01/12/2017
25246|ley-nac-25246|ley-25246-62977/actualizacion|13/04/2000|10/05/2000
26364|ley-nac-26364|ley-26364-140100/actualizacion|09/04/2008|30/04/2008
14346|ley-nac-14346|ley-14346-153011/texto|27/09/1954|05/11/1954
25675|ley-nac-25675|ley-25675-79980/texto|06/11/2002|28/11/2002
24051|ley-nac-24051|ley-24051-450/actualizacion|17/12/1991|17/01/1992
26331|ley-nac-26331|ley-26331-136125/texto|28/11/2007|26/12/2007
26639|ley-nac-26639|ley-26639-174117/actualizacion|30/09/2010|28/10/2010
25831|ley-nac-25831|ley-25831-91548/texto|26/11/2003|07/01/2004
"""
DATOS = {}
for _l in PAGINAS.strip().splitlines():
    _n, _i, _p, _s, _b = _l.split('|')
    DATOS[_n] = dict(id=_i, pagina=_p, sancion=_s or None, publicacion=_b or None, tipo='Decreto-Ley' if _i.startswith('dl') else 'Ley')
CONFIG = {}
for _l in LISTA.strip().splitlines():
    _n, _nom, _amb, _voc, _nota = _l.split('|')
    CONFIG[_n] = dict(DATOS[_n], nombre=_nom, ambito={'NAC': NAC, 'FED': FED, 'TDF': TDF}[_amb], voces=_voc, nota={'ADM': ADM, 'JUS': JUS}.get(_nota, _nota))

for _n, _c in CONFIG.items():
    _num = f'{int(_n):,}'.replace(',', '.')
    # En Ganancias e IVA el texto ordenado lo publica un decreto: el nombre ya trae la ley.
    _c['titulo'] = {'5965': 'Decreto-Ley 5965/63', '6582': 'Decreto-Ley 6582/58', '824': 'Ley 20.628', '280': 'Ley 23.349'}.get(_n, f'Ley {_num}') + ' — ' + _c['nombre'].replace(' — Ley 20.628', '').replace(' — Ley 23.349', '')

# Lo que cada ley tiene de particular.
A = 'adentro'  # el epígrafe está al comienzo del artículo
LEY = ('ley', 'ley que lo aprueba')
OPCIONES = {
    '20744': dict(epigrafe=A), '26844': dict(epigrafe=A), '26727': dict(epigrafe=A), '24557': dict(epigrafe=A), '18345': dict(epigrafe=A),
    '24522': dict(epigrafe=A), '27349': dict(epigrafe=A), '27802': dict(epigrafe=A), '19550': dict(epigrafe='arriba'),
    '24241': dict(epigrafe='arriba'), '17418': dict(epigrafe='arriba'), '20091': dict(epigrafe='arriba'), '20337': dict(epigrafe='arriba'), '19549': dict(epigrafe='arriba'),
    '24449': dict(epigrafe=A), '25506': dict(epigrafe=A), '26589': dict(epigrafe=A), '23098': dict(epigrafe=A), '27275': dict(epigrafe=A),
    '26854': dict(epigrafe=A), '25065': dict(epigrafe=A),
    '24452': dict(series=[LEY, cod.CODIGO]), '25164': dict(series=[LEY, cod.CODIGO]),
    '24977': dict(series=[LEY, cod.CODIGO]),
    '26682': dict(epigrafe=A), '24901': dict(epigrafe=A), '26061': dict(epigrafe=A), '26485': dict(epigrafe=A), '26743': dict(epigrafe=A),
    '26529': dict(epigrafe=A), '26862': dict(epigrafe=A), '27610': dict(epigrafe=A), '27801': dict(epigrafe=A), '27401': dict(epigrafe=A),
    '26639': dict(epigrafe=A), '25831': dict(epigrafe=A),
    # Antes viene el decreto que aprueba el texto ordenado.
    '11683': dict(inicio=r'TITULO I$'), '824': dict(inicio=r'ANEXO I$', fin=r'(ANEXO II$|El documento fue importado)'), '280': dict(inicio=r'ANEXO I$'),
    '23966': dict(transcribe=(r'ARTICULO 7º — Apruébase como impuesto', r'TITULO IV$')),
    # De la Ley 27.430 se carga solo el régimen que aprueba su artículo 279.
    '27430': dict(epigrafe=A, inicio=r'ARTÍCULO 279\.', fin=r'ARTÍCULO 280\.'),
    '25246': dict(fin=r'(DADA EN|Decreto 370)'),
    # El articulado está adentro del artículo 1 del decreto-ley.
    '5965': dict(inicio=r'Art[ií]culo ?1° – La letra', fin=r'ART\. 2° – Quedarán derogados'),
}


# En las que no titulan cada artículo, los renglones sueltos son subtítulos.
cod.RUBROS += tuple(n for n in CONFIG if OPCIONES.get(n, {}).get('epigrafe') != 'arriba')


def id_de(n):
    return CONFIG[n]['id']


def renglones(ruta):
    """Una ley larga puede venir en varias páginas: LEY.html, LEY-2.html…"""
    filas = [(t, None) for t in cod.renglones(ruta)]
    for i in range(2, 30):
        otra = ruta.with_name(f'{ruta.stem}-{i}.html')
        if not otra.exists():
            break
        filas += [(t, None) for t in cod.renglones(otra)]
    return filas


def armar(carpeta, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, informe, leidos = [], [], {}, []
    for n, c in CONFIG.items():
        c |= {'archivo': n, 'series': [cod.CODIGO], 'epigrafe': None} | OPCIONES.get(n, {})
        leidos.append(cod.separar(apartar(renglones(carpeta / f'{n}.html'), c), c, informe))
    tildes = cod.acentos([a for arts in leidos for a in arts])
    for i, (c, arts) in enumerate(zip(CONFIG.values(), leidos)):
        nota = ' '.join(x for x in (c['nota'], 'Fuente: InfoLEG, en argentina.gob.ar. Cotejar con el Boletín Oficial antes de citar.') if x)
        normas.append({'id': c['id'], 'tipo': c['tipo'], 'titulo': c['titulo'], 'sancion': c['sancion'], 'publicacion': c['publicacion'],
                       'ambito': c['ambito'], 'nota': nota, 'url': cod.SITIO + c['pagina'], 'orden': 50 + i})
        arts.sort(key=lambda a: a['serie'] != cod.CODIGO)
        for k, a in enumerate(arts, 1):
            prefijo, aclaracion = a['serie']
            clave = (f'{prefijo}-' if prefijo else '') + f"{a['n']:03d}" + (f"-{a['suf']}" if a['suf'] else '')
            numero = f"{a['n']} {a['suf']}".strip() + (f' ({aclaracion})' if aclaracion else '')
            fila = cerrar(a, c, dia, tildes)
            fila = {x: y.replace(MARCA, '') if isinstance(y, str) else y for x, y in fila.items()}
            articulos.append({'id': f"{c['id']}-{clave}", 'norma_id': c['id'], 'orden': k, 'numero': numero, 'ubicacion': (a['ubicacion'] or '').replace(MARCA, '') or None, 'url': a['url']} | fila)
    vistos = set()
    if repetidos := [a['id'] for a in articulos if a['id'] in vistos or vistos.add(a['id'])]:
        raise SystemExit(f'artículos repetidos: {repetidos}')
    for nombre, datos in [('normas', normas), ('articulos', articulos), ('informe', informe)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {sum(a["derogado"] for a in articulos)} derogados, {sum(map(len, informe.values()))} avisos')


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for n, c in CONFIG.items():
            print(f'{n}.html', cod.SITIO + c['pagina'])
    else:
        armar(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
