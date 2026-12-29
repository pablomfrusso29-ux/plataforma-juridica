#!/usr/bin/env python3
"""Pasa a artículos los convenios colectivos de trabajo publicados en argentina.gob.ar.

Uso:
  python3 scripts/convenios-colectivos.py lista
  python3 scripts/convenios-colectivos.py armar carpeta-de-paginas salida DD/MM/AAAA

- «lista» muestra el archivo y la dirección de cada página. Hay que guardarlas
  con ese nombre; el sitio pide 10 segundos entre una y otra. El script no
  descarga nada.
- «armar» escribe normas.json, articulos.json, fuente_voces.json e informe.json.

InfoLEG publica cada convenio adentro de la resolución que lo homologó: primero
van los artículos de la resolución, que no se cargan, y después los del convenio.
Es el texto que se homologó: los acuerdos posteriores (sobre todo los salariales)
son otras normas y no están incorporados.
"""

import html
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True


def modulo(nombre):
    spec = importlib.util.spec_from_file_location(nombre.replace('-', '_'), Path(__file__).with_name(nombre + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


cod = modulo('codigos-nacionales-desde-argentina')
prov = modulo('voces-provincias')

SITIO = 'https://www.argentina.gob.ar/normativa/nacional/norma-%s/texto'
AVISO = ('Es el texto homologado: no incorpora los acuerdos posteriores, y las escalas salariales que trae son las de su fecha. Antes de citarlo, '
         'cotejá en convenios.trabajo.gob.ar si sigue vigente o si otro lo renovó. Fuente: InfoLEG, en argentina.gob.ar.')
DATOS = Path(__file__).with_name('convenios-colectivos.txt')
CONVENIO = 1248


def lista():
    """página|número|actividad|partes|nota, una por renglón."""
    filas = [r.split('|') for r in DATOS.read_text(encoding='utf-8').splitlines() if r.strip() and not r.startswith('#')]
    if malas := [f for f in filas if len(f) != 5]:
        raise SystemExit(f'renglones mal armados: {malas}')
    return [dict(zip(('pagina', 'numero', 'actividad', 'partes', 'nota'), f)) for f in filas]


def renglones(ruta):
    """Como el de los códigos, pero cada fila de una tabla queda en un renglón."""
    s = ruta.read_text(encoding='utf-8').replace('\xad', '')
    a = s[s.find('<article'):]
    a = a[: a.find('</article>')].split('<div class="details-container', 1)[0]
    a = re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->', '', a)
    a = re.sub(r'\s+', ' ', a)

    def fila(m):
        celdas = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', c)).strip() for c in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>', m[0], re.I)]
        # Una tabla de una sola celda es texto común.
        return m[0] if len(celdas) < 2 else '<p>' + ' | '.join(c for c in celdas) + '</p>'

    a = re.sub(r'<tr\b.*?</tr>', fila, a, flags=re.I)
    a = re.sub(r'(?i)<br ?/?>|</?(p|div|h\d|li|td|tr|table|ul|ol|blockquote)\b[^>]*>', '\n', a)
    t = html.unescape(re.sub(r'<[^>]+>', '', a))
    return [x for r in t.split('\n') if (x := re.sub(r'\s+', ' ', r).strip(' ¡\t')) and re.search(r'\w', x)]


