#!/usr/bin/env python3
"""Pasa a artículos las leyes principales de Mendoza, Córdoba, Buenos Aires y la
Ciudad de Buenos Aires publicadas en argentina.gob.ar.

Uso:
  python3 scripts/normas-provincias-desde-argentina.py lista base-saij-normativa-provincial.csv
  python3 scripts/normas-provincias-desde-argentina.py armar base-saij-normativa-provincial.csv carpeta-de-paginas carpeta-de-anexos salida DD/MM/AAAA

- «lista» muestra el identificador de SAIJ y la página oficial de cada norma
  elegida. Hay que guardar cada página como IDENTIFICADOR.html (el sitio pide 10
  segundos entre una y otra). El script no descarga nada.
- La Ciudad publica varios códigos en un anexo PDF que la página enlaza: se
  guardan con su nombre (X0000189F1.PDF) en la carpeta de anexos y se leen con
  pdftotext.
- «armar» escribe normas.json, articulos.json e informe.json. La fecha es el día
  en que se bajaron las páginas.

Las fuentes y la lectura del articulado son las de normas-tdf-desde-argentina.py.
"""

import csv
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

csv.field_size_limit(10**9)
sys.dont_write_bytecode = True

_spec = importlib.util.spec_from_file_location('tdf', Path(__file__).with_name('normas-tdf-desde-argentina.py'))
tdf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tdf)

# provincia_id del INDEC: prefijo del id, ámbito de la Biblioteca, cómo se la nombra y leyes elegidas.
# Una norma va por número o, si el número se repite, por su identificador de SAIJ.
PROVINCIAS = {
    '50': ('mza', 'Mendoza', 'de Mendoza',
           'LPM0000000 552 9001 9003 3918 2144 9120 6730 9099 9131 4976 5059 9139 8008 8928 9314 8706 '
           '4416 5892 1079 1447 8465 6879 9024 5961 322 4035 8051 9070 8993 9106 9017 9577 3058 '
           '5094 9041 4341 8729 9263 9040 5041 3043 7372 7722 9529 5126 9103 8990 7363 9625 9292'),
    '14': ('cba', 'Córdoba', 'de Córdoba',
           'LPO0000000 8465 8435 7987 7182 5350 4915 8508 8123 10326 11117 10543 10305 9283 9944 9459 5805 6468 '
           '7826 7982 10247 6006 8024 7233 8614 6394 8102 7869 5771 10454 4183 8560 10208 9848 8892 8922 '
           '9182 8878 10555 8803 8835 10456 7191 9445 5589 10915 9024 8652 7565 9571 10618 10835 6074 8000 '
           '8015 7630'),
    '06': ('pba', 'Provincia de Buenos Aires', 'de la Provincia de Buenos Aires',
           'LPB1000000 7425 12008 7647 11922 12256 5177 14967 6716 5827 14442 15057 13951 13928 13133 12569 '
           '13298 13634 14528 14568 11453 13074 14214 7205 13406 5708 6021 13981 10430 14656 6769 8031 8751 '
           '9020 10707 10397 14078 11643 9650 10592 11723 11459 12257 8912 12475 13168 13927 10973 10149 '
           '11720 14432 15230 7543 13767 7322 14997 9122 13661 14543 15000 14449 14326 15184'),
    '02': ('caba', 'Ciudad de Buenos Aires', 'de la Ciudad de Buenos Aires',
           'LPX0000000 7 LPX9900012 104 114 123 189 238 265 269 327 402 404 448 451 471 757 941 1217 1225 '
           '1265 1472 1688 1777 1845 1903 2095 2145 2148 2303 2340 2451 70 3706 4389 5134 6325 6357 6407 '
           '6437 6451 6505 6790 6171 6936'),
}


# Títulos que en SAIJ no dicen de qué trata la ley.
TITULOS = {
    'LPO0011117': 'Modifica el Código de Convivencia Ciudadana (Ley N.º 10326)',
}

