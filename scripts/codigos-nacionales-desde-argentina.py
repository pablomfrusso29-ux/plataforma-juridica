#!/usr/bin/env python3
"""Pasa a artículos los códigos nacionales vigentes publicados en argentina.gob.ar.

Uso:
  python3 scripts/codigos-nacionales-desde-argentina.py lista
  python3 scripts/codigos-nacionales-desde-argentina.py armar carpeta-de-paginas salida DD/MM/AAAA

- Son los de la página «Códigos Nacionales» de InfoLEG. argentina.gob.ar publica
  el mismo «texto actualizado». El Civil y Comercial va aparte, en
  ccyc_articulos (scripts/ccyc-desde-infoleg.py).
- «lista» muestra el archivo y la dirección de cada página. Hay que guardarlas
  con ese nombre; el sitio pide 10 segundos entre una y otra. El Código Aduanero
  está repartido en varias páginas, que van en la subcarpeta «adu».
  El script no descarga nada.
- «armar» escribe normas.json, articulos.json e informe.json. La fecha es el día
  en que se bajaron las páginas.

El texto sale tal como está publicado. La nota que dice qué ley sustituyó,
incorporó o derogó el artículo va en «vigente_segun». La numeración se controla:
lo que no sigue la cuenta queda dentro del artículo anterior y va al informe.
"""

import html
import json
import re
import sys
from pathlib import Path

SITIO = 'https://www.argentina.gob.ar/normativa/nacional/'
RECURSO = 'https://www.argentina.gob.ar/normativa/recurso/16536/%s/htm'

# «series»: los articulados que trae la página, en orden. El del código va con su
# número; los de la ley o el decreto que lo aprueba y los apéndices, con aclaración.
# None: no se carga. «epigrafe»: dónde está el título de cada artículo.
CODIGO = ('', '')
# Los códigos procesales no rigen en los tribunales provinciales: con este ámbito
# la Biblioteca los propone solo en casos de la justicia nacional o federal.
TRIBUNALES = 'Justicia nacional y federal'
CODIGOS = [
    dict(id='ley-nac-11179', archivo='cp', pagina='ley-11179-16546/actualizacion', tipo='Código', sancion='30/09/1921', publicacion='03/11/1921',
         titulo='Código Penal de la Nación — Ley 11.179 (t.o. 1984)', series=[CODIGO], epigrafe=None),
    dict(id='ley-nac-17454', ambito=TRIBUNALES, archivo='cpccn', pagina='ley-17454-16547/actualizacion', tipo='Código', sancion='20/09/1967', publicacion='07/11/1967',
         titulo='Código Procesal Civil y Comercial de la Nación — Ley 17.454', series=[CODIGO], epigrafe='arriba',
         nota='Rige en la justicia nacional y federal; en los tribunales provinciales se aplica el código de cada provincia.'),
    dict(id='ley-nac-27063', ambito=TRIBUNALES, archivo='cppf27063', pagina='ley-27063-239340/actualizacion', tipo='Código', sancion='04/12/2014', publicacion='10/12/2014',
         titulo='Código Procesal Penal Federal — Ley 27.063 (t.o. 2019)', series=[('ley', 'ley que lo aprueba'), CODIGO, None], epigrafe='adentro',
         nota='Entra en vigencia por etapas, según la jurisdicción federal: ver el artículo 3 de la ley que lo aprueba y sus notas. Donde todavía no '
              'rige se aplica la Ley 23.984. El anexo de implementación se lee en la página oficial.'),
    dict(id='ley-nac-23984', ambito=TRIBUNALES, archivo='cpp', pagina='ley-23984-383/actualizacion', tipo='Código', sancion='21/08/1991', publicacion='09/09/1991',
         titulo='Código Procesal Penal de la Nación — Ley 23.984', series=[('ley', 'ley que lo aprueba'), CODIGO], epigrafe='arriba',
         nota='La Ley 27.063 lo derogó, pero se sigue aplicando donde el Código Procesal Penal Federal todavía no entró en vigencia '
              '(arts. 2 y 5 de esa ley).'),
    dict(id='ley-nac-22415', archivo='aduanero', pagina='ley-22415-16536/actualizacion', tipo='Código', sancion='05/02/1981', publicacion='23/03/1981',
         titulo='Código Aduanero — Ley 22.415', series=[CODIGO], epigrafe=None),
    dict(id='ley-nac-17285', archivo='aeronautico', pagina='ley-17285-24963/actualizacion', tipo='Código', sancion='17/05/1967', publicacion='23/05/1967',
         titulo='Código Aeronáutico — Ley 17.285', series=[CODIGO], epigrafe=None),
    dict(id='ley-nac-1919', archivo='mineria', pagina='decreto-456-1997-43797/actualizacion', tipo='Código', sancion=None, publicacion='30/05/1997',
         titulo='Código de Minería — Ley 1.919 (t.o. Decreto 456/97)', series=[('ley', 'ley que lo aprueba'), CODIGO, ('x1', 'Apéndice')], epigrafe=None),
    dict(id='ley-nac-19945', archivo='electoral', pagina='ley-19945-19442/actualizacion', tipo='Código', sancion='14/11/1972', publicacion='19/12/1972',
         titulo='Código Electoral Nacional — Ley 19.945 (t.o. Decreto 2135/83)', series=[('dto', 'decreto que lo ordena'), CODIGO], epigrafe='adentro'),
    dict(id='dto-nac-41-99', archivo='etica', pagina='decreto-41-1999-55841/texto', tipo='Decreto', sancion='27/01/1999', publicacion='03/02/1999',
         titulo='Código de Ética de la Función Pública — Decreto 41/1999', series=[('dto', 'decreto que lo aprueba'), CODIGO], epigrafe='adentro',
         nota='Es el texto original: la fuente no publica uno actualizado. Ver además la Ley 25.188 de Ética en el Ejercicio de la Función Pública.'),
    dict(id='ley-nac-18284', archivo='alimentario', pagina='ley-18284-21841/texto', tipo='Ley', sancion='18/07/1969', publicacion='28/07/1969',
         titulo='Código Alimentario Argentino — Ley 18.284', series=[CODIGO], epigrafe=None,
         nota='Es la ley que declara vigente el Código, en su texto original. Los capítulos técnicos del Código los publica la ANMAT y no están cargados.'),
]

