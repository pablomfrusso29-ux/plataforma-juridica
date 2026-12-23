#!/usr/bin/env python3
"""Arma los artículos de las Leyes provinciales 141 y 133 desde el PDF oficial.

Uso:
  pip install pymupdf
  python3 scripts/leyes-tdf-desde-pdf.py "Ley 141-133-110-162.pdf"

El PDF es la edición digital de la Legislatura de Tierra del Fuego:
  https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/Ley%20141-133-110-162.pdf
El script no descarga nada: lee el archivo y escribe
  supabase/datos/ley_141_articulos.json, supabase/datos/ley_133_articulos.json
  y supabase/datos/leyes_141_133.sql (la carga para la Biblioteca).

El texto sale tal como está impreso. Se guía por la tipografía: negrita para
títulos y «Artículo N», negrita cursiva para los epígrafes de la Ley 133. Si
falta un artículo o hay uno repetido, termina con error y no escribe nada.
"""

import json
import re
import sys
from pathlib import Path

import pymupdf

URL = 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/Ley%20141-133-110-162.pdf'
VIGENTE_SEGUN = 'Edición digital de la Legislatura de Tierra del Fuego (diciembre de 2022)'
# Tabla oficial de modificaciones, leyes 1 a 1635, actualizada el 27/10/2026.
TABLA = 'https://www.legistdf.gob.ar/lp/leyes/Separata%20Provincial.pdf'
DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'

LEYES = [
    {
        'numero': 141,
        'paginas': (5, 22),
        'ultimo': 166,
        'orden': 16,
        'titulo': 'Ley provincial N.º 141 — Procedimiento Administrativo',
        'sancion': '29/04/1994',
        'promulgacion': '10/05/1994 (D.P. N.º 1104)',
        'publicacion': '16/05/1994',
        'nota': 'La tabla de la Legislatura registra una sola ley modificatoria, la 1312 (arts. 21, 55 y 97), ya incorporada.',
        'modificaciones': [
            (21, 'Ley provincial 1312', '22', 'Sustituye el artículo (art. 22)', '2020-06-02'),
            (55, 'Ley provincial 1312', '20', 'Incorpora el inciso g) (art. 20)', '2020-06-02'),
            (97, 'Ley provincial 1312', '21', 'Incorpora el segundo párrafo (art. 21)', '2020-06-02'),
        ],
    },
    {
        'numero': 133,
        'paginas': (27, 37),
        'ultimo': 88,
        'orden': 17,
        'titulo': 'Ley provincial N.º 133 — Código Contencioso Administrativo',
        'sancion': '25/03/1994',
        'promulgacion': '13/04/1994 (D.P. N.º 851)',
        'publicacion': '18/04/1994',
        'nota': 'La Ley 460 suprimió el segundo párrafo del art. 59 y la Ley 636 lo repuso: el texto lo incluye.',
        'modificaciones': [
            (59, 'Ley provincial 460', '40', 'Suprime el segundo párrafo (art. 40)', '2000-01-05'),
            (59, 'Ley provincial 636', '1', 'Repone el segundo párrafo, al derogar el art. 40 de la Ley 460', '2004-09-03'),
        ],
    },
]

ARTICULO = re.compile(r'^(\*?)\s*Artículo\s+(\d+)\s*[°º]?\s*(?:\.-|\.|-)\s*(.*)$')
INCISO = re.compile(r'^\*?([a-zñ]{1,2}|\d{1,2})[).]\s')
TITULO = re.compile(r'^T[ÍI]TULO\s+[IVXLC]+$', re.I)
CAPITULO = re.compile(r'^CAP[ÍI]TULO\s+[IVXLC]+$', re.I)