# Artículos que otra ley de la lista derogó y SAIJ publica sin marcar.
DEROGADOS = {
    'ley-mza-8729': ({9, *range(11, 25)}, 'Ley N.º 8990 de Mendoza, art. 34'),
    'ley-mza-8008': ({38}, 'Ley N.º 9040 de Mendoza, art. 83'),
    # El Título V completo.
    'ley-mza-8008 ': (set(range(46, 56)), 'Ley N.º 8928 de Mendoza, art. 36'),
}
# «Nota de redacción: artículo observado…, posteriormente derogado por…».
NOTA_DEROGADO = re.compile(r'^\W*(nota de redacci[óo]n\b.*)?\bderogad[oa]s?\s+(impl[íi]citamente\s+)?por\b', re.I)


def derogado_por(nid, a):
    n = re.match(r'\d+$', a['numero'])
    return next((ley for k, (nums, ley) in DEROGADOS.items() if k.strip() == nid and n and int(n[0]) in nums), None)


# Los títulos en mayúsculas de SAIJ vienen sin acentos.
ACENTOS = {sin: con for con in (
    'acción accidentes administración adopción aprobación aplicación arancelaria básico área ámbito carácter código códigos conciliación '
    'constitución creación créditos defensa definición disposición días ejecución electrónico escalafón éticos exención género hábeas '
    'inmobiliario instalación instancia jurídica jurídicas jurídico licitación mediación ministerio niñas niños orgánica '
    'organización político político-administrativo previsión procedimiento promoción protección pública públicas público públicos '
    'reglamentación régimen registración regulación subsecretaría telefónicos tránsito tránsitos única único manipulación ocupación expropiación fiscalía'
).split() if (sin := con.translate(str.maketrans('áéíóú', 'aeiou'))) != con}
PROPIOS = [
    (r'provincia de buenos aires', 'Provincia de Buenos Aires'), (r'provincia de c[oó]rdoba', 'Provincia de Córdoba'),
    (r'provincia de mendoza', 'Provincia de Mendoza'), (r'\bley n[°º]', 'Ley N.º'), (r'\bN[°º]', 'N.º'),
    (r'\bde buenos aires\b', 'de Buenos Aires'), (r'habeas data', 'hábeas data'),
]


def cuidar(titulo):
    t = re.sub(r'[A-Za-zñÑ-]+', lambda m: (
        lambda c: c[:1].upper() + c[1:] if m[0][0].isupper() else c)(ACENTOS.get(m[0].lower(), m[0].lower()))
        if m[0].lower() in ACENTOS else m[0], titulo)
    for a, b in PROPIOS:
        t = re.sub(a, b, t, flags=re.I)
    return t.strip(' .-')


def pagina_oficial(saij, numero):
    d = saij[3:]
    return ('https://www.argentina.gob.ar/normativa/provincial/ley-%s-123456789-0abc-defg-%s-%s%svorpyel/actualizacion'
            % (numero, d[-3:][::-1], d[:4][::-1], saij[2].lower()))


def saij_de(x):
    return x['texto_actualizado'].rsplit('/', 1)[1]


def elegidas(origen):
    filas = {}
    for x in csv.DictReader(open(origen, encoding='utf-8-sig')):
        if x['provincia_id'] in PROVINCIAS and x['estado_vigencia'].startswith('Vigente'):
            filas.setdefault((x['provincia_id'], saij_de(x)), x)
            filas.setdefault((x['provincia_id'], x['numero_norma']), []).append(x)
    for pid, (_, _, _, claves) in PROVINCIAS.items():
        for clave in claves.split():
            x = filas.get((pid, clave))
            if isinstance(x, list):
                if len(x) > 1:
                    raise SystemExit(f'{clave} de {pid}: hay {len(x)} normas con ese número, usar el identificador de SAIJ')
                x = x[0]
            if not x:
                raise SystemExit(f'{clave} de {pid}: no está vigente en la base de SAIJ')
            yield pid, x