SUFIJOS = (r'bis|ter|qu[aá]ter|quinqui?es?|quinter|quinto|sexies|sept?ies|octies|nonies|decies|undecies|duodecies|terdecies|quaterdecies|quindecies|'
           r'sexdecies|septendecies|octodecies|novodecies|vicies|unvicies|duovicies|\(\d\)(?=\s*[.—–-])')
ARTICULO = re.compile(rf'^["“]?\s*(?:ART[IÍ]CULO|Art[ií]culo|ART|Art)\.?\s*(\d+)\s*[°ºª]?\s*:?\s*(?:({SUFIJOS})(?!\w))?(?!\d)\s*[°º]?\s*[.:]*\s*[-–—]*\s*[.:]?\s*(.*)$', re.I)
# Solo las arma filas_aduanero().
SECCION_ADUANERA = re.compile(r'^SECCION [IVX]+: ')
NIVELES = ['libro', 'parte', 'titulo', 'capitulo', 'seccion', 'apartado']
ENCABEZADO = re.compile(r'^\W*(?:(?:PRIMERA|SEGUNDA) PARTE|(?:DISPOSICIONES|Disposiciones) (?:COMPLEMENTARIAS|TRANSITORIAS|FINALES)$|[A-Z]\) (?-i:[A-ZÁÉÍÓÚÑ. ]+)$|(LIBRO|PARTE|T[IÍ]TULO|CAP[IÍ]TULO|SECCI[OÓ]N)\b)', re.I)
CON_DETALLE = re.compile(r'^((?:LIBRO|PARTE|T[IÍ]TULO|CAP[IÍ]TULO|SECCI[OÓ]N)\s+(?:D[EÉ]CIMO (?:PRIMERO|SEGUNDO|TERCERO|CUARTO|QUINTO)|[IVXLC]+\b|\d+(?=[°ºªa\s.:–-]|$)|\w+\b)(?:\s*(?:BIS|TER)\b)?\s*(?:[°ºª]|a\b)?)\s*[-–—:.]*\s*(.*)$', re.I)
PEGADO_TITULO = re.compile(r'\s+(?=(?:T[IÍ]TULO|CAP[IÍ]TULO|Cap[ií]tulo) (?:[IVX]+|\d+)\b)')
PEGADO_ARTICULO = re.compile(r'(?<=[.:)]) (?=ART[IÍ]CULO \d+[°º]?\s*\.-)')
PORTADA = re.compile(r'^(ANEXO|AP[EÉ]NDICE|C[OÓ]DIGO)\b[^.]{0,80}$')
ROMANO = re.compile(r'^([IVXLC]+)\.?\s*[-–—]?\s+([A-ZÁÉÍÓÚ].{3,110})$')
FIN = re.compile(r'^\W*(antecedentes normativos|fe de erratas)', re.I)
HECHOS = r'(?:sustitu|incorpor|derog|renumer|restitu|restabl|vetad|modific|abrog|suprim|observad)'
NOTA = re.compile(rf'\s*\(\s*(?:Nota Infoleg:?\s*)?(?:Art[ií]culo|Texto seg[uú]n|T[ií]tulo|Cap[ií]tulo|Secci[oó]n|Libro)\b[^()]{{0,60}}?{HECHOS}.*\)\s*\.?$', re.I)
DEROGADO = re.compile(r'^\W*(?:art[ií]culo\s+)?derogad[oa]\b', re.I)


