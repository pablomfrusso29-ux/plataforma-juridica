#!/usr/bin/env python3
"""Arma la carga de la Ley 24.240 y del Decreto 1798/94 (defensa del consumidor).

Uso:
  curl -L -o ley.html https://www.argentina.gob.ar/normativa/nacional/ley-24240-638/actualizacion
  curl -L -o decreto.html https://www.argentina.gob.ar/normativa/nacional/decreto-1798-1994-13734/actualizacion
  python3 scripts/consumidor-desde-infoleg.py ley.html decreto.html

Argentina.gob.ar publica el mismo «texto actualizado» que InfoLEG. El enlace que
queda en cada artículo es el de InfoLEG. El script escribe
supabase/datos/defensa_consumidor.sql y no toca la base.

Lo que el Poder Ejecutivo vetó no queda como vigente: se saca del texto y se
guarda en texto_original. Si el texto oficial cambia y algún control no da,
termina con error y no escribe nada.
"""

import html
import re
import sys
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / 'supabase' / 'datos' / 'defensa_consumidor.sql'
INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet'
URL_LEY = f'{INFOLEG}/anexos/0-4999/638/texact.htm'
URL_DECRETO = f'{INFOLEG}/anexos/10000-14999/13734/texact.htm'

ARTICULO = re.compile(r'^ART[IÍ]CULO (\d+)\s*[º°]?\s*(bis|ter|qu[aá]ter)?\s*[.:]*\s*[—–-]*\s*(.*)$')
NOTA = re.compile(
    r'\((?:Art[ií]culo|Nota Infoleg|La parte del|[UÚ]ltimo p[aá]rrafo|Segundo p[aá]rrafo|Inciso|P[aá]rrafo)\b.*\)$')
NIVEL = re.compile(r'^(TITULO|CAPITULO) ([IVXLC]+)$')

# Fragmentos vetados que el texto actualizado sigue mostrando.
VETADOS = {
    '30 bis': [
        r'\nLos entes residuales de las empresas estatales .*$',
    ],
    '56': [
        r' En los estudios sobre controles de calidad, previo a su divulgación, .*?reglamentación;(?=;)',
    ],
}
NOTAS_PROPIAS = {
    '30 bis': 'Se sacaron los párrafos cuarto y quinto, vetados por el Decreto 270/97.',
    '56': 'Se sacó la parte del inciso g) vetada por el Decreto 2089/93.',
    '63': 'Sigue vigente: la Ley 26.361 lo derogaba, pero el Decreto 565/2008 vetó esa derogación.',
}


def terminar(mensaje):
    sys.exit(f'ERROR: {mensaje}')


def renglones(ruta):
    s = Path(ruta).read_text(encoding='utf-8')
    s = re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->', '', s)
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'<br ?/?>|</p>|</div>|</h\d>|</li>|</td>', '\n', s)
    t = html.unescape(re.sub(r'<[^>]+>', '', s))
    return [re.sub(r'\s+', ' ', r).strip() for r in t.split('\n') if r.strip()]


# Los encabezados están en mayúsculas y sin acentos.
ACENTOS = {
    'titulo': 'título', 'capitulo': 'capítulo', 'proteccion': 'protección', 'informacion': 'información',
    'prestacion': 'prestación', 'publicos': 'públicos', 'credito': 'crédito', 'terminos': 'términos',
    'clausulas': 'cláusulas', 'aplicacion': 'aplicación', 'educacion': 'educación',
}


def titular(t):
    t = ' '.join(ACENTOS.get(p, p) for p in t.lower().split(' '))
    return t[:1].upper() + t[1:]


def separar(filas, comienzo, final):
    """Devuelve [numero, ubicacion, renglones, notas] por artículo."""
    try:
        i = next(k for k, r in enumerate(filas) if r == comienzo) + 1
        f = next(k for k in range(i, len(filas)) if filas[k].startswith(final))
    except StopIteration:
        terminar(f'no se encontró el comienzo o el final ({comienzo})')
    arts, nivel, k = [], {}, i
    while k < f:
        r = filas[k]
        if m := NIVEL.match(r):
            if m[1] == 'TITULO':
                nivel = {}
            nivel[m[1]] = f'{titular(m[1])} {m[2]}: {titular(filas[k + 1])}'
            k += 2
            continue
        if m := ARTICULO.match(r):
            numero = m[1] + (f' {m[2]}' if m[2] else '')
            arts.append([numero, ' · '.join(nivel.values()) or 'Anexo I', [], []])
            r = m[3]
        if not arts:
            terminar(f'renglón antes del primer artículo: {r[:60]}')
        if m := NOTA.search(r):
            arts[-1][3].append(m[0][1:-1].strip())
            r = r[:m.start()].strip()
        if r:
            arts[-1][2].append(r)
        k += 1
    return arts


