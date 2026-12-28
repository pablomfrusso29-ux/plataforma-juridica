#!/usr/bin/env python3
"""Pasa a artículos las normas de Tierra del Fuego publicadas en argentina.gob.ar.

Uso:
  python3 scripts/normas-tdf-desde-argentina.py base-saij-normativa-provincial.csv carpeta-de-paginas salida

- El CSV es la «Base SAIJ de Normativa Provincial» (CC BY 4.0):
  https://datos.jus.gob.ar/dataset/base-saij-de-normativa-provincial
- La carpeta tiene una página por norma, guardada como LPV0000636.html (el
  identificador de SAIJ), bajada de argentina.gob.ar/normativa/provincial
  (CC BY 4.0). El script no descarga nada.
- En «salida» escribe catalogo.json, normas.json, articulos.json e informe.json.

El texto sale tal como está publicado: se juntan los espacios repetidos y, en
las páginas con letras dañadas, se reponen las que se pueden reconocer.
La numeración se controla: un «Artículo N» que no sigue al anterior queda como
parte del texto (suele ser el artículo de otra ley que se modifica) y lo que no
se puede ordenar va al informe, no se corrige a mano.
"""

import csv
import html
import json
import re
import sys
from pathlib import Path

csv.field_size_limit(10**9)

# Normas que la Biblioteca ya tiene, con otra fuente cotejada: no se pisan.
YA_CARGADAS = {
    'LPV0000624': 'cp-tdf',
    'LPV0000545': 'ley-tdf-50',
    'LPV0000991': 'ley-tdf-495',
    'LPV0001057': 'ley-tdf-561',
    'LPV0001511': 'ley-tdf-1015',
    'LPV0000636': 'ley-tdf-141',
    'LPV0000628': 'ley-tdf-133',
}
LEY_1070 = '1070'

# La primera ley de la Legislatura provincial es del 19/02/1992; hasta el
# 09/12/1991 legisló el Territorio Nacional y la numeración empezó de nuevo.
PROVINCIA_DESDE = '1992-01-01'

ARTICULO = re.compile(
    r'^\s*\(?(\*?)\)?\s*["“”«]?\s*(?:art[íi]{0,2}(?:culo)?[sl]?|a[rtiíóucl]{4,8}o|rt[íi]culo)\.?\s*(\d+|la(?=\.-))\s*(?:[°ºª]|[oO](?=[\s.\-]))?\s*(bis|ter|qu[aá]ter|quinquies|sexies)?\s*[°º]?'
    r'(?:\s*[.:,;\-–][\s.:\-–]*|\s+(?!(?:(?-i:del?|DEL?)|inc\w*|in|y|e|(?-i:a)|al|que|se|cpp)\b(?!\))))(.*)$',
    re.I | re.S,
)
# «Objeto Artículo 1°.- …»: el epígrafe pegado al artículo.
CON_EPIGRAFE = re.compile(r'^([^.:;]{3,90}?)\s+(A(?:rt[íi]culo|RT[ÍI]CULO)\s+\d+\s*[°º]?\s*\.\s*-.*)$', re.S)
UBICACION = re.compile(r'^\W*(libro|parte|t[íi]tulo|cap[íi]tulo|secci[óo]n|anexo|primera parte|segunda parte)\b', re.I)
NIVELES = ['anexo', 'libro', 'parte', 'titulo', 'capitulo', 'seccion']
SIN_ARTICULADO = 'anexo sin articulado'
NOTA_DEROGADO = re.compile(r'^nota de redacci[óo]n\W*derogad[oa]\b', re.I)
DEROGADO = re.compile(r'^\W*(nota de redacci[óo]n\W*)?\(?\s*derogad[oa]\b', re.I)


# Páginas pasadas desde DOS con la tabla de caracteres equivocada.
DANADO = re.compile(r'[a-z][¡¢£¤][a-z]|[a-z][¡¢]\W', re.I)
DOS = {'¡': 'í', '¢': 'ó', '£': 'ú', '¤': 'ñ', '§': 'º'}
CON_DANO = 'caracteres dañados'


def reparar(t):
    """Repone las letras que se pueden reconocer. En algunas páginas la «á» se
    perdió (quedó un espacio común), así que la norma lleva un aviso."""
    t = re.sub(r'(?<=[a-zA-Z])[¡¢£¤]|[¡¢£¤](?=[a-z])|(?<=\d)§', lambda m: DOS[m[0]], t)
    return re.sub(r"(?<=[a-zA-Z])'(?=[a-z])", 'é', t)


