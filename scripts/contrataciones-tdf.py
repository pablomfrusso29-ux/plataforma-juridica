#!/usr/bin/env python3
"""Arma la carga del régimen de contrataciones de Tierra del Fuego.

Son normas de la Provincia y de la Oficina Provincial de Contrataciones (NORMAS),
más los enlaces de la Ley provincial 1015, que ya está en la Biblioteca.

Uso (necesita pdftotext), con el PDF de la Ley 1015 bajado de URL_LEY:
  python3 scripts/contrataciones-tdf.py LEYP1015.pdf

Casi todos los originales son imágenes. El texto se leyó con tesseract, se comparó
con una segunda lectura y quedó en supabase/datos/*.txt. Las erratas del original se
dejaron. Entre corchetes van las aclaraciones propias. Formato de los .txt:
  @@Sección
  ## número | p. página del PDF | epígrafe
Lo que está en un anexo se numera por el artículo que lo aprueba: «2, Anexo I, punto II».
Si un decreto posterior cambió artículos, el texto nuevo va en *_cambios.txt:
  @@Decreto que modifica | enlace
  ## número | art. del decreto que lo cambia
Escribe supabase/datos/contrataciones_tdf.sql y no toca la base.
"""

import importlib.util
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

_spec = importlib.util.spec_from_file_location('ley', Path(__file__).with_name('consumidor-desde-infoleg.py'))
ley = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ley)

DATOS = Path(__file__).resolve().parent.parent / 'supabase' / 'datos'
SUBIDAS = 'https://compras.tierradelfuego.gob.ar/wp-content/uploads'
WEB = f'{SUBIDAS}/2024/09'
URL_LEY = 'https://legistdf.gob.ar/lp/leyes/Provinciales/LEYP1015.pdf'
LECTURA = 'Texto leído del PDF escaneado que publica la Oficina Provincial de Contrataciones: controlar la cita con la página enlazada.'
DIGITAL = 'Texto tomado del PDF que publica la Oficina Provincial de Contrataciones.'

