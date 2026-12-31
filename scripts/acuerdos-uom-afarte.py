#!/usr/bin/env python3
"""Arma supabase/datos/acuerdos_uom_afarte.sql: los acuerdos de la UOM y AFARTE para
las fábricas de Tierra del Fuego (ramas 4 y 8 del convenio 260/75).

Uso: python3 scripts/acuerdos-uom-afarte.py resolucion-620-2010.html

La Resolución 620/2010 se baja de su página (URL_620). Las escalas están en PDF
escaneados: se pasaron a mano a acuerdos_uom_afarte.json y acá se controlan con
la suma (básico + zona = SRM) y con el aumento parejo de una columna a la otra.
Si algo no cierra, termina con error y no escribe nada.
"""
import html
import json
import re
import sys
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'
BASE = 'https://www.argentina.gob.ar/normativa/nacional'
URL_620 = f'{BASE}/norma-170602/texto'
CONSULTADO = 'consultado el 30/12/2026'


def pesos(n):
    return '$ ' + f'{n:,}'.replace(',', '.')


def controlar(d):
    antes = None
    for desde, columna in d['desde'].items():
        assert len(columna) == len(d['categorias']), desde
        for cat, (basico, zona, srm) in zip(d['categorias'], columna):
            assert abs(basico + zona - srm) <= 1, (desde, cat, basico, zona, srm)
        if antes:
            for parte in range(3):
                sube = [b[parte] / a[parte] for a, b in zip(antes, columna)]
                assert max(sube) - min(sube) < 0.0002, (desde, parte, min(sube), max(sube))
        antes = columna


def tabla(d, desdes):
    partes = []
    for desde in desdes:
        partes.append(f'Desde el {desde}. Categoría | Salario básico mensual | Adicional zona desfavorable | Salario regional mensual (SRM)')
        partes += [f'{c} | {pesos(b)} | {pesos(z)} | {pesos(s)}' for c, (b, z, s) in zip(d['categorias'], d['desde'][desde])]
    return '\n'.join(partes)


def texto_620(archivo):
    s = Path(archivo).read_text(encoding='utf8')
    s = re.sub(r'(?s)<(script|style).*?</\1>', '', s)
    s = html.unescape(re.sub(r'<[^>]+>', '\n', s)).replace('\xa0', ' ')
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\s*\n\s*', '\n', s)
    ini = s.index('1.— EFECTIVIZACIONES')
    s = s[ini:s.index('ANEXO I\n', ini)]
    trozos = re.split(r'\n(?=[1-6]\.— [A-ZÁÉÍÓÚ ]{6,}:)', s)
    assert len(trozos) == 6, len(trozos)
    salida = []
    for n, t in enumerate(trozos, 1):
        epigrafe, cuerpo = re.match(r'\d\.— ([^:]+): (.*)', t, re.S).groups()
        salida.append((str(n), epigrafe.capitalize().replace('audivic', 'Audivic').replace('prestacion', 'prestación'), cuerpo.strip()))
    return salida


def sql(v):
    return 'null' if v is None else str(v) if isinstance(v, int) else "'" + v.replace("'", "''") + "'"


