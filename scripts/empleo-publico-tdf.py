#!/usr/bin/env python3
"""Arma los artículos del régimen de empleo público que se usa en Tierra del Fuego.

Son tres normas:
  - Ley nacional 22.140, Régimen Jurídico Básico de la Función Pública (InfoLEG).
  - Decreto nacional 1797/80, su reglamentación (InfoLEG).
  - Convenio Colectivo de Trabajo General para la Administración Pública
    Provincial, homologado por Resolución M.T. y E. 425/22 (PDF escaneado).

Uso (necesita tesseract con el idioma español):
  pip install pymupdf
  python3 scripts/empleo-publico-tdf.py ley.htm decreto.htm convenio.pdf

Los tres archivos se bajan a mano de las direcciones URL_* de abajo. El script
escribe en supabase/datos los tres JSON y empleo_publico.sql.

El convenio es una imagen. Para no depender de una sola lectura, el script
compara el texto que trae el PDF con una segunda lectura hecha con tesseract.
Donde difieren vale la del PDF, salvo los errores conocidos de CORRECCIONES.
Si aparece una diferencia que nadie revisó, termina con error y no escribe nada.
"""

import csv
import difflib
import html
import io
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pymupdf

DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'
INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999'
URL_LEY = f'{INFOLEG}/16169/texact.htm'
URL_DECRETO = f'{INFOLEG}/19201/texact.htm'
URL_CONVENIO = (
    'https://secretariageneral.tierradelfuego.gob.ar/wp-content/uploads/2023/07/'
    'CCTG-ADMINISTRACION-PUBLICA-PROVINCIAL.pdf'
)
# Lista oficial de normas de personal de la Provincia, donde figuran las tres.
COMPENDIO = 'Circular S.C.H. 07/2025, del 2 de octubre de 2025'

AVISO_NACIONAL = (
    'Es una norma nacional que la Provincia usa como régimen de su personal: figura en el compendio oficial de '
    f'normas de personal ({COMPENDIO}). Según el art. 72 del convenio provincial de 2022, puede aplicarse de forma '
    'supletoria en beneficio del trabajador, o para cubrir lo que el convenio no previó. '
)

