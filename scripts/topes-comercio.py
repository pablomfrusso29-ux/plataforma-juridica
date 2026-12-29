"""Topes del artículo 245 de la Ley de Contrato de Trabajo para empleados de comercio (convenio 130/75).

Cada disposición que fija promedios y topes entra como una norma: su parte dispositiva y, como anexo,
la tabla del PDF oficial. Se leen la página de argentina.gob.ar (<página>.html) y su anexo
(<página>_disp…-1*.pdf); hace falta pdftotext.

    python3 scripts/topes-comercio.py <carpeta con las páginas> <carpeta con los PDF> <salida> DD/MM/AAAA
"""
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location('convenios', Path(__file__).with_name('convenios-colectivos.py'))
cct = importlib.util.module_from_spec(_s)
_s.loader.exec_module(cct)

RIO_GRANDE = {408795, 400495, 391119, 390638, 383283}
NACIONALES = {428153, 414130, 412692, 410249, 410096, 404303, 402740, 400181, 399961, 399932, 394208, 389732}
# Lo que otra disposición dejó sin efecto, visto en su texto.
NOTAS = {
    410249: 'Reemplaza los importes de septiembre de 2024 que había fijado la Disposición 12/2025.',
    410096: 'La Disposición 46/2025 dejó sin efecto los importes de septiembre de 2024 y fijó otros. El PDF oficial pone 10/10/2024 en el último renglón.',
    402740: 'Reemplaza el importe general de mayo de 2024 que había fijado la Disposición 150/2024.',
    400181: 'La Disposición 358/2024 dejó sin efecto el importe general de mayo de 2024 y fijó otro.',
    394208: 'Reemplaza los importes de octubre de 2023 que había fijado la Disposición 730/2023.',
    389732: 'La Disposición 1069/2023 dejó sin efecto los importes de octubre de 2023 y fijó otros.',
    390638: 'Dejó sin efecto los importes de abril, mayo y junio de 2022 que había fijado la Disposición 1023/2022.',
}
FILA = re.compile(r'^(\d{2}/\d{2}/\d{4})\s+\$?\s*([\d.]+,\d{2})\s+\$?\s*([\d.]+,\d{2})$')
INDEMNIZACION, DISPONE = 1232, re.compile(r'^(DISPONE|RESUELVE)\s*:?$', re.I)


def tabla(pdf):
    texto = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], capture_output=True, text=True, check=True).stdout
    if '130/75' not in texto:
        raise SystemExit(f'{pdf.name}: no nombra el convenio 130/75')
    filas, alcance = [], None
    for r in (re.sub(r'\s+', ' ', x).strip() for x in texto.split('\n')):
        if m := re.match(r'Alcance: (.+)$', r):
            alcance = m[1]
        elif m := FILA.match(r):
            promedio, tope = (round(float(x.replace('.', '').replace(',', '.')) * 100) for x in m.groups()[1:])
            if abs(tope - 3 * promedio) > 100:  # hasta un peso, por redondeo del original
                raise SystemExit(f'{pdf.name}: el tope no es tres veces el promedio en «{r}»')
            filas.append((alcance, *m.groups()))
    if not filas or len(filas) != len(re.findall(r'(?m)^\s*\d{2}/\d{2}/\d{4}\s+\$', texto)):
        raise SystemExit(f'{pdf.name}: revisar la tabla')
    return filas


