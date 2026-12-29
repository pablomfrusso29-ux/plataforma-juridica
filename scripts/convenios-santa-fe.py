"""Pasa a artículos los convenios colectivos anteriores a 2008 que publica la Provincia de Santa Fe.

InfoLEG no publica el texto de los convenios viejos. El Ministerio de Trabajo de Santa Fe los publica en PDF, en
www.santafe.gov.ar. Son una foto de alrededor de 2010, preparada por una editorial: acá se usa solo el texto del
convenio y de sus homologaciones; las notas al pie y los códigos de la editorial quedan afuera.

    python3 scripts/convenios-santa-fe.py bajar <pdfs>
    python3 scripts/convenios-santa-fe.py armar <pdfs> <salida> DD/MM/AAAA

La lista está en convenios-santa-fe.txt. Hace falta pdftotext.
"""
import importlib.util
import json
import re
import subprocess
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location('convenios', Path(__file__).with_name('convenios-colectivos.py'))
cct = importlib.util.module_from_spec(_s)
_s.loader.exec_module(cct)

SITIO = 'https://www.santafe.gov.ar'
FICHA = SITIO + '/index.php/web/content/view/full/%s'
DATOS = Path(__file__).with_name('convenios-santa-fe.txt')
AVISO = ('El texto es una foto de alrededor de 2010: no incorpora los acuerdos posteriores, y los importes y escalas que trae son históricos. Que esté acá no asegura que siga igual: '
         'cotejá la vigencia y las modificaciones en convenios.trabajo.gob.ar antes de citarlo. Fuente: Ministerio de Trabajo de la Provincia de Santa Fe, santafe.gov.ar.')
# Lo que viene después del articulado, por cómo empieza el renglón.
COLA = re.compile(r'^\W*(DISPOSICI[OÓ]N(?:ES)? HOMOLOGATORIAS?|HOMOLOGACI[OÓ]N (?:Y REGISTRACI[OÓ]N|DE LA CONVENCI[OÓ]N|DEL CCT|DEL ACUERDO)|REGISTRACI[OÓ]N Y HOMOLOGACI[OÓ]N|ACTA COMPLEMENTARIA|ACTA DE RATIFICACI[OÓ]N|'
                  r'ACUERDOS? (?:COMPLEMENTARIOS?|MODIFICATORIO)|NOTAS ACLARATORIAS|CONVENIO PARA LA INDUSTRIA)\b')
PORTADA = re.compile(r'CONVENIO COLECTIVO|HOMOLOGA-?DO POR|^ARGENTINA DE COMPAÑ|^POR LA ASOCIACI|^RAMA GENERAL', re.I)
CODIGO = re.compile(r'^\s*(?:[A-Z]{1,3}\.)(?:[A-Z0-9_*]+\.)+[\w.*]*\s*$|^\s*L\.\w+\.[\w.*]+\s*$')
EMPIEZA = re.compile(r'(Art\s?\.|Cláusula \d|CAP[IÍ]TULO |T[IÍ]TULO |[a-zñ]{1,2}\s?\)\s|\d{1,2}(?:\.\d{1,2})*\s?(?:[.)º°]|\.?-)\s?|[-•*]\s|[IVX]+\s?[-.)]\s|(?:PRIMERO|SEGUNDO|TERCERO|CUARTO)\s?:)')
# Donde la editorial intercala un acta en medio del articulado, o agrega acuerdos salariales viejos al final.
COLAS = {'27/88': re.compile(r'^DISPOSICIONES HOMOLOGATORIAS'), '460/73': re.compile(r'^DISPOSICI[OÓ]N \(D\.N\.R\.T\.\) 391/92')}
SIN_COLA = {'460/73'}
ROMANOS = {'76/75', '233/94', '122/75', '108/75', '107/75', '500/07', '77/89'}
UNIDAD = 'primero segundo tercero cuarto quinto sexto septimo octavo noveno'.split()
DECENA = {'decimo': 10, 'vigesimo': 20, 'trigesimo': 30}
NUMERAL = r'(?:primer|segund|tercer|cuart|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte)'


def llano(t):
    return t.lower().translate(str.maketrans('áéíóú', 'aeiou'))


