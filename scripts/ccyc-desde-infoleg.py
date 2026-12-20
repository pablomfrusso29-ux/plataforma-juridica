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

# Solo en mayúsculas: «libro», «título» o «capítulo» en minúscula son texto.
ENCABEZADOS = [
    ('libro', re.compile(r'^(LIBRO\s+[A-ZÁÉÍÓÚ]+)\b\s*[-–.:]?\s*(.*)$')),
    ('titulo', re.compile(r'^(T[IÍ]TULO\s+(?:PRELIMINAR|[IVXLC]+))\b\s*[-–.:]?\s*(.*)$')),
    ('capitulo', re.compile(r'^(CAP[IÍ]TULO\s+\d+|CAP[IÍ]TULO\s+[IVXLC]+)\b\s*[-–.:]?\s*(.*)$')),
    ('seccion', re.compile(r'^(SECCI[OÓ]N\s+\d+[ªº°]?)\s*[-–.:]?\s*(.*)$')),
    ('paragrafo', re.compile(r'^(Par[aá]grafo\s+\d+[ªº°]?)\s*[-–.:]?\s*(.*)$')),
]
# El Código es el anexo I; antes están los artículos de la ley y después el
# anexo II (reformas a otras leyes), que también tienen «ARTICULO 1°».
INICIO_ANEXO_I = re.compile(r'^ANEXO I$')
FIN_ANEXO_I = re.compile(r'^ANEXO II$')
# La página corta las líneas a unos 70 caracteres; una línea más corta que
# termina en puntuación cierra el párrafo.
ANCHO_CORTE = 60
EMPIEZA_PARRAFO = re.compile(r'^(\(|[a-zñ]{1,2}\)\s|\d{1,2}\)\s|[IVX]+\)\s)')
NIVELES = [n for n, _ in ENCABEZADOS]
ARTICULO = re.compile(r'^ART[IÍ]CULO\s+(\d{1,4})\s*[°º]?\s*(bis|ter|quater)?\s*[.:\-–—]*\s*(.*)$')


def lineas(texto_html: str):
    t = re.sub(r'(?is)<(script|style).*?</\1>', ' ', texto_html)
    t = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</h\d>|</tr>', '\n', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = html.unescape(t).replace('\xa0', ' ')
    for linea in t.split('\n'):
        linea = re.sub(r'\s+', ' ', linea).strip()
        if linea:
            yield linea


def unir_parrafos(renglones):
    parrafos = []
    for r in renglones:
        if parrafos:
            previo = parrafos[-1]
            cierra = re.search(r'[.:;]["”»)]?$', previo) and len(previo.split('\n')[-1]) < ANCHO_CORTE
            if not cierra and not EMPIEZA_PARRAFO.match(r) and not (previo.startswith('(') and previo.endswith(')')):
                parrafos[-1] = previo + ' ' + r
                continue
        parrafos.append(r)
    return '\n'.join(parrafos)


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

    dentro = False
    for linea in lineas(texto):
        if not dentro:
            dentro = bool(INICIO_ANEXO_I.match(linea))
            continue
        if FIN_ANEXO_I.match(linea):
            break
        m = ARTICULO.match(linea)
        if m:
            numero = int(m.group(1))
            sufijo = m.group(2)
            resto = m.group(3).strip()
            if sufijo:
                # «ARTICULO 700 bis»: la tabla tiene un artículo por número, así
                # que el bis va como párrafo aparte al final del artículo base.
                base = articulos.get(numero)
                actual = None
                if base is not None:
                    base['bis'].append([f'Artículo {numero} {sufijo}: {resto}'])
                    actual = {'texto': base['bis'][-1]}
                pendiente = None
                continue
            actual = {'articulo': numero, 'texto': [resto] if resto else [], 'bis': [], **ubic}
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

    print('-- Texto actualizado de la Ley 26.994 (anexo I) en InfoLEG, generado con scripts/ccyc-desde-infoleg.py.')
    print('begin;')
    for n in sorted(articulos):
        a = articulos[n]
        # «Epígrafe. Texto…»: el epígrafe termina en el primer punto y a veces
        # sigue en el renglón siguiente, por eso se corta después de unir.
        completo = unir_parrafos(a['texto']).strip()
        ep = re.match(r'^([^.:\n(]{2,160})[.:]\s*(.*)$', completo, re.S)
        epigrafe, cuerpo = (ep.group(1).strip(), ep.group(2).strip()) if ep else (None, completo)
        a['epigrafe'] = epigrafe
        for bis in a['bis']:
            cuerpo += '\n\n' + unir_parrafos(bis).strip()
        seccion = a['seccion']
        if a['paragrafo']:
            seccion = f"{seccion} · {a['paragrafo']}" if seccion else a['paragrafo']
        if not cuerpo:
            continue
        print(
            'insert into public.ccyc_articulos (articulo, libro, titulo, capitulo, seccion, epigrafe, texto, fuente_url) values ('
            f"{n}, {sql(a['libro'])}, {sql(a['titulo'])}, {sql(a['capitulo'])}, {sql(seccion)}, "
            f"{sql(a['epigrafe'])}, {sql(cuerpo)}, {sql(FUENTE)}) "
            'on conflict (articulo) do update set libro = excluded.libro, titulo = excluded.titulo, '
            'capitulo = excluded.capitulo, seccion = excluded.seccion, epigrafe = excluded.epigrafe, '
            'texto = excluded.texto, fuente_url = excluded.fuente_url;'
        )
    print('commit;')


if __name__ == '__main__':
    main(sys.argv[1])