NORMAS = [
    dict(id='dto-tdf-674-11', archivo='decreto_674_11_tdf.txt', tipo='Decreto', orden=13, sancion='11/03/2011',
         titulo='Decreto provincial 674/11 — Reglamento de contrataciones', url=f'{WEB}/decreto-provincial-no-674-11.pdf',
         numeros=[str(n) for n in [1, 2, 3, 4, *range(25, 34)]] + [f'34.{n}' for n in range(1, 106)],
         nota='Reglamentó la Ley territorial 6, hoy derogada. El art. 72 de la Ley provincial 1015 lo mantiene hasta que se '
              'dicte su reglamento, en lo que no se oponga a ella, junto con sus modificatorios. Los llamados provinciales lo '
              'siguen citando (por ejemplo, la Res. I.P.V. y H. 1448/2026, del 28/09/2026). Los arts. 25 a 34 son del Anexo I; '
              'el art. 34 está dividido en 105 puntos y cada uno se cita como 34.1, 34.2, etc. La vigencia se confirmó '
              'el 24/12/2026 con el abogado a cargo. El texto ya incorpora los decretos 1543/2012 (puntos 34.4 y 34.31) y '
              '788/2013 (34.2, 34.5, 34.7, 34.16, 34.17, 34.18 y 34.20), leídos de la página pública del Tribunal de Cuentas: '
              'cada punto cambiado lo dice al final, con el enlace. El 788/2013 nombra otro modificatorio, el Decreto 2184/2012, que no se '
              'encontró publicado: si el caso depende de un punto dudoso, hay que pedirlo. ' + LECTURA),
    dict(id='res-tdf-opc-18-21', archivo='pliego_unico_tdf.txt', tipo='Resolución', orden=14, sancion='2021',
         titulo='Resolución O.P.C. 18/21 — Pliego Único de Bases y Condiciones Generales',
         url=f'{WEB}/resolucion-opc-n-18-21-pliego-unico-de-bases-2_compressed.pdf', numeros=[str(n) for n in range(1, 52)],
         nota='Condiciones generales de las licitaciones públicas y privadas de la Provincia. Cada organismo publica su pliego '
              'y puede cambiar la numeración o los plazos: para un caso concreto manda el de esa licitación. No se cargó el '
              'Anexo II (requisitos de los pliegos particulares). El ejemplar publicado lleva fecha 20/01/2020, aunque la '
              'resolución es de 2021. ' + LECTURA),
    dict(id='res-tdf-opc-17-21', archivo='resolucion_opc_17_21_tdf.txt', tipo='Resolución', orden=15, sancion='20/01/2021', cantidad=60,
         titulo='Resolución O.P.C. 17/21 — Manual de Procedimientos de Compras y Contrataciones',
         url=f'{WEB}/resolucion-opc-017-2021-sustituye-anexo-i-res-opc-084-2020.pdf',
         nota='Paso a paso de la contratación directa y de la licitación pública y privada. El plazo de 72 horas de la compulsa '
              'abreviada y el Boletín Oficial en la licitación privada fueron imprecisiones: prevalece la Resolución O.P.C. 58/21, '
              'según la Comunicación General O.P.C. 1/2022. Nombra los cargos y montos de 2021: hoy hay que mirarlos en los decretos '
              '188/23 y 565/23. No se cargaron las tablas 5 en adelante ni los cursogramas. ' + LECTURA),
    dict(id='res-tdf-opc-58-21', archivo='resolucion_opc_58_21_tdf.txt', tipo='Resolución', orden=16, sancion='09/04/2021', cantidad=16,
         titulo='Resolución O.P.C. 58/21 — Publicidad y difusión de las contrataciones',
         url=f'{WEB}/opc-58-2021-modifica-opc-202-20-art.-34-publicidad-y-difusion-art.-34-ley-1015-1.pdf', lectura=DIGITAL,
         nota='Reglamenta el art. 34 de la Ley provincial 1015 y reemplaza el Anexo III de la Resolución O.P.C. 202/20. Los plazos de '
              'publicación y de antelación se cuentan en días corridos. ' + DIGITAL),
    dict(id='com-tdf-opc-1-22', archivo='comunicacion_opc_1_22_tdf.txt', tipo='Comunicación', orden=17, sancion='28/03/2022', cantidad=13,
         titulo='Comunicación General O.P.C. 1/2022 — Cómo se cuentan los plazos de difusión',
         url=f'{SUBIDAS}/2022/11/Circular-O.P.C.-N%C2%B0-04-2022.pdf',
         nota='Difundida con la Circular O.P.C. 4/2022. Es interpretación del órgano rector. No tiene artículos: el número es el de cada '
              'punto y apartado, y los epígrafes son nuestros. ' + LECTURA),
    dict(id='com-tdf-opc-1-21', archivo='comunicacion_opc_1_21_tdf.txt', tipo='Comunicación', orden=18, sancion='09/12/2021', cantidad=7, desde=0,
         titulo='Comunicación General O.P.C. 1/2021 — Comisiones de Preadjudicación',
         url=f'{SUBIDAS}/2022/02/Circular-OPC-12-2021-Comunicaciones-01-y-02-2021.pdf',
         nota='Difundida con la Circular O.P.C. 12/2021. Son lineamientos del órgano rector. No tiene artículos: el número es el de cada '
              'punto. No se cargó el modelo de acta (punto 7). ' + LECTURA),
    dict(id='com-tdf-opc-2-21', archivo='comunicacion_opc_2_21_tdf.txt', tipo='Comunicación', orden=19, sancion='09/12/2021', cantidad=2,
         titulo='Comunicación General O.P.C. 2/2021 — Desdoblamiento de contrataciones',
         url=f'{SUBIDAS}/2022/02/Circular-OPC-12-2021-Comunicaciones-01-y-02-2021.pdf',
         nota='Difundida con la Circular O.P.C. 12/2021. Interpreta el art. 33 de la Ley provincial 1015 y el punto 34.34 del Decreto '
              '674/11. No tiene artículos. ' + LECTURA),
    dict(id='dto-tdf-188-23', archivo='decreto_188_23_tdf.txt', tipo='Decreto', orden=20, sancion='25/01/2023', cantidad=10,
         titulo='Decreto provincial 188/23 — Montos y autoridades competentes en contrataciones',
         url=f'{SUBIDAS}/2023/02/Decreto-Pcial.-N%C2%B0-0188-23-NUEVO-JURISDICCIONAL-1.pdf',
         nota='El Decreto 565/23 cambió los arts. 4 y 6 y sustituyó los tres anexos: los montos y las autoridades vigentes están ahí. '
              'No alcanza a la Caja de Previsión Social ni a la Obra Social de la Provincia, que tienen sus propios montos. ' + LECTURA),
    dict(id='dto-tdf-565-23', archivo='decreto_565_23_tdf.txt', tipo='Decreto', orden=21, sancion='23/02/2023', cantidad=9,
         titulo='Decreto provincial 565/23 — Límites de montos en módulos y autoridades',
         url=f'{SUBIDAS}/2023/08/copia-certificada-decreto-pcial.-0565-23-1.pdf',
         nota='Reglamenta el art. 21 de la Ley provincial 1015. Los topes están en módulos: el valor del módulo cambia por resolución del '
              'Ministerio de Economía. El último encontrado es $ 31.000 (Resolución M.E. 1120/24): antes de usarlo hay que confirmar que no haya '
              'otro posterior. ' + LECTURA),
    dict(id='res-tdf-me-1120-24', archivo='resolucion_me_1120_24_tdf.txt', tipo='Resolución', orden=22, sancion='15/11/2024', cantidad=3,
         titulo='Resolución M.E. 1120/24 — Valor del módulo para contrataciones',
         url=f'{SUBIDAS}/2025/02/resol.-m.e.-n-1120-24-expte.-95205-24-modificacion-valor-modulo-dto.-provincial-n-188-23-y-565-23-1.pdf',
         nota='Fijó el módulo en $ 31.000. Es la última actualización que publica la Oficina Provincial de Contrataciones, consultada el '
              '24/12/2026: confirmar que no haya otra posterior. ' + DIGITAL, lectura=DIGITAL),
    dict(id='res-tdf-opc-24-25', archivo='resolucion_opc_24_25_tdf.txt', tipo='Resolución', orden=23, sancion='05/02/2025', cantidad=3,
         titulo='Resolución O.P.C. 24/25 — Excepciones a la inscripción en el Registro de Proveedores (PROTDF)',
         url=f'{SUBIDAS}/2025/02/resolucion-opc-n-24-2025-excepciones-al-protdf-1.pdf', lectura=DIGITAL,
         nota='Adapta a la Ley provincial 1015 las excepciones del punto 34.5, c), viii, del Decreto 674/11. ' + DIGITAL),
    dict(id='res-tdf-opc-202-20', archivo='resolucion_opc_202_20_tdf.txt', tipo='Resolución', orden=24, sancion='20/11/2020', cantidad=31,
         titulo='Resolución O.P.C. 202/20 — Locación de servicios de personas humanas y redeterminación de precios',
         url=f'{WEB}/resolucion-opc-n-202-20.pdf',
         nota='Reglamenta el art. 18, inc. k (Anexo I) y el art. 36 (Anexo IV) de la Ley provincial 1015. El Anexo III quedó sin efecto por '
              'la Resolución O.P.C. 58/21, así que el art. 7 ya no se aplica. No se cargó el modelo de contrato (Anexo II). ' + LECTURA),
    dict(id='res-tdf-opc-55-21', archivo='resolucion_opc_55_21_tdf.txt', tipo='Resolución', orden=25, sancion='08/04/2021', cantidad=17,
         titulo='Resolución O.P.C. 55/21 — Convenio marco', url=f'{WEB}/resolucion-opc-n-55-21.pdf',
         nota='Reglamenta el art. 17, inc. d, de la Ley provincial 1015. ' + LECTURA),
]


