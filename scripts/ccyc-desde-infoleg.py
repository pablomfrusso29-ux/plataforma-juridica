#!/usr/bin/env python3
"""Arma el SQL de carga de ccyc_articulos desde el texto oficial de InfoLEG.

Uso:
  python3 scripts/ccyc-desde-infoleg.py texact.htm > ccyc_articulos.sql

texact.htm es el texto actualizado del anexo I de la Ley 26.994 en InfoLEG, guardada desde
el navegador («Página web, solo HTML»). El script no descarga nada: solo lee
el archivo. Toma cada «ARTICULO N.-», su epígrafe y su texto, y la ubicación
vigente (libro, título, capítulo, sección) según los encabezados anteriores.
"""

import html
import re
import sys

FUENTE = 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm'

ENCABEZADOS = [
    ('libro', re.compile(r'^(LIBRO\s+[A-ZÁÉÍÓÚ]+)\b\s*[-–.:]?\s*(.*)$', re.I)),
    ('titulo', re.compile(r'^(T[IÍ]TULO\s+(?:PRELIMINAR|[IVXLC]+))\b\s*[-–.:]?\s*(.*)$', re.I)),
    ('capitulo', re.compile(r'^(CAP[IÍ]TULO\s+\d+|CAP[IÍ]TULO\s+[IVXLC]+)\b\s*[-–.:]?\s*(.*)$', re.I)),
    ('seccion', re.compile(r'^(SECCI[OÓ]N\s+\d+[ªº°]?)\s*[-–.:]?\s*(.*)$', re.I)),
]
NIVELES = [n for n, _ in ENCABEZADOS]
ARTICULO = re.compile(r'^ART[IÍ]CULO\s+(\d{1,4})\s*[°º]?\s*[.\-–]*\s*(.*)$', re.I)


def lineas(texto_html: str):
    t = re.sub(r'(?is)<(script|style).*?</\1>', ' ', texto_html)
    t = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</h\d>|</tr>', '\n', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = html.unescape(t).replace('\xa0', ' ')
    for linea in t.split('\n'):
        linea = re.sub(r'\s+', ' ', linea).strip()
        if linea:
            yield linea


def sql(s):
    return 'null' if s is None else "'" + s.replace("'", "''") + "'"


def main(ruta):
    with open(ruta, 'rb') as f:
        crudo = f.read()
    try:
        texto = crudo.decode('utf-8')
    except UnicodeDecodeError:
        texto = crudo.decode('latin-1')

    ubic = {n: None for n in NIVELES}
    pendiente = None  # nivel cuyo nombre viene en la línea siguiente
    articulos = {}
    actual = None

    for linea in lineas(texto):
        m = ARTICULO.match(linea)
        if m:
            numero = int(m.group(1))
            resto = m.group(2).strip()
            # «Epígrafe. Texto…»: el epígrafe termina en el primer punto.
            ep = re.match(r'^([^.]{2,120})\.\s*(.*)$', resto)
            epigrafe, cuerpo = (ep.group(1).strip(), ep.group(2).strip()) if ep else (None, resto)
            actual = {'articulo': numero, 'epigrafe': epigrafe, 'texto': [cuerpo] if cuerpo else [], **ubic}
            if 1 <= numero <= 2671:
                articulos[numero] = actual
            pendiente = None
            continue

        nivel = None
        for n, rx in ENCABEZADOS:
            mm = rx.match(linea)
            if mm:
                nivel = n
                nombre = mm.group(1).strip()
                detalle = mm.group(2).strip()
                ubic[n] = f'{nombre}. {detalle}' if detalle else nombre
                for inferior in NIVELES[NIVELES.index(n) + 1:]:
                    ubic[inferior] = None
                pendiente = None if detalle else n
                actual = None
                break
        if nivel:
            continue
        if pendiente and actual is None and len(linea) < 160:
            ubic[pendiente] = f'{ubic[pendiente]}. {linea}'
            pendiente = None
            continue
        if actual is not None:
            actual['texto'].append(linea)

    faltan = [n for n in range(1, 2672) if n not in articulos]
    print(f'-- {len(articulos)} artículos leídos; faltan {len(faltan)}: {faltan[:20]}', file=sys.stderr)

    print('-- Texto oficial de la Ley 26.994 (anexo I) en InfoLEG, generado con scripts/ccyc-desde-infoleg.py.')
    print('begin;')
    for n in sorted(articulos):
        a = articulos[n]
        cuerpo = '\n'.join(a['texto']).strip()
        if not cuerpo:
            continue
        print(
            'insert into public.ccyc_articulos (articulo, libro, titulo, capitulo, seccion, epigrafe, texto, fuente_url) values ('
            f"{n}, {sql(a['libro'])}, {sql(a['titulo'])}, {sql(a['capitulo'])}, {sql(a['seccion'])}, "
            f"{sql(a['epigrafe'])}, {sql(cuerpo)}, {sql(FUENTE)}) "
            'on conflict (articulo) do update set libro = excluded.libro, titulo = excluded.titulo, '
            'capitulo = excluded.capitulo, seccion = excluded.seccion, epigrafe = excluded.epigrafe, '
            'texto = excluded.texto, fuente_url = excluded.fuente_url;'
        )
    print('commit;')


if __name__ == '__main__':
    main(sys.argv[1])