def renglones_pdf(ruta):
    """El anexo de la resolución, cuando InfoLEG solo publica el PDF y trae texto (hace falta pdftotext)."""
    texto = subprocess.run(['pdftotext', '-layout', str(ruta), '-'], capture_output=True, text=True, check=True).stdout
    salida = []
    for r in re.split(r'El documento fue importado|\n[ \f]*República Argentina - Poder', texto[texto.index('CONVENCION COLECTIVA DE TRABAJO'):])[0].split('\n'):
        t = re.sub(r'\s+', ' ', re.sub(r'(?<=\S) {3,}(?=\S)', ' | ', r.strip()))
        if not t or re.match(r'(RE|IF)-\d{4}-|Página \d+|\d{1,2}$|\d+ de \d+$|Digitally signed|ELECTRONICA - GDE|Date: ', t):
            continue
        nuevo = (not salida or ' | ' in t or ' | ' in salida[-1] or re.match(r'(ARTICULO|CAPITULO|ANEXO) |[a-zñ]\) |\W?\d{1,2}[.)] ', t)
                 or re.match(r'[A-ZÁÉÍÓÚÑ ]{8,}:', t) and not re.match(r'ARTICULO [^:]*$', salida[-1])
                 or re.match(r'(CAPITULO|ANEXO) ', salida[-1]) or titulo(salida[-1]) and not titulo(t) and not salida[-1].startswith('ARTICULO') or re.search(r'[.:;]$', salida[-1]) and t[0].isupper())
        if nuevo:
            salida.append(t)
        else:
            salida[-1] += ' ' + t
    return salida


NUMERO = (r'(?:(\d{1,3})|(PRIMER[OA]|SEGUND[OA]|TERCER[OA]|CUART[OA]|QUINT[OA]|SEXT[OA]|S[EÉ]PTIM[OA]|OCTAV[OA]|NOVEN[OA]|D[EÉ]CIM[OA]))')
ORDINALES = ['primer', 'segund', 'tercer', 'cuart', 'quint', 'sext', 'septim', 'octav', 'noven', 'decim']
ARTICULO = re.compile(rf'^\W*(?:ART[IÍ]\w{{3,6}}|ART)\b\s*[.:]*\s*(?:N[°ºo]\s*)?{NUMERO}(?!\d)\s*[°ºª]?\s*(?:(?:[-–]\s*)?(BIS|TER|QU[AÁ]TER)\b|([oO](?=[\s.:–-])))?\s*[°ºª]?\s*[.:)\-–—]*\s*[.:]?\s*(.*)$', re.I)
CIERRE = re.compile(r'comun[ií]quese.*(arch[ií]vese|publ[ií]quese)', re.I)
REMITE = re.compile(r'^(de|del|al|y|e|inc\.?|inciso|,|la ley|primer párrafo)\b')
NIVEL = re.compile(r'^\W*(?:(T[IÍ]TULO|PARTE)|(CAP[IÍ]TULO)|(SECCI[OÓ]N))\b', re.I)
ANEXO = re.compile(r'^\W*(ANEXO|ACTA (?:COMPLEMENTARIA|ACUERDO|ACLARATORIA)|ACUERDO COMPLEMENTARIO|ESCALAS? SALARIAL(?:ES)?|PLANILLA)\b[^.;]{0,90}$|^Cap[ií]tulo de Pymes\.', re.I)
PORTADA = re.compile(r'^\W*(?:(?:nuevo )?(?:convenci[oó]n|convenio) colectiv|acordado entre|texto ordenado)', re.I)
FIRMAS = re.compile(r'^\W*(expediente n|buenos aires,|de conformidad con lo ordenado|VISTO\b)', re.I)


def titulo(t):
    letras = [x for x in t if x.isalpha()]
    return bool(letras) and len(t) < 160 and ' | ' not in t and not re.search(r'[;,]$', t) and sum(x.isupper() for x in letras) > 0.8 * len(letras) and not re.match(r'^\W*\w{1,2}[).]', t)


def titulo_simple(t):
    """«Jornada de trabajo», suelto entre dos artículos."""
    return len(t) < 90 and t[:1].isupper() and ' | ' not in t and not re.search(r'[.;,:)]$', t) and not re.match(r'^\W*\w{1,2}[).\-]', t) and not re.search(r'\d', t)


def numero_de(m):
    return int(m[1]) if m[1] else next(i for i, o in enumerate(ORDINALES, 1) if cod.plano(m[2]).startswith(o))