def leer(n):
    """[(numero, página, epígrafe, sección, texto)] de un .txt"""
    salida, seccion = [], None
    for r in (DATOS / n['archivo']).read_text(encoding='utf-8').splitlines():
        if r.startswith('@@'):
            seccion = r[2:]
        elif m := re.match(r'## (.+?) \| p\. (\d+)(?: \| (.+))?$', r):
            salida.append((m[1], int(m[2]), m[3], seccion, []))
        elif r:
            salida[-1][4].append(r)
    hallados = [s[0] for s in salida]
    if hallados != n['numeros'] if 'numeros' in n else len(set(hallados)) != n['cantidad']:
        ley.terminar(f"{n['id']}: los números no son los esperados")
    if vacios := [s[0] for s in salida if not s[4]]:
        ley.terminar(f"{n['id']}: sin texto {vacios}")
    return salida


def cambios(n):
    """{numero: (texto, quién lo cambió, enlace)} de *_cambios.txt, si la norma tiene."""
    archivo = DATOS / n['archivo'].replace('.txt', '_cambios.txt')
    salida, decreto = {}, None
    for r in archivo.read_text(encoding='utf-8').splitlines() if archivo.exists() else []:
        if r.startswith('@@'):
            decreto, enlace = r[2:].split(' | ')
        elif m := re.match(r'## (\S+) \| (.+)$', r):
            salida[m[1]] = ([], f'{decreto}, {m[2]}', enlace)
            actual = salida[m[1]][0]
        elif r:
            actual.append(r)
    return salida