def ordinal(t):
    p = llano(t).split()
    n = DECENA.get(p[0], 0)
    resto = p[1:] if n else p
    return n + (UNIDAD.index(resto[0]) + 1 if resto and resto[0] in UNIDAD else 0) if len(resto) <= 1 and (n or resto[0] in UNIDAD) else 0


def renglones(pdf):
    """Los renglones del PDF, sin las notas de la editorial ni sus llamadas."""
    texto = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], capture_output=True, text=True, check=True).stdout.replace('\f', '\n')
    notas = re.search(r'(?m)^\s*Notas?\s*:\s*\n(?=(?:\s*\n|\s*\S+\.\S+\s*\n)*\s*\[[\d*]+:?\])', texto)
    llamadas = set()
    if notas:
        llamadas = set(re.findall(r'\[([\d*]+):?\]', texto[notas.start():]))
        texto = texto[:notas.start()]
    if llamadas:
        cuales = '|'.join(re.escape(x) for x in sorted(llamadas, key=len, reverse=True))
        # «personal(2)» es una llamada; «dos (2) años» es el texto.
        texto = re.sub(rf'(\w+|[^\w\s])((?:\((?:{cuales})\))+)', lambda m: m[0] if re.fullmatch(NUMERAL, m[1], re.I) else m[1], texto)
    # Una lista de modelos que vende la editorial.
    texto = re.split(r'(?m)^\s*Contiene Aplicación Práctica', texto)[0]
    return [r for r in texto.split('\n') if not CODIGO.match(r)]


def parrafos(filas, unir=False):
    salida, corte, corto, tabla = [], True, False, False
    for r in filas:
        columnas = [x.strip() for x in re.split(r' {3,}', r.strip()) if x.strip()]
        t = ' '.join(r.split())
        if not re.search(r'\w', t):
            corte = True
            continue
        es_tabla = len(columnas) > 1 and not EMPIEZA.fullmatch(columnas[0] + ' ')
        if es_tabla:
            t = ' | '.join(' '.join(x.split()) for x in columnas)
        ultimo = salida[-1] if salida else ''
        sangria = len(r) - len(r.lstrip()) > 3
        mayus, ult_mayus = cct.titulo(t.rstrip(',')) and len(t) > 4, cct.titulo(ultimo.rstrip(','))
        cerro = re.search(r'[.:;]\W*$', ultimo)
        if es_tabla or tabla or not salida:
            sigue = False
        elif EMPIEZA.match(t) and (cerro or corto or corte or re.match(r'Art\. \d+[°º]? -', t)):
            sigue = False
        elif ult_mayus or mayus:
            # Un título puede seguir en el renglón de abajo, si los dos son título.
            sigue = ult_mayus and mayus and (unir or not corte) and not cct.NIVEL.match(t) and not re.search(r'[.:]$', ultimo) and not COLA.match(t) and not re.fullmatch(r'\W*(?:CAP[IÍ]TULO|T[IÍ]TULO)\s+\w+\W*', ultimo)
        elif corte:
            # Un renglón en blanco en medio de una oración es un salto de página.
            sigue = not cerro and t[0].islower()
        else:
            sigue = not (cerro and (corto or sangria) and (t[0].isupper() or t[0] in '"“')) and not (corto and len(ultimo) < 70 and t[0].isupper())
        if sigue:
            salida[-1] += ' ' + t
        else:
            salida.append(t)
        corte, corto, tabla = False, len(r.rstrip()) < 90, es_tabla
    return salida


def preparar(numero, filas):
    """Los convenios que no numeran «Art. N», y los que dividen con números romanos en vez de capítulos."""
    if numero in ROMANOS:
        # separar() reconoce «SECCIÓN II»; la palabra se saca al escribir.
        filas = [re.sub(r'^\s*([IVX]+)\s?[-.]\s?(?=[A-ZÁÉÍÓÚÑ]{4})(?!.*[a-záéíóúñ])', r'SECCIÓN \1. ', r) for r in filas]
    if numero == '264/95':
        filas = [re.sub(r'^\s*Cláusula\s+(\d+)', r'Art. \1', r) for r in filas]
    if numero == '389/04':
        salida = []
        for r in filas:
            m = re.match(r'^\s*([A-ZÁÉÍÓÚÑ]+(?: [A-ZÁÉÍÓÚÑ]+)?)\s*:\s*(.*)$', r)
            n = ordinal(m[1]) if m else 0
            salida.append(f'Art. {n} - {m[2]}' if n else r)
        filas = salida
    return filas


