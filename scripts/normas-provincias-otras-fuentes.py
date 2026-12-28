#!/usr/bin/env python3
"""Pasa a artículos cuatro normas provinciales que no están completas en SAIJ.

Uso:
  python3 scripts/normas-provincias-otras-fuentes.py carpeta salida AAAA-MM-DD

La fecha es la del día en que se bajaron. El script no descarga nada; la carpeta
tiene los archivos de los sitios oficiales con estos nombres:

- mza-4362.pdf   Código Fiscal de Mendoza 2026, Administración Tributaria Mendoza
- mza-560.pdf    Decreto-Ley 560/73, Poder Judicial de Mendoza
- cba-10155.pdf  Ley 10.155 tal como se sancionó, Poder Judicial de Córdoba
- cba-10620.html, cba-10652.html, cba-10835.html  sus reformas, en argentina.gob.ar
- caba-1510.html DNU 1510/97, Juristeca (Consejo de la Magistratura de la CABA)

En «salida» escribe normas.json y articulos.json, con el mismo formato que
normas-provincias-desde-argentina.py. El texto sale tal como está publicado: se
juntan los renglones cortados y se sacan encabezados y pies de página.

De la Ley 10.155 no hay un texto actualizado que se pueda bajar: a los artículos
reformados se les pone el texto que ordena cada ley, con una nota que lo dice.
"""

import html
import json
import re
import subprocess
import sys
from pathlib import Path

NORMAS = [
    {'id': 'ley-mza-4362', 'tipo': 'Ley', 'titulo': 'Ley N.º 4362 de Mendoza — Código Fiscal de Mendoza (edición 2026)', 'ambito': 'Mendoza',
     'sancion': None, 'publicacion': None, 'orden': 4324,
     'fuente': 'Administración Tributaria Mendoza, Código Fiscal 2026 (incluye la reforma de la Ley 9680, B.O. 16/12/2025)',
     'url': 'https://atm.mendoza.gov.ar/wp-content/uploads/2026/03/CODIGO-FISCAL-2026-TO-14-1.pdf'},
    {'id': 'ley-mza-560', 'tipo': 'Decreto-Ley', 'titulo': 'Decreto-Ley N.º 560/73 de Mendoza — Estatuto del Empleado Público', 'ambito': 'Mendoza',
     'sancion': '14/05/1973', 'publicacion': None, 'orden': 4325,
     'fuente': 'Poder Judicial de Mendoza (incluye la reforma de la Ley 9665, B.O. 06/10/2025)',
     'url': 'https://jusmendoza.gob.ar/wp-content/uploads/2026/04/Decreto-560-Estatuto-del-Empleado-Publico.pdf'},
    {'id': 'ley-cba-10155', 'tipo': 'Ley', 'titulo': 'Ley N.º 10155 de Córdoba — Régimen de Compras y Contrataciones de la Administración Pública Provincial', 'ambito': 'Córdoba',
     'sancion': '26/06/2013', 'publicacion': '10/07/2013', 'orden': 4326,
     'fuente': 'Poder Judicial de Córdoba (texto sancionado), con las reformas de las leyes 10620, 10652 y 10835 incorporadas por la plataforma; no es un texto ordenado oficial',
     'url': 'https://www.justiciacordoba.gob.ar/transparencia/pdf/presupuestos/Regimen%20de%20Compras%20y%20Contrataciones%20de%20la%20Administracion%20Publica%20Provincial.pdf'},
    {'id': 'ley-caba-1510-97', 'tipo': 'Decreto', 'titulo': 'Decreto de Necesidad y Urgencia N.º 1510/97 de la Ciudad de Buenos Aires — Ley de Procedimientos Administrativos', 'ambito': 'Ciudad de Buenos Aires',
     'sancion': '22/10/1997', 'publicacion': '27/10/1997', 'orden': 4327,
     'fuente': 'Juristeca, Consejo de la Magistratura de la CABA (consolidado al 29/02/2024, con la reforma de la Ley 7010, B.O. 10/12/2026)',
     'url': 'https://juristeca.jusbaires.gob.ar/compilacion-normativa-juristeca/decreto-1510/'},
]

