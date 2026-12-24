#!/usr/bin/env python3
"""Arma la carga de cuatro normas generales que complementan la Ley 24.240.

Uso: bajar de https://www.argentina.gob.ar/normativa/nacional/<norma>/<texto|actualizacion>
las cuatro páginas que figuran en NORMAS, guardarlas en una carpeta como
<norma>.<texto|actualizacion>.html y correr:
  python3 scripts/consumidor-normas-generales.py CARPETA

Escribe supabase/datos/defensa_consumidor_generales.sql y no toca la base.
Va después de defensa_consumidor.sql. No se carga el artículo de forma
(«Comuníquese, publíquese…»). Si un control no da, termina con error.
"""

import importlib.util
import re
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location('ley', Path(__file__).with_name('consumidor-desde-infoleg.py'))
ley = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ley)

DESTINO = ley.DESTINO.with_name('defensa_consumidor_generales.sql')
ANEXOS = f'{ley.INFOLEG}/anexos'

ARTICULO = re.compile(r'^(?:ART[IÍ]CULO|Art[ií]culo|Art\.) (\d+)\s*[º°]?\s*(bis)?\s*[.:]*\s*[—–-]*\s*(.*)$')
NOTA = re.compile(r'^\((?:Nota Infoleg|P[aá]rrafo|Por art|Art[ií]culo|Anexo)\b.*\)$')
NOTA_FINAL = re.compile(r'\s*\(P[aá]rrafo incorporado por .*\)$')
EPIGRAFE = re.compile(r'^([A-ZÁÉÍÓÚÑ ]{5,60})\.-? (?=\S)')

DISP_3 = ('La Disposición 3/2026 (B.O. 6/2/2026) aclara este artículo: el consumidor debe cumplir los pasos de verificación '
          'de identidad y seguridad del proveedor, si son razonables, por medios habituales y solo para ese fin')
DISP_753 = 'Atención: la Resolución 9/2004 que menciona la nota fue derogada por la Disposición 753/2025 (B.O. 7/7/2025)'

NORMAS = [
    dict(id='res-nac-53-03', pagina='resolucion-53-2003-84410.actualizacion', tipo='Resolución',
         titulo='Resolución 53/2003 — Cláusulas abusivas en contratos de consumo', sancion='21/04/2003', publicacion='24/04/2003',
         url=f'{ANEXOS}/80000-84999/84410/texact.htm', orden=22, articulos=['1', '2', '3', '4'], control='377/ 2026',
         nota='Lista enunciativa de cláusulas abusivas (art. 37 de la Ley 24.240). El Anexo es el que puso la Disposición 377/2026, '
              'desde el 11/03/2026. La Resolución 9/2004, que tenía reglas propias para medicina prepaga, telefonía móvil y '
              'servicios financieros, está derogada desde el 07/07/2025 (Disposición 753/2025).',
         propias={'1': DISP_753, '2': DISP_753}),
    dict(id='dis-nac-137-24', pagina='disposicion-137-2024-399989.texto', tipo='Disposición',
         titulo='Disposición 137/2024 — Consumidor en situación vulnerable', sancion='28/05/2024', publicacion='30/05/2024',
         url=f'{ANEXOS}/395000-399999/399989/norma.htm', orden=23, articulos=[str(n) for n in range(1, 8)], control='VENTANILLA ÚNICA',
         nota='Regula el trámite ante la autoridad nacional. Las provincias pueden adoptar medidas para replicarlo (art. 5): '
              'para un caso en Tierra del Fuego hay que confirmar qué dispuso la Provincia.', propias={}),
    dict(id='dis-nac-954-25', pagina='disposicion-954-2025-417152.texto', tipo='Disposición',
         titulo='Disposición 954/2025 — Botón de arrepentimiento y de baja', sancion='03/09/2025', publicacion='04/09/2025',
         url=f'{ANEXOS}/415000-419999/417152/norma.htm', orden=24, articulos=[str(n) for n in range(1, 12)], control='BOTÓN DE BAJA',
         nota='Venta a distancia: botones de arrepentimiento y de baja. Derogó las Resoluciones 316/2018 y 424/2020. '
              'La Disposición 3/2026 aclaró los arts. 1 y 4.', propias={'1': DISP_3, '4': DISP_3}),
    dict(id='res-nac-446-25', pagina='resolucion-446-2025-419693.actualizacion', tipo='Resolución',
         titulo='Resolución 446/2025 — Publicidad de bienes y servicios', sancion='29/10/2025', publicacion='03/11/2025',
         url=f'{ANEXOS}/415000-419999/419693/texact.htm', orden=25,
         articulos=['1', '2', '3', '4', '5', '6', '7', '8', '8 bis', '9', '10'], control='271/2026',
         nota='Información que tiene que dar la publicidad que implica una oferta (art. 7 de la Ley 24.240). Texto con la '
              'Resolución 271/2026, que cambió el Anexo de juegos y apuestas y agregó el art. 8 bis. Derogó la Resolución 12/2024.', propias={}),
]