NORMAS = {
    'ley': {
        'id': 'ley-nac-22140',
        'archivo': 'ley_22140_articulos.json',
        'tipo': 'Ley',
        'titulo': 'Ley 22.140 — Régimen Jurídico Básico de la Función Pública',
        'ambito': 'Nacional / Tierra del Fuego',
        'sancion': '14/01/1980',
        'promulgacion': '14/01/1980',
        'publicacion': '25/01/1980',
        'nota': AVISO_NACIONAL
        + 'En la Nación la derogó la Ley 25.164 (B.O. 08/10/1999), aunque InfoLEG aclara que siguió rigiendo hasta que '
        'se firmara el convenio colectivo o se dictara otro régimen. Se cargan los artículos del régimen anexo. '
        'El recurso judicial de los arts. 40 y 41 es ante tribunales federales: en la Provincia rige la Ley provincial 133.',
        'url': URL_LEY,
        'orden': 18,
        'vigente_segun': 'Texto actualizado de InfoLEG',
        'modificaciones': [(40, 'Ley 24.150', '1', 'Sustituye el artículo (art. 1)', '1992-10-27')],
    },
    'decreto': {
        'id': 'dto-nac-1797-80',
        'archivo': 'decreto_1797_80_articulos.json',
        'tipo': 'Decreto',
        'titulo': 'Decreto 1797/80 — Reglamentación de la Ley 22.140',
        'ambito': 'Nacional / Tierra del Fuego',
        'sancion': '01/09/1980',
        'promulgacion': None,
        'publicacion': '08/09/1980',
        'nota': AVISO_NACIONAL
        + 'En la Nación lo dejó sin efecto el Decreto 1421/02 (art. 2) para el personal de la Ley 25.164. '
        'Cada artículo reglamenta el del mismo número de la Ley 22.140.',
        'url': URL_DECRETO,
        'orden': 19,
        'vigente_segun': 'Texto actualizado de InfoLEG',
        'modificaciones': [
            (7, 'Decreto 1840/85', None, 'Modifica el artículo', '1985-09-26'),
            (8, 'Decreto 993/91', None, 'Modifica el inciso f)', '1991-06-28'),
            (16, 'Decreto 1669/93', None, 'Modifica el artículo', '1993-08-13'),
            (23, 'Decreto 307/88', None, 'Modifica el artículo', '1988-03-25'),
            (28, 'Decreto 2385/93', None, 'Modifica el inciso e)', '1993-11-23'),
            (35, 'Decreto 2761/81', None, 'Modifica el artículo', '1981-01-13'),
            (49, 'Decreto 872/82', None, 'Modifica el artículo', '1982-10-18'),
        ],
    },
    'convenio': {
        'id': 'cct-tdf-general',
        'archivo': 'convenio_empleo_publico_tdf_articulos.json',
        'tipo': 'Convenio colectivo',
        'titulo': 'Convenio Colectivo de Trabajo General para la Administración Pública Provincial',
        'ambito': 'Tierra del Fuego',
        'sancion': '18/11/2022 (Resolución M.T. y E. N.º 425/22, que lo homologa)',
        'promulgacion': None,
        'publicacion': None,
        'nota': 'Alcanza a la Administración Central y deja afuera a los entes autárquicos, a la policía, al Servicio '
        'Penitenciario y a la docencia (arts. 1 y 2). Se pactó por 48 meses desde los ocho días de publicado en el '
        'Boletín Oficial (art. 71): antes de citarlo conviene confirmar la fecha de publicación y si hubo '
        'prórroga o cambios. El original es un PDF escaneado: el texto salió de dos lecturas automáticas '
        'comparadas entre sí, así que la cita se controla con la página enlazada. Los principios generales del '
        'Título I no llevan número y no están cargados; los arts. 5, 9 y 23 repiten buena parte.',
        'url': URL_CONVENIO,
        'orden': 20,
        'vigente_segun': 'Convenio homologado por la Resolución M.T. y E. N.º 425/22',
        'modificaciones': [],
    },
}


def terminar(mensaje):
    sys.exit(f'ERROR: {mensaje}')


def controlar(nombre, numeros, ultimo):
    if numeros != list(range(1, ultimo + 1)):
        faltan = sorted(set(range(1, ultimo + 1)) - set(numeros))
        repetidos = sorted({n for n in numeros if numeros.count(n) > 1})
        terminar(f'{nombre}: faltan {faltan}, repetidos {repetidos} o fuera de orden')


# --- InfoLEG -----------------------------------------------------------------

ARTICULO_INFOLEG = re.compile(r'^Art(?:[íi]culo|\.)\s*(\d+)\s*[°º]?\s*(?:\.\s*[-—–]|[-—–]|\.)\s*(.*)$')


def renglones_infoleg(ruta):
    crudo = Path(ruta).read_bytes()
    try:
        texto = crudo.decode('utf-8')
    except UnicodeDecodeError:
        texto = crudo.decode('cp1252')
    texto = re.sub(r'(?is)<(script|style)\b.*?</\1>', ' ', texto)
    # Los saltos del archivo no separan nada: solo cuentan los de las etiquetas.
    texto = re.sub(r'\s+', ' ', texto)
    texto = re.sub(r'(?i)</?(br|p|div|tr|li|h\d|table|center|blockquote)\b[^>]*>', '\n', texto)
    texto = html.unescape(re.sub(r'<[^>]+>', '', texto))
    for r in texto.split('\n'):
        r = re.sub(r'\s+', ' ', r).strip()
        if r:
            yield r