VINETA = re.compile(r'^(\(?[a-zñ]{1,2}\)|[a-zñ]\.\s|\d{1,2}\)|\d{1,2}\.([a-z]\.)?\s|[IVX]+[.)]\s|[-•]\s|\(\d+\) ?(Modific|Sustitu|Incorpor|Derog|Texto)|\(?Texto\b|\((Art\.|inciso))')


def limpio(t):
    return re.sub(r'\s+', ' ', t.replace('\xa0', ' ')).strip()


def paginas(archivo):
    return subprocess.run(['pdftotext', '-layout', str(archivo), '-'], capture_output=True, text=True, check=True).stdout


def juntar(lineas):
    """Párrafos de un artículo. Un renglón nuevo es párrafo aparte si empieza con
    un inciso o si el anterior terminó la oración y este tiene sangría, o en el
    anterior quedaba lugar para otra palabra."""
    ancho = max((len(l.rstrip()) for l in lineas), default=0)
    partes, antes, hueco = [], None, False
    for linea in lineas:
        t = limpio(linea)
        if not t:
            hueco = True
            continue
        sangria = len(linea) - len(linea.lstrip())
        if antes is None or VINETA.match(t):
            partes.append(t)
        elif not t[0].islower() and re.search(r'[.:;)”"]$', partes[-1]) and (hueco or sangria > antes[0] + 2 or antes[1] + 1 + len(t.split()[0]) < ancho):
            partes.append(t)
        elif re.search(r'\w-$', partes[-1]) and t[0].islower():
            partes[-1] += t
        else:
            partes[-1] += ' ' + t
        antes, hueco = (sangria, len(linea.rstrip())), False
    return '\n'.join(partes)


def articulo(numero, epigrafe, ubicacion, texto, derogado=False):
    n, _, sufijo = numero.partition(' ')
    return {'clave': f'{int(n):03d}' + (f'-{sufijo}' if sufijo else ''), 'numero': numero, 'epigrafe': epigrafe or None,
            'ubicacion': ubicacion or None, 'texto': texto, 'derogado': derogado}


def ubicar(donde, nivel, titulo):
    for k in [k for k in donde if k >= nivel]:
        del donde[k]
    donde[nivel] = titulo


def donde_esta(donde):
    return ' · '.join(donde[k] for k in sorted(donde))


def codigo_fiscal(archivo):
    texto = paginas(archivo)
    lineas = [l for l in texto.replace('\f', '\n').split('\n')]
    # El índice repite los títulos; el articulado empieza en el segundo «LIBRO PRIMERO».
    desde = [i for i, l in enumerate(lineas) if limpio(l).startswith('LIBRO PRIMERO')][1]
    titulo = re.compile(r'^\s*(LIBRO|T[ÍI]TULO|Cap[íi]tulo|Secci[óo]n)\s+([IVXL]+\b(?! [a-z])|PRIMERO|SEGUNDO|CONTRIBUCI)')
    niveles = {'LIBRO': 0, 'TÍTULO': 1, 'TITULO': 1, 'Capítulo': 2, 'Sección': 3}
    arts, donde, x, esperado = [], {}, None, 1
    for linea in lineas[desde:]:
        t = limpio(linea)
        if re.match(r'^[–-]\s*\d+\s*[–-]$', t) or re.match(r'^Código Fiscal de la Provincia de Mendoza – \d{4}$', t):
            continue
        m = titulo.match(linea)
        if m and not re.search(r'[a-z,]\.$', t):
            ubicar(donde, niveles[m[1]], re.sub(r'( ?\(\d+\))+$', '', t))
            x = None
            continue
        m = re.match(r'^Artículo (\d+)\s*º\s*((?:\(\d+\)\s*)*)(?:- (.+))?$', t)
        if m and int(m[1]) == esperado:
            x = {'numero': m[1], 'epigrafe': (m[3] or '').rstrip('.'), 'donde': donde_esta(donde), 'lineas': []}
            arts.append(x)
            esperado += 1
            continue
        if x is None:
            if not t:
                continue
            if esperado > 318:
                break
            # Título que sigue en otro renglón.
            donde[max(donde)] += ' ' + t
            continue
        if re.match(r'^(TABLA|CORRELACI|ANEXO)', t, re.I) and esperado > 318:
            break
        x['lineas'].append(linea)
    salida = []
    for x in arts:
        texto = juntar(x['lineas'])
        solo = re.sub(r'^\(\d+\)\s*', '', texto)
        derogado = bool(re.match(r'Derogado por\b[^\n]*$', solo))
        salida.append(articulo(x['numero'], x['epigrafe'], x['donde'], solo if derogado else texto, derogado))
    return salida


