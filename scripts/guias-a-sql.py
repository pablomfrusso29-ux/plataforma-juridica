#!/usr/bin/env python3
"""Arma supabase/datos/guias.sql con las guías de supabase/datos/guias/*.md,
que son las de Tierra del Fuego, y las de cada provincia, en supabase/datos/guias/<jurisdicción>/*.md.

Uso:
  python3 scripts/guias-a-sql.py

Cada guía sigue el molde _molde.md. Si le falta una parte, un dato del
encabezado o quedó un comentario del molde, termina con error.
"""

import re
import sys
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'
CLAVES = ['materia', 'titulo', 'estado', 'alias', 'articulos']


def partes(texto):
    return re.findall(r'^## (.+)$', texto, re.M)


def leer(ruta):
    m = re.match(r'---\n(.*?)\n---\n(.*)$', ruta.read_text(), re.S)
    if not m:
        sys.exit(f'{ruta.name}: falta el encabezado entre ---')
    datos = dict((c.strip(), v.strip()) for c, v in (r.split(':', 1) for r in m.group(1).split('\n')))
    faltan = [c for c in CLAVES if c not in datos]
    if faltan:
        sys.exit(f"{ruta.name}: falta {', '.join(faltan)} en el encabezado")
    return datos, m.group(2).strip()


def ids(texto):
    """«ley-tdf-141 127, 134; cp-tdf 48» → ['ley-tdf-141-127', …]; «66.2» → '…-066-02'. Lo que no es un número, como «anexo-i-punto-2», va tal cual."""
    salida = []
    for grupo in filter(None, (g.strip() for g in texto.split(';'))):
        norma, numeros = grupo.split(' ', 1)
        for n in numeros.split(','):
            if not re.fullmatch(r'[\d.]+', n.strip()):
                salida.append(f'{norma}-{n.strip()}')
                continue
            articulo, *incisos = n.strip().split('.')
            salida.append(f'{norma}-{int(articulo):03d}' + ''.join(f'-{int(i):02d}' for i in incisos))
    return salida


def lit(v):
    return "'" + v.replace("'", "''") + "'"


def arreglo(xs):
    return 'array[' + ', '.join(lit(x) for x in xs) + ']::text[]'


if __name__ == '__main__':
    molde = partes(leer(DATOS / 'guias' / '_molde.md')[1])
    salida = ['-- Generado por scripts/guias-a-sql.py desde supabase/datos/guias: no editar a mano.\n', 'begin;\n']
    for ruta in sorted((DATOS / 'guias').glob('[a-z]*.md')) + sorted((DATOS / 'guias').glob('*/[a-z]*.md')):
        jurisdiccion = 'tdf' if ruta.parent.name == 'guias' else ruta.parent.name
        datos, cuerpo = leer(ruta)
        if datos['materia'] != ruta.stem:
            sys.exit(f"{ruta.name}: la materia del encabezado es «{datos['materia']}»")
        if partes(cuerpo) != molde:
            sys.exit(f'{ruta.name}: las partes no son las del molde: {molde}')
        if '<!--' in cuerpo:
            sys.exit(f'{ruta.name}: quedó un comentario del molde')
        if datos['estado'] not in ('borrador', 'vigente'):
            sys.exit(f"{ruta.name}: estado desconocido «{datos['estado']}»")
        alias = [a.strip() for a in datos['alias'].split(',') if a.strip()]
        salida.append(
            'insert into public.guias_materia (jurisdiccion, materia, titulo, alias, articulos, contenido, estado) values (\n  '
            + ',\n  '.join(
                [lit(jurisdiccion), lit(datos['materia']), lit(datos['titulo']), arreglo(alias), arreglo(ids(datos['articulos'])), lit(cuerpo), lit(datos['estado'])]
            )
            + '\n) on conflict (materia, jurisdiccion) do update set titulo = excluded.titulo, alias = excluded.alias,\n'
            '  articulos = excluded.articulos, contenido = excluded.contenido, estado = excluded.estado, actualizada_at = now();\n'
        )
        print(f"{jurisdiccion} · {ruta.stem}: {datos['estado']}", file=sys.stderr)
    salida.append('commit;')
    (DATOS / 'guias.sql').write_text('\n'.join(salida) + '\n')