def leer(pdf, numero, avisos):
    filas = preparar(numero, renglones(pdf))
    inicio = next(i for i, r in enumerate(filas) if re.match(r'\W*(?:Art\.? ?|Artículo )1(?!\d)', r))
    corte = next((i for i, r in enumerate(filas) if i > inicio and COLAS.get(numero, COLA).match(r)), len(filas))
    # separar() espera la resolución que homologa antes del convenio; acá viene después.
    falsa = ['Resolución'] * 9 + ['Comuníquese, publíquese y archívese.']
    previo, arts, anexos = cct.separar(falsa + parrafos(filas[:corte], numero == '56/75'), avisos)
    colas = []
    for r in filas[corte:] if numero not in SIN_COLA else []:
        if COLA.match(r) and (not colas or sum(len(x) for x in colas[-1][1]) > 200):
            colas.append((r, []))
        if colas:
            colas[-1][1].append(r)
    return previo, arts, anexos, [parrafos(c) for _, c in colas]


def epigrafe(a):
    """Como en los demás convenios, pero «Ropa: Se establece lo siguiente:» deja la oración en el texto."""
    epi = cct.epigrafe_de(a)
    if epi and (m := re.match(r'^(.{3,110}?):\s+((?:Se|Son|Ser[áa]n|El|La|Los|Las)\b.*)$', epi)):
        a['partes'].insert(0, m[2] + ':')
        epi = m[1]
    if epi and re.match(r'(Se|Son|Ser[áa]n) ', epi):
        a['partes'].insert(0, epi + ':')
        epi = None
    return epi + '"' if epi and epi.count('"') % 2 else epi


def puntos(a):
    """Las cláusulas largas del 389/04, separadas en sus puntos con título: 11.7, Adicional por zona fría."""
    grupos = [(None, None, [])]
    for t in a['partes']:
        m = re.match(rf"^({a['n']}\.\d+)\.\s+(.+)$", t)
        if m and cct.titulo(m[2]):
            grupos.append((m[1], m[2].strip(' .:-'), []))
        else:
            grupos[-1][2].append(t)
    return grupos


def secciones(arts):
    """«IV. SALARIOS» con un epígrafe en minúscula debajo queda al final del artículo anterior: se lo pasa al siguiente."""
    antes, seccion = None, None
    for a, sigue in zip(arts, [*arts[1:], None]):
        if a['ubicacion'] != antes:
            antes, seccion = a['ubicacion'], None
        a['ubicacion'] = seccion or a['ubicacion']
        k = next((k for k in range(len(a['partes']) - 1, max(len(a['partes']) - 4, 0), -1) if a['partes'][k].startswith('SECCIÓN ')), None)
        if k and sigue:
            seccion, resto, a['partes'] = a['partes'][k].strip(' .:-–'), a['partes'][k + 1:], a['partes'][:k]
            if resto and not sigue['epigrafe']:
                sigue['epigrafe'] = ' '.join(resto)
            else:
                sigue['partes'] = resto + sigue['partes']


def datos():
    for r in DATOS.read_text(encoding='utf-8').splitlines():
        if r.strip() and not r.startswith('#'):
            yield [x.strip() for x in r.split('|')]


def bajar(carpeta):
    carpeta.mkdir(parents=True, exist_ok=True)
    for ficha, numero, *_ in datos():
        destino = carpeta / f"{numero.replace('/', '-')}.pdf"
        if destino.exists():
            continue
        pagina = subprocess.run(['curl', '-sSL', '-m', '40', FICHA % ficha], capture_output=True, text=True, check=True).stdout
        m = re.search(r'href="([^"]*content/download/\d+/\d+/file/)', pagina)
        if not m:
            raise SystemExit(f'{numero}: la ficha {ficha} no tiene el PDF')
        subprocess.run(['curl', '-sSL', '-m', '60', '-o', str(destino), SITIO + m[1] + 'CCT'], check=True)
        time.sleep(1)