def estatuto(archivo):
    texto = paginas(archivo).replace('\f', '\n')
    # El capítulo V está derogado entero: sus artículos solo figuran como texto anterior.
    antes, resto = re.split(r'\n\s+Cap[íi]tulo V\n', texto)
    despues = re.split(r'\n\s+Cap[íi]tulo VI\n', resto)[1]
    arts, donde, x = [], {}, None
    tabla = viejo = titulo = False
    for linea in (antes + '\n@@V@@\n                              Capítulo VI\n' + despues).split('\n'):
        t = limpio(linea)
        if t == '@@V@@':
            for n in range(64, 88):
                arts.append({'numero': str(n), 'donde': 'Capítulo V RÉGIMEN DISCIPLINARIO', 'lineas': ['Derogado por la Ley N.º 9103, art. 2 (B.O. 16/10/2018).']})
            continue
        if re.match(r'^Modificación del\b', t):
            tabla, viejo = True, False
            continue
        inicio = re.match(r'^(?:Art[íi]culo|Art\.)\s*(\d+)\s*[º°]?\s*(bis)?\s*[º°]?\s*[.\s\-–]+(.*)$', t)
        inicio = inicio if inicio and re.match(r'^\s*(Art[íi]culo\s*\d+\s*[º°]?\s*(bis)?\s*[º°]?\s*[.\-–]|Art\.4 bis)', linea) and not viejo else None
        if inicio and arts:
            previo, n = int(arts[-1]['numero'].split()[0]), int(inicio[1])
            inicio = inicio if n == previo + 1 or n == previo and inicio[2] else None
        sangrado = len(linea) - len(linea.lstrip()) >= 16 and len(t) < 75 and not re.search(r'[;)]$', t)
        centrado = sangrado and not t.endswith('.')
        if tabla:
            fin = inicio or centrado and re.match(r'^(Cap[íi]tulo [IVX]+|[a-zñ]{1,2}\)|\d\. ?-)', t) and not re.search(r'\d{2}/\d{2}/\d{4}', t)
            if not fin:
                continue
            tabla = False
        if re.match(r'^\((Texto (original|anterior)|Anteriormente derogado|Texto inc[^:]*:|Ver Ley)', t):
            viejo = True
        if viejo:
            if t.endswith(')') and not re.search(r'\(\w+\)$', t):
                viejo = False
            continue
        if centrado and (m := re.match(r'^Cap[íi]tulo [IVX]+$', t)):
            ubicar(donde, 0, t)
            titulo, x = True, None
            continue
        if sangrado and re.match(r'^([a-zñ]{1,2}\)|\d\. ?-) ?\S', t) and (x is None or not x['lineas'] or not re.search(r'[:;,]\s*$', next(l for l in reversed(x['lineas']) if l.strip()))):
            ubicar(donde, 1 if t[0].isdigit() else 2, t.rstrip('.'))
            titulo, x = False, None
            continue
        if inicio:
            titulo = False
            x = {'numero': inicio[1] + (' bis' if inicio[2] else ''), 'donde': donde_esta(donde), 'lineas': ['       ' + inicio[3]]}
            arts.append(x)
            continue
        if x is None:
            if titulo and t:
                donde[0] += ' ' + t
            continue
        x['lineas'].append(linea)
    salida = []
    for x in arts:
        texto = juntar(x['lineas'])
        derogado = bool(re.match(r'^\(?(Texto |Articulo \d+ )?derogado por', texto, re.I))
        salida.append(articulo(x['numero'], None, x['donde'], texto, derogado))
    return salida


