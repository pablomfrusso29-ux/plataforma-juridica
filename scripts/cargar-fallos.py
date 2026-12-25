#!/usr/bin/env python3
"""Prepara la carga de la base de fallos: de PDF oficiales a SQL.

Uso: python3 scripts/cargar-fallos.py CARPETA > carga.sql

CARPETA tiene los PDF bajados del sitio oficial (juris-80079.pdf) y fichas.csv:
  id;tribunal;fecha;caratula;expediente;coleccion;tema;voces;url
con fecha DD/MM/AAAA y voces como códigos del tesauro separados por espacios.

Los fallos de familia (los que llevan una voz FAM-) se cargan con las partes en
iniciales, como los publica Juris. Si el texto nombra a las partes de otro caso
de familia, van en la columna opcional «tapar»: Nombre Apellido=N. A.|Otra=O.
De esos fallos no se guarda el PDF: la app enlaza al sitio oficial.

No descarga nada y no se conecta a ninguna base: escribe el SQL y lo revisa una
persona antes de correrlo. Los PDF y la carga no van al repositorio.

Un fallo solo sale con controlado_el si en sus páginas aparecen el expediente
(o el tomo y la página) y el apellido de la carátula. Los que no pasan se
informan y quedan fuera. La fecha se controla aparte cuando está manuscrita.

Los PDF escaneados se leen de nuevo con tesseract (paquete de español), porque
el texto que traen suele venir con palabras pegadas; quedan marcados «ocr».
"""

import csv
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()

# Voces que se agregan si el texto las trata: expresión y veces que tiene que aparecer.
VOCES_POR_TEXTO = [
    ('ADM-002', r'actos? administrativos?', 8),
    ('ADM-004', r'motivaci[oó]n|falta de fundamentaci[oó]n|debidamente motivad', 5),
    ('ADM-005', r'nulidad absoluta|nulidad del acto|vicios? del acto|acto nulo', 5),
    ('ADM-006', r'revocaci[oó]n|revocar (?:el|su|sus) (?:propio|acto|decreto|resoluci[oó]n)|estabilidad del acto', 6),
    ('ADM-010', r'debido proceso|derecho de defensa|derecho a ser o[ií]d', 5),
    ('ADM-011', r'd[ií]as h[aá]biles|plazos? perentorios?|extempor[aá]ne', 5),
    ('ADM-013', r'recurso jer[aá]rquico', 4),
    ('ADM-012', r'recurso de reconsideraci[oó]n', 4),
    ('ADM-015', r'reclamo administrativo|reclamo previo', 5),
    ('ADM-016', r'denuncia de ilegitimidad', 2),
    ('ADM-017', r'agotamiento de la v[ií]a|agotar la v[ií]a|v[ií]a administrativa', 4),
    ('ADM-020', r'licitaci[oó]n|licitatori', 6),
    ('ADM-022', r'contrato administrativo|contratos administrativos', 4),
    ('ADM-023', r'obra p[uú]blica', 6),
    ('ADM-025', r'empleo p[uú]blico|empleados? p[uú]blicos?|agentes? p[uú]blicos?|planta permanente', 4),
    ('ADM-026', r'sumario administrativo|cesant[ií]a|exoneraci[oó]n|sumariad[oa]', 6),
    ('ADM-027', r'personal contratado|personal transitorio|planta transitoria|per[ií]odo de prueba', 4),
    ('ADM-031', r'tierras? fiscal(?:es)?', 5),
    ('CAD-002', r'admisibilidad formal|inadmisibilidad de (?:la )?instancia|habilitaci[oó]n de la instancia', 3),
    ('CAD-003', r'plazo de caducidad|caducidad de la acci[oó]n|noventa d[ií]as', 4),
    ('CAD-004', r'lesividad', 4),
    ('CAD-010', r'amparo por mora', 3),
]


def correr(*orden, entorno=None):
    return subprocess.run(orden, check=True, capture_output=True, env=entorno).stdout


def llano(s):
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'\s+', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))


def es_escaneado(pdf, paginas):
    """Cada página es una imagen entera (una al menos por página)."""
    lista = correr('pdfimages', '-list', str(pdf)).decode('utf-8', 'replace').splitlines()[2:]
    con_imagen = {int(x.split()[0]) for x in lista if x.split() and int(x.split()[3]) > 1000}
    return len(con_imagen) >= paginas * 0.8


