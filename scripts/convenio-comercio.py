"""Pasa a artículos el convenio colectivo 130/75 (empleados de comercio) desde el PDF que publica FAECYS.

InfoLEG no publica los convenios anteriores a 2005. FAECYS, la federación que lo firma, publica el texto
en https://www.faecys.org.ar/convencion-colectiva-de-trabajo-no-13075/. Hace falta pdftotext.

    python3 scripts/convenio-comercio.py cct130_75.pdf <salida> DD/MM/AAAA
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

ID = 'cct-nac-130-75'
URL = 'https://www.faecys.org.ar/convencion-colectiva-de-trabajo-no-13075/'
# Acuerdos que FAECYS publica a continuación del convenio: cómo empieza cada uno y su título.
ACUERDOS = [
    ('SISTEMA DE RETIRO COMPLEMENTARIO', 'Sistema de retiro complementario: acta del 21/06/1991'),
    ('JUBILACIÓN PRIVADA PROTOCOLO DEL', 'Jubilación privada: protocolo del 21/06/1991'),
    ('JUBILACIÓN PRIVADA, PROTOCOLO MODIFICATORIO', 'Jubilación privada: acuerdo del 12/09/1991 que modifica el acta'),
    ('JUBILACIÓN PRIVADA, MODIFICACIONES AL PROTOCOLO', 'Jubilación privada: acuerdo del 12/09/1991 que modifica el protocolo'),
    ('JUBILACION PRIVADA, PROTOCOLO ADICIONAL', 'Jubilación privada: puesta en marcha del plan, 12/09/1991'),
    ('MODIFICACIÓN DEL ARTICULO 100', 'Modificación del artículo 100: acuerdo del 21/06/1991'),
    ('NEGOCIACIÓN POR RAMAS DE ACTIVIDAD', 'Negociación por ramas de actividad: acuerdo del 22/03/1993'),
]
NOTA = ('FAECYS con las cámaras empresarias de comercio y servicios. Firmado el 25 de julio de 1975. Texto que publica FAECYS, que omite las escalas y '
        'los importes de 1975 (los marca con un asterisco entre paréntesis) y resume en el artículo 100 el acuerdo de 1991 que lo reemplazó; ese acuerdo va completo como anexo. No incorpora los acuerdos '
        'posteriores a 1993, sobre todo los salariales. Antes de citarlo, cotejá en convenios.trabajo.gob.ar. Fuente: FAECYS, faecys.org.ar.')
EMPIEZA = re.compile(r'(Art\s?\.|CAPITULO |[a-zñ]\)\s|\d{1,2}[)º]\s|[-•]\s|(PRIMERO|SEGUNDO|TERCERO|CUARTO):)')


def parrafos(texto):
    salida, corte, corto = [], True, False
    for r in texto.replace('\f', '\n').split('\n'):
        t = re.sub(r'\s+', ' ', r).strip()
        if not re.search(r'\w', t):
            corte = True
            continue
        ultimo = salida[-1] if salida else ''
        # Un renglón en blanco en medio de una oración es un salto de página.
        punto = salida and re.search(r'[.:;)]$', ultimo) and (corto or len(r) - len(r.lstrip()) > 4) and (t[0].isupper() or re.match(r'de \d', t))
        sigue = salida and not punto and not cct.titulo(ultimo) and not EMPIEZA.match(t) and not (cct.titulo(t) and len(t) > 4) and not (corte and (re.search(r'[.:;]\W*$', ultimo) or t[0].isupper()))
        if sigue or (salida and not corte and cct.titulo(ultimo) and cct.titulo(t) and not ultimo.startswith('CAPITULO') and not t.startswith('CAPITULO')):
            salida[-1] += ' ' + t
        else:
            salida.append(t)
        corte, corto = False, len(r.rstrip()) < 76
    return salida


def main(pdf, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    texto = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], capture_output=True, text=True, check=True).stdout
    cortes = []
    for inicio, _ in ACUERDOS:
        lugares = [m.start() for m in re.finditer(r'(?m)^[ \f]*' + r'\s+'.join(map(re.escape, inicio.split())), texto)]
        if len(lugares) != 1:
            raise SystemExit(f'«{inicio}» aparece {len(lugares)} veces')
        cortes.append(lugares[0])
    if cortes != sorted(cortes):
        raise SystemExit('los acuerdos no están en el orden esperado')
    # separar() espera la resolución que homologa antes del convenio; acá no la hay.
    falsa = ['Resolución'] * 9 + ['Comuníquese, publíquese y archívese.']
    avisos = []
    previo, arts, anexos = cct.separar(falsa + parrafos(texto[:cortes[0]]), avisos)
    if [a['n'] for a in arts] != list(range(1, 108)) or anexos or avisos:
        raise SystemExit(f"revisar: {[a['n'] for a in arts]} {avisos}")
    tildes = cct.cod.acentos(arts)
    filas = [('partes', 'Encabezado', 'Partes y antecedentes', None, '\n'.join(previo))]
    for a in arts:
        # «Los empleadores abonarán a los cajeros/as incs. a)…» es el texto, no un epígrafe.
        a['partes'][0] = a['partes'][0].lstrip(' °.-')
        epi = None if not a['epigrafe'] and re.match(r'(El|Los|Las) ', a['partes'][0]) else cct.epigrafe_de(a)
        filas.append((f"{a['n']:03d}", str(a['n']), cct.cod.titular(epi, tildes) if epi else None,
                      cct.romanos(cct.cod.titular(a['ubicacion'], tildes)) if a['ubicacion'] else None, '\n'.join(a['partes']).strip()))
    for k, ((_, titulo), a, b) in enumerate(zip(ACUERDOS, cortes, [*cortes[1:], len(texto)]), 1):
        filas.append((f'anexo-{k}', f'Anexo {k}', titulo, 'Acuerdos posteriores', '\n'.join(parrafos(texto[a:b]))))
    norma = {'id': ID, 'tipo': 'Convenio colectivo', 'titulo': 'Convenio colectivo 130/75 — Comercio: empleados', 'ambito': 'Nacional', 'sancion': '25/07/1975', 'publicacion': None,
             'nota': NOTA, 'url': URL, 'orden': 199}
    articulos = [{'id': f'{ID}-{clave}', 'norma_id': ID, 'orden': i, 'numero': n, 'epigrafe': epi, 'ubicacion': ub, 'texto_vigente': t, 'derogado': False,
                  'vigente_segun': f'Texto publicado por FAECYS, consultado el {dia}.', 'url': None} for i, (clave, n, epi, ub, t) in enumerate(filas, 1)]
    if vacios := [a['numero'] for a in articulos if not a['texto_vigente']]:
        raise SystemExit(f'sin texto: {vacios}')
    voces = [{'fuente_tipo': 'norma', 'fuente_id': ID, 'voz_id': cct.CONVENIO, 'origen': 'ia', 'puntaje': None}]
    for nombre, x in [('normas', [norma]), ('articulos', articulos), ('fuente_voces', voces)]:
        (salida / f'{nombre}.json').write_text(json.dumps(x, ensure_ascii=False, indent=0), encoding='utf-8')
    print(len(articulos), 'artículos y anexos')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