def compras_cordoba(carpeta):
    arts, donde, x = [], {}, None
    for linea in paginas(carpeta / 'cba-10155.pdf').replace('\f', '\n').split('\n'):
        t = limpio(linea)
        if t.startswith('“Universidad Nacional de Córdoba'):
            continue
        if t.startswith('DADA EN LA SALA'):
            break
        if re.match(r'^Capítulo [IVX]+$', t):
            ubicar(donde, 0, t)
            x = None
            continue
        m = re.match(r'^Artículo (\d+)º?\.-\s*(.*)$', t)
        if m and int(m[1]) == len(arts) + 1:
            x = {'numero': m[1], 'donde': donde_esta(donde), 'lineas': [' ' * 14 + m[2]]}
            arts.append(x)
        elif x is None:
            if donde and t:
                donde[0] += ' ' + t
        else:
            x['lineas'].append(linea)
    textos = {x['numero']: juntar(x['lineas']) for x in arts}

    def reforma(ley, desde, hasta):
        """El texto entre comillas que una ley manda poner."""
        cuerpo = lineas_html(carpeta / f'cba-{ley}.html')
        entero = '\n'.join(cuerpo)
        m = re.search(desde + r'.*?["“](.*?)["”]\s*\n?' + hasta, entero, re.S)
        return m[1].strip()

    def nota(ley, art, bo, que='Texto'):
        return f'\n({que} según Ley N.º {ley}, art. {art}, B.O. {bo})'

    def cambiar(numero, desde, hasta, nuevo):
        partes = re.split(f'(?<=\\n){desde}|(?<=\\n){hasta}', textos[numero])
        if len(partes) != 3:
            raise SystemExit(f'art. {numero}: no se encontró el inciso a reemplazar')
        i = textos[numero].index(partes[2]) - len(re.search(hasta, textos[numero])[0])
        textos[numero] = partes[0] + nuevo + '\n' + textos[numero][i:]

    for ley, art, numero, siguiente, bo in [('10835', 100, '1', r'Artículo 101', '12/10/2022'), ('10620', 2, '11', r'Artículo 3º', '05/04/2019'),
                                            ('10620', 3, '13', r'Artículo 4º', '05/04/2019'), ('10620', 4, '14', r'Artículo 5º', '05/04/2019'),
                                            ('10620', 5, '29', r'Artículo 6º', '05/04/2019')]:
        nuevo = re.sub(r'^Artículo \d+\s*°?\.?\s*-\s*', '', reforma(ley, rf'\nArtículo {art}\s*º?\.-', siguiente))
        nuevo = re.sub(r'\nCuadro\s', '\n[El cuadro de índices no figura en la versión digital de la Ley 10.620: verlo en el Boletín Oficial del 05/04/2019.]\n', nuevo)
        textos[numero] = nuevo + nota(ley, art, bo)
    cambiar('10', r'18\)', r'19\)', reforma('10620', r'\nArtículo 1º\.-', r'Artículo 2º') + nota('10620', 1, '05/04/2019', 'Acápite 18')[0:])
    cambiar('18', r'b\)', r'c\)', reforma('10652', r'\nArtículo 1º\.-', r'Artículo 2º') + nota('10652', 1, '03/10/2019', 'Inciso b'))

    salida = []
    for x in arts:
        epigrafe, _, resto = textos[x['numero']].partition('. ')
        for segundo in ['Cancelación mediante entrega de bienes', 'Proponentes no inscriptos']:
            if resto.startswith(segundo + '.'):
                epigrafe, resto = f'{epigrafe}. {segundo}', resto[len(segundo) + 1:]
        if len(epigrafe) > 110:
            raise SystemExit(f"art. {x['numero']} sin epígrafe")
        salida.append(articulo(x['numero'], epigrafe, x['donde'], resto.strip()))
    return salida