def renglones(documento, desde, hasta):
    """Renglones en orden de lectura: página, columna izquierda, columna derecha."""
    for n in range(desde, hasta + 1):
        pagina = documento[n - 1]
        mitad = pagina.rect.width / 2
        columnas = ({}, {})
        for bloque in pagina.get_text('dict')['blocks']:
            for linea in bloque.get('lines', []):
                for s in linea['spans']:
                    if not s['text'].strip():
                        continue
                    if s['bbox'][1] > 560 or s['size'] > 12:  # número de página y portada
                        continue
                    x, y = s['bbox'][0], s['origin'][1]
                    col = columnas[0 if x < mitad - 2 else 1]
                    clave = next((k for k in col if abs(k - y) < 2.5), y)
                    col.setdefault(clave, []).append((x, s))
        for i, col in enumerate(columnas):
            if not col:
                continue
            base = min(x for tramos in col.values() for x, _ in tramos)
            margen = max(s['bbox'][2] for tramos in col.values() for _, s in tramos)
            previo = None
            for y in sorted(col):
                tramos = sorted(col[y], key=lambda t: t[0])
                texto = re.sub(r'\s+', ' ', ' '.join(s['text'] for _, s in tramos)).strip()
                texto = re.sub(r'\s+([,;:.)])', r'\1', texto)
                fuente = tramos[0][1]['font']
                yield {
                    'pagina': n,
                    'texto': texto,
                    'sangria': tramos[0][0] - base,
                    'corto': tramos[-1][1]['bbox'][2] < margen - 8,
                    'aire': previo is not None and y - previo > tramos[0][1]['size'] * 1.5,
                    'negrita': 'Bold' in fuente,
                    'cursiva': 'Italic' in fuente,
                }
                previo = y


NOTA_INICIO = re.compile(r'^\((Sustituid|Incorporad|Derogad|Modificad|(Primer|Segundo|Tercer|Último) párrafo|Inciso)', re.I)


def unir(parrafos, r, previo):
    """Suma un renglón al último párrafo o abre uno nuevo.

    Abre párrafo un inciso, una nota de la edición o, si el anterior terminó en
    punto, el renglón que sigue a uno corto o que tiene sangría.
    """
    t = r['texto']
    cierra = bool(re.search(r'[.:;]$', previo['texto'])) if previo else False
    nuevo = (
        not parrafos
        or INCISO.match(t)
        or NOTA_INICIO.match(t)
        or t.startswith('*')
        or r['aire']
        or (cierra and (previo['corto'] or r['sangria'] > previo['sangria'] + 10))
    )
    if nuevo:
        # El asterisco de la edición marca un texto modificado: queda la nota.
        parrafos.append(t.lstrip('* '))
    elif parrafos[-1].endswith('-') and not parrafos[-1].endswith(' -'):
        parrafos[-1] += t
    else:
        parrafos[-1] += ' ' + t


def leer_ley(documento, ley):
    articulos = []
    titulo = capitulo = None
    rotulo = None  # 'titulo' o 'capitulo': los renglones que siguen son su nombre
    epigrafe = []
    actual = previo = None
    for r in renglones(documento, *ley['paginas']):
        t = r['texto']
        m = ARTICULO.match(t) if r['negrita'] or actual is None else None
        if m:
            actual = {
                'articulo': int(m.group(2)),
                'pagina': r['pagina'],
                'epigrafe': ' '.join(epigrafe).rstrip('.') or None,
                'ubicacion': ' · '.join(x for x in (titulo, capitulo) if x),
                'parrafos': [m.group(3)] if m.group(3) else [],
            }
            articulos.append(actual)
            rotulo, epigrafe, previo = None, [], r
            continue
        if r['negrita'] and TITULO.match(t):
            titulo, capitulo, rotulo, actual, epigrafe = t.upper(), None, 'titulo', None, []
            continue
        if r['negrita'] and CAPITULO.match(t):
            capitulo, rotulo, actual, epigrafe = 'Capítulo ' + t.split()[-1].upper(), 'capitulo', None, []
            continue
        if r['cursiva']:
            epigrafe.append(t)
            rotulo = None
            continue
        if r['negrita'] and not t.startswith('(') and not (actual and 'Ley' in t and actual['parrafos'][-1].count('(') > actual['parrafos'][-1].count(')')) and not re.match(r'^P\. \d', t):
            # Nombre del título o capítulo; los subtítulos sueltos no se usan.
            if rotulo == 'titulo':
                titulo += (' ' if ':' in titulo else ': ') + t
            elif rotulo == 'capitulo':
                capitulo += (' ' if ':' in capitulo else ': ') + t
            else:
                print(f"  p. {r['pagina']}: subtítulo «{t}»", file=sys.stderr)
                actual = actual if actual and actual['parrafos'] == [] else None
            continue
        if actual is None:
            sys.exit(f"Ley {ley['numero']}, p. {r['pagina']}: renglón sin artículo: {t}")
        unir(actual['parrafos'], r, previo)
        previo = r

    numeros = [a['articulo'] for a in articulos]
    if sorted(numeros) != list(range(1, ley['ultimo'] + 1)):
        faltan = set(range(1, ley['ultimo'] + 1)) - set(numeros)
        repetidos = {n for n in numeros if numeros.count(n) > 1}
        sys.exit(f"Ley {ley['numero']}: faltan {sorted(faltan)}, repetidos {sorted(repetidos)}")
    articulos.sort(key=lambda a: a['articulo'])
    for a in articulos:
        a['texto'] = '\n'.join(a.pop('parrafos')).strip()
    return articulos