def epigrafe_de(texto):
    """«Garantías. Cuando se…» → («Garantías», «Cuando se…»)."""
    primero, _, resto = texto.partition('\n')
    partes = re.split(r'(?<=\.)\s+', primero)
    titulo = []
    while partes and len(partes[0]) <= 75 and partes[0].endswith('.') and not re.match(
            r'(La|El|Los|Las|Es|Si|Se|No|En|Cuando|Quienes|Para) (?!Público)', partes[0]):
        titulo.append(partes.pop(0))
    cuerpo = ' '.join(partes) + (f'\n{resto}' if resto else '')
    if not titulo or not cuerpo.strip():
        return None, texto
    nombre = ' '.join(titulo).rstrip('.')
    return (titular(nombre) if nombre.isupper() else nombre), cuerpo.strip()


def sql(v):
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, int):
        return str(v)
    return "'" + v.replace("'", "''") + "'"


def clave(numero):
    n, _, sufijo = numero.partition(' ')
    return f'{int(n):03d}' + (f'-{sufijo.replace("á", "a")}' if sufijo else '')


def filas_de(norma, arts, url):
    filas = []
    for orden, (numero, ubicacion, cuerpo, notas) in enumerate(arts, 1):
        texto = '\n'.join(cuerpo)
        original = None
        derogado = any(n.startswith('Artículo derogado') for n in notas) and not (norma.startswith('ley') and numero == '63')
        epigrafe = None
        if norma.startswith('ley'):
            epigrafe, texto = epigrafe_de(texto)
            for patron in VETADOS.get(numero, []):
                nuevo, n = re.subn(patron, '', texto, flags=re.S)
                if n != 1:
                    terminar(f'art. {numero}: no se encontró el fragmento vetado')
                original, texto = original or texto, nuevo
            texto = re.sub(r'\.;+', ';', texto)
        segun = ['Texto actualizado de InfoLEG'] + [n.rstrip('.') for n in notas]
        if norma.startswith('ley') and numero in NOTAS_PROPIAS:
            segun.append(NOTAS_PROPIAS[numero].rstrip('.'))
        if not texto and not derogado:
            terminar(f'{norma} art. {numero}: sin texto')
        filas.append((f'{norma}-{clave(numero)}', norma, orden, numero, epigrafe, ubicacion,
                      texto or None, original, derogado, '. '.join(segun) + '.', url))
    return filas


def lista(filas):
    return ',\n'.join('  (' + ', '.join(map(sql, f)) + ')' for f in filas)


def cargas(normas, articulos, refs):
    """Las tres sentencias de carga. Se pueden repetir sin duplicar nada."""
    return f"""insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, promulgacion, publicacion, nota, url, orden) values
{lista(normas)}
on conflict (id) do update set tipo = excluded.tipo, titulo = excluded.titulo, ambito = excluded.ambito, sancion = excluded.sancion,
  promulgacion = excluded.promulgacion, publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url, orden = excluded.orden;

insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, ubicacion, texto_vigente, texto_original, derogado, vigente_segun, url) values
{lista(articulos)}
on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe, ubicacion = excluded.ubicacion,
  texto_vigente = excluded.texto_vigente, texto_original = excluded.texto_original, derogado = excluded.derogado,
  vigente_segun = excluded.vigente_segun, url = excluded.url;

insert into public.biblioteca_referencias (norma_id, categoria, titulo, texto, url, fecha, consultada_el)
select v.norma_id, v.categoria, v.titulo, v.texto, v.url, v.fecha::date, date '2026-12-24'
from (values
{lista(refs)}
) v(norma_id, categoria, titulo, texto, url, fecha)
where not exists (
  select 1 from public.biblioteca_referencias r where r.norma_id = v.norma_id and r.categoria = v.categoria and r.titulo = v.titulo
);
"""


NOTA_LEY = (
    'Texto actualizado de InfoLEG, con las modificaciones ya incorporadas. Es de orden público y rige en todo el país '
    '(art. 65). El procedimiento de los primeros párrafos del art. 45 es el de la autoridad nacional: su último párrafo '
    'deja que cada provincia dicte el suyo, y en Tierra del Fuego hay que mirar la Ley provincial 962. El recurso directo '
    'y el depósito previo de la multa también están en el art. 45. El Decreto 2089/93 vetó partes de la ley en 1993; '
    'los arts. 13 y 40 se incorporaron después por la Ley 24.999.')
NOTA_DECRETO = (
    'Reglamenta la Ley 24.240: cada artículo del Anexo I reglamenta el del mismo número. Texto actualizado de InfoLEG, '
    'con el Decreto 377/2026, que agregó el pago reducido de la multa (art. 45 inc. c). No se cargan los artículos que '
    'dicen «Sin reglamentar» ni los tres que remiten al veto de 1993 (13, 40 y 54). Es la reglamentación nacional: '
    'para una multa provincial hay que confirmar qué dispone la Provincia.')