def main():
    d = json.loads((DATOS / 'acuerdos_uom_afarte.json').read_text(encoding='utf8'))
    controlar(d)
    ACUERDO = ('Acuerdo de la Unión Obrera Metalúrgica con AFARTE. ')
    ESCANEADO = ('Las escalas se pasaron a mano del anexo escaneado y se controló que cada suma cierre: antes de usar un importe, cotejalo con el PDF. ')
    SOLO_RG = 'Rige solo para los establecimientos de Río Grande (art. 1.1): no nombra a Ushuaia. '
    FUENTE = 'Fuente: argentina.gob.ar/normativa.'
    normas = [
        ('res-nac-620-10', 'Resolución', 'Resolución 620/2010 — Acuerdo UOM y AFARTE para Tierra del Fuego: contratos a plazo fijo, eventuales y de prestación discontinua (convenio 260/75)',
         '14/05/2010', '17/08/2010',
         ACUERDO + 'Alcanza a las ramas 4 (autopartista) y 8 (electrónica) del convenio 260/75 en la Provincia, con las seccionales de Ushuaia y Río Grande. La cláusula 3 exige una causa objetiva escrita en cada contrato a plazo fijo o eventual. Registro 643/10. '
         'Es el texto homologado en 2010: antes de citarlo, cotejá si otro acuerdo lo cambió. No se cargaron las escalas de 2010. ' + FUENTE, URL_620, 260),
        ('dis-nac-2537-25', 'Disposición', 'Disposición 2537/2025 — Escalas UOM y AFARTE, electrónica de Río Grande, noviembre de 2024 a marzo de 2025 (convenio 260/75)',
         '04/11/2025', '27/01/2026', ACUERDO + SOLO_RG + ESCANEADO + 'Se cargó la rama 8; la 4 está en el PDF. ' + FUENTE, f'{BASE}/norma-422660/texto', 261),
        ('dis-nac-34-26', 'Disposición', 'Disposición 34/2026 — Escalas UOM y AFARTE, electrónica de Río Grande, abril a septiembre de 2025 (convenio 260/75)',
         '08/01/2026', '19/05/2026', ACUERDO + SOLO_RG + ESCANEADO + 'Se cargó la rama 8; la 4 está en el PDF. ' + FUENTE, f'{BASE}/norma-425893/texto', 262),
    ]
    p2537 = 'https://www.argentina.gob.ar/normativa/422660_disp2537-anexo1_pdf/archivo'
    p34 = 'https://www.argentina.gob.ar/normativa/425893_disp34-1_pdf/archivo'
    fechas = list(d['desde'])
    arts = [('res-nac-620-10', n, e, t, None) for n, e, t in texto_620(sys.argv[1])]
    arts += [('dis-nac-2537-25', a['numero'], a['epigrafe'], a['texto'], p2537 + a['pagina']) for a in d['disp_2537']]
    arts.append(('dis-nac-2537-25', 'Anexo I', 'Escala salarial de la rama 8, electrónica', tabla(d, fechas[:5]), p2537 + '#page=7'))
    arts += [('dis-nac-34-26', a['numero'], a['epigrafe'], a['texto'], p34 + a['pagina']) for a in d['disp_34']]
    arts.append(('dis-nac-34-26', 'Anexo I', 'Escala salarial de la rama 8, electrónica', tabla(d, fechas[5:10]), p34 + '#page=4'))
    arts.append(('dis-nac-34-26', 'Anexo III', 'Base de cálculo desde septiembre de 2025, rama 8, electrónica', tabla(d, fechas[10:]), p34 + '#page=7'))

    out = ['-- Generado por scripts/acuerdos-uom-afarte.py: no editar a mano.', '', 'begin;', '']
    out.append('insert into public.biblioteca_normas (id, tipo, titulo, ambito, sancion, publicacion, nota, url, orden) values')
    out.append(',\n'.join(f"  ({', '.join(map(sql, (i, t, ti, 'Tierra del Fuego', s, p, no, u, o)))})" for i, t, ti, s, p, no, u, o in normas))
    out.append('on conflict (id) do update set tipo = excluded.tipo, titulo = excluded.titulo, ambito = excluded.ambito, sancion = excluded.sancion,')
    out.append('  publicacion = excluded.publicacion, nota = excluded.nota, url = excluded.url, orden = excluded.orden;\n')
    out.append('insert into public.biblioteca_articulos (id, norma_id, orden, numero, epigrafe, texto_vigente, vigente_segun, url) values')
    filas, cuenta = [], {}
    for norma, num, epi, texto, url in arts:
        cuenta[norma] = n = cuenta.get(norma, 0) + 1
        filas.append('  (' + ', '.join(map(sql, (f'{norma}-{n:03d}', norma, n, num, epi, texto, f'Texto homologado, según argentina.gob.ar, {CONSULTADO}.', url))) + ')')
    out.append(',\n'.join(filas))
    out.append('on conflict (id) do update set orden = excluded.orden, numero = excluded.numero, epigrafe = excluded.epigrafe,')
    out.append('  texto_vigente = excluded.texto_vigente, vigente_segun = excluded.vigente_segun, url = excluded.url;\n')
    out.append('commit;')
    (DATOS / 'acuerdos_uom_afarte.sql').write_text('\n'.join(out) + '\n', encoding='utf8')
    print(len(normas), 'normas,', len(arts), 'artículos')


main()
