"""Enlace de cada artículo de la Constitución de Tierra del Fuego a su página.

Lee la edición digital de la Legislatura provincial y escribe
supabase/datos/enlaces_constitucion_tdf.sql. No cambia ningún texto: solo pone
el enlace, y solo si el artículo cargado empieza igual que el del PDF.

  curl -o constitucion.pdf "https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/ConstitucionProvincial.pdf"
  python3 -I scripts/enlaces-constitucion-tdf.py constitucion.pdf
"""

import re
import subprocess
import sys
import unicodedata
from pathlib import Path

URL = 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/ConstitucionProvincial.pdf'
SALIDA = Path(__file__).resolve().parent.parent / 'supabase' / 'datos' / 'enlaces_constitucion_tdf.sql'
ULTIMO = 211
LARGO = 30
# En el PDF algún número trae una letra O en lugar del cero («16O»).
TITULO = re.compile(r'^\s*Art[ií]culo\s+([\dOo]+)\s*[°º]?\s*\.?\s*-?', re.M | re.I)


def plano(t: str) -> str:
    """Solo letras y números, sin tildes: los espacios difieren entre el PDF y la base."""
    t = unicodedata.normalize('NFD', t.lower())
    return re.sub(r'[^a-z0-9]', '', t)


def main() -> None:
    texto = subprocess.run(['pdftotext', '-layout', sys.argv[1], '-'], capture_output=True, text=True, check=True).stdout
    paginas = texto.split('\f')
    hallados: dict[int, tuple[int, str]] = {}
    for n, pagina in enumerate(paginas, 1):
        # Un artículo puede empezar al pie: se suma la página siguiente para leer su comienzo.
        siguiente = paginas[n] if n < len(paginas) else ''
        for m in TITULO.finditer(pagina):
            numero = int(re.sub('[Oo]', '0', m[1]))
            if numero == len(hallados) + 1:
                hallados[numero] = (n, plano(pagina[m.end():] + siguiente)[:LARGO])
            else:
                print(f'página {n}: «{m[0].strip()}» fuera de orden, se esperaba {len(hallados) + 1}', file=sys.stderr)
    if len(hallados) != ULTIMO:
        sys.exit(f'Se esperaban {ULTIMO} artículos y se leyeron {len(hallados)}.')

    filas = ',\n'.join(f"  ('cp-tdf-{a:03d}', {p}, '{c}')" for a, (p, c) in hallados.items())
    SALIDA.write_text(f"""-- Generado por scripts/enlaces-constitucion-tdf.py: no editar a mano.
-- Fuente: {URL}
update public.biblioteca_normas set url = '{URL}' where id = 'cp-tdf';

update public.biblioteca_articulos a
set url = '{URL}#page=' || v.pagina
from (values
{filas}
) v (id, pagina, comienzo)
where a.id = v.id
  -- Solo si el artículo cargado empieza igual que el del PDF.
  and left(regexp_replace(translate(lower(a.texto_vigente), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]', '', 'g'), {LARGO}) = v.comienzo;
""")
    print(f'{len(hallados)} artículos en {SALIDA}')


main()