# Tropiezos del texto publicado, vistos uno por uno: (cómo figura, cómo se lee).
RETOQUES = {
    '521/07': [('ARTICULO 26 (BIS)', 'ARTICULO 26 BIS')],
    '553/09': [('ARTICULO 35º. Pizarra gremial', 'ARTICULO 38º. Pizarra gremial')],
    '699/14': [('4) Art. 22 SISTEMA', 'Art. 22 SISTEMA')],
}


def retocar(numero, filas):
    for mal, bien in RETOQUES.get(numero, []):
        k = [i for i, t in enumerate(filas) if t.startswith(mal)]
        if len(k) != 1:
            raise SystemExit(f'{numero}: «{mal}» aparece {len(k)} veces')
        filas[k[0]] = filas[k[0]].replace(mal, bien, 1)
    if numero == '572/09':
        # La página publica los capítulos X a XIII (arts. 29 a 33) antes del VII (arts. 25 a 28).
        ini, fin, destino = (next(i for i, t in enumerate(filas) if re.match(p, t)) for p in (r'CAPITULO X$', r'CAPITULO VII$', r'CAPITULO XIV$'))
        filas = filas[:ini] + filas[fin:destino] + filas[ini:fin] + filas[destino:]
    if numero == '501/07':
        # El capítulo de pymes, con numeración propia, está metido entre los artículos 41 y 42.
        ini, fin, destino = (next(i for i, t in enumerate(filas) if t.startswith(p)) for p in ('Capítulo de Pymes.', 'ARTICULO 42º', 'ANEXO I'))
        filas = filas[:ini] + filas[fin:destino] + filas[ini:fin] + filas[destino:]
    return filas