# Párrafos de Windows leídos con la tabla de DOS («ArtÝculo», «serß»): el cambio es
# letra por letra, así que se reponen sin perder nada.
WINDOWS = {'ß': 'á', 'Ú': 'é', 'Ý': 'í', '¾': 'ó', '·': 'ú', '±': 'ñ', '³': 'ü', '¦': '°'}
CRUZADO = re.compile(r'[a-z][Ý¾±](?=[a-z])|[a-z]ß|[a-z]·[a-z]|CAP-TULO')


def descruzar(t):
    if not CRUZADO.search(t):
        return t
    t = t.replace('CAP-TULO', 'CAPÍTULO').replace('C-MARA', 'CÁMARA')
    return re.sub(r'[ßÝ¾±³]|(?<=N)¦|(?<=[a-zA-Z])·(?=[a-z])|(?<![A-Z])Ú(?=[a-z])', lambda m: WINDOWS[m[0]], t)


# La «á» perdida en un futuro plural: «deber n» solo puede ser «deberán».
SIN_A = re.compile(r'(?<=[a-z]r) n\b(?![).°º])')


def limpio(t):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t))).strip()


def sin_acentos(t):
    return t.lower().translate(str.maketrans('áéíóú', 'aeiou'))


def fecha(iso):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)$', iso or '')
    return f'{m[3]}/{m[2]}/{m[1]}' if m else None


def oracion(t):
    """Los títulos en mayúsculas sostenidas se pasan a minúscula, con la primera en mayúscula."""
    t = re.sub(r'\s+', ' ', t).strip(' .')
    t = re.sub(r'^poder\s+ejecutivo(\s+provincial)?\s*:\s*', '', t, flags=re.I) or t
    if t and sum(c.isupper() for c in t) > 0.6 * sum(c.isalpha() for c in t):
        t = t.lower()
    return t[:1].upper() + t[1:]


def identificar(x):
    territorial = x['fecha'] < PROVINCIA_DESDE and x['tipo_norma'] == 'Ley'
    return ('ley-tdf-t-' if territorial else 'ley-tdf-') + x['numero_norma'], territorial


def nota(avisos):
    """Lo que el abogado tiene que saber del texto antes de citarlo."""
    t = 'Fuente: SAIJ, en argentina.gob.ar (CC BY 4.0). Cotejar con el Boletín Oficial antes de citar.'
    faltan = []
    for a in avisos:
        m = re.match(r'salta del art\. (\d+) al (\d+)', a)
        if m:
            faltan += [str(k) for k in range(int(m[1]) + 1, int(m[2]))]
    if faltan:
        t += f" En la publicación de SAIJ no figura{'n' if len(faltan) > 1 else ''} como artículo aparte: {', '.join(faltan)}."
    for a in avisos:
        m = re.match(r'el art\. (\d+) figura como (\d+)', a)
        if m:
            t += f' El artículo {m[1]} figura con el número {m[2]} en la publicación de SAIJ.'
    if CON_DANO in avisos:
        t += ' La página de SAIJ tiene letras dañadas: se repusieron las reconocibles, pero pueden faltar otras.'
    if SIN_ARTICULADO in avisos:
        t += ' Tiene un anexo sin artículos numerados, que se lee en la página oficial.'
    if any('nota de derogación suelta' in a for a in avisos):
        t += ' Hay notas de derogación sin número de artículo: revisar la página oficial.'
    return t


def paginas_oficiales(saij, numero):
    d = saij[3:]
    base = 'https://www.argentina.gob.ar/normativa/provincial/ley-%s-123456789-0abc-defg-%s-%svvorpyel'
    return base % (numero, d[-3:][::-1], d[:4][::-1]) + '/actualizacion'


def nombre_de_serie(titulo, es_anexo):
    """«ANEXO II Código de Ética…» → «Anexo II»; si no, las primeras palabras."""
    m = re.match(r'\W*anexo\s+([ivxlc]+|\d+|[a-z]|[úu]nico)\b', titulo, re.I)
    if m:
        return 'Anexo ' + (m[1].lower() if 'nico' in m[1].lower() else m[1].upper())
    nombre = ' '.join(oracion(re.split(r'[.:–]', titulo)[0]).split()[:4])
    return f'Anexo «{nombre}…»' if es_anexo else nombre


