#!/usr/bin/env python3
"""Arma la carga del régimen de contrataciones de Tierra del Fuego.

Son dos normas de la Oficina Provincial de Contrataciones, más los enlaces de
la Ley provincial 1015, que ya está en la Biblioteca:
  - Decreto provincial 674/11, reglamento de contrataciones.
  - Resolución O.P.C. 18/21, Pliego Único de Bases y Condiciones Generales.

Uso (necesita pdftotext), con el PDF de la Ley 1015 bajado de URL_LEY:
  python3 scripts/contrataciones-tdf.py LEYP1015.pdf

Los originales de las dos normas son imágenes. El texto se leyó con tesseract y
quedó en supabase/datos/*.txt: el decreto se comparó con una segunda lectura, y
el pliego, con la copia digital que la Caja de Previsión publicó en 2025. Las
erratas del original se dejaron. Formato de los .txt:
  @@Sección
  ## número | p. página del PDF | epígrafe
Escribe supabase/datos/contrataciones_tdf.sql y no toca la base.
"""

import importlib.util
import re
import subprocess
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location('ley', Path(__file__).with_name('consumidor-desde-infoleg.py'))
ley = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ley)

DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'
WEB = 'https://compras.tierradelfuego.gob.ar/wp-content/uploads/2024/09'
URL_LEY = 'https://legistdf.gob.ar/lp/leyes/Provinciales/LEYP1015.pdf'
LECTURA = 'Texto leído del PDF escaneado que publica la Oficina Provincial de Contrataciones: controlar la cita con la página enlazada.'

NORMAS = [
    dict(id='dto-tdf-674-11', archivo='decreto_674_11_tdf.txt', tipo='Decreto', orden=13, sancion='11/03/2011',
         titulo='Decreto provincial 674/11 — Reglamento de contrataciones', url=f'{WEB}/decreto-provincial-no-674-11.pdf',
         numeros=[str(n) for n in [1, 2, 3, 4, *range(25, 34)]] + [f'34.{n}' for n in range(1, 106)],
         nota='Reglamentó la Ley territorial 6, hoy derogada. El art. 72 de la Ley provincial 1015 lo mantiene hasta que se '
              'dicte su reglamento, en lo que no se oponga a ella, junto con sus modificatorios. Los llamados provinciales lo '
              'siguen citando (por ejemplo, la Res. I.P.V. y H. 1448/2026, del 28/09/2026). Los arts. 25 a 34 son del Anexo I; '
              'el art. 34 está dividido en 105 puntos y cada uno se cita como 34.1, 34.2, etc. La vigencia se confirmó '
              'el 24/12/2026 con el abogado a cargo. El texto cargado es el original de 2011: la Resolución O.P.C. '
              '24/2025 cita un modificatorio, el Decreto 788/2013, y transcribe el punto 34.5, c), viii con el inciso (d), que '
              'acá no figura. Falta cotejar los modificatorios con el Boletín Oficial. ' + LECTURA),
    dict(id='res-tdf-opc-18-21', archivo='pliego_unico_tdf.txt', tipo='Resolución', orden=14, sancion='2021',
         titulo='Resolución O.P.C. 18/21 — Pliego Único de Bases y Condiciones Generales',
         url=f'{WEB}/resolucion-opc-n-18-21-pliego-unico-de-bases-2_compressed.pdf', numeros=[str(n) for n in range(1, 52)],
         nota='Condiciones generales de las licitaciones públicas y privadas de la Provincia. Cada organismo publica su pliego '
              'y puede cambiar la numeración o los plazos: para un caso concreto manda el de esa licitación. No se cargó el '
              'Anexo II (requisitos de los pliegos particulares). El ejemplar publicado lleva fecha 20/01/2020, aunque la '
              'resolución es de 2021. ' + LECTURA),
]


def leer(n):
    """[(numero, página, epígrafe, sección, texto)] de un .txt"""
    salida, seccion = [], None
    for r in (DATOS / n['archivo']).read_text(encoding='utf-8').splitlines():
        if r.startswith('@@'):
            seccion = r[2:]
        elif m := re.match(r'## (\S+) \| p\. (\d+)(?: \| (.+))?$', r):
            salida.append((m[1], int(m[2]), m[3], seccion, []))
        elif r:
            salida[-1][4].append(r)
    if [s[0] for s in salida] != n['numeros']:
        ley.terminar(f"{n['id']}: los números no son los esperados")
    if vacios := [s[0] for s in salida if not s[4]]:
        ley.terminar(f"{n['id']}: sin texto {vacios}")
    return salida


def ubicacion(numero, seccion):
    if not numero.startswith('34.'):
        return 'Anexo I' if int(numero) >= 25 else None
    return f"Anexo I, art. 34, punto {numero[3:]} — {ley.titular(seccion)}"


def enlaces_ley(pdf):
    """Página de cada artículo de la Ley 1015 en la edición de la Legislatura."""
    paginas = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True, check=True).stdout.split('\f')
    salida = {}
    for k, p in enumerate(paginas, 1):
        for m in re.finditer(r'(?m)^ *Art[ií]culo +(\d+)\s*[º°]?\s*\.', p):
            salida.setdefault(int(m[1]), k)
    if sorted(salida) != list(range(1, 74)):
        ley.terminar(f'Ley 1015: artículos {sorted(salida)}')
    return salida


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    normas, articulos = [], []
    for n in NORMAS:
        normas.append((n['id'], n['tipo'], n['titulo'], 'Tierra del Fuego', n['sancion'], None, None, n['nota'], n['url'], n['orden']))
        for orden, (numero, pagina, epigrafe, seccion, texto) in enumerate(leer(n), 1):
            articulo, *punto = numero.split('.')
            ident = f"{n['id']}-{int(articulo):03d}" + ''.join(f'-{int(p):02d}' for p in punto)
            articulos.append((ident, n['id'], orden, numero, ley.titular(epigrafe) if epigrafe else None,
                              ubicacion(numero, seccion) if n['id'].startswith('dto') else None,
                              '\n'.join(texto), None, False, LECTURA, f"{n['url']}#page={pagina}"))
    paginas = ',\n'.join(f"  ('{a}', {p})" for a, p in sorted(enlaces_ley(sys.argv[1]).items()))
    # La parte de referencias no se usa: estas normas no tienen modificatorias cargadas.
    carga = ley.cargas(normas, articulos, [('x', 'x', 'x', 'x', 'x', '2026-12-24')]).split('insert into public.biblioteca_referencias')[0]
    (DATOS / 'contrataciones_tdf.sql').write_text(f"""-- Generado por scripts/contrataciones-tdf.py: no editar a mano.
-- Régimen de contrataciones de Tierra del Fuego: Decreto 674/11 y Pliego Único (Resolución O.P.C. 18/21).

{carga}-- La Ley provincial 1015 estaba sin enlace al original: cada artículo va a su página.
update public.biblioteca_normas set url = '{URL_LEY}' where id = 'ley-tdf-1015' and url is null;
update public.biblioteca_articulos a set url = '{URL_LEY}#page=' || v.pagina
from (values
{paginas}
) v(numero, pagina)
where a.norma_id = 'ley-tdf-1015' and a.numero = v.numero and a.url is null;
""", encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos y puntos.')


if __name__ == '__main__':
    main()