def lit(v):
    return 'null' if v is None else "'" + str(v).replace("'", "''") + "'"


def sql_de(ley, articulos):
    """Carga repetible: si la ley ya está, actualiza el texto y no duplica nada."""
    norma = f"ley-tdf-{ley['numero']}"
    def ident(n):
        return f'{norma}-{n:03d}'
    nota = (
        f"Texto de la edición digital de la Legislatura (diciembre de 2022). {ley['nota']} "
        'Cotejado con la tabla oficial de leyes provinciales, actualizada al 27/10/2026 (leyes 1 a 1635).'
    )
    yield (
        'insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, promulgacion, publicacion, nota, url, orden) values\n  ('
        + ', '.join(
            [lit(x) for x in (norma, 'Ley', ley['titulo'], 'Tierra del Fuego', ley['sancion'], ley['promulgacion'], ley['publicacion'], nota)]
            + [lit(f"{URL}#page={ley['paginas'][0]}"), str(ley['orden'])]
        )
        + ')\non conflict (id) do update set titulo = excluded.titulo, sancion = excluded.sancion, promulgacion = excluded.promulgacion,\n'
        '  publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url;\n'
    )
    yield 'insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, ubicacion, texto_vigente, vigente_segun, url) values'
    filas = [
        '  ('
        + ', '.join(
            [lit(ident(a['articulo'])), lit(norma), str(a['articulo'])]
            + [lit(x) for x in (a['articulo'], a['epigrafe'], a['ubicacion'], a['texto'], VIGENTE_SEGUN, f"{URL}#page={a['pagina']}")]
        )
        + ')'
        for a in articulos
    ]
    yield ',\n'.join(filas)
    yield (
        'on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe,\n'
        '  ubicacion = excluded.ubicacion, texto_vigente = excluded.texto_vigente, vigente_segun = excluded.vigente_segun, url = excluded.url;\n'
    )
    yield f"delete from public.biblioteca_modificaciones where articulo_id like '{norma}-%';"
    yield 'insert into public.biblioteca_modificaciones (articulo_id, norma_modificatoria, articulo_mod, tipo, fecha, fecha_texto) values'
    yield ',\n'.join(
        '  (' + ', '.join(lit(x) for x in (ident(n), mod, art, tipo, fecha, 'B.O.P. ' + '/'.join(reversed(fecha.split('-'))))) + ')'
        for n, mod, art, tipo, fecha in ley['modificaciones']
    ) + ';\n'


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    pdf = pymupdf.open(sys.argv[1])
    salida = [
        '-- Generado por scripts/leyes-tdf-desde-pdf.py: no editar a mano.',
        '-- Leyes provinciales 141 y 133, texto de la edición digital de la Legislatura:',
        f'-- {URL}',
        f'-- Vigencia controlada con {TABLA}',
        '-- Necesita la migración 20270104000000_guias_y_enlace_por_articulo.sql.\n',
        'begin;\n',
    ]
    for ley in LEYES:
        arts = leer_ley(pdf, ley)
        ruta = DATOS / f"ley_{ley['numero']}_articulos.json"
        ruta.write_text(json.dumps(arts, ensure_ascii=False, indent=1) + '\n')
        salida += sql_de(ley, arts)
        print(f"Ley {ley['numero']}: {len(arts)} artículos", file=sys.stderr)
    salida.append('commit;')
    (DATOS / 'leyes_141_133.sql').write_text('\n'.join(salida) + '\n')