def leer_infoleg(ruta, comienzo, ultimo, capitulos=None):
    """Artículos del anexo: empiezan en el renglón «comienzo»."""
    articulos, ubicacion, rotulo, dentro = [], None, False, False
    for r in renglones_infoleg(ruta):
        if not dentro:
            dentro = re.match(comienzo, r, re.I) is not None
            if not dentro or capitulos:
                continue
        if re.match(r'^CAP[IÍ]TULO\s+[IVXLC]+$', r, re.I):
            ubicacion, rotulo = 'Capítulo ' + r.split()[-1].upper(), True
            continue
        if rotulo:
            ubicacion, rotulo = f'{ubicacion}: {r}', False
            continue
        m = ARTICULO_INFOLEG.match(r)
        # Un artículo nuevo siempre es el que sigue: así una remisión no lo corta.
        if m and int(m.group(1)) == len(articulos) + 1:
            n = int(m.group(1))
            articulos.append({
                'articulo': n,
                'pagina': None,
                'epigrafe': None,
                'ubicacion': capitulos[n] if capitulos else ubicacion,
                'parrafos': [m.group(2)] if m.group(2) else [],
            })
        elif articulos:
            articulos[-1]['parrafos'].append(r)
    for a in articulos:
        a['texto'] = '\n'.join(a.pop('parrafos')).strip()
    controlar(ruta, [a['articulo'] for a in articulos], ultimo)
    return articulos


# --- Convenio (PDF escaneado) ------------------------------------------------

PRIMERA, ULTIMA = 4, 81

# Errores de la lectura del PDF, revisados contra la imagen: valor leído → valor impreso.
CORRECCIONES = {
    'I-': 'I -', '11-': 'II -', '111-': 'III -', 'VII-': 'VII -', '1:': 'I:', '11:': 'II:', '111:': 'III:',
    '1 O': '10', '1 O.': '10.', '(1 O)': '(10)', '1 o': '1°', '31 o': '31°', 'Y/0': 'Y/O', 'N.0': 'N.°',
    'Jos': 'los', 'N°ll3:': 'N°113:', 'CÓdigo': 'Código', 'PROIDBICIONES': 'PROHIBICIONES',
    'PROIDBICIÓN:': 'PROHIBICIÓN:', 'pern1anente': 'permanente', 'psicofisico': 'psicofísico',
    'psicofisica': 'psicofísica', 'pnnc1p10s:': 'principios:', 'mrsmos': 'mismos', 'supenor,': 'superior,',
    'sm': 'sin', 'vecmos.': 'vecinos.', '(\\ ~umplimiento': 'cumplimiento', '~ateria': 'materia',
    'fmalidades': 'finalidades', '54. l.-Objetividad': '54.1.-Objetividad', 'reglamentaría.': 'reglamentaria.',
    'usufructuaria': 'usufructuarla', '·el': 'el', 'cmTidos': 'corridos', 'concubinas,': 'concubinos,',
    'corno': 'como', 'rnail': 'mail', 'incolJlpatibilidades': 'incompatibilidades', 'habilifará': 'habilitará',
    "'": '', '\\ f\\ \\': '', 'afin,': 'afín,', 'serviCIO,': 'servicio,', 'patiicipación': 'participación', 'pmiiculares': 'particulares',
    'e)': 'c)', 'l.': '1.', '(\\': '', 'umplimiento': 'cumplimiento',
}
# Al revés: errores de tesseract, donde el PDF está bien. También revisados.
MAL_TESSERACT = {
    'S.', '$.-', '(O.L.T).', 'FV:', '539.-', 'VIM-', 'l:', 'deportista, A', 'C.1.0.T)', 'C.LO.T.P:', 'VII',
}


def solo_letras(t):
    """Compara sin signos ni tildes: esas diferencias son del lector, no del texto."""
    t = t.lower().translate(str.maketrans('áéíóúüñ', 'aeiouun'))
    # Tesseract lee «gü» como «gi», «gii», «gij», «gil» o «gli».
    return re.sub(r'antig[a-z]+dad', 'antiguedad', re.sub(r'[\W_]', '', t))


