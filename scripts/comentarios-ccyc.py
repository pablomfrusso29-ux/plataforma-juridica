"""
Separa por artículo el texto del Código Civil y Comercial comentado (Infojus,
2.ª ed., 2022) que está en public/codigo-comentado.

La edición es de «libre reproducción en todo o en parte, citando la fuente.
Distribución gratuita. Prohibida su venta»: ver quién los lee en la migración
20270326000000_comentarios_ccyc.sql.

Usa pdftohtml para saber la letra de cada renglón (el texto de la ley, el
comentario, las notas al pie y los encabezados van en letras distintas) y
pdftotext -bbox para el texto, porque pdftohtml pierde algunas mayúsculas.

    python3 scripts/comentarios-ccyc.py salida.json

Cada comentario sale con los artículos que comenta (algunos van juntos), quién lo
firma y su texto por página, con la página impresa del libro y la del PDF.
"""
import html
import unicodedata
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CARPETA = Path(__file__).resolve().parent.parent / 'public' / 'codigo-comentado'
TITULO = re.compile(r'^Art[íi]culo\s+(\d+(?: bis)?)\s*[°º]?\s*\.')


def correr(*orden):
    return subprocess.run(orden, capture_output=True, check=True).stdout.decode('utf-8', 'replace')


def letras_de(pdf):
    """Por página: alto de la hoja y los tramos (arriba, abajo, izquierda, derecha, tamaño, familia)."""
    fuentes, paginas = {}, []
    for hoja in re.split(r'(?=<page number=)', correr('pdftohtml', '-xml', '-i', '-stdout', str(pdf)))[1:]:
        for i, tam, fam in re.findall(r'<fontspec id="(\d+)" size="(\d+)" family="([^"]+)"', hoja):
            fuentes[i] = (int(tam), fam.split('+')[-1])
        ancho = int(re.search(r' width="(\d+)"', hoja)[1])
        tramos = []
        for t, l, w, h, f, x in re.findall(r'<text top="(-?\d+)" left="(-?\d+)" width="(-?\d+)" height="(-?\d+)" font="(\d+)">(.*?)</text>', hoja, re.S):
            if re.sub(r'<[^>]+>', '', x).strip():
                tramos.append((int(t), int(t) + int(h), int(l), int(l) + int(w), *fuentes[f]))
        paginas.append((ancho, tramos))
    return paginas


def palabras_de(pdf):
    """Por página: ancho y las palabras (x0, y0, x1, y1, texto) en orden de lectura."""
    paginas = []
    for hoja in re.split(r'(?=<page )', correr('pdftotext', '-bbox', str(pdf), '-'))[1:]:
        ancho = float(re.search(r'width="([\d.]+)"', hoja)[1])
        pal = [(*map(float, m[:4]), unicodedata.normalize('NFC', html.unescape(m[4]))) for m in re.findall(
            r'<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">(.*?)</word>', hoja, re.S)]
        paginas.append((ancho, pal))
    return paginas


def clase_de(tam, fam, arriba):
    if arriba < 60:
        return 'encabezado'
    if arriba > 938:
        return 'pie'
    if tam <= 9:
        return 'llamada'
    if tam <= 13:
        return 'nota'
    if 'Encode' in fam:
        return 'titulo'
    if 'MediumItalic' in fam:
        return 'articulo'
    return 'texto'


def renglones(pdf):
    """Los renglones del tomo: (página del PDF, página impresa, [(clase, izquierda, palabra)], arriba)."""
    with ThreadPoolExecutor(2) as x:
        a, b = x.submit(letras_de, pdf), x.submit(palabras_de, pdf)
        letras, palabras = a.result(), b.result()
    assert len(letras) == len(palabras)
    for n, ((ancho, tramos), (ancho2, pals)) in enumerate(zip(letras, palabras), 1):
        k = ancho / ancho2
        filas, pie = [], []
        for x0, y0, x1, y1, t in pals:
            cx, cy = (x0 + x1) / 2 * k, (y0 + y1) / 2 * k
            cerca = [r for r in tramos if r[2] - 3 <= cx <= r[3] + 3 and r[0] - 2 <= cy <= r[1] + 2]
            if not cerca:
                cerca = sorted(tramos, key=lambda r: abs((r[0] + r[1]) / 2 - cy) * 5 + max(0, r[2] - cx, cx - r[3]))[:1]
            if not cerca:
                continue
            r = min(cerca, key=lambda r: abs((r[0] + r[1]) / 2 - cy))
            c = clase_de(r[4], r[5], r[0])
            if c == 'pie':
                pie.append(t)
                continue
            if c == 'encabezado':
                continue
            if filas and abs(filas[-1][1] - cy) < 9:
                filas[-1][0].append((c, x0 * k, t, r[4], r[5]))
            else:
                filas.append([[(c, x0 * k, t, r[4], r[5])], cy])
        impresa = next((int(t) for t in pie if re.fullmatch(r'\d{1,4}', t)), None)
        yield n, impresa, filas


def unir(filas):
    """Junta renglones en párrafos: un espacio grande entre renglones separa párrafos, y se sacan los guiones de corte."""
    texto, antes = '', None
    for palabras, y, titulo in filas:
        r = ' '.join(palabras).strip()
        if not r:
            continue
        if antes is None:
            texto = r
        elif titulo != antes[1] or y - antes[0] > 19.5:
            texto += '\n\n' + r
        elif texto.endswith('-') and r[0].islower():
            texto = texto[:-1] + r
        else:
            texto += ' ' + r
        antes = (y, titulo)
    return re.sub(r' +([,.;:)])', r'\1', texto)