# Anexos en PDF: «Artículo 7º.- Epígrafe-.» y, en el Régimen de Faltas, «1.1.1.- Epígrafe -.».
ARTICULO_PDF = re.compile(
    r'^\s*(?:(?:Art[íi]culo|ART[ÍI]CULO|Art\.?)\s*(\d+)(?:\s*[°ºª])?(?:\s*(bis|ter|qu[áa]ter|quinquies|sexies)\b)?|(\d{1,2}(?:\.[1-9]\d{0,2}){1,5}))'
    r'\s*[°ºª]?\s*(?:[.:\-–—]\s*)+(?=[A-ZÁÉÍÓÚÑ"“«¿(]|$)(.*)$')
PIE = re.compile(r'^\s*(IF-\d{4}-\S+|P[áa]gina \d+ de \d+|\d{1,3})\s*$')
FIN_PDF = re.compile(r'^\s*(TABLA DE (ANTECEDENTES|EQUIVALENCIAS)|Observaciones Generales)', re.I)
TITULO_PDF = re.compile(r'^\s*(LIBRO|PARTE|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N)\b\s*([IVXLC]+|\d+|[ÚU]NIC[OA]|PRIMER[OA]|SEGUND[OA]|TERCER[OA]|CUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]PTIM[OA]|OCTAV[OA]|NOVEN[OA]|(?:UN|DUO)?D[ÉE]CIM[OA])?\b(?!,|\s+(?-i:de|del|y|o|al|con|en|se)\b)', re.I)
VINETA = re.compile(r'^\s*(\(?[a-zñ]{1,2}[.)]|\(?\d{1,2}[.)]|[IVX]+[.)]|[-•])\s')