def palabras_tesseract(pagina):
    """Palabras del cuerpo de la página, con el salto de párrafo que se ve en la imagen."""
    imagen = pagina.get_pixmap(dpi=300, colorspace=pymupdf.csGRAY)
    salida = subprocess.run(
        ['tesseract', '-', '-', '-l', 'spa', '--psm', '6', 'tsv'],
        input=imagen.tobytes('png'), capture_output=True, check=True, env={'OMP_THREAD_LIMIT': '1', 'PATH': '/usr/bin:/usr/local/bin'},
    ).stdout.decode()
    lineas = {}
    for f in csv.DictReader(io.StringIO(salida), delimiter='\t', quoting=csv.QUOTE_NONE):
        if f['level'] == '5' and f['text'].strip():
            clave = (int(f['block_num']), int(f['par_num']), int(f['line_num']))
            lineas.setdefault(clave, []).append((int(f['left']), int(f['top']), int(f['height']), int(f['width']), f['text']))
    lineas = list(lineas.values())
    desde = next((i + 1 for i, l in enumerate(lineas) if re.search(r'MINIST.*EMPLE', ' '.join(p[4] for p in l))), None)
    if desde is None:
        terminar(f'convenio, p. {pagina.number + 1}: no encuentro el encabezado')
    cuerpo = []
    piso = imagen.height * 0.917  # abajo van el número de página, el lema y las firmas
    previa = None
    for l in lineas[desde:]:
        l = [p for p in l if p[1] < piso]
        if not l:
            continue
        base = sorted(p[1] + p[2] for p in l)[len(l) // 2]
        cuerpo.append({'base': base, 'salto': previa and base - previa, 'texto': [p[4] for p in l],
                       'derecha': l[-1][0] + l[-1][3], 'ancho': imagen.width})
        previa = base
    return cuerpo


def palabras_pdf(pagina):
    ls = pagina.get_text().split('\n')
    i = next((i for i, l in enumerate(ls) if re.search(r'MINIST.*EMPLE', l)), -1)
    j = next((j for j, l in enumerate(ls) if re.search('Islas Malv[ií]nas', l)), len(ls))
    ps = ' '.join(l for l in ls[i + 1:j] if 'ANIVERSARIO' not in l).split()
    # Último número suelto: el de la página impresa, que es uno menos que el del PDF.
    if str(pagina.number) in ps[-4:]:
        ps = ps[: len(ps) - 1 - ps[::-1].index(str(pagina.number))]
    # Sello de la resolución (425/22) y manchas sueltas.
    return [p for p in re.sub(r'^\W*4 ?2 ?5\W+22\s', '', ' '.join(ps)).split() if p != '~']


def unir_lecturas(n, cuerpo, pdf, avisos):
    """Texto de la página por renglón: palabras del PDF, renglones de tesseract."""
    tess = [(i, p) for i, l in enumerate(cuerpo) for p in l['texto']]
    salida = [[] for _ in cuerpo]
    comparador = difflib.SequenceMatcher(None, [p for _, p in tess], pdf, autojunk=False)
    for op, a, b, c, d in comparador.get_opcodes():
        if op == 'equal':
            for (i, _), p in zip(tess[a:b], pdf[c:d]):
                # Un signo que las dos lecturas confunden igual: «l.» por «1.».
                salida[i].append('1.' if p == 'l.' else p)
            continue
        x, y = ' '.join(p for _, p in tess[a:b]), ' '.join(pdf[c:d])
        if x.replace(' ', '') == y.replace(' ', ''):
            # Mismas letras: la lectura del PDF suele partir palabras y números.
            for i, p in tess[a:b]:
                salida[i].append(p)
            continue
        renglon = tess[a][0] if a < len(tess) else len(cuerpo) - 1
        if op == 'delete' or op == 'insert':
            # Solo se aceptan manchas, firmas y sellos: nada que parezca una palabra.
            suelto = x or y
            if any(len(re.sub(r'[^a-záéíóúñü]', '', p)) > 2 for p in suelto.split()) and 'ANIVERSARIO' not in suelto:
                avisos.append(f'p. {n}: solo en una lectura: «{suelto}»')
            continue
        # Mismo largo: se resuelve palabra por palabra; si no, el tramo entero.
        pares = list(zip(range(a, b), range(c, d))) if b - a == d - c else None
        tramos = [(tess[i][0], tess[i][1], pdf[k]) for i, k in pares] if pares else [(renglon, x, y)]
        for r, xx, yy in tramos:
            if yy in CORRECCIONES:
                valor = CORRECCIONES[yy]
            elif xx in MAL_TESSERACT or solo_letras(xx) == solo_letras(yy):
                valor = yy
            else:
                avisos.append(f'p. {n}: «{xx}» / «{yy}»')
                valor = yy
            if valor:
                salida[r].append(valor)
    return salida


def leer_convenio(ruta):
    documento = pymupdf.open(ruta)
    paginas = [documento[n - 1] for n in range(PRIMERA, ULTIMA + 1)]
    pdf = [palabras_pdf(p) for p in paginas]
    # pymupdf no admite hilos: cada uno abre su copia del archivo.
    with ThreadPoolExecutor(4) as hilos:
        tess = list(hilos.map(lambda n: palabras_tesseract(pymupdf.open(ruta)[n - 1]), range(PRIMERA, ULTIMA + 1)))
    avisos, parrafos = [], []
    for n, cuerpo, palabras in zip(range(PRIMERA, ULTIMA + 1), tess, pdf):
        lineas = unir_lecturas(n, cuerpo, palabras, avisos)
        margen = sorted(l['derecha'] for l in cuerpo)[len(cuerpo) * 3 // 4]
        saltos = sorted(l['salto'] for l in cuerpo if l['salto'])
        normal = saltos[len(saltos) // 4]
        primero = True
        for l, ps in zip(cuerpo, lineas):
            t = ' '.join(ps)
            if not t:
                continue
            aire = l['salto'] and l['salto'] > normal * 1.35
            abre = re.match(r'^(ART[IÍ]CULO\b|T[IÍ]TULO\b|CAP[IÍ]TULO\b|SECCI[ÓO]N\b|[a-z]\)|\d{1,2}[.)]-?\s|[•-]\s)', t)
            # Al cambiar de página no se ve el aire: sigue el párrafo si el anterior no cerró.
            cerro = not parrafos or re.search(r'[.:;]$', parrafos[-1][1])
            if abre or not parrafos or (cerro if primero else (aire and cerro)):
                parrafos.append([n, t, n])
            else:
                parrafos[-1][1] += ' ' + t
                parrafos[-1][2] = n
            primero = False
    return parrafos, avisos


MARCA = re.compile(r'^ART[IÍ]CULO (\d+(?:\.-?\d+)*)\s*[.:]?\s*-?\s*(.*)$', re.S)
TRANSITORIO = re.compile(r'^ART[IÍ]CULO TRANSITORIO (\w+): (.*)$', re.S)
ORDINALES = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO']
SUELTOS = ('DEBERES:', 'PROHIBICIONES', 'LICENCIAS SIN GOCE DE HABERES', 'CLAUSULA ESPECIAL DE INTERPRETACION.',
           'DISPOSICIONES TRANSITORIAS.', 'ANEXO')
MAXIMO = 5000  # el análisis lee hasta 6000 letras por artículo: los más largos se cargan por inciso


def ordenar_convenio(parrafos):
    """Agrupa los párrafos en nodos: uno por artículo o subartículo, con su ubicación."""
    limpios = []
    for desde, t, hasta in parrafos:
        t = re.sub(r'\s+', ' ', t).strip()
        if limpios and limpios[-1][1].endswith(' ARTÍCULO'):
            limpios[-1][1] = limpios[-1][1][: -len(' ARTÍCULO')]
            t = 'ARTÍCULO ' + t
        for trozo in re.split(r'(?<=\.) (?=ARTÍCULO \d+(?:\.\d+)*\.-)', t):
            limpios.append([desde, trozo, hasta])
    nodos, titulo, capitulo, seccion = [], None, None, None
    for desde, t, hasta in limpios:
        if t in SUELTOS:
            continue
        if re.match(r'^T[IÍ]TULO [IVX]+\b', t):
            titulo, capitulo, seccion = re.sub(r'\s*-\s*', ': ', t, count=1).rstrip('.'), None, None
            continue
        if re.match(r'^CAP[IÍ]TULO [IVX]+\b', t):
            capitulo, seccion = t.rstrip('.'), None
            continue
        if re.match(r'^SECCI[OÓ]N [IVX]+\b', t):
            seccion = t.rstrip('.')
            continue
        ubicacion = ' · '.join(x for x in (titulo, capitulo, seccion) if x)
        m, tr = MARCA.match(t), TRANSITORIO.match(t)
        if m:
            clave = tuple(int(x) for x in m.group(1).replace('-', '').split('.'))
            nodos.append({'clave': clave, 'ubicacion': ubicacion, 'desde': desde, 'hasta': hasta, 'parrafos': [t]})
        elif tr:
            clave = (100 + ORDINALES.index(tr.group(1)) + 1,)
            nodos.append({'clave': clave, 'ubicacion': 'Disposiciones transitorias', 'desde': desde, 'hasta': hasta, 'parrafos': [t]})
        elif nodos:
            nodos[-1]['parrafos'].append(t)
            nodos[-1]['hasta'] = max(hasta, nodos[-1]['hasta'])
        # Lo anterior al art. 1 son los principios generales: no llevan número.
    return nodos


def fila_convenio(clave, nodos, repetido=False):
    numero = f'transitorio {clave[0] - 100}' if clave[0] > 100 else '.'.join(map(str, clave))
    paginas = (nodos[0]['desde'], max(n['hasta'] for n in nodos))
    parrafos = [p for n in nodos for p in n['parrafos']]
    m = TRANSITORIO.match(parrafos[0]) or MARCA.match(parrafos[0])
    parrafos[0] = m.group(2)
    lugar = f'PDF, pág. {paginas[0]}' if paginas[0] == paginas[1] else f'PDF, págs. {paginas[0]} a {paginas[1]}'
    return {
        'articulo': numero + (' (repetido en el original)' if repetido else ''),
        'clave': f'{clave[0]:03d}' + ''.join(f'-{c:02d}' for c in clave[1:]) + ('-bis' if repetido else ''),
        'pagina': paginas[0],
        'epigrafe': None,
        'ubicacion': f"{nodos[0]['ubicacion']} · {lugar}",
        'texto': '\n'.join(p for p in parrafos if p).strip(),
    }


def armar_convenio(nodos, nivel=1):
    """Un artículo por fila; si es largo, una fila por subartículo."""
    grupos = []
    for n in nodos:
        k = n['clave'][:nivel]
        if grupos and grupos[-1][0] == k and len(n['clave']) > nivel:
            grupos[-1][1].append(n)
        else:
            grupos.append((k, [n], any(g[0] == k for g in grupos)))
    for clave, grupo, repetido in grupos:
        largo = sum(len(p) + 1 for n in grupo for p in n['parrafos'])
        if largo > MAXIMO and len(grupo) > 1:
            if len(grupo[0]['clave']) == nivel:
                yield fila_convenio(clave, grupo[:1])
                grupo = grupo[1:]
            yield from armar_convenio(grupo, nivel + 1)
        else:
            yield fila_convenio(clave, grupo, repetido)


def convenio(ruta):
    parrafos, avisos = leer_convenio(ruta)
    if avisos:
        terminar('diferencias sin revisar entre las dos lecturas:\n' + '\n'.join(avisos))
    nodos = ordenar_convenio(parrafos)
    primeros = [n['clave'][0] for n in nodos if len(n['clave']) == 1]
    controlar('Convenio', [n for n in primeros if n < 100], 72)
    controlar('Convenio, transitorias', [n - 100 for n in primeros if n > 100], 6)
    # La numeración interna también tiene que ser corrida.
    for a, b in zip(nodos, nodos[1:]):
        a, b = a['clave'], b['clave']
        sigue = b in [a + (1,)] + [a[:i] + (a[i] + 1,) for i in range(len(a))]
        if not sigue and b[0] < 100:
            print(f"  salto de numeración en el original: {'.'.join(map(str, a))} → {'.'.join(map(str, b))}", file=sys.stderr)
    return list(armar_convenio(nodos))


# --- Salida ------------------------------------------------------------------

def lit(v):
    return 'null' if v is None else "'" + str(v).replace("'", "''") + "'"


def sql_de(norma, articulos):
    """Carga repetible: si la norma ya está, actualiza el texto y no duplica nada."""
    def ident(a):
        return f"{norma['id']}-{a['clave']}"
    yield (
        'insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, promulgacion, publicacion, nota, url, orden) values\n  ('
        + ', '.join([lit(norma[c]) for c in ('id', 'tipo', 'titulo', 'ambito', 'sancion', 'promulgacion', 'publicacion', 'nota', 'url')]
                    + [str(norma['orden'])])
        + ')\non conflict (id) do update set tipo = excluded.tipo, titulo = excluded.titulo, ambito = excluded.ambito, sancion = excluded.sancion,\n'
        '  promulgacion = excluded.promulgacion, publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url, orden = excluded.orden;\n'
    )
    yield 'insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, ubicacion, texto_vigente, vigente_segun, url) values'
    yield ',\n'.join(
        '  (' + ', '.join(
            [lit(ident(a)), lit(norma['id']), str(i)]
            + [lit(x) for x in (a['articulo'], a['epigrafe'], a['ubicacion'], a['texto'], norma['vigente_segun'],
                                norma['url'] + (f"#page={a['pagina']}" if a['pagina'] else ''))]
        ) + ')'
        for i, a in enumerate(articulos, 1)
    )
    yield (
        'on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe,\n'
        '  ubicacion = excluded.ubicacion, texto_vigente = excluded.texto_vigente, vigente_segun = excluded.vigente_segun, url = excluded.url;\n'
    )
    if norma['modificaciones']:
        yield f"delete from public.biblioteca_modificaciones where articulo_id like '{norma['id']}-%';"
        yield 'insert into public.biblioteca_modificaciones (articulo_id, norma_modificatoria, articulo_mod, tipo, fecha, fecha_texto) values'
        yield ',\n'.join(
            '  (' + ', '.join(lit(x) for x in (f"{norma['id']}-{n:03d}", mod, art, tipo, fecha, 'B.O. ' + '/'.join(reversed(fecha.split('-'))))) + ')'
            for n, mod, art, tipo, fecha in norma['modificaciones']
        ) + ';\n'


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    ley = leer_infoleg(sys.argv[1], r'^CAPITULO I$', 52)
    decreto = leer_infoleg(sys.argv[2], r'^REGLAMENTACION DEL REGIMEN JURIDICO BASICO', 52, {a['articulo']: a['ubicacion'] for a in ley})
    for a in ley + decreto:
        a['clave'] = f"{a['articulo']:03d}"
    cargas = {'ley': ley, 'decreto': decreto, 'convenio': convenio(sys.argv[3])}
    salida = [
        '-- Generado por scripts/empleo-publico-tdf.py: no editar a mano.',
        '-- Régimen de empleo público de Tierra del Fuego: Ley 22.140, Decreto 1797/80 y convenio colectivo general.',
        f'-- {URL_LEY}', f'-- {URL_DECRETO}', f'-- {URL_CONVENIO}\n',
        'begin;\n',
    ]
    for clave, articulos in cargas.items():
        norma = NORMAS[clave]
        (DATOS / norma['archivo']).write_text(json.dumps(articulos, ensure_ascii=False, indent=1) + '\n')
        salida += sql_de(norma, articulos)
        print(f"{norma['titulo']}: {len(articulos)} artículos, el más largo de {max(len(a['texto']) for a in articulos)} letras", file=sys.stderr)
    salida.append('commit;')
    (DATOS / 'empleo_publico.sql').write_text('\n'.join(salida) + '\n')