def separar_derogados(arts, avisos):
    """SAIJ deja algunos artículos derogados solo como «Nota de Redacción:
    Derogado por…», sin número. Si las notas sueltas al final de un artículo son
    tantas como los números que faltan, cada una es uno de esos artículos."""
    salida = []
    for i, x in enumerate(arts):
        salida.append(x)
        notas = []
        while len(x['partes']) > 1 and NOTA_DEROGADO.match(x['partes'][-1]):
            notas.insert(0, x['partes'].pop())
        if not notas:
            continue
        n = int(re.match(r'\d+', x['numero'])[0])
        sig = arts[i + 1] if i + 1 < len(arts) else None
        faltan = int(re.match(r'\d+', sig['numero'])[0]) - n - 1 if sig else 0
        if faltan == len(notas):
            for k, nota in enumerate(notas, 1):
                salida.append({**x, 'clave': re.sub(r'\d{3}(-\w+)?$', f'{n + k:03d}', x['clave']),
                               'numero': re.sub(r'^\d+( \w+(?= |$))?', str(n + k), x['numero']),
                               'epigrafe': None, 'modificado': True, 'partes': [nota]})
            aviso = f"salta del art. {n} al {n + faltan + 1}"
            if aviso in avisos:
                avisos.remove(aviso)
        else:
            x['partes'] += notas
            avisos.append(f"nota de derogación suelta después del art. {x['numero']}")
    return salida