def leer_paginas(pdf):
    n = int(re.search(r'^Pages:\s+(\d+)', correr('pdfinfo', str(pdf)).decode('utf-8', 'replace'), re.M)[1])
    if not es_escaneado(pdf, n):
        texto = correr('pdftotext', '-enc', 'UTF-8', str(pdf), '-').decode('utf-8', 'replace')
        paginas = texto.split('\f')[:n]
        if sum(len(p.split()) for p in paginas) > 30 * n:
            return [limpiar(p) for p in paginas], 'digital'
    entorno = {**os.environ, 'OMP_THREAD_LIMIT': '1'}
    with tempfile.TemporaryDirectory() as tmp:
        correr('pdftoppm', '-r', '200', '-gray', str(pdf), f'{tmp}/p')
        imagenes = sorted(Path(tmp).glob('p*'), key=lambda p: int(re.search(r'(\d+)\.', p.name)[1]))
        with ThreadPoolExecutor(os.cpu_count() or 2) as hilos:
            paginas = list(hilos.map(
                lambda i: correr('tesseract', str(i), '-', '-l', 'spa', entorno=entorno).decode('utf-8', 'replace'), imagenes))
    return [limpiar(p) for p in paginas], 'ocr'


def leer_una_vez(carpeta, sha, pdf):
    """Leer un escaneado tarda: el texto queda en CARPETA/texto por si se vuelve a correr."""
    guardado = carpeta / 'texto' / f'{sha}.json'
    if guardado.exists():
        d = json.loads(guardado.read_text(encoding='utf-8'))
        return d['paginas'], d['calidad']
    paginas, calidad = leer_paginas(pdf)
    guardado.parent.mkdir(exist_ok=True)
    guardado.write_text(json.dumps({'calidad': calidad, 'paginas': paginas}, ensure_ascii=False), encoding='utf-8')
    return paginas, calidad


def limpiar(t):
    t = unicodedata.normalize('NFC', t.replace('\x00', '').replace('\f', ''))
    # Marcas de estilo de Word que no son letras (área de uso privado de Unicode).
    t = re.sub(r'[\ue000-\uf8ff]', '', t)
    # Palabra cortada al final del renglón: «adminis-\ntrativo».
    t = re.sub(r'(?<=[a-záéíóúñ])-\n\s*(?=[a-záéíóúñ])', '', t)
    return re.sub(r'\n\s*\n\s*(\n\s*)+', '\n\n', re.sub(r'[ \t]+', ' ', t)).strip()


def es_de_familia(ficha):
    return any(v.startswith('FAM-') for v in ficha['voces'].split())


def tapar(ficha, paginas):
    """Cambia por iniciales los nombres de la columna «tapar», aunque estén cortados en dos renglones."""
    for cambio in filter(None, (ficha.get('tapar') or '').split('|')):
        nombre, iniciales = cambio.split('=')
        patron = r'\s+'.join(re.escape(x) for x in nombre.split())
        paginas, veces = zip(*(re.subn(patron, iniciales, p) for p in paginas))
        if not sum(veces):
            sys.exit(f"{ficha['id']}: no encontré «{nombre}» para taparlo")
    return list(paginas)


def controlar_iniciales(ficha, todo):
    """Las dos partes tienen que figurar con esas iniciales y en ese orden."""
    fallas = []
    for parte in re.split(r'\s+[cs]/\s+', ficha['caratula'])[:2]:
        if re.search(r'[^\W\d_]{2}', parte):
            fallas.append(f'«{parte}» no está en iniciales')
        elif not re.search(r'(?<![a-z])' + r'[\s.,]*'.join(re.findall(r'[a-z]', llano(parte))) + r'(?![a-z])', todo):
            fallas.append(f'no aparece «{parte}»')
    return fallas


def controlar(ficha, paginas):
    """Motivos por los que el PDF no parece ser el fallo de la ficha."""
    todo = llano(' '.join(paginas))
    fallas = controlar_iniciales(ficha, todo) if es_de_familia(ficha) else []
    clave = re.sub(r'\(.*', '', re.split(r'\s+c/\s+', ficha['caratula'])[0]).strip()
    if not es_de_familia(ficha) and llano(clave) not in todo and llano(clave.split()[0]) not in todo:
        fallas.append(f'no aparece «{clave}»')
    for expediente in re.findall(r'\d+/\d+', ficha['expediente']):
        numero, anio = expediente.split('/')
        numero = f'{numero[:-3]}\\.?{numero[-3:]}' if len(numero) > 3 else numero
        if not re.search(rf'(?<!\d)0*{numero}(?:\s*/\s*(?:19|20)?{anio[-2:]}|\b)', todo):
            fallas.append(f'no aparece el expediente {expediente}')
    return fallas