def lineas_html(archivo):
    s = archivo.read_text(encoding='utf-8', errors='replace')
    s = re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)
    # Solo los bloques cortan renglón; los enlaces y negritas quedan en la oración.
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'<(br|/?p|/?div|/?h\d|/?li|/?ul|/?ol|/?table|/?tr|/?section)\b[^>]*>', '\n', s)
    return [t for l in html.unescape(re.sub(r'<[^>]+>', '', s)).split('\n') if (t := limpio(l))]


def procedimiento_caba(archivo):
    arts, donde, x = [], {}, None
    niveles = {'TÍTULO': 0, 'CAPÍTULO': 1, 'SECCIÓN': 2}
    titulo = None
    for t in lineas_html(archivo):
        if re.match(r'^Decreto N ?º 1510/97', t) and len(arts) >= 127:
            break
        m = re.match(r'^(T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N) [IVXLÚ]+', t)
        if m and len(t) < 120:
            titulo = niveles[m[1].replace('TITULO', 'TÍTULO')]
            ubicar(donde, titulo, t)
            x = None
            continue
        m = re.match(r'^Art(?:\.|ículo) (\d+)\s*º?\s*\.?\s*[–-]\s*(.*)$', t)
        if m and int(m[1]) == len(arts) + 1:
            x = {'numero': m[1], 'epigrafe': m[2], 'donde': donde_esta(donde), 'partes': []}
            arts.append(x)
        elif x is None:
            if arts or donde:
                donde[titulo] += ' ' + t
        else:
            x['partes'].append(t)
    for x in arts:
        # Sin epígrafe, el texto empieza en el mismo renglón que el número.
        if not x['partes'] or len(x['epigrafe']) > 130 or x['epigrafe'].endswith(':'):
            x['partes'], x['epigrafe'] = [p for p in [x['epigrafe'], *x['partes']] if p], None
    return [articulo(x['numero'], (x['epigrafe'] or '').strip(' .'), x['donde'], '\n'.join(x['partes'])) for x in arts]


def main():
    carpeta, salida, dia = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    fecha = '/'.join(reversed(dia.split('-')))
    leidas = {'ley-mza-4362': codigo_fiscal(carpeta / 'mza-4362.pdf'), 'ley-mza-560': estatuto(carpeta / 'mza-560.pdf'),
              'ley-cba-10155': compras_cordoba(carpeta), 'ley-caba-1510-97': procedimiento_caba(carpeta / 'caba-1510.html')}
    normas, articulos = [], []
    for n in NORMAS:
        arts = leidas[n['id']]
        fuente = n['fuente']
        normas.append({**{k: v for k, v in n.items() if k != 'fuente'}, 'nota': f'Fuente: {fuente}. Cotejar con el Boletín Oficial antes de citar.'})
        for i, a in enumerate(arts, 1):
            if not a['texto']:
                raise SystemExit(f"{n['id']} art. {a['numero']} sin texto")
            articulos.append({'id': f"{n['id']}-{a['clave']}", 'norma_id': n['id'], 'orden': i, 'numero': a['numero'], 'epigrafe': a['epigrafe'], 'ubicacion': a['ubicacion'],
                              'texto_vigente': a['texto'], 'derogado': a['derogado'], 'vigente_segun': f'{fuente}, consultado el {fecha}', 'url': None})
        print(n['id'], len(arts), 'artículos,', sum(a['derogado'] for a in arts), 'derogados')
    if len({a['id'] for a in articulos}) != len(articulos):
        raise SystemExit('artículos repetidos')
    salida.mkdir(parents=True, exist_ok=True)
    for nombre, datos in [('normas', normas), ('articulos', articulos)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')


if __name__ == '__main__':
    main()