RUBROS = ('mineria', 'aduanero')


def renglones(ruta):
    s = ruta.read_text(encoding='utf-8').replace('\xad', '')
    a = s[s.find('<article'):]
    a = a[: a.find('</article>')]
    if len(a) < 500:
        raise SystemExit(f'{ruta.name}: la página no trae la norma')
    # Lo que sigue al texto son los enlaces a las otras partes.
    a = a.split('<div class="details-container', 1)[0]
    a = re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->', '', a)
    a = re.sub(r'\s+', ' ', a)
    a = re.sub(r'(?i)<br ?/?>|</?(p|div|h\d|li|td|tr|table|ul|ol|blockquote)\b[^>]*>', '\n', a)
    t = html.unescape(re.sub(r'<[^>]+>', '', a))
    filas = [x for r in t.split('\n') if (x := re.sub(r'\s+', ' ', r).strip())]
    # «LIBRO SEGUNDO … TÍTULO I …» o dos artículos en un mismo renglón.
    return [y for x in filas for y in (PEGADO_TITULO.split(x) if len(x) < 250 and (ENCABEZADO.match(x) or x.isupper()) else PEGADO_ARTICULO.split(x))]


def plano(t):
    return t.lower().translate(str.maketrans('áéíóú', 'aeiou'))


def sufijo(t):
    return plano(t or '').strip('()')


def nivel_de(t):
    if SECCION_ADUANERA.match(t):
        return 0
    m = ENCABEZADO.match(t)
    if not m or len(t) > 220 or re.search(r'\bartículos?\b.*\.$', t):
        return None
    if m[1]:
        return NIVELES.index(plano(m[1]))
    return 5 if t[1] == ')' else 2 if re.match('disp', t, re.I) else 1


def es_rubro(t, c):
    """Subtítulos sin «Título» ni «Capítulo»: «II Del dominio de las minas», «Transporte por ferrocarril»."""
    if c['archivo'] == 'mineria':
        return bool(ROMANO.match(t))
    return len(t) < 170 and t[:1].isupper() and not re.search(r'[.;:,)]$', t)