# (norma, título, qué hizo, id en InfoLEG, fecha de publicación)
LEY, DEC = 'ley-nac-24240', 'dto-nac-1798-94'
MODIFICATORIAS = [
    (LEY, 'Decreto 2089/1993', 'Promulga la ley y veta total o parcialmente los arts. 10, 11, 13, 14, 31, 40, 52, 53, 54 y 56.', 17723, '1993-10-15'),
    (LEY, 'Ley 24.568', 'Sustituyó el art. 31. Hoy rige el texto de la Ley 26.361.', 29218, '1995-10-31'),
    (LEY, 'Ley 24.787', 'Incorporó los arts. 10 bis y 30 bis, y párrafos de los arts. 8 y 25.', 42463, '1997-04-02'),
    (LEY, 'Ley 24.999', 'Incorporó los arts. 13 y 40 y sustituyó los arts. 11 y 14.', 52068, '1998-07-30'),
    (LEY, 'Ley 26.361', 'Reforma general: garantía, trato digno (art. 8 bis), daño punitivo (art. 52 bis), sanciones y acciones colectivas, entre otros.', 139252, '2008-04-07'),
    (LEY, 'Ley 26.993', 'Sustituyó los arts. 36 y 45 (procedimiento y recurso directo) e incorporó el art. 54 bis.', 235275, '2014-09-19'),
    (LEY, 'Ley 26.994', 'Sustituyó los arts. 1, 8, 40 bis y 50, desde el 1 de agosto de 2015.', 235975, '2014-10-08'),
    (LEY, 'Ley 27.250', 'Sustituyó el art. 4 (información).', 262686, '2016-06-14'),
    (LEY, 'Ley 27.265', 'Incorporó el art. 10 quáter (baja sin cargo).', 264483, '2016-08-17'),
    (LEY, 'Ley 27.266', 'Sustituyó el art. 38 (contratos de adhesión).', 264485, '2016-08-17'),
    (LEY, 'Ley 27.701', 'Sustituyó el art. 47: la multa se mide en canastas básicas.', 375860, '2022-12-01'),
    (DEC, 'Decreto 561/1999', 'Incorporó el segundo párrafo del art. 32 inc. a).', 57825, '1999-05-28'),
    (DEC, 'Ley 26.994', 'Derogó el art. 37 de la reglamentación, desde el 1 de agosto de 2015.', 235975, '2014-10-08'),
    (DEC, 'Decreto 377/2026', 'Incorporó el art. 45 inc. c): pago del 50 % de la multa dentro de los 10 días hábiles si se la consiente.', 426028, '2026-05-22'),
]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    ley = separar(renglones(sys.argv[1]), 'El Senado y Cámara de Diputados de la Nación Argentina reunidos en Congreso, etc., sancionan con fuerza de Ley:', 'DADA EN LA SALA')
    # El art. 66 quedó repetido: el segundo es el de forma («Comuníquese»).
    if [a[0] for a in ley[-2:]] != ['66', '66'] or not ley[-1][2][0].startswith('Comuníquese'):
        terminar('el final de la ley no es el esperado')
    ley.pop()
    esperado = [str(n) for n in range(1, 67)]
    for base, extra in (('8', ['8 bis']), ('10', ['10 bis', '10 ter', '10 quáter']), ('30', ['30 bis']),
                        ('40', ['40 bis']), ('52', ['52 bis']), ('54', ['54 bis'])):
        i = esperado.index(base) + 1
        esperado[i:i] = extra
    if [a[0] for a in ley] != esperado:
        terminar(f'artículos de la ley: {[a[0] for a in ley]}')

    decreto = separar(renglones(sys.argv[2]), 'REGLAMENTACION DE LA LEY DE DEFENSA DEL CONSUMIDOR Nº 24.240', 'Acerca de esta norma')
    if [a[0] for a in decreto] != [str(n) for n in range(1, 67)]:
        terminar(f'artículos del decreto: {[a[0] for a in decreto]}')
    if not any('377/2026' in n for a in decreto for n in a[3]):
        terminar('el decreto no trae la reforma de 2026')
    decreto = [a for a in decreto if not (a[2] and re.match(r'(Sin reglamentar|Observado por el Decreto)', a[2][0]))]

    f_ley = filas_de('ley-nac-24240', ley, URL_LEY)
    f_dec = filas_de('dto-nac-1798-94', decreto, URL_DECRETO)

    normas = [
        ('ley-nac-24240', 'Ley', 'Ley 24.240 — Defensa del Consumidor', 'Nacional', '22/09/1993', '13/10/1993', '15/10/1993', NOTA_LEY, URL_LEY, 20),
        ('dto-nac-1798-94', 'Decreto', 'Decreto 1798/94 — Reglamentación de la Ley 24.240', 'Nacional', '13/10/1994', None, '18/10/1994', NOTA_DECRETO, URL_DECRETO, 21),
    ]
    refs = [(n, 'Modificatoria', t, x, f'{INFOLEG}/verNorma.do?id={i}', f) for n, t, x, i, f in MODIFICATORIAS]
    salida = f"""-- Generado por scripts/consumidor-desde-infoleg.py: no editar a mano.
-- Defensa del consumidor: Ley 24.240 y Decreto reglamentario 1798/94, textos actualizados.
-- {URL_LEY}
-- {URL_DECRETO}

{cargas(normas, f_ley + f_dec, refs)}"""
    DESTINO.write_text(salida, encoding='utf-8')
    print(f'Ley 24.240: {len(f_ley)} artículos. Decreto 1798/94: {len(f_dec)}. Modificatorias: {len(refs)}.')


if __name__ == '__main__':
    main()