# (norma, título, qué hizo, id en InfoLEG, fecha de publicación)
MODIFICATORIAS = [
    ('res-nac-53-03', 'Resolución 26/2003', 'Sustituyó el Anexo y prorrogó el plazo del art. 2. Hoy rige el Anexo de la Disposición 377/2026.', 87667, '2003-08-14'),
    ('res-nac-53-03', 'Resolución 994/2021', 'Incorporó incisos al Anexo. Hoy rige el Anexo de la Disposición 377/2026.', 354809, '2021-10-01'),
    ('res-nac-53-03', 'Disposición 753/2025', 'Derogó la Resolución 9/2004, que complementaba esta norma para medicina prepaga, telefonía móvil y servicios financieros.', 414863, '2025-07-07'),
    ('res-nac-53-03', 'Disposición 377/2026', 'Sustituyó el Anexo: es la lista vigente de cláusulas abusivas.', 423801, '2026-03-11'),
    ('dis-nac-954-25', 'Disposición 3/2026', 'Aclara los arts. 1 y 4: verificación de identidad y seguridad al pedir el arrepentimiento o la baja.', 423007, '2026-02-06'),
    ('res-nac-446-25', 'Resolución 271/2026', 'Sustituyó el Anexo de juegos y apuestas e incorporó el art. 8 bis.', 428649, '2026-08-06'),
]


def correos(s):
    """Argentina.gob.ar ofusca los correos: se recupera el que publica la norma."""
    def abrir(m):
        b = bytes.fromhex(m[1])
        return ''.join(chr(c ^ b[0]) for c in b[1:])
    return re.sub(r'(?s)<a\b[^>]*data-cfemail="([0-9a-f]+)".*?</a>|<span\b[^>]*data-cfemail="([0-9a-f]+)".*?</span>',
                  lambda m: abrir(re.match(r'(?s).*?data-cfemail="([0-9a-f]+)"', m[0])), s)


def separar(filas):
    """Devuelve [numero, renglones, notas] por artículo; el Anexo va al final."""
    i = next(k for k, r in enumerate(filas) if re.fullmatch(r'(DISPONE|RESUELVE):', r) or r.endswith((' DISPONE:', ' RESUELVE:')))
    arts, forma = [], False
    for r in filas[i + 1:]:
        if re.match(r'(Antecedentes normativos|Acerca de esta norma|IF-20\d\d-)', r):
            break
        if re.match(r'ANEXO\b', r) and len(r) < 60:
            arts.append(['Anexo', [], []])
            forma = False
            continue
        if m := ARTICULO.match(r):
            forma = m[3].startswith('Comuníquese')
            if forma:
                continue
            arts.append([m[1] + (f' {m[2]}' if m[2] else ''), [], []])
            r = m[3]
        if forma or not arts:
            continue
        if NOTA.match(r):
            arts[-1][2].append(r[1:-1].strip().rstrip('.'))
            continue
        if m := NOTA_FINAL.search(r):
            arts[-1][2].append(m[0].strip()[1:-1].rstrip('.'))
            r = r[:m.start()]
        arts[-1][1].append(r)
    return arts


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    normas, articulos = [], []
    for n in NORMAS:
        cruda = Path(sys.argv[1]) / f"{n['pagina']}.html"
        limpia = cruda.with_suffix('.limpio')
        limpia.write_text(correos(cruda.read_text(encoding='utf-8')), encoding='utf-8')
        filas = ley.renglones(limpia)
        limpia.unlink()
        if n['control'].lower() not in ' '.join(filas).lower():
            ley.terminar(f"{n['id']}: falta «{n['control']}»")
        arts = separar(filas)
        esperado = n['articulos'] + ([] if n['id'] == 'dis-nac-954-25' else ['Anexo'])
        if [a[0] for a in arts] != esperado:
            ley.terminar(f"{n['id']}: artículos {[a[0] for a in arts]}")
        normas.append((n['id'], n['tipo'], n['titulo'], 'Nacional', n['sancion'], None, n['publicacion'], n['nota'], n['url'], n['orden']))
        for orden, (numero, cuerpo, notas) in enumerate(arts, 1):
            texto = '\n'.join(cuerpo)
            if not texto or '[email' in texto:
                ley.terminar(f"{n['id']} {numero}: texto vacío o con un correo oculto")
            epigrafe = None
            if m := EPIGRAFE.match(texto):
                epigrafe, texto = ley.titular(m[1]), texto[m.end():]
            origen = 'Texto actualizado de InfoLEG' if n['url'].endswith('texact.htm') else 'Texto original de InfoLEG (no publica uno actualizado al 24/12/2026)'
            propias = [n['propias'][numero]] if numero in n['propias'] else []
            sufijo = 'anexo' if numero == 'Anexo' else ley.clave(numero)
            articulos.append((f"{n['id']}-{sufijo}", n['id'], orden, numero, epigrafe, None, texto, None, False,
                              '. '.join([origen] + notas + propias) + '.', n['url']))
    refs = [(n, 'Modificatoria', t, x, f'{ley.INFOLEG}/verNorma.do?id={i}', f) for n, t, x, i, f in MODIFICATORIAS]
    DESTINO.write_text(f"""-- Generado por scripts/consumidor-normas-generales.py: no editar a mano.
-- Normas nacionales generales que complementan la Ley 24.240. Va después de defensa_consumidor.sql.

{ley.cargas(normas, articulos, refs)}""", encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {len(refs)} modificatorias.')


if __name__ == '__main__':
    main()