def con_fecha(ficha, paginas):
    dia, mes, anio = (int(x) for x in ficha['fecha'].split('/'))
    todo = llano(' '.join(paginas))
    if re.search(rf'(?<!\d)0?{dia}[/.-]0?{mes}[/.-]{anio}', todo):
        return True
    return bool(re.search(rf'{MESES[mes - 1].replace("septiembre", "sep?tiembre")}.{{0,40}}{str(anio)[0]}\.?{str(anio)[1:]}', todo))


def sql(v):
    if v is None or v == '':
        return 'null'
    return "'" + str(v).replace("'", "''") + "'"


def main():
    carpeta = Path(sys.argv[1])
    fichas = list(csv.DictReader((carpeta / 'fichas.csv').open(encoding='utf-8'), delimiter=';'))
    print('begin;')
    listos = fuera = 0
    for f in fichas:
        pdf = carpeta / f"{f['id']}.pdf"
        if not pdf.exists():
            print(f"{f['id']}: falta el PDF", file=sys.stderr)
            fuera += 1
            continue
        sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
        paginas, calidad = leer_una_vez(carpeta, sha, pdf)
        paginas = tapar(f, paginas)
        ruta = None if es_de_familia(f) else f"{f['id']}.pdf"
        fallas = controlar(f, paginas)
        if fallas:
            print(f"{f['id']}: queda fuera, {'; '.join(fallas)}", file=sys.stderr)
            fuera += 1
            continue
        if not con_fecha(f, paginas):
            print(f"{f['id']}: fecha no leída, controlarla en el PDF ({f['fecha']}, {calidad})", file=sys.stderr)
        listos += 1
        url = f.get('url') or f"https://juris.justierradelfuego.gov.ar/fallo/{f['id'].split('-')[1]}"
        fecha = '-'.join(reversed(f['fecha'].split('/')))
        print(f"""insert into public.fallos (id, url, tribunal, fecha, caratula, expediente, coleccion, tema, paginas, texto_calidad, pdf_ruta, pdf_sha256, controlado_el)
values ({sql(f['id'])}, {sql(url)}, {sql(f['tribunal'])}, '{fecha}', {sql(f['caratula'])}, {sql(f['expediente'])}, {sql(f['coleccion'])}, {sql(f['tema'])}, {len(paginas)}, '{calidad}', {sql(ruta)}, '{sha}', now())
on conflict (id) do update set url = excluded.url, tribunal = excluded.tribunal, fecha = excluded.fecha, caratula = excluded.caratula,
  expediente = excluded.expediente, coleccion = excluded.coleccion, tema = excluded.tema, paginas = excluded.paginas,
  texto_calidad = excluded.texto_calidad, pdf_ruta = excluded.pdf_ruta, pdf_sha256 = excluded.pdf_sha256, controlado_el = excluded.controlado_el;""")
        # Las páginas se actualizan sin borrarlas: los pasajes ya controlados cuelgan de ellas.
        for n, texto in enumerate(paginas, 1):
            print(f"insert into public.fallo_paginas (fallo_id, pagina, texto) values ({sql(f['id'])}, {n}, {sql(texto) if texto else chr(39) * 2}) on conflict (fallo_id, pagina) do update set texto = excluded.texto;")
        todo = ' '.join(paginas)
        # Las voces por texto son de derecho administrativo: en familia solo van las de la ficha.
        voces = list(dict.fromkeys(f['voces'].split() + [
            codigo for codigo, patron, minimo in VOCES_POR_TEXTO if not es_de_familia(f) and len(re.findall(patron, todo, re.I)) >= minimo]))
        for codigo in voces:
            origen = 'manual' if codigo in f['voces'].split() else 'automatica'
            print(f"insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado) select 'fallo', {sql(f['id'])}, id, '{origen}', 'sugerida' from public.voces where codigo = '{codigo}' on conflict do nothing;")
    print('commit;')
    print(f'{listos} fallos listos, {fuera} fuera', file=sys.stderr)


if __name__ == '__main__':
    main()