def leer_anexo(archivo):
    """Artículos de un anexo en PDF y avisos. El texto sale tal como está: solo se
    juntan los renglones cortados y se sacan los pies de página."""
    crudo = subprocess.run(['pdftotext', '-layout', str(archivo), '-'], capture_output=True, text=True, check=True).stdout
    arts, avisos, donde, titulo, hueco, ultimo = [], [], {}, None, False, 0
    hoja = 1
    for linea in crudo.split('\n'):
        hoja += linea.count('\f')
        t = re.sub(r'\s+', ' ', linea).strip()
        if not t:
            hueco = True
            continue
        if PIE.match(t):
            continue
        if FIN_PDF.match(t) and arts:
            break
        m = TITULO_PDF.match(t)
        if m and len(t) < 90 and (m[2] or t.isupper()) and not re.search(r'[a-z],? [a-z]+ .*\.$', t):
            nivel = tdf.NIVELES.index(tdf.sin_acentos(m[1]))
            donde = {k: v for k, v in donde.items() if k < nivel}
            donde[nivel], titulo, hueco = t, nivel, False
            continue
        m = ARTICULO_PDF.match(t)
        if m and m[1]:
            n = int(m[1])
            if n != ultimo + 1 and not (m[2] and n == ultimo):
                sigue = re.search(rf'^\s*(Art[íi]culo|ART[ÍI]CULO|Art\.?)\s*{ultimo + 1}\s*[°ºª.\-–]', crudo, re.M)
                if n > ultimo + 1 and n - ultimo <= 10 and arts and not sigue:
                    avisos.append(f'salta del art. {ultimo} al {n}')
                elif arts or n != 1:
                    avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
                    m = None
        if m:
            sufijo = tdf.sin_acentos(m[2]) if m[2] else ''
            ultimo = int(m[1]) if m[1] else ultimo
            clave = '-'.join(f'{int(k):02d}' for k in m[3].split('.')) if m[3] else f'{ultimo:03d}' + (f'-{sufijo}' if sufijo else '')
            # Código Fiscal: el epígrafe va en el renglón de arriba, con dos puntos.
            previas = arts[-1]['partes'] if arts else []
            arriba = previas.pop().strip(' :') if len(previas) > 1 and re.match(r'[A-ZÁÉÍÓÚÑ].{2,158}:$', previas[-1]) else None
            arts.append({'clave': clave, 'numero': m[3] or f'{ultimo} {sufijo}'.strip(), 'epigrafe': arriba,
                         'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None, 'modificado': False, 'partes': [], 'hoja': hoja})
            e = re.match(r'(.{3,160}?)\s*[-–—]\s*\.\s*(.*)$', m[4]) or re.match(r'([^.]{3,90})\.\s*[-–—]\s*(.*)$', m[4])
            if e:
                arts[-1]['epigrafe'] = e[1].strip(' .-–')
                t = e[2]
            else:
                t = m[4]
            titulo, hueco = None, False
            if t:
                arts[-1]['partes'].append(t)
            arts[-1]['abierto'] = bool(t) and not e
            continue
        if titulo is not None and t.upper() == t:
            donde[titulo] += ' ' + t
            continue
        titulo = None
        if not arts:
            continue
        x = arts[-1]
        if x['partes'] and not VINETA.match(t) and not re.search(r'[.:;]$', x['partes'][-1]):
            x['partes'][-1] += ' ' + t
        else:
            x['partes'].append(t)
        # El epígrafe que ocupa dos renglones.
        if x.pop('abierto', False) and len(x['partes']) == 1:
            e = re.match(r'(.{3,200}?)\s*[-–—]\s*\.\s*(.*)$', x['partes'][0])
            if e:
                x['epigrafe'], x['partes'] = e[1].strip(' .-–'), [e[2]] if e[2] else []
        hueco = False
    for x in arts:
        x.pop('abierto', None)
        x['texto'] = '\n'.join(x.pop('partes'))
        x['derogado'] = bool(tdf.DEROGADO.match(x['texto']))
        if not x['texto']:
            avisos.append(f"art. {x['numero']} sin texto")
    if len({x['clave'] for x in arts}) != len(arts):
        raise ValueError('artículos repetidos en el anexo')
    return arts, avisos


PUNTOS = re.compile(r'^(\d{1,2}(?:\.[1-9]\d{0,2}){2,5})\.?\s+(?=[A-ZÁÉÍÓÚÑ])(.*)$', re.S)


def leer_por_puntos(pagina):
    """Anexos numerados por puntos («6.1.11 Peatones…»), como el Código de Tránsito
    y Transporte de la Ciudad. Lo que va antes del primero queda como «Definiciones»."""
    a = pagina[pagina.find('<article'):]
    parrafos = [(m[1] or '', tdf.limpio(m[2])) for m in re.finditer(r"<p(?: class='([^']*)')?>(.*?)</p>", a[: a.find('</article>')], re.S)]
    desde = next((i for i, (c, _) in enumerate(parrafos) if c == 'titulo-anexo'), len(parrafos))
    if sum(bool(PUNTOS.match(t)) for _, t in parrafos[desde:]) < 20:
        return []
    arts, donde, vistos = [{'clave': 'def', 'numero': 'Definiciones', 'epigrafe': None, 'ubicacion': None, 'modificado': False, 'partes': []}], {}, set()
    # El título y el primer artículo del capítulo vienen en un mismo párrafo.
    corte = re.compile(r'\s+(?=CAP[ÍI]TULO\s+\d|\d{1,2}\.[1-9]\d{0,2}\.1\s+[A-ZÁÉÍÓÚÑ])')
    trozos = [x for _, t in parrafos[desde + 1:] for x in (corte.split(t) if re.search(r'\b(T[ÍI]TULO|CAP[ÍI]TULO)\s+\S*\d', t[-400:]) or TITULO_PDF.match(t) else [t])]
    for t in trozos:
        if not t:
            continue
        if FIN_PDF.match(t):
            break
        m = PUNTOS.match(t)
        if m and m[1] not in vistos:
            vistos.add(m[1])
            arts.append({'clave': '-'.join(f'{int(k):02d}' for k in m[1].split('.')), 'numero': m[1], 'epigrafe': None,
                         'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None, 'modificado': False, 'partes': [m[2]]})
        elif (m := TITULO_PDF.match(t)) and len(t) < 200 and m[2]:
            nivel = tdf.NIVELES.index(tdf.sin_acentos(m[1]))
            donde = {k: v for k, v in donde.items() if k < nivel} | {nivel: t}
        else:
            arts[-1]['partes'].append(t)
    for x in arts:
        x['texto'] = '\n'.join(x.pop('partes'))
        x['derogado'] = bool(tdf.DEROGADO.match(x['texto']))
    return arts


APRUEBA = re.compile(r'apru[ée]b[ae]', re.I)


def numerar_codigo(arts):
    """Una ley que solo aprueba un código: los artículos del código van con su número
    («7») y los de la ley que lo aprueba, aparte («1 (ley que lo aprueba)»)."""
    ley = [a for a in arts if not a['clave'].startswith('x') and a['clave'] != 'previo']
    series = {a['clave'].split('-')[0] for a in arts if a['clave'].startswith('x')}
    if len(series) != 1 or len(ley) > 12 or len(arts) < 3 * len(ley) or not any(APRUEBA.search(a['texto'][:200]) for a in ley):
        return arts
    for a in arts:
        if a in ley:
            a['clave'], a['numero'] = 'ley-' + a['clave'], a['numero'] + ' (ley que lo aprueba)'
        elif a['clave'].startswith('x'):
            a['clave'], a['numero'] = a['clave'].split('-', 1)[1], re.sub(r' \(.*\)$', '', a['numero'])
    return arts


def con_anexos(saij, pagina, anexos):
    """El articulado de la página más el de los anexos en PDF que enlaza."""
    arts, avisos = tdf.leer(pagina)
    for enlace, pdf in dict.fromkeys(re.findall(r'''href=['"]([^'"]*name:([\w-]+\.PDF)/archivo)''', pagina, re.I)):
        archivo = anexos / pdf.upper()
        if not archivo.exists():
            avisos.append(f'falta el anexo {pdf}')
            continue
        nuevos, otros = leer_anexo(archivo)
        if not nuevos:
            avisos.append(f'el anexo {pdf} no tiene artículos numerados')
            continue
        # A veces el PDF es una versión anterior de lo mismo que ya trae la página.
        numeros = {re.sub(r' \(.*', '', a['numero']) for a in arts}
        if sum(a['numero'] in numeros for a in nuevos) > len(nuevos) / 2:
            continue
        avisos = [a for a in avisos if a != tdf.SIN_ARTICULADO] + otros
        hay = {a['clave'].split('-', 1)[1] for a in arts if a['clave'].startswith('x')}
        # Régimen de Faltas: la página trae el Libro I y el PDF sigue con las faltas 1.1.1, 1.1.2…
        por_puntos = any('.' in a['numero'] for a in nuevos)
        nuevos = [a for a in nuevos if a['clave'] not in hay and ('.' in a['numero'] or not por_puntos or not hay)]
        for a in nuevos:
            a['clave'], a['numero'] = f"x1-{a['clave']}", a['numero'] + ' (Anexo)'
            a['url'] = f"{enlace}#page={a.pop('hoja')}"
        arts += nuevos
        avisos.append('texto del anexo en PDF')
    if nuevos := leer_por_puntos(pagina):
        avisos = [a for a in avisos if a != tdf.SIN_ARTICULADO]
        arts += [{**a, 'clave': 'x1-' + a['clave'], 'numero': a['numero'] + ' (Anexo)'} for a in nuevos]
    return numerar_codigo(arts), avisos


def nombre(x, pagina, donde):
    """«Ley N.º 9001 de Mendoza — Código Procesal Civil…». El tipo (ley, decreto-ley)
    sale del encabezado de la página: la base de SAIJ no siempre lo distingue."""
    titulo = TITULOS.get(saij_de(x)) or cuidar(tdf.oracion(re.sub(r'\s+', ' ', x['titulo_resumido'] or x['titulo_sumario'].split('.-')[0])))
    if x['tipo_norma'] == 'Constitución Provincial':
        return 'Constitución', titulo
    texto = tdf.limpio(pagina[pagina.find('<article'):][:6000])
    m = re.search(r'DECRETO[\s-]*LEY\s+N?[°º]?\s*[\d.]+(?:/(\d{2,4}))?', texto)
    if m or x['tipo_norma'] == 'Decreto Ley':
        anio = f'/{m[1][-2:]}' if m and m[1] else ''
        return 'Decreto-Ley', f"Decreto-Ley N.º {x['numero_norma']}{anio} {donde} — {titulo}"
    return 'Ley', f"Ley N.º {x['numero_norma']} {donde} — {titulo}"


def armar(origen, carpeta, anexos, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, informe = [], [], {}
    for i, (pid, x) in enumerate(elegidas(origen)):
        prefijo, ambito, donde, _ = PROVINCIAS[pid]
        saij = saij_de(x)
        constitucion = x['tipo_norma'] == 'Constitución Provincial'
        nid = f"{'cp' if constitucion else 'ley'}-{prefijo}" + ('' if constitucion else f"-{x['numero_norma']}")
        archivo = carpeta / f'{saij}.html'
        if not archivo.exists():
            informe[nid] = {'saij': saij, 'error': 'falta la página'}
            continue
        pagina = archivo.read_text(encoding='utf-8').replace('\xad', '')
        try:
            arts, avisos = con_anexos(saij, pagina, anexos)
        except ValueError as e:
            informe[nid] = {'saij': saij, 'error': str(e)}
            continue
        if avisos:
            informe[nid] = {'saij': saij, 'avisos': avisos}
        tipo, titulo = nombre(x, pagina, donde)
        normas.append({
            'id': nid, 'tipo': tipo, 'titulo': titulo, 'ambito': ambito,
            'sancion': tdf.fecha(x['fecha']), 'publicacion': tdf.fecha(x['fecha_publicacion']),
            'nota': tdf.nota(avisos) + (' El código está en el anexo PDF de la página oficial.' if 'texto del anexo en PDF' in avisos else '')
            + (' Tiene un anexo escaneado, sin texto para copiar, que se lee en la página oficial.' if any('no tiene artículos numerados' in a for a in avisos) else ''), 'url': pagina_oficial(saij, x['numero_norma']),
            # Después de las de Tierra del Fuego, en el orden de la lista.
            'orden': 3000 + i,
        })
        for k, a in enumerate(arts, 1):
            por = derogado_por(nid, a)
            derogado = a['derogado'] or bool(por) or (len(a['texto']) < 220 and bool(NOTA_DEROGADO.match(a['texto'])))
            articulos.append({
                'id': f"{nid}-{a['clave']}", 'norma_id': nid, 'orden': k, 'numero': a['numero'],
                'epigrafe': a['epigrafe'], 'ubicacion': a['ubicacion'], 'texto_vigente': a['texto'],
                'derogado': derogado,
                'vigente_segun': f'SAIJ en argentina.gob.ar, consultado el {dia}'
                + (' (artículo marcado como modificado)' if a['modificado'] else '')
                + (f'. Derogado por la {por}; SAIJ lo publica sin marcar' if por else ''),
                # Los que salen de un anexo en PDF abren el PDF en su página.
                'url': a.get('url'),
            })
    for archivo, datos in [('normas', normas), ('articulos', articulos), ('informe', informe)]:
        (salida / f'{archivo}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {len(informe)} con avisos')


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for _, x in elegidas(sys.argv[2]):
            print(saij_de(x), pagina_oficial(saij_de(x), x['numero_norma']))
    else:
        armar(sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4]), Path(sys.argv[5]), sys.argv[6])