def separar(filas, avisos):
    """Devuelve lo que hay antes del artículo 1 del convenio, los artículos y los anexos."""
    cierre = next((i for i, t in enumerate(filas) if CIERRE.search(t) and i > 8), None)
    if cierre is None:
        raise ValueError('no se encontró el final de la resolución')
    filas = filas[cierre + 1:]
    cands = [(i, numero_de(m), (m[3] or '').lower()) for i, t in enumerate(filas) if (m := ARTICULO.match(t)) and not REMITE.match(m[5])]
    if not cands:
        raise ValueError('el convenio no está dividido en artículos')
    # Puede haber un índice antes del articulado: se empieza por el artículo 1 que tiene texto.
    inicios = [k for k, (_, n, _) in enumerate(cands) if n == 1 and any(x[1] == 2 for x in cands[k + 1:k + 4])]
    inicio = next((cands[k][0] for k in inicios if sum(map(len, filas[cands[k][0]:cands[min(k + 8, len(cands) - 1)][0]])) > 90 * min(8, len(cands) - 1 - k)), None)
    if inicio is None:
        raise ValueError('no se encontró el artículo 1 del convenio')
    previo = [t for t in filas[:inicio] if not FIRMAS.match(t) or re.match(r'^en ', t, re.I)]
    lugares, arts, anexos, ultimo, en_anexo = {i: (n, s) for i, n, s in cands if i >= inicio}, [], [], 0, False
    encima, donde = previo[-6:] if previo else [], {}
    sueltos = 0
    while encima and not (titulo(encima[-1]) or titulo_simple(encima[-1])):
        encima.pop()
        sueltos += 1
    corte = next((k for k in range(len(encima) - 1, -1, -1) if not (titulo(encima[k]) or titulo_simple(encima[k]))), -1)
    encima = encima[corte + 1:]
    if encima:
        fin = len(previo) - sueltos
        previo = previo[:fin - len(encima)] + previo[fin:]
    for i in range(inicio, len(filas)):
        t = filas[i]
        if i in lugares and not en_anexo:
            n, suf = lugares[i]
            despues = [x[1] for x in cands if x[0] > i]
            sigue = n == ultimo + 1 or (suf and n == ultimo) or (ultimo + 1 < n <= ultimo + 6 and ultimo + 1 not in despues[:12])
            if sigue:
                if n > ultimo + 1:
                    avisos.append(f'salta del art. {ultimo} al {n}')
                if arts:
                    arts[-1]['partes'], encima = cortar(arts[-1]['partes'])
                epigrafe = None
                for x in encima:
                    if m := NIVEL.match(x):
                        nivel = 0 if m[1] else 1 if m[2] else 2
                        donde = {k: v for k, v in donde.items() if k < nivel} | {nivel: x.strip(' .:-–')}
                        epigrafe = None
                    elif donde and epigrafe is None and re.fullmatch(r'\W*\w+\s+[\w°º]+\W*', donde[max(donde)]):
                        donde[max(donde)] += ': ' + x.strip(' .:-–')
                    else:
                        epigrafe = f'{epigrafe} {x}' if epigrafe else x
                resto = ARTICULO.match(t)[5].strip()
                arts.append({'n': n, 'suf': suf, 'epigrafe': epigrafe, 'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None, 'partes': [resto] if resto else []})
                ultimo, encima = n, []
                continue
            avisos.append(f'«{t[:45]}» quedó dentro del art. {ultimo}')
        if ultimo and not any(x > i and lugares[x][0] == ultimo + 1 for x in lugares) and ANEXO.match(t):
            anexos.append({'titulo': t.strip(' .:-–'), 'partes': []})
            en_anexo = True
            continue
        (anexos[-1] if en_anexo else arts[-1])['partes'].append(t)
    return previo, arts, [a for a in anexos if a['partes']]


def cortar(partes):
    n = len(partes)
    while n > 1 and n > len(partes) - 5 and (titulo(partes[n - 1]) or NIVEL.match(partes[n - 1]) and len(partes[n - 1]) < 160):
        n -= 1
    if n == len(partes) and n > 1 and titulo_simple(partes[-1]) and re.search(r'[.:;)]$', partes[-2]):
        n -= 1
    return partes[:n], partes[n:]


def epigrafe_de(a):
    """El renglón de arriba; si no hay, «Jornada: …» o «JORNADA. …» al empezar el artículo."""
    if a['partes']:
        a['partes'][0] = re.sub(r'^(?:ART[IÍ]CULO:|[-–—.:)\s])+\s*(?=["“(]?\w)', '', a['partes'][0])
    # El título del convenio, arriba del artículo 1, no es el epígrafe.
    if a['epigrafe'] and not PORTADA.match(a['epigrafe']):
        return a['epigrafe'].strip(' .:-–•')
    if not a['partes']:
        return None
    primero = a['partes'][0]
    if len(a['partes']) > 1 and (titulo(primero) or titulo_simple(primero.rstrip(' .:-–'))):
        a['partes'] = a['partes'][1:]
        return primero.strip(' .:-–"“”')
    m = re.match(r'^["“]?([A-ZÁÉÍÓÚÑ][^.:|]{3,110}?)["”]?\s*(?:[.:]\s*[-–—]*|\s[-–—])\s+(?=\S)(.+)$', primero)
    if m and (titulo(m[1]) or (len(m[1].split()) <= 9 and not re.search(r'\b(ser[áa]n?|deber[áa]n?|podr[áa]n?|se|es|son|tendr[áa]n?|rige|regir[áa]|establecen?|siguientes?|percibir[áa]n?|gozar[áa]n?|comprende|acuerdan|queda|quedan|Ley|N)\b', m[1], re.I))):
        a['partes'] = [m[2], *a['partes'][1:]]
        return m[1].strip(' "“”')
    return None


def romanos(t):
    return re.sub(r'\b((?:anexo|t[ií]tulo|cap[ií]tulo|secci[oó]n|parte) )([ivxl]+)\b', lambda m: m[1] + m[2].upper(), t, flags=re.I)


def armar(carpeta, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, voces, informe, leidos = [], [], [], {}, []
    for c in lista():
        ruta = carpeta / f"{c['pagina']}.html"
        avisos = informe.setdefault(c['numero'], [])
        filas = retocar(c['numero'], renglones(ruta))
        if (pdf := carpeta / f"{c['pagina']}.pdf").exists():
            filas = filas[:next(i for i, t in enumerate(filas) if CIERRE.search(t) and i > 8) + 1] + renglones_pdf(pdf)
        ficha = {k: next(t for t in filas[:12] if t.startswith(k)).split(':', 1)[1].strip().replace('-', '/') for k in ('Sanción', 'Publicada')}
        try:
            leidos.append((c, ficha, filas[0], *separar(filas, avisos)))
        except ValueError as e:
            raise SystemExit(f"{c['pagina']} ({c['numero']}): {e}")
    tildes = cod.acentos([a for x in leidos for a in x[4]])
    for i, (c, ficha, resolucion, previo, arts, anexos) in enumerate(leidos):
        nid = 'cct-nac-' + c['numero'].replace('/', '-').lower()
        nota = f"{c['partes']}. Homologado por la {resolucion}. {c['nota']}".strip()
        normas.append({'id': nid, 'tipo': 'Convenio colectivo', 'titulo': f"Convenio colectivo {c['numero']} — {c['actividad']}", 'ambito': 'Nacional',
                       'sancion': ficha['Sanción'], 'publicacion': ficha['Publicada'], 'nota': f'{nota} {AVISO}', 'url': SITIO % c['pagina'], 'orden': 200 + i})
        # Solo la voz del convenio entero: con voces en cada artículo, los convenios tapaban a la ley en la búsqueda y en los casos.
        voces.append({'fuente_tipo': 'norma', 'fuente_id': nid, 'voz_id': CONVENIO, 'origen': 'ia', 'puntaje': None})
        segun = f'Texto homologado, según InfoLEG en argentina.gob.ar, consultado el {dia}.'
        filas = []
        # La carátula del convenio, pegada al artículo 1, va con el encabezado.
        if arts[0]['epigrafe'] and PORTADA.match(arts[0]['epigrafe']):
            previo, arts[0]['epigrafe'] = previo if arts[0]['epigrafe'] in previo else [*previo, arts[0]['epigrafe']], None
        if sum(map(len, previo)) > 80:
            filas.append(('partes', 'Encabezado', 'Partes y antecedentes', None, '\n'.join(previo)))
        for a in arts:
            epi = epigrafe_de(a)
            texto = '\n'.join(a['partes']).strip()
            if not texto and epi:
                texto, epi = epi, None
            if not texto:
                informe[c['numero']].append(f"art. {a['n']} sin texto")
                continue
            filas.append((f"{a['n']:03d}" + (f"-{a['suf']}" if a['suf'] else ''), f"{a['n']} {a['suf']}".strip(), cod.titular(epi, tildes) if epi else None,
                          romanos(cod.titular(a['ubicacion'], tildes)) if a['ubicacion'] else None, texto))
        for k, x in enumerate(anexos, 1):
            filas.append((f'anexo-{k}', f'Anexo {k}', romanos(cod.titular(x['titulo'], tildes)), 'Anexos', '\n'.join(x['partes'])))
        for orden, (clave, numero, epi, ubicacion, texto) in enumerate(filas, 1):
            fila = {'id': f'{nid}-{clave}', 'norma_id': nid, 'orden': orden, 'numero': numero, 'epigrafe': epi, 'ubicacion': ubicacion, 'texto_vigente': texto,
                    'derogado': False, 'vigente_segun': segun, 'url': None}
            articulos.append(fila)
    for que in (normas, articulos):
        ids = [x['id'] for x in que]
        if repetidos := {x for x in ids if ids.count(x) > 1}:
            raise SystemExit(f'repetidos: {repetidos}')
    if malas := {v['voz_id'] for v in voces} & prov.MATERIAS:
        raise SystemExit(f'son materias, no voces: {malas}')
    for nombre, datos in [('normas', normas), ('articulos', articulos), ('fuente_voces', voces), ('informe', informe)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {len(voces)} voces, {sum(map(len, informe.values()))} avisos')


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for c in lista():
            print(f"{c['pagina']}.html", SITIO % c['pagina'])
    else:
        armar(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