def leer(pagina):
    """Devuelve (artículos, avisos)."""
    a = pagina[pagina.find('<article'):]
    a = a[: a.find('</article>')]
    if not a:
        raise ValueError('la página no trae la norma')
    if len(DANADO.findall(limpio(a))) >= 3:
        # En estas páginas la «á» quedó como espacio duro.
        a = re.sub(r'(?<=[a-zA-Z])\xa0(?=[a-z ,.;:<])|(?<= )\xa0(?=[a-z])', 'á', a)
    parrafos = [(m[1] or '', limpio(m[2])) for m in re.finditer(r"<p(?: class='([^']*)')?>(.*?)</p>", a, re.S)]
    parrafos = [(c, t) for c, t in parrafos if t and 'firmantes' not in c]
    parrafos = [(c, descruzar(t)) for c, t in parrafos]
    # «Artículo 72º DE LA FORMA…»: el epígrafe en mayúsculas, sin punto antes.
    parrafos = [(c, re.sub(r'^(Art[íi]culo \d+ ?[°º]) (?=[A-ZÁÉÍÓÚÑ]{2,} )', r'\1.- ', t)) for c, t in parrafos]
    parrafos = [('titulo-particion' if c == 'texto-articulo' and re.match(r'CAPÍTULO [IVX]+ [A-ZÁ ]+$', t) else c, t) for c, t in parrafos]
    # «ARTICULO.- …»: al primer artículo le falta el número.
    primero = next((i for i, (c, t) in enumerate(parrafos) if c == 'texto-articulo'), None)
    if primero is not None:
        c, t = parrafos[primero]
        parrafos[primero] = (c, re.sub(r'^ART[IÍ]CULO\s*\.\s*-', 'ARTICULO 1.-', t))
    danado = sum(len(DANADO.findall(t)) for _, t in parrafos) >= 3
    if danado:
        parrafos = [(c, reparar(t)) for c, t in parrafos]
    if any(SIN_A.search(t) for _, t in parrafos):
        danado = True
        parrafos = [(c, SIN_A.sub('án', t)) for c, t in parrafos]
    # Los primeros párrafos sin clase son el encabezado de la ficha. Más abajo
    # SAIJ repite títulos, sueltos o pegados al artículo que sigue.
    cuerpo, titulo = [], None
    for c, t in parrafos:
        if not c and not cuerpo:
            continue
        if titulo and not c.startswith('titulo') and t.startswith(titulo):
            t = t[len(titulo):].strip()
        if not t:
            continue
        m = CON_EPIGRAFE.match(t) if c == 'texto-articulo' and not ARTICULO.match(t) else None
        if m:
            cuerpo.append(('titulo-articulo', m[1]))
            t = m[2]
        cuerpo.append((c or 'texto-articulo', t))
        titulo = t if c.startswith('titulo') else None

    def candidato(i):
        c, t = cuerpo[i]
        m = ARTICULO.match(t) if c == 'texto-articulo' else None
        return (int(m[2]) if m[2].isdigit() else 1, sin_acentos(m[3] or ''), m) if m else None

    cands = {i: k for i in range(len(cuerpo)) if (k := candidato(i))}
    arts, avisos, donde, epigrafe = [], [CON_DANO] if danado else [], {}, None
    comillas = {i: bool(re.match(r'\W*["“”«]', cuerpo[i][1])) for i in cands}
    # Último número de un articulado ajeno (un convenio, la ley que se modifica)
    # transcripto dentro de un artículo.
    ajeno = None
    ultimo, serie, anexo_nuevo, nserie = 0, '', None, 0
    suelto, en_anexo = [], False
    for i, (c, t) in enumerate(cuerpo):
        if c == 'titulo-anexo':
            donde, anexo_nuevo, epigrafe, en_anexo = {0: t}, t, None, True
        elif c.startswith('titulo'):
            if UBICACION.match(t):
                p = sin_acentos(re.search(r'[A-Za-zÁÉÍÓÚáéíóú]+', t)[0])
                nivel = NIVELES.index(p) if p in NIVELES else NIVELES.index('parte')
                donde = {k: v for k, v in donde.items() if k < nivel}
                donde[nivel] = t
                if nivel == 0:
                    anexo_nuevo = t
                epigrafe = None
            elif c == 'titulo-articulo':
                epigrafe = t.strip(' .')
            else:
                donde = {k: v for k, v in donde.items() if k == 0}
                donde[9] = t
                if re.match(r'\W*(convenio|acta|contrato|estatuto|reglamento)\b', t, re.I) and arts:
                    anexo_nuevo = t
                epigrafe = None
        if c.startswith('titulo'):
            continue
        k = cands.get(i)
        toma = False
        if k:
            n, suf, m = k
            despues = [j for j, q in cands.items() if j > i and q[:2] == k[:2]]
            # Una comilla suelta en el articulado: el que sigue continúa la cuenta.
            siguiente = next((q[0] for j, q in cands.items() if j > i and not comillas[j]), None)
            suelta = n == ultimo + 1 and siguiente == n + 1
            if comillas[i] and not suelta and any(not comillas[j] for j in despues):
                avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
            elif ajeno is not None and n == ajeno + 1 and despues:
                ajeno = n
                avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
            elif n == ultimo + 1 or (suf and n == ultimo):
                toma = True
            elif n == 1 and anexo_nuevo and arts:
                nserie += 1
                serie, toma = nombre_de_serie(anexo_nuevo, donde.get(0) == anexo_nuevo), True
            elif n > ultimo + 1 and not comillas[i] and arts and [q[0] for j, q in cands.items() if j > i][:1] == [ultimo + 2] \
                    and not any(q[0] == ultimo + 1 for j, q in cands.items() if j > i):
                # Número mal escrito en la fuente: 58, 69, 60.
                avisos.append(f'el art. {ultimo + 1} figura como {n} en la fuente')
                n, toma = ultimo + 1, True
            elif n > ultimo + 1:
                sigue = any(q[0] == ultimo + 1 for j, q in cands.items() if j > i)
                if not sigue and n - ultimo <= 10:
                    avisos.append(f'salta del art. {ultimo} al {n}')
                    toma = True
                else:
                    avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
            else:
                ajeno = n
                avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
        if toma:
            ultimo, anexo_nuevo, en_anexo, ajeno = n, None, False, None
            texto = m[4].strip()
            numero = str(n) + (f' {suf}' if suf else '')
            arts.append({
                'clave': (f'x{nserie}-' if nserie else '') + f'{n:03d}' + (f'-{suf}' if suf else ''),
                'numero': numero + (f' ({serie})' if nserie else ''),
                'epigrafe': epigrafe,
                'ubicacion': ' · '.join(donde[q] for q in sorted(donde)) or None,
                'modificado': bool(m[1]),
                'partes': [texto] if texto else [],
            })
            epigrafe = None
        elif arts and en_anexo:
            # Planillas, padrones y listados: no son articulado y algunos traen
            # datos de particulares. Se leen en la página oficial.
            if SIN_ARTICULADO not in avisos:
                avisos.append(SIN_ARTICULADO)
        elif arts:
            if epigrafe:
                arts[-1]['partes'].append(epigrafe)
                epigrafe = None
            arts[-1]['partes'].append(t)
        else:
            suelto.append(t)
    if arts and suelto:
        avisos.append(f"texto antes del primer artículo: {' '.join(suelto)[:80]}")
    arts = separar_derogados(arts, avisos)
    if arts and suelto:
        arts.insert(0, {'clave': 'previo', 'numero': 'texto previo', 'epigrafe': None, 'ubicacion': None, 'modificado': False, 'partes': suelto})
    if not arts:
        if not suelto:
            suelto = [t for c, t in parrafos if not c][5:]
        if not suelto:
            raise ValueError('la página no trae texto')
        avisos.append('sin artículos numerados: va el texto completo')
        arts = [{'clave': '001', 'numero': 'único', 'epigrafe': None, 'ubicacion': None, 'modificado': False, 'partes': suelto}]
    for x in arts:
        x['texto'] = '\n'.join(x.pop('partes'))
        x['derogado'] = bool(DEROGADO.match(x['texto']))
        if not x['texto']:
            avisos.append(f"art. {x['numero']} sin texto")
    claves = [x['clave'] for x in arts]
    if len(set(claves)) != len(claves):
        raise ValueError('artículos repetidos')
    return arts, avisos