def main(paginas, anexos, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, voces = [], [], []
    for i, pagina in enumerate(sorted(NACIONALES | RIO_GRANDE, reverse=True)):
        filas = cct.renglones(paginas / f'{pagina}.html')
        ficha = {k: next(t for t in filas[:12] if t.startswith(k)).split(':', 1)[1].strip().replace('-', '/') for k in ('Sanción', 'Publicada')}
        nombre = next(t for t in filas if re.match(r'Disposici[oó]n \d+/\d{4}$', t))
        numero, anio = re.findall(r'\d+', nombre)
        pdfs = [p for p in sorted(anexos.glob(f'{pagina}_*.pdf')) if 'Tope indemnizatorio' in subprocess.run(['pdftotext', '-layout', str(p), '-'], capture_output=True, text=True).stdout]
        if len(pdfs) != 1:
            raise SystemExit(f'{pagina}: {len(pdfs)} anexos con tabla')
        datos = tabla(pdfs[0])
        zona = 'Río Grande' if pagina in RIO_GRANDE else 'nacional'
        nid = f'dis-nac-{numero}-{anio[2:]}'
        fechas = sorted({f[1] for f in datos}, key=lambda f: (f[6:], f[3:5], -int(f[:2])))
        desde = fechas[0] if len(fechas) == 1 else f'{fechas[0]} a {fechas[-1]}'
        nota = (f'Fija el tope del artículo 245 de la Ley de Contrato de Trabajo. Acuerdo {"del Centro de Empleados de Comercio de Río Grande" if zona == "Río Grande" else "nacional de FAECYS"} en el marco del convenio 130/75. '
                f'{"" if zona == "Río Grande" else "La tabla trae un renglón propio para Chubut, Santa Cruz y Tierra del Fuego. " if any("tierra del fuego" in (f[0] or "").lower() for f in datos) else ""}'
                f'{NOTAS.get(pagina, "")} Importes vigentes desde la fecha que indica la tabla: controlá si hay un tope posterior.').replace('  ', ' ')
        normas.append({'id': nid, 'tipo': 'Disposición', 'titulo': f'{nombre} — Tope indemnizatorio de Comercio (convenio 130/75), {zona}, {desde}', 'ambito': 'Nacional',
                       'sancion': ficha['Sanción'], 'publicacion': ficha['Publicada'], 'nota': nota, 'url': cct.SITIO % pagina, 'orden': 300 + i})
        k = next(k for k, t in enumerate(filas) if DISPONE.match(t))
        arts = []
        for t in filas[k + 1:]:
            if t.startswith('NOTA:') or re.match(r'e\. \d', t):
                break
            if m := cct.ARTICULO.match(t):
                arts.append([str(cct.numero_de(m)), None, m[5]])
            elif not re.search(r'Comuníquese', arts[-1][2]):
                arts[-1][2] += '\n' + t
        con_alcance = any(f[0] for f in datos)
        cabeza = ['Alcance'] * con_alcance + ['Desde', 'Promedio de las remuneraciones', 'Tope indemnizatorio']
        renglones = [' | '.join(cabeza)] + [' | '.join([f[0] or ''] * con_alcance + [f[1], f'$ {f[2]}', f'$ {f[3]}']) for f in datos]
        arts.append(['Anexo', 'Promedio de las remuneraciones y tope indemnizatorio', '\n'.join(renglones)])
        for orden, (n, epi, texto) in enumerate(arts, 1):
            aid = f'{nid}-anexo-1' if n == 'Anexo' else f'{nid}-{int(n):03d}'
            articulos.append({'id': aid, 'norma_id': nid, 'orden': orden, 'numero': n, 'epigrafe': epi, 'ubicacion': None, 'texto_vigente': texto, 'derogado': False,
                              'vigente_segun': f'Texto publicado por InfoLEG en argentina.gob.ar, consultado el {dia}.' + (f' {NOTAS[pagina]}' if n == 'Anexo' and pagina in NOTAS else ''), 'url': None})
        voces.append({'fuente_tipo': 'norma', 'fuente_id': nid, 'voz_id': INDEMNIZACION, 'origen': 'ia', 'puntaje': None})
    for nombre, x in [('normas', normas), ('articulos', articulos), ('fuente_voces', voces)]:
        (salida / f'{nombre}.json').write_text(json.dumps(x, ensure_ascii=False, indent=0), encoding='utf-8')
    print(len(normas), 'disposiciones,', len(articulos), 'artículos')


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:4]), sys.argv[4])