def separar(filas, c, informe):
    """filas: [(renglón, dirección o None)]. Devuelve los artículos."""
    cands = [(i, int(m[1]), sufijo(m[2])) for i, (t, _) in enumerate(filas) if (m := ARTICULO.match(t)) and not re.match(r'^arts', t, re.I)]
    # «Artículo 109: Defensor común» y, abajo, «Art. 109. - La defensa…»: es el epígrafe.
    for x, y in zip(cands[:], cands[1:]):
        if y[0] == x[0] + 1 and y[1] == x[1] and not x[2] and len(filas[x[0]][0]) < 90:
            filas[x[0]] = (ARTICULO.match(filas[x[0]][0])[3], None)
            cands.remove(x)
    filas_vacias = {i for i, (t, _) in enumerate(filas) if not t}
    # El índice del principio («art. 773») no es articulado: se empieza por el
    # primer artículo 1 al que le sigue el 2.
    inicio = next(i for k, (i, n, _) in enumerate(cands) if n == 1 and any(x[1] == 2 for x in cands[k + 1:k + 6]))
    cands = [x for x in cands if x[0] >= inicio]
    donde, arts, serie, ultimo, avisos = {}, [], -1, 0, []
    sueltas = [t for t, _ in filas[max(0, inicio - 12):inicio]]

    def ubicar(encima):
        """Los renglones entre un artículo y el que sigue: encabezados y epígrafe."""
        abierto = None
        epigrafe = None
        for j, t in enumerate(encima):
            nivel = nivel_de(t)
            if nivel is not None:
                m = CON_DETALLE.match(t)
                for k in [k for k in donde if k >= nivel]:
                    del donde[k]
                detalle = m[2].strip(' .') if m else None
                donde[nivel] = f'{m[1].strip()}: {detalle}' if detalle else (m[1] if m else t).strip(' .:-–')
                abierto = nivel if detalle == '' else None
            elif c['archivo'] in RUBROS and (abierto is None or ': ' in donde[abierto]) and es_rubro(t, c):
                donde[5] = t.strip(' .')
                abierto = None
            elif abierto is not None and not (j == len(encima) - 1 and c['epigrafe'] and ': ' in donde[abierto]):
                donde[abierto] += (' ' if ': ' in donde[abierto] else ': ') + t.strip(' .')
                if c['epigrafe']:
                    abierto = None if c['epigrafe'] == 'arriba' else abierto
            else:
                epigrafe = t.strip(' .')
        return epigrafe

    posiciones = {x[0]: x for x in cands}
    for i in range(inicio, len(filas)):
        t, url = filas[i]
        if i in filas_vacias:
            continue
        if FIN.match(t):
            break
        toma = False
        if i in posiciones:
            _, n, suf = posiciones[i]
            despues = [x for x in cands if x[0] > i]
            if n == 1 and not suf and serie + 1 < len(c['series']) and (serie < 0 or ultimo > 1) and any(x[1] == 2 for x in despues[:4]):
                serie, toma = serie + 1, True
                if serie:
                    donde.clear()
            elif n == ultimo + 1 or (suf and n == ultimo):
                toma = True
            elif n > ultimo + 1 and n - ultimo <= 40 and not any(x[1] == ultimo + 1 for x in despues):
                avisos.append(f'salta del art. {ultimo} al {n}')
                toma = True
            else:
                avisos.append(f'«{t[:40]}» quedó dentro del art. {ultimo}')
        if not toma:
            sueltas.append(t)
            continue
        ultimo = n
        # Qué renglones de los que quedaron sueltos son encabezado del que empieza.
        corte = len(sueltas)
        primero = next((k for k, x in enumerate(sueltas) if nivel_de(x) is not None and all(len(y) < 220 or y.startswith('(') for y in sueltas[k:])
                        and not any(re.match(r'^(\d+|[a-z])[.)º°]', y) for y in sueltas[k:])), None)
        if len(arts) and arts[-1]['serie'] != c['series'][serie]:
            # Empieza otro articulado: la portada del anexo no es del artículo anterior.
            portada = next((k for k, x in enumerate(sueltas) if PORTADA.match(x)), None)
            primero = min((k for k in (primero, portada) if k is not None), default=None)
        if primero is not None:
            corte = primero
            if primero and sueltas[primero - 1].isupper() and c['epigrafe'] is None:
                # Un título al que la página le comió el número («DELITOS CONTRA LOS PODERES PUBLICOS…»).
                corte -= 1
                for k in [k for k in donde if k >= 2]:
                    del donde[k]
                donde[2] = sueltas[corte]
        elif sueltas and arts:
            u = sueltas[-1]
            if c['archivo'] in RUBROS and es_rubro(u, c):
                corte -= 1
            elif c['epigrafe'] == 'arriba' and u.isupper():
                corte -= 1
            elif c['epigrafe'] == 'arriba' and len(u) < 170 and u.lstrip('\'"‘“')[:1].isupper() and not re.search(r'[.;:,)]$', u):
                corte -= 1
            elif c['archivo'] == 'electoral' and len(u) < 90 and u[:1].isupper() and not u.startswith('('):
                corte -= 1
        if arts:
            arts[-1]['partes'] += sueltas[:corte]
        encima = sueltas[corte:]
        epigrafe = ubicar([x for x in encima if not x.startswith('(') and not PORTADA.match(x)])
        if c['epigrafe'] != 'arriba' and (c['archivo'] != 'electoral' or not arts or n == 1):
            epigrafe = None
        propio = c['series'][serie] == CODIGO
        sueltas = []
        m = ARTICULO.match(t)
        arts.append({'n': n, 'suf': suf, 'serie': c['series'][serie], 'epigrafe': epigrafe if propio else None, 'url': url,
                     'notas': [x.strip('() .') for x in encima if x.startswith('(')],
                     'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None if propio or c['series'][serie] else None, 'partes': [m[3].strip()] if m[3].strip() else []})
    if arts:
        arts[-1]['partes'] += sueltas
    if serie + 1 != len(c['series']):
        avisos.append(f"se esperaban {len(c['series'])} articulados y hay {serie + 1}")
    informe[c['id']] = avisos
    return [a for a in arts if a['serie'] is not None]


def acentos(articulos):
    """Los títulos en mayúsculas vienen sin acentos: se ponen los de la forma que
    usan los propios códigos («prescripcion» → «prescripción»), si no hay duda."""
    formas = {}
    for a in articulos:
        for p in re.findall(r'[a-záéíóúñ]{4,}', ' '.join(a['partes'])):
            cuenta = formas.setdefault(plano(p), {})
            cuenta[p] = cuenta.get(p, 0) + 1
    return {k: max(v, key=v.get) for k, v in formas.items() if max(v.values()) > 0.9 * sum(v.values()) and max(v, key=v.get) != k}


def titular(t, tildes):
    if sum(x.isupper() for x in t) > 0.6 * sum(x.isalpha() for x in t):
        t = re.sub(r'[a-zñ]+', lambda m: tildes.get(m[0], m[0]), t.lower())
        t = t[:1].upper() + t[1:]
        t = re.sub(r'(?<=\. )[a-zñ]', lambda m: m[0].upper(), t)
    return t


def cerrar(a, c, dia, tildes):
    """Saca la nota de vigencia y el epígrafe del texto."""
    notas, partes = list(a['notas']), []
    for p in a['partes']:
        if m := NOTA.search(p):
            notas.append(re.sub(r'^\(\s*|\s*\)\s*\.?$', '', m[0].strip()))
            p = p[:m.start()].strip()
        if p:
            partes.append(p)
    texto = '\n'.join(partes).strip()
    derogado = bool(DEROGADO.match(texto)) and len(texto) < 400 or (not texto and any(re.search('derogad', x, re.I) for x in notas[len(a['notas']):]))
    if derogado and not texto:
        texto = f"({'. '.join(notas)})"
    epigrafe = a['epigrafe']
    if c['epigrafe'] == 'adentro' and not derogado and not epigrafe:
        m = re.match(r'([A-ZÁÉÍÓÚÑ][^.\n]{2,120}?)\.\s*(?:[-–—]\s*)?(?=[A-ZÁÉÍÓÚÑ1a-z(])(.+)$', texto, re.S)
        if m and not re.match(r'(El|La|Los|Las|Se|En|Si|Todo|Toda|Cuando|Comun\S+|Der[oó]g\S+|Apru\S+|Fac\S+|Son|Dentro|Esta|Este|Para|A) (?=\S+ (?!de\b))', m[1]):
            epigrafe, texto = m[1], m[2].strip()
    return {
        'texto_vigente': texto or None, 'derogado': derogado, 'epigrafe': titular(epigrafe.strip(), tildes) if epigrafe else None,
        'vigente_segun': f'Texto de InfoLEG en argentina.gob.ar, consultado el {dia}.' + ''.join(f' {x.rstrip(".")}.' for x in notas),
    }


def armar(carpeta, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, informe = [], [], {}
    leidos = []
    for c in CODIGOS:
        if c['archivo'] == 'aduanero':
            filas = filas_aduanero(carpeta)
        else:
            filas = [(t, None) for t in renglones(carpeta / f"{c['archivo']}.html")]
        leidos.append(separar(filas, c, informe))
    tildes = acentos([a for arts in leidos for a in arts])
    for i, (c, arts) in enumerate(zip(CODIGOS, leidos)):
        nota = 'Fuente: InfoLEG, en argentina.gob.ar. Cotejar con el Boletín Oficial antes de citar.'
        normas.append({k: c[k] for k in ('id', 'tipo', 'titulo', 'sancion', 'publicacion')} | {
            'ambito': c.get('ambito', 'Nacional'), 'nota': f"{c['nota']} {nota}" if 'nota' in c else nota, 'url': SITIO + c['pagina'], 'orden': 40 + i})
        # Primero el código; después la ley que lo aprueba y los apéndices.
        arts.sort(key=lambda a: a['serie'] != CODIGO)
        for k, a in enumerate(arts, 1):
            prefijo, aclaracion = a['serie']
            clave = (f'{prefijo}-' if prefijo else '') + f"{a['n']:03d}" + (f"-{a['suf']}" if a['suf'] else '')
            numero = f"{a['n']} ({a['suf']})" if a['suf'].isdigit() else f"{a['n']} {a['suf']}".strip() + (f' ({aclaracion})' if aclaracion else '')
            articulos.append({'id': f"{c['id']}-{clave}", 'norma_id': c['id'], 'orden': k, 'numero': numero, 'ubicacion': a['ubicacion'],
                              'url': a['url']} | cerrar(a, c, dia, tildes))
    if len({a['id'] for a in articulos}) != len(articulos):
        vistos = set()
        raise SystemExit(f"artículos repetidos: {[a['id'] for a in articulos if a['id'] in vistos or vistos.add(a['id'])]}")
    for nombre, datos in [('normas', normas), ('articulos', articulos), ('informe', informe)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    for n in normas:
        suyos = [a for a in articulos if a['norma_id'] == n['id']]
        print(f"{n['id']}: {len(suyos)} artículos, {sum(a['derogado'] for a in suyos)} derogados, "
              f"{sum(not a['texto_vigente'] for a in suyos)} sin texto, {len(informe[n['id']])} avisos")


def filas_aduanero(carpeta):
    """Las páginas del Código Aduanero, una tras otra. La sección sale del índice y
    es el nivel más alto: contiene a los títulos."""
    secciones = {}
    for t in renglones(carpeta / 'aduanero.html'):
        if m := re.match(r'^SECCI[OÓ]N\s+([IVX]+)\s*[-–]\s*(\D+)$', t):
            secciones.setdefault(m[1], f'SECCION {m[1]}: {m[2].strip()}')
    secciones = list(secciones.values())
    filas = []
    for parte in partes_aduanero(carpeta):
        if 'antecedentes' in parte:
            continue
        pagina = renglones(carpeta / 'adu' / f'{parte}.html')
        # Antes de «Texto del anexo actualizado» va la ficha de la norma, que se repite.
        desde = next(i for i, t in enumerate(pagina) if t.startswith('Texto del anexo')) + 1
        if m := re.search(r'_S(\d+)', parte):
            filas.append((secciones[int(m[1]) - 1], RECURSO % parte))
        nombre = filas[-1][0].partition(': ')[2] if m else ''
        filas += [(t, RECURSO % parte) for t in pagina[desde:] if t != nombre and not re.match(r'^SECCI[OÓ]N\b', t)]
    return filas


def partes_aduanero(carpeta):
    pagina = (carpeta / 'aduanero.html').read_text(encoding='utf-8')
    return list(dict.fromkeys(re.findall(r'/normativa/recurso/16536/([^/"]+)/htm', pagina)))


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for c in CODIGOS:
            print(f"{c['archivo']}.html", SITIO + c['pagina'])
        if len(sys.argv) > 2:
            for parte in partes_aduanero(Path(sys.argv[2])):
                print(f'adu/{parte}.html', RECURSO % parte)
    else:
        armar(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
