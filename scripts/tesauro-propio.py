#!/usr/bin/env python3
"""Genera la migración del tesauro propio desde supabase/datos/tesauro_propio.txt.

Uso: python3 scripts/tesauro-propio.py > supabase/migrations/20261227000000_tesauro_propio.sql

Las voces nuevas toman ids desde 1001 y códigos con guion (CON-001) para no
chocar con las del tesauro anterior (ids 1 a 515, códigos con punto), que se
retiran con activa = false. No se borran: las voces que ya tenían fuentes
quedan en la base, pero la app solo muestra las activas.
"""

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'supabase' / 'datos' / 'tesauro_propio.txt'
PRIMER_ID = 1001


def leer():
    voces = []
    materia = prefijo = None
    raiz_id = None
    n = 0
    for nro, linea in enumerate(ORIGEN.read_text(encoding='utf-8').splitlines(), 1):
        linea = linea.strip()
        if not linea or linea.startswith('#'):
            continue
        if linea.startswith('@'):
            partes = [p.strip() for p in linea[1:].split('|')]
            if len(partes) != 3:
                sys.exit(f'línea {nro}: la materia lleva PREFIJO | Materia | Nota')
            prefijo, materia, nota = partes
            n = 0
            raiz_id = PRIMER_ID + len(voces)
            voces.append(dict(id=raiz_id, codigo=f'{prefijo}-000', nombre=materia, materia=materia,
                              nota_alcance=nota, sinonimos=[], relacionadas=[], padre_id=None))
            continue
        if materia is None:
            sys.exit(f'línea {nro}: voz antes de la primera materia')
        partes = [p.strip() for p in linea.split('|')]
        if len(partes) < 3 or len(partes) > 4:
            sys.exit(f'línea {nro}: la voz lleva Nombre | sinónimos | nota [| relacionadas]')
        lista = lambda s: [x.strip() for x in s.split(';') if x.strip()]
        n += 1
        voces.append(dict(id=PRIMER_ID + len(voces), codigo=f'{prefijo}-{n:03d}', nombre=partes[0], materia=materia,
                          nota_alcance=partes[2] or None, sinonimos=lista(partes[1]),
                          relacionadas=lista(partes[3]) if len(partes) == 4 else [], padre_id=raiz_id))
    return voces


def validar(voces):
    nombres = {}
    for v in voces:
        clave = v['nombre'].lower()
        if clave in nombres and v['padre_id'] is not None:
            sys.exit(f"voz repetida: {v['nombre']} ({nombres[clave]} y {v['codigo']})")
        nombres.setdefault(clave, v['codigo'])
    faltan = sorted({r for v in voces for r in v['relacionadas'] if r.lower() not in nombres})
    if faltan:
        sys.exit('relacionadas que no son voces: ' + ', '.join(faltan))


def sql_texto(s):
    return 'null' if s is None else "'" + s.replace("'", "''") + "'"


def sql_lista(xs):
    return "'{}'::text[]" if not xs else 'array[' + ', '.join(sql_texto(x) for x in xs) + ']'


def main():
    voces = leer()
    validar(voces)
    (RAIZ / 'supabase' / 'datos' / 'tesauro_propio.json').write_text(
        json.dumps(voces, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    materias = len([v for v in voces if v['padre_id'] is None])
    out = [
        '-- Tesauro propio de voces jurídicas (generado por scripts/tesauro-propio.py;',
        '-- no editar a mano: cambiar supabase/datos/tesauro_propio.txt y regenerar).',
        '--',
        f'-- {len(voces) - materias} voces en {materias} materias, escritas desde cero para la práctica',
        '-- del abogado particular. Retira el tesauro anterior (ids 1 a 515): sus voces',
        '-- quedan con activa = false y la app deja de mostrarlas, también en las fuentes.',
        '-- Para volver atrás: update public.voces set activa = (id < 1001);',
        '',
        'begin;',
        '',
        'update public.voces set activa = false where id < 1001;',
        '',
        'insert into public.voces (id, codigo, nombre, materia, nota_alcance, sinonimos, relacionadas, padre_id, activa) values',
    ]
    filas = [
        f"  ({v['id']}, {sql_texto(v['codigo'])}, {sql_texto(v['nombre'])}, {sql_texto(v['materia'])}, "
        f"{sql_texto(v['nota_alcance'])}, {sql_lista(v['sinonimos'])}, {sql_lista(v['relacionadas'])}, "
        f"{v['padre_id'] if v['padre_id'] else 'null'}, true)"
        for v in voces
    ]
    out.append(',\n'.join(filas))
    out += [
        'on conflict (id) do update set codigo = excluded.codigo, nombre = excluded.nombre, materia = excluded.materia,',
        '  nota_alcance = excluded.nota_alcance, sinonimos = excluded.sinonimos, relacionadas = excluded.relacionadas,',
        '  padre_id = excluded.padre_id, activa = true;',
        '',
        '-- Primeras voces sugeridas para el Código Civil y Comercial: el nombre de la',
        '-- voz, o un sinónimo de más de una palabra, aparece entero en el epígrafe del',
        '-- artículo. Quedan como sugeridas, para que el editor las valide o descarte.',
        'insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado)',
        'select distinct \'ccyc\', a.articulo::text, t.voz_id, \'automatica\', \'sugerida\'',
        'from public.ccyc_articulos a',
        'join (',
        '  select id as voz_id, translate(lower(termino), \'áéíóúü\', \'aeiouu\') as termino',
        '  from public.voces, unnest(array[nombre] || sinonimos) as termino',
        '  where id >= 1001 and padre_id is not null and length(termino) >= 5',
        '    and (termino = nombre or termino like \'% %\')',
        ') t on translate(lower(coalesce(a.epigrafe, \'\')), \'áéíóúü\', \'aeiouu\') ~ (\'\\m\' || t.termino || \'\\M\')',
        'on conflict (fuente_tipo, fuente_id, voz_id) do nothing;',
        '',
        'commit;',
        '',
    ]
    sys.stdout.write('\n'.join(out))
    print(f'{len(voces) - materias} voces en {materias} materias', file=sys.stderr)


if __name__ == '__main__':
    main()
