"""Arma la grabación de una entrevista inventada con dos voces sintéticas.

Uso: python3 a-audio.py entrevista.md salida.mp3
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

VOCES = {'A': ['-v', 'es-419+m3', '-p', '35', '-s', '150'], 'C': ['-v', 'es-419+f2', '-p', '65', '-s', '155']}


def turnos(texto: str) -> list[tuple[str, str]]:
    parte = re.search(r'^## Entrevista\n(.*?)(?=^## )', texto, re.M | re.S)
    if not parte:
        sys.exit('Falta la parte «## Entrevista».')
    return re.findall(r'^([AC]): (.+)$', parte[1], re.M)


def main(origen: str, salida: str) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        lista = []
        for i, (quien, texto) in enumerate(turnos(Path(origen).read_text())):
            wav = Path(tmp) / f'{i:03}.wav'
            subprocess.run(['espeak-ng', *VOCES[quien], '-w', wav, texto], check=True)
            lista.append(f"file '{wav}'")
        indice = Path(tmp) / 'lista.txt'
        indice.write_text('\n'.join(lista))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', indice, '-b:a', '64k', salida], check=True)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