def comentarios(tomo):
    grupos = []
    actual = None
    en_ley = False
    notas = {}
    for pdf, impresa, filas in renglones(CARPETA / f'tomo-{tomo}.pdf'):
        if impresa is None:
            continue
        margen = 63 if pdf % 2 else 106
        for fila, y in filas:
            clase, izq, _, tam, fam = fila[0]
            fila = [w for w in fila if not (w[0] == 'llamada' and re.fullmatch(r'\W*\d{1,4}\W*', w[2]))]
            if clase == 'nota':
                notas[pdf] = pegar(notas.get(pdf, ''), ' '.join(w[2] for w in fila))
            if not fila or clase == 'nota':
                continue
            junto = ' '.join(w[2] for w in fila)
            m = TITULO.match(junto) if clase == 'articulo' else None
            if m:
                if actual is None or (actual['paginas'] and actual['articulos']):
                    actual = {'tomo': tomo, 'articulos': [], 'paginas': {}}
                    grupos.append(actual)
                actual['articulos'].append(m[1])
                en_ley = True
                continue
            if tam >= 15 and fila[0][2] != '•' and (clase != 'titulo' or 'SemiBold' in fam):
                # Libro, título, capítulo o sección: lo que sigue introduce a los artículos que vienen.
                if actual and actual['articulos'] and actual['paginas']:
                    actual = {'tomo': tomo, 'articulos': [], 'paginas': {}}
                    grupos.append(actual)
                continue
            if en_ley and clase != 'titulo' and izq > margen + 25:
                continue
            en_ley = False
            if impresa > 400 and re.match(r'índice temático', junto, re.I):
                return autores(grupos, notas)
            if actual is None:
                continue
            actual['paginas'].setdefault((pdf, impresa), []).append(([w[2] for w in fila], y, clase == 'titulo'))
    return autores(grupos, notas)


def pegar(a, b):
    return a[:-1] + b if a.endswith('-') and b[:1].islower() else f'{a} {b}'.strip()


QUIENES = re.compile(r"(?:Los arts\.|El art\.|Comentarios a los arts\.) (\d+)°?(?: (a|y) (\d+))? (?:fueron comenta(?:dos|rios)|fue comentado|elaborados) por (.+?)(?=, quien en la segunda|\. En la segunda|\. Los arts|\.? ?\(\d+\)|\.? ?\(\*\)|\.? ?$)")
# «Actualización a la segunda edición», en las primeras páginas de cada tomo.
ACTUALIZO = {
    '75': 'Gustavo Luis Gaibrois', '700 bis': 'Marisa Herrera', '702': 'Marisa Herrera', '1351': 'María Eugenia Rodríguez Pería',
    **dict.fromkeys(['1196', '1198', '1199', '1201', '1203', '1204 bis', '1209', '1221', '1221 bis', '1222'], 'Esteban Otero'),
    **dict.fromkeys(['1673', '1692', '1693'], 'Sebastián Varni'),
    '1839': 'Javier Cosentino',
    **dict.fromkeys(['1907', '2189', '2210'], 'Federico J. Causse'),
}


def autores(grupos, notas):
    """Quién comentó cada artículo, según las notas de la edición, y el texto de cada página ya armado."""
    de = {}
    for pdf, nota in notas.items():
        for a, union, b, quien in QUIENES.findall(nota):
            for n in range(int(a), int(b or a) + 1):
                de[n] = quien.strip()
    for g in grupos:
        g['autor'] = de.get(int(g['articulos'][0].split()[0])) if g['articulos'] else None
        g['actualizado'] = next((ACTUALIZO[a] for a in g['articulos'] if ACTUALIZO.get(a, g['autor']) != g['autor']), None)
        hojas = [[pdf, impresa, unir(f)] for (pdf, impresa), f in g['paginas'].items()]
        # La palabra cortada entre dos páginas queda entera en la primera.
        for a, b in zip(hojas, hojas[1:]):
            if a[2].endswith('-') and b[2][:1].islower():
                cabeza, _, resto = b[2].partition(' ')
                a[2], b[2] = a[2][:-1] + cabeza, resto
        g['paginas'] = [{'pdf': p, 'pagina': i, 'texto': t} for p, i, t in hojas if t]
    grupos = [g for g in grupos if g['articulos']]
    for g, otro in zip(grupos, grupos[1:]):
        largo = sum(len(p['texto']) for p in g['paginas'])
        g['paginas'][0]['texto'] = re.sub(r'^\(\*\)[^\n]*\n+', '', g['paginas'][0]['texto'])
        # Solo nombra sus antecedentes: lo comenta con el que sigue (arts. 1430 y 1431).
        if largo < 60 and g['paginas'][0]['texto'].startswith('Fuentes'):
            otro['articulos'] = g['articulos'] + otro['articulos']
            g['articulos'] = []
    return [g for g in grupos if g['articulos']]


if __name__ == '__main__':
    with ThreadPoolExecutor(5) as x:
        todos = [g for t in x.map(comentarios, range(1, 6)) for g in t]
    Path(sys.argv[1]).write_text(json.dumps(todos, ensure_ascii=False, separators=(',', ':')))
    print(len(todos), 'comentarios')