def main():
    origen, carpeta, salida = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    salida.mkdir(parents=True, exist_ok=True)
    filas = [x for x in csv.DictReader(open(origen, encoding='utf-8-sig')) if x['provincia_id'] == '94']
    catalogo, normas, articulos, informe = [], [], [], {}
    usados = set(YA_CARGADAS.values())
    filas.sort(key=lambda x: (x['fecha'], int(x['numero_norma']), x['texto_actualizado']))
    for x in filas:
        saij = x['texto_actualizado'].rsplit('/', 1)[1]
        x['titulo_resumido'] = re.sub(r'\s+', ' ', x['titulo_resumido']).strip()
        vigente = x['estado_vigencia'].startswith('Vigente')
        base, territorial = identificar(x)
        ya = YA_CARGADAS.get(saij) or ('ley-tdf-1070' if x['numero_norma'] == LEY_1070 and not territorial else None)
        titulo = oracion(x['titulo_resumido'] or x['titulo_sumario'].split('.-')[0])
        fila = {
            'saij_id': saij,
            'numero': int(x['numero_norma']) or None,
            'tipo': x['tipo_norma'],
            'territorial': territorial,
            'titulo': titulo,
            'temas': re.sub(r'\s+', ' ', x['titulo_sumario']).strip() or None,
            'estado': x['estado_vigencia'],
            'sancion': x['fecha'] or None,
            'publicacion': x['fecha_publicacion'] or None,
            'url': paginas_oficiales(saij, x['numero_norma']),
            'norma_id': ya,
        }
        catalogo.append(fila)
        archivo = carpeta / f'{saij}.html'
        if ya or not vigente or not archivo.exists():
            continue
        nid = base if base not in usados else f'{base}-{saij[3:].lstrip("0")}'
        try:
            arts, avisos = leer(archivo.read_text(encoding='utf-8').replace('\xad', ''))
        except ValueError as e:
            informe[saij] = {'norma': base, 'error': str(e)}
            continue
        usados.add(nid)
        fila['norma_id'] = nid
        if avisos:
            informe[saij] = {'norma': nid, 'avisos': avisos}
        clase = 'territorial' if territorial else 'provincial'
        normas.append({
            'id': nid,
            'tipo': 'Ley' if x['tipo_norma'] == 'Ley' else 'Código',
            'titulo': f"Ley {clase} N.º {x['numero_norma']} — {titulo}",
            'ambito': 'Tierra del Fuego',
            'sancion': fecha(x['fecha']),
            'publicacion': fecha(x['fecha_publicacion']),
            'nota': nota(avisos),
            'url': fila['url'],
            'orden': 0,
        })
        for i, a in enumerate(arts, 1):
            articulos.append({
                'id': f"{nid}-{a['clave']}",
                'norma_id': nid,
                'orden': i,
                'numero': a['numero'],
                'epigrafe': a['epigrafe'],
                'ubicacion': a['ubicacion'],
                'texto_vigente': a['texto'],
                'derogado': a['derogado'],
                'vigente_segun': 'SAIJ en argentina.gob.ar, consultado el 24/12/2026'
                + (' (artículo marcado como modificado)' if a['modificado'] else ''),
            })
    # Después de las 20 normas cargadas antes: primero las provinciales más nuevas.
    normas.sort(key=lambda n: ('territorial' in n['titulo'][:16], -int(re.search(r'\d+', n['titulo'])[0]), n['id']))
    for i, n in enumerate(normas):
        n['orden'] = 100 + i
    for nombre, datos in [('catalogo', catalogo), ('normas', normas), ('articulos', articulos), ('informe', informe)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(catalogo)} en el catálogo, {len(normas)} normas con texto, {len(articulos)} artículos, {len(informe)} con avisos')


if __name__ == '__main__':
    main()
