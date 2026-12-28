#!/usr/bin/env python3
"""Pasa a artículos la reglamentación nacional de la Ley de Contrato de Trabajo.

Uso:
  python3 scripts/reglamentacion-laboral.py lista
  python3 scripts/reglamentacion-laboral.py armar carpeta-de-paginas salida DD/MM/AAAA

- «lista» muestra el archivo y la dirección de cada página de argentina.gob.ar.
  Hay que guardarlas con ese nombre; el script no descarga nada.
- «armar» escribe normas.json, articulos.json, fuente_voces.json e informe.json.

Un decreto reglamentario trae su propio articulado y después uno o más anexos
que vuelven a numerar desde el 1: cada artículo lleva en la ubicación su anexo.
"""

import importlib.util
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True


def modulo(nombre):
    spec = importlib.util.spec_from_file_location(nombre.replace('-', '_'), Path(__file__).with_name(nombre + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


cod = modulo('codigos-nacionales-desde-argentina')
prov = modulo('voces-provincias')

FUENTE = 'Fuente: InfoLEG, en argentina.gob.ar. Cotejar con el Boletín Oficial antes de citar.'
# página de InfoLEG|texto o actualizacion|id|tipo|título|sanción|publicación|voces|nota
LISTA = """
426270|texto|dto-nac-407-26|Decreto|Decreto 407/2026 — Reglamentación de la Ley de Contrato de Trabajo y de las empresas de servicios eventuales|29/05/2026|01/06/2026|1214 1220 1218|Reglamenta los artículos 52, 103 bis, 105, 132 inc. f), 140, 210, 240, 241 y 252 de la Ley 20.744 (Anexo I) y las empresas de servicios eventuales (Anexo II). Derogó el Decreto 1694/2006.
426272|actualizacion|dto-nac-408-26|Decreto|Decreto 408/2026 — Reglamentación del Fondo de Asistencia Laboral (Ley 27.802)|29/05/2026|01/06/2026|1232 1229|Reglamenta el Título II de la Ley 27.802. Texto actualizado con el Decreto 1228/2026.
426271|texto|dto-nac-409-26|Decreto|Decreto 409/2026 — Promoción del Empleo Registrado (Ley 27.802)|29/05/2026|01/06/2026|1217|Reglamenta el Título XXII de la Ley 27.802.
425374|texto|dto-nac-315-26|Decreto|Decreto 315/2026 — Régimen de Incentivo a la Formalización Laboral (Ley 27.802)|30/04/2026|04/05/2026|1217 1267|Reglamenta el Título XX de la Ley 27.802.
404509|texto|dto-nac-847-24|Decreto|Decreto 847/2024 — Reglamentación laboral de la Ley 27.742|25/09/2024|26/09/2024|1217 1232|Reglamenta los Títulos IV y V de la Ley 27.742: empleo registrado, período de prueba, sistema de cese laboral y trabajadores independientes con colaboradores. Derogó el Decreto 146/2001.
362578|texto|dto-nac-144-22|Decreto|Decreto 144/2022 — Espacios de cuidado (art. 179 de la Ley de Contrato de Trabajo)|22/03/2022|23/03/2022|1236|Reglamenta el artículo 179 de la Ley 20.744.
77255|texto|dto-nac-484-87|Decreto|Decreto 484/87 — Límites al embargo de remuneraciones e indemnizaciones laborales|26/03/1987|29/07/1987|1220|Reglamenta los artículos 120, 147 y 149 de la Ley 20.744.
105143|texto|dto-nac-1078-84|Decreto|Decreto 1078/84 — Cálculo del sueldo anual complementario (Ley 23.041)|06/04/1984|12/04/1984|1222|Reglamenta la Ley 23.041.
63369|actualizacion|dto-nac-16115-33|Decreto|Decreto 16.115/33 — Reglamentación de la Ley 11.544 de Jornada de Trabajo|16/01/1933|28/01/1933|1224|Reglamenta la Ley 11.544, a la que remite el artículo 196 de la Ley 20.744.
33672|texto|dto-nac-150-96|Decreto|Decreto 150/96 — Telegrama laboral gratuito (Ley 23.789)|16/02/1996|21/02/1996|1240 1237|El Decreto 1028/2010 agregó, como segundo párrafo del punto I del Anexo I: «En el caso de enfermedad del trabajador o persona a su cargo, así como en caso de fallecimiento de familiar directo el servicio postal de telegrama previsto en las Leyes Nº 23.789 y Nº 24.487 podrá ser suplido por un telefonograma».
77254|texto|dto-nac-328-88|Decreto|Decreto 328/88 — Comunicación previa de suspensiones y despidos por causas económicas|08/03/1988|21/03/1988|1229 1228|
72195|texto|dto-nac-265-02|Decreto|Decreto 265/2002 — Procedimiento preventivo de crisis de empresas|08/02/2002|11/02/2002|1229 1228|Complementa los artículos 98 a 105 de la Ley 24.013.
7968|actualizacion|dto-nac-2725-91|Decreto|Decreto 2725/91 — Reglamentación de la Ley 24.013 de Empleo|26/12/1991|02/01/1992|1217 1221|Los artículos 7 a 22 reglamentan contratos promovidos cuyos artículos de la Ley 24.013 están casi todos derogados. Los artículos 2 a 6 los derogó el Decreto 847/2024.
8767|texto|dto-nac-739-92|Decreto|Decreto 739/92 — Reglamentación de la prestación por desempleo (Ley 24.013)|29/04/1992|05/05/1992|1264|Reglamenta el Título IV de la Ley 24.013.
228927|actualizacion|dto-nac-467-14|Decreto|Decreto 467/2014 — Reglamentación de la Ley 26.844 de Casas Particulares|01/04/2014|16/04/2014|1246|
114579|actualizacion|dto-nac-272-06|Decreto|Decreto 272/2006 — Conflictos colectivos en servicios esenciales|10/03/2006|13/03/2006|1250|Reglamenta el artículo 24 de la Ley 25.877.
425871|texto|res-nac-5848-26|Resolución|Resolución General ARCA 5848/2026 — Certificado de trabajo (art. 80 de la Ley de Contrato de Trabajo)|15/05/2026|18/05/2026|1239|Reglamenta cómo se confeccionan los certificados del artículo 80 de la Ley 20.744.
"""
NORMAS = [dict(zip(('pagina', 'version', 'id', 'tipo', 'titulo', 'sancion', 'publicacion', 'voces', 'nota'), r.split('|'))) for r in LISTA.strip().splitlines()]

COMIENZO = re.compile(r'^\W*(DECRETA|RESUELVE)\W*$', re.I)
ANEXO = re.compile(r'^\W*ANEXO\s*([IVX]+|\d+)?\W*$')
INTRODUCE = re.compile(r'\b(sustit|incorp|modif|reempl|agr[eé]g|redact|siguiente)', re.I)
DE_FORMA = re.compile(r'comun[ií]quese', re.I)
# Los que solo dan vigencia, aprueban un anexo o avisan al Congreso no llevan voz.
SIN_VOZ = re.compile(r'^\W*(comun[ií]quese|dese cuenta|apru[eé]base la reglamentaci[oó]n|(la|el|las|los) presentes? .{0,60}(vigencia|regir[aá])|der[oó]g(a|an)se)', re.I)
NOTA = re.compile(r'^\s*\(((?:Art[ií]culo|P[aá]rrafo|Inciso|Expresi[oó]n)\b[^()]{0,60}?(?:sustitu|incorp|modific|derog|abrog).*)\)\W*$', re.I)
NUMERO_DE_ANEXO = re.compile(r'^\W*IF-20\d\d-\S+$')
SIN_REGLAMENTAR = re.compile(r'^[^\n]{0,150}\bsin reglamentar\W*$', re.I)


def titulos_del_final(renglones):
    """Los renglones sueltos entre un artículo y el que sigue son su encabezado."""
    n = len(renglones)
    while n > 1 and len(renglones[n - 1]) < 170 and not re.search(r'[.;:,”"\']$', renglones[n - 1]) and not re.match(r'^(\w{1,3}[).]|[-–•])\s', renglones[n - 1]):
        n -= 1
    return renglones[:n], renglones[n:]


def sin_articulos(arts, anexo, ultimo, renglones):
    """Un anexo que no está dividido en artículos se carga entero."""
    if anexo and not ultimo and sum(map(len, renglones)) > 300:
        arts.append({'anexo': anexo, 'n': None, 'suf': '', 'encima': [], 'partes': renglones, 'notas': []})


def separar(filas, avisos):
    inicio = next(i for i, t in enumerate(filas) if COMIENZO.match(t)) + 1
    arts, anexo, encima, ultimo, previo, cerrado = [], None, [], 0, '', False
    for t in filas[inicio:]:
        if m := ANEXO.match(t):
            sin_articulos(arts, anexo, ultimo, encima)
            anexo, encima, ultimo, previo, cerrado = f'Anexo {m[1]}' if m[1] else 'Anexo', [], 0, '', False
            continue
        if NUMERO_DE_ANEXO.match(t):
            continue
        if ultimo and not cerrado and (m := NOTA.match(t)):
            arts[-1]['notas'].append(m[1].strip(' .'))
            continue
        m = cod.ARTICULO.match(t)
        transcripto = m and (re.match(r'^\s*["“\'«]', t) or (previo.endswith(':') and INTRODUCE.search(previo)))
        if m and not transcripto and not cerrado:
            n, suf = int(m[1]), cod.sufijo(m[2])
            if n == ultimo + 1 or (suf and n == ultimo) or (anexo and n > ultimo):
                if n > ultimo + 1:
                    avisos.append(f'{anexo or "Decreto"}: salta del art. {ultimo} al {n}')
                if arts and arts[-1]['anexo'] == anexo:
                    arts[-1]['partes'], encima = titulos_del_final(arts[-1]['partes'])
                arts.append({'anexo': anexo, 'n': n, 'suf': suf, 'encima': encima, 'partes': [m[3]], 'notas': []})
                ultimo, encima, previo = n, [], t
                continue
            avisos.append(f'«{t[:50]}» quedó dentro del art. {ultimo}')
        # Después del artículo de forma vienen las firmas.
        if ultimo and not cerrado and DE_FORMA.search(previo) and len(previo) < 200:
            cerrado = True
        if not cerrado:
            if ultimo:
                arts[-1]['partes'].append(t)
            else:
                encima.append(t)
        previo = t
    sin_articulos(arts, anexo, ultimo, encima)
    return arts


def armar(carpeta, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, voces, informe = [], [], [], {}
    for i, c in enumerate(NORMAS):
        nid = c['id']
        normas.append({'id': nid, 'tipo': c['tipo'], 'titulo': c['titulo'], 'ambito': 'Nacional', 'sancion': c['sancion'], 'publicacion': c['publicacion'],
                       'nota': f"{c['nota']} {FUENTE}".strip(), 'url': f"{cod.SITIO}norma-{c['pagina']}/{c['version']}", 'orden': 160 + i})
        propias = [int(v) for v in c['voces'].split()]
        voces += [{'fuente_tipo': 'norma', 'fuente_id': nid, 'voz_id': v, 'origen': 'ia', 'puntaje': None} for v in propias]
        avisos = informe.setdefault(nid, [])
        orden = 0
        for a in separar(cod.renglones(carpeta / f"{c['pagina']}.html"), avisos):
            texto = '\n'.join(p.strip() for p in a['partes'] if p.strip()).strip()
            if SIN_REGLAMENTAR.match(texto):
                continue
            orden += 1
            derogado = bool(cod.DEROGADO.match(texto) or re.match(r'^\W*\(Art[ií]culo (derogado|abrogado)', texto))
            encabezado = ' '.join(a['encima']).strip(' .')
            clave = a['anexo'].lower().replace(' ', '-') if a['n'] is None else (a['anexo'].lower().replace(' ', '-') + '-' if a['anexo'] else '') + f"{a['n']:03d}" + (f"-{a['suf']}" if a['suf'] else '')
            numero = a['anexo'] if a['n'] is None else f"{a['n']} {a['suf']}".strip() + (f" ({a['anexo']})" if a['anexo'] else '')
            fila = {'id': f'{nid}-{clave}', 'norma_id': nid, 'orden': orden, 'numero': numero, 'epigrafe': epigrafe(texto),
                    'ubicacion': ' · '.join(x for x in (a['anexo'], encabezado) if x) or None, 'texto_vigente': texto, 'derogado': derogado,
                    'vigente_segun': f'Texto de InfoLEG en argentina.gob.ar, consultado el {dia}.' + ''.join(f' {n}.' for n in a['notas']), 'url': None}
            articulos.append(fila)
            if not derogado and not SIN_VOZ.match(texto):
                voces += [{'fuente_tipo': 'articulo', 'fuente_id': fila['id'], 'voz_id': v, 'origen': 'automatica', 'puntaje': p} for v, p in voces_del_articulo(fila, principal_de(nid, a, propias))]
    if len({a['id'] for a in articulos}) != len(articulos):
        raise SystemExit('artículos repetidos')
    if malas := {v['voz_id'] for v in voces} & prov.MATERIAS:
        raise SystemExit(f'son materias, no voces: {malas}')
    for nombre, datos in [('normas', normas), ('articulos', articulos), ('fuente_voces', voces), ('informe', informe)]:
        (salida / f'{nombre}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {len(voces)} voces, {sum(map(len, informe.values()))} avisos')


def epigrafe(texto):
    """«Portabilidad. Con el alcance…», o el artículo de la ley que reglamenta."""
    if DE_FORMA.match(texto) or texto.startswith('Dese cuenta'):
        return None
    if m := re.match(r'Reglam[eé]ntase (?:el|los) (?:inciso \w\) del )?art[ií]culos? (\d+(?: bis)?) de la Ley de Contrato de Trabajo', texto):
        return f'Reglamenta el art. {m[1]} de la LCT'
    m = re.match(r'^([A-ZÁÉÍÓÚ][^.:\n]{3,110})\.\s*[-–—]?\s+(?=[A-ZÁÉÍÓÚ“(])', texto)
    return m[1] if m and len(m[1].split()) <= 14 and not re.search(r'\b(ser[áa]n?|deber[áa]n?|podr[áa]n?|se|Ley N|Der[óo]g\w+|Apru[ée]b\w+)\b', m[1]) else None


# (voz, expresión sobre el texto en minúscula y sin acentos)
REGLAS = [(v, re.compile(e)) for v, e in [
    (1217, r'no registrad|registracion laboral|registracion de las relaciones|regulariza|deficientemente registrad|registrados cuando'),
    (1218, r'servicios eventuales|contrato eventual|plazo fijo|periodo de prueba|92 bis|trabajo a tiempo parcial'),
    (1219, r'empresas? usuarias?|solidari|articulo (29|136) (de la|del) (ley|regimen) de contrato|transferencia de(l)? establecimiento|cesion de(l)? personal'),
    (1220, r'recibo de (haberes|sueldo)|remuneraciones|beneficios? social|inembargab|embarg|articulo (103 bis|105|132|140) (de la|del) (ley|regimen) de contrato'),
    (1222, r'sueldo anual complementario'), (1224, r'\bjornada|horas (extraordinarias|suplementarias)|descanso|trabajo nocturno|insalubr'),
    (1226, r'articulo 210 (de la|del) (ley|regimen) de contrato|enfermedad(es)? inculpable|certificados? medicos?'), (1236, r'espacios? de cuidado|articulo 179 (de la|del) (ley|regimen) de contrato|maternidad|lactancia'),
    (1229, r'despidos?\b|extincion de la relacion|articulo 24[015] (de la|del) (ley|regimen) de contrato'), (1232, r'indemnizaci|cese laboral|fondo de asistencia laboral'),
    (1237, r'articulo 240 (de la|del) (ley|regimen) de contrato|renuncia del trabajador'), (1238, r'articulo 241 (de la|del) (ley|regimen) de contrato|mutuo acuerdo'), (1239, r'certificado de trabajo|articulo 80 (de la|del) (ley|regimen) de contrato'),
    (1255, r'articulo 252 (de la|del) (ley|regimen) de contrato|tramite jubilatorio'), (1248, r'convenci(on|ones) colectivas?|convenios? colectivos?|14\.?250'), (1247, r'26\.?727|trabajo agrario'), (1249, r'23\.?551'),
    (1250, r'servicios? esencial|conflictos? colectivos?|huelga|servicios minimos'), (1240, r'telegrama|carta documento'), (1246, r'casas particulares|26\.?844'),
    (1264, r'desempleo'), (1267, r'contribuciones patronales|aportes y contribuciones'), (1214, r'articulo 23 (de la|del) (ley|regimen) de contrato|presuncion|trabajador(es)? independiente'),
]]


CONTRATO = 1214
# La voz de un anexo cuando no es la principal del decreto.
ANEXOS = {('dto-nac-407-26', 'Anexo II'): 1218, ('dto-nac-847-24', 'Anexo II'): 1232}
# El Decreto 2725/91 reglamenta temas distintos: modalidades de contrato y salario mínimo.
TRAMOS = {'dto-nac-2725-91': [(7, 22, 1218), (23, 28, 1221)]}


def principal_de(nid, a, propias):
    tramo = next((v for desde, hasta, v in TRAMOS.get(nid, []) if desde <= (a['n'] or 0) <= hasta), None)
    return tramo or ANEXOS.get((nid, a['anexo']), propias[0])


def voces_del_articulo(a, principal):
    """Las que nombra el artículo y, con el menor puntaje, la principal del decreto o del anexo."""
    puntos = {}
    for valor, lugar in [(4, a['epigrafe']), (3, prov.comienzo(a['texto_vigente'])), (2, a['texto_vigente'][:700]), (2, a['ubicacion'])]:
        for voz, expresion in REGLAS:
            if lugar and expresion.search(prov.plano(lugar)):
                puntos[voz] = max(puntos.get(voz, 0), valor)
    if not puntos or principal != CONTRATO:
        puntos.setdefault(principal, 1)
    return sorted(puntos.items(), key=lambda p: (-p[1], p[0]))[:prov.POR_ARTICULO]


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for c in NORMAS:
            print(f"{c['pagina']}.html", f"{cod.SITIO}norma-{c['pagina']}/{c['version']}")
    else:
        armar(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