def armar(carpeta, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, voces = [], [], []
    for orden, (ficha, numero, actividad, partes, fecha, nota) in enumerate(datos(), 180):
        avisos = []
        previo, arts, anexos, colas = leer(carpeta / f"{numero.replace('/', '-')}.pdf", numero, avisos)
        n, anio = numero.split('/')
        ident = f'cct-nac-{n}-{anio}'
        # Sin un título propio arriba del artículo 1, separar() toma como epígrafe la portada.
        if PORTADA.search(arts[0]['epigrafe'] or ''):
            previo.append(arts[0]['epigrafe'])
            arts[0]['epigrafe'] = None
        if numero in ROMANOS:
            secciones(arts)
        tildes = cct.cod.acentos(arts)
        filas = [('partes', 'Encabezado', 'Partes y antecedentes', None, '\n'.join(previo))]
        for a in arts:
            if a['partes']:
                a['partes'][0] = a['partes'][0].lstrip(' °.-')
            epi = epigrafe(a)
            grupos = puntos(a) if numero == '389/04' else [(None, None, a['partes'])]
            texto = '\n'.join(grupos[0][2]).strip()
            filas.append((f"{a['n']:03d}" + (a['suf'] or ''), f"{a['n']} {a['suf'] or ''}".strip(), cct.cod.titular(epi, tildes) if epi else None,
                          cct.romanos(cct.cod.titular(a['ubicacion'], tildes)) if a['ubicacion'] else None, texto))
            for punto, titulo, partes_ in grupos[1:]:
                filas.append((punto.replace('.', '-'), punto, cct.cod.titular(titulo, tildes), f"{a['n']}. {cct.cod.titular(epi, tildes)}", '\n'.join(partes_)))
        finales = [('\n'.join([a['titulo'], *a['partes']]), a['titulo']) for a in anexos] + [('\n'.join(c), c[0]) for c in colas]
        for k, (texto, titulo) in enumerate(finales, 1):
            filas.append((f'anexo-{k}', f'Anexo {k}', cct.cod.titular(titulo[:150].strip(' .:-–'), tildes), 'Anexos, acuerdos y homologación', texto))
        if numero in ROMANOS:
            quitar = lambda t: t and re.sub(r'(?m)^SECCI[OÓ]N ([IVX]+)\. ', r'\1. ', t)
            filas = [(c, n_, e, (m := re.match(r'Sección ([IVX]+)\. (.*)', u or '')) and f'{m[1]}. {m[2][:1].upper()}{m[2][1:]}' or u, quitar(t)) for c, n_, e, u, t in filas]
        normas.append({'id': ident, 'tipo': 'Convenio colectivo', 'titulo': f'Convenio colectivo {numero} — {actividad}', 'ambito': 'Nacional', 'sancion': fecha or None, 'publicacion': None,
                       'nota': ' '.join(x for x in [partes + '.', nota, AVISO] if x), 'url': FICHA % ficha, 'orden': orden})
        for i, (clave, num, epi, ub, t) in enumerate(filas, 1):
            if t:
                articulos.append({'id': f'{ident}-{clave}', 'norma_id': ident, 'orden': i, 'numero': num, 'epigrafe': epi, 'ubicacion': ub, 'texto_vigente': t, 'derogado': False,
                                  'vigente_segun': f'Texto publicado por la Provincia de Santa Fe (alrededor de 2010), consultado el {dia}.', 'url': None})
            elif clave != 'partes' and not any(f[1].startswith(f'{num}.') for f in filas):
                avisos.append(f'{num} sin texto')
        voces.append({'fuente_tipo': 'norma', 'fuente_id': ident, 'voz_id': cct.CONVENIO, 'origen': 'ia', 'puntaje': None})
        print(numero, f"{len(arts)} artículos hasta el {arts[-1]['n']}, {len(finales)} anexos", *(f'\n    {x}' for x in avisos))
    if len({a['id'] for a in articulos}) != len(articulos):
        raise SystemExit('hay artículos repetidos')
    for nombre, x in [('normas', normas), ('articulos', articulos), ('fuente_voces', voces)]:
        (salida / f'{nombre}.json').write_text(json.dumps(x, ensure_ascii=False, indent=0), encoding='utf-8')
    print(len(normas), 'convenios,', len(articulos), 'artículos y anexos')


if __name__ == '__main__':
    if sys.argv[1] == 'bajar':
        bajar(Path(sys.argv[2]))
    else:
        armar(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