def ubicacion(norma, numero, seccion):
    if norma != 'dto-tdf-674-11':
        return seccion
    if not numero.startswith('34.'):
        return 'Anexo I' if int(numero) >= 25 else None
    return f"Anexo I, art. 34, punto {numero[3:]} — {ley.titular(seccion)}"


def epigrafe_de(e):
    return ley.titular(e) if e and e.isupper() else e


def identificador(numero):
    """«34.5» → 034-05; «2, Anexo I, cap. II, proceso 14» → anexo-i-cap-ii-proceso-14"""
    if re.fullmatch(r'[\d.]+', numero):
        articulo, *punto = numero.split('.')
        return f'{int(articulo):03d}' + ''.join(f'-{int(p):02d}' for p in punto)
    corto = re.sub(r'^\d+, (?=Anexo)', '', numero).lower()
    corto = unicodedata.normalize('NFKD', corto).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', corto).strip('-')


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
        nuevos = cambios(n)
        lectura = n.get('lectura', LECTURA)
        for orden, (numero, pagina, epigrafe, seccion, texto) in enumerate(leer(n), n.get('desde', 1)):
            texto, original, segun = '\n'.join(texto), None, lectura
            if numero in nuevos:
                renglones, decreto, enlace = nuevos.pop(numero)
                original, texto = texto, '\n'.join([*renglones, f'[Texto según el {decreto}: {enlace}]'])
                segun = f'Texto según el {decreto}. {lectura}'
            articulos.append((f"{n['id']}-{identificador(numero)}", n['id'], orden, numero, epigrafe_de(epigrafe),
                              ubicacion(n['id'], numero, seccion), texto, original, False, segun, f"{n['url']}#page={pagina}"))
        if nuevos:
            ley.terminar(f"{n['id']}: cambios sin artículo {list(nuevos)}")
    paginas = ',\n'.join(f"  ('{a}', {p})" for a, p in sorted(enlaces_ley(sys.argv[1]).items()))
    # La parte de referencias no se usa: estas normas no tienen modificatorias cargadas.
    carga = ley.cargas(normas, articulos, [('x', 'x', 'x', 'x', 'x', '2026-12-24')]).split('insert into public.biblioteca_referencias')[0]
    (DATOS / 'contrataciones_tdf.sql').write_text(f"""-- Generado por scripts/contrataciones-tdf.py: no editar a mano.
-- Régimen de contrataciones de Tierra del Fuego: decretos, resoluciones y comunicaciones de la Provincia.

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
