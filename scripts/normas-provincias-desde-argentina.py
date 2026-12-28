#!/usr/bin/env python3
"""Pasa a artículos las leyes principales de Mendoza, Córdoba, Buenos Aires y la
Ciudad de Buenos Aires publicadas en argentina.gob.ar.

Uso:
  python3 scripts/normas-provincias-desde-argentina.py lista base-saij-normativa-provincial.csv
  python3 scripts/normas-provincias-desde-argentina.py armar base-saij-normativa-provincial.csv carpeta-de-paginas carpeta-de-anexos salida DD/MM/AAAA

- «lista» muestra el identificador de SAIJ y la página oficial de cada norma
  elegida. Hay que guardar cada página como IDENTIFICADOR.html (el sitio pide 10
  segundos entre una y otra). El script no descarga nada.
- La Ciudad publica varios códigos en un anexo PDF que la página enlaza: se
  guardan con su nombre (X0000189F1.PDF) en la carpeta de anexos y se leen con
  pdftotext.
- «armar» escribe normas.json, articulos.json e informe.json. La fecha es el día
  en que se bajaron las páginas.

Las fuentes y la lectura del articulado son las de normas-tdf-desde-argentina.py.
"""

import csv
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

csv.field_size_limit(10**9)
sys.dont_write_bytecode = True

_spec = importlib.util.spec_from_file_location('tdf', Path(__file__).with_name('normas-tdf-desde-argentina.py'))
tdf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tdf)

# provincia_id del INDEC: prefijo del id, ámbito de la Biblioteca, cómo se la nombra y leyes elegidas.
# Una norma va por número o, si el número se repite, por su identificador de SAIJ.
PROVINCIAS = {
    '50': ('mza', 'Mendoza', 'de Mendoza',
           'LPM0000000 552 9001 9003 3918 2144 9120 6730 9099 9131 4976 5059 9139 8008 8928 9314 8706 '
           '4416 5892 1079 1447 8465 6879 9024 5961 322 4035 8051 9070 8993 9106 9017 9577 3058 '
           '5094 9041 4341 8729 9263 9040 5041 3043 7372 7722 9529 5126 9103 8990 7363 9625 9292'),
    '14': ('cba', 'Córdoba', 'de Córdoba',
           'LPO0000000 8465 8435 7987 7182 5350 4915 8508 8123 10326 11117 10543 10305 9283 9944 9459 5805 6468 '
           '7826 7982 10247 6006 8024 7233 8614 6394 8102 7869 5771 10454 4183 8560 10208 9848 8892 8922 '
           '9182 8878 10555 8803 8835 10456 7191 9445 5589 10915 9024 8652 7565 9571 10618 10835 6074 8000 '
           '8015 7630'),
    '06': ('pba', 'Provincia de Buenos Aires', 'de la Provincia de Buenos Aires',
           'LPB1000000 7425 12008 7647 11922 12256 5177 14967 6716 5827 14442 15057 13951 13928 13133 12569 '
           '13298 13634 14528 14568 11453 13074 14214 7205 13406 5708 6021 13981 10430 14656 6769 8031 8751 '
           '9020 10707 10397 14078 11643 9650 10592 11723 11459 12257 8912 12475 13168 13927 10973 10149 '
           '11720 14432 15230 7543 13767 7322 14997 9122 13661 14543 15000 14449 14326 15184'),
    '02': ('caba', 'Ciudad de Buenos Aires', 'de la Ciudad de Buenos Aires',
           'LPX0000000 7 LPX9900012 104 114 123 189 238 265 269 327 402 404 448 451 471 757 941 1217 1225 '
           '1265 1472 1688 1777 1845 1903 2095 2145 2148 2303 2340 2451 70 3706 4389 5134 6325 6357 6407 '
           '6437 6451 6505 6790 6171 6936'),
}


# Segunda tanda: las demás de alcance general (salud, educación, tránsito, ambiente, tributos, vivienda,
# seguridad social, profesiones, empleo público…). Por identificador de SAIJ.
AMPLIACION = {
    '50': (
        'LPM0000113 LPM0002551 LPM0000139 LPM0000342 LPM0000708 LPM0003523 LPM0003586 LPM0003602 LPM0003645 '
        'LPM0003701 LPM0003794 LPM0003796 LPM0003799 LPM0003943 LPM0003975 LPM0004036 LPM0000596 LPM0004178 '
        'LPM0004229 LPM0004278 LPM0004373 LPM0004377 LPM0004386 LPM0000233 LPM0004594 LPM0004609 LPM0004746 '
        'LPM0004872 LPM0004873 LPM0004874 LPM0004875 LPM0004876 LPM0004934 LPM0000554 LPM0000192 LPM0000193 LPM0000126 '
        'LPM0000162 LPM0000163 LPM0000164 LPM0000195 LPM0000092 LPM0000097 LPM0005272 LPM0005302 LPM0005341 LPM0005349 '
        'LPM0005350 LPM0005411 LPM0005458 LPM0000563 LPM0005511 LPM0005515 LPM0005547 LPM0005558 LPM0000715 LPM0000522 '
        'LPM0005611 LPM0005618 LPM0000701 LPM0000702 LPM0000577 LPM0000570 LPM0000576 LPM0000540 LPM0000542 LPM0005801 '
        'LPM0005822 LPM0000757 LPM0005869 LPM0005897 LPM0005908 LPM0005917 LPM0005978 LPM0006015 LPM0006045 '
        'LPM0006099 LPM0006239 LPM0006253 LPM0006266 LPM0006268 LPM0006321 LPM0006335 LPM0006368 LPM0006405 LPM0006457 '
        'LPM0006472 LPM0006481 LPM0006497 LPM0006561 LPM0006728 LPM0006729 LPM0006756 LPM0006760 LPM0006776 LPM0006835 '
        'LPM0006836 LPM0006893 LPM0006921 LPM0006929 LPM0006937 LPM0006958 LPM0006970 LPM0006971 LPM0007005 LPM0007076 '
        'LPM0007110 LPM0007130 LPM0007168 LPM0007244 LPM0007257 LPM0007303 LPM0007314 LPM0007319 LPM0007322 '
        'LPM0007336 LPM0007338 LPM0007361 LPM0007380 LPM0007388 LPM0007391 LPM0007393 LPM0007412 LPM0007434 '
        'LPM0007492 LPM0007493 LPM0007515 LPM0007526 LPM0007529 LPM0007633 LPM0007646 LPM0007664 LPM0007723 LPM0007772 '
        'LPM0007799 LPM0007825 LPM0007841 LPM0007846 LPM0007857 LPM0007865 LPM0007873 LPM0007874 LPM0007901 LPM0007932 '
        'LPM0007968 LPM0008005 LPM0008019 LPM0008040 LPM0008063 LPM0008077 LPM0008079 LPM0008116 LPM0008130 LPM0008136 '
        'LPM0008145 LPM0008146 LPM0008195 LPM0008201 LPM0008226 LPM0008248 LPM0008273 LPM0008345 LPM0008356 LPM0008357 '
        'LPM0008373 LPM0008401 LPM0008417 LPM0008461 LPM0008488 LPM0008521 LPM0008522 LPM0008619 LPM0008631 LPM0008647 '
        'LPM0008725 LPM0008765 LPM0008772 LPM0008838 LPM0008874 LPM0008893 LPM0008939 LPM0008956 LPM0008997 LPM0008999 '
        'LPM0009006 LPM0009015 LPM0009019 LPM0009058 LPM0009083 LPM0009084 LPM0009086 LPM0009100 LPM0009151 LPM0009162 '
        'LPM0009168 LPM0009179 LPM0009199 LPM0009213 LPM0009228 LPM0009233 LPM0009237 LPM0009239 LPM0009266 LPM0009267 '
        'LPM0009287 LPM0009298 LPM0009360 LPM0009361 LPM0009378 LPM0009380 LPM0009383 LPM0009388 LPM0009460 LPM0009501 '
        'LPM0009517 LPM0009519 LPM0009521 LPM0009525 LPM0009536 LPM0009537 LPM0009538 LPM0009539 LPM0009542 LPM0009548 '
        'LPM0009553 LPM0009555 LPM0009565 LPM0009567 LPM0009569 LPM0009578 LPM0009584 LPM0009589 LPM0009598 '
        'LPM0009637 LPM0009659 LPM0009687 LPM0009690 LPM0009706 LPM0009718 LPM0009734 LPM0009743 LPM0009744'
    ),
    '14': (
        'LPO0000214 LPO0001005 LPO0003478 LPO5804046 LPO0004356 LPO0004806 LPO0005022 LPO0005066 '
        'LPO0005125 LPO0005197 LPO0005326 LPO0005387 LPO0005389 LPO0005436 LPO0005448 LPO0005485 LPO0005487 LPO0005501 '
        'LPO0005542 LPO0005557 LPO0005619 LPO0005624 LPO0005656 LPO0005795 LPO0005880 LPO0005944 LPO0006096 '
        'LPO0006222 LPO0006291 LPO0006393 LPO0006485 LPO0006494 LPO0006852 LPO0006964 LPO0007037 LPO0007106 LPO0007121 '
        'LPO0007186 LPO0007192 LPO0007252 LPO0007255 LPO0007342 LPO0007343 LPO0007455 LPO0007461 LPO0007468 LPO0007487 '
        'LPO0007528 LPO0007567 LPO0007619 LPO0007625 LPO0007626 LPO0007642 LPO0007661 LPO0007673 LPO0007674 '
        'LPO0007682 LPO0007697 LPO0007706 LPO0007741 LPO0007742 LPO0007743 LPO0007802 LPO0007811 LPO0007843 LPO0007849 '
        'LPO0007850 LPO0007854 LPO0007855 LPO0007872 LPO0007948 LPO0007956 LPO0008028 LPO0008058 LPO0008066 LPO0008067 '
        'LPO0008079 LPO0008095 LPO1008198 LPO0008220 LPO0008231 LPO0008234 LPO0008241 LPO0008264 LPO0008302 LPO0008312 '
        'LPO0008349 LPO0008350 LPO0008417 LPO0008427 LPO0008470 LPO0008472 LPO0008484 LPO0008501 LPO0008525 LPO0008550 '
        'LPO0008555 LPO0008558 LPO0008575 LPO0008577 LPO0008596 LPO0008599 LPO0008663 LPO0008669 LPO0008690 LPO0008751 '
        'LPO0008765 LPO0008784 LPO0008794 LPO0008799 LPO0008810 LPO0008812 LPO0008820 LPO0008821 LPO0008858 LPO0008863 '
        'LPO0008901 LPO0008906 LPO0008936 LPO0008937 LPO0008940 LPO0008942 LPO0008944 LPO0009003 LPO0009087 LPO0009088 '
        'LPO0009089 LPO0009103 LPO0009118 LPO0009119 LPO0009124 LPO0009133 LPO0009161 LPO0009164 LPO0009205 LPO0009206 '
        'LPO0009219 LPO0009235 LPO0009239 LPO0009277 LPO0009306 LPO0009344 LPO0009346 LPO0009352 LPO0009360 LPO0009361 '
        'LPO0009375 LPO0009396 LPO0009401 LPO0009440 LPO0009449 LPO0009504 LPO0009526 LPO0009550 LPO0009553 LPO0009572 '
        'LPO0009591 LPO0009620 LPO0009662 LPO0009694 LPO0009723 LPO0009728 LPO0009749 LPO0009750 LPO0009811 LPO0009814 '
        'LPO0009821 LPO0009839 LPO0009855 LPO0009870 LPO0009880 LPO0009905 LPO0009991 LPO0010016 LPO0010031 '
        'LPO0010043 LPO0010051 LPO0010058 LPO0010059 LPO0010060 LPO0010074 LPO0010115 LPO0010124 LPO0010147 LPO0010200 '
        'LPO0010207 LPO0010213 LPO0010238 LPO0010251 LPO0010270 LPO0010281 LPO0010294 LPO0010302 LPO0010318 '
        'LPO0010352 LPO0010362 LPO0010381 LPO0010393 LPO0010409 LPO0010433 LPO0010436 LPO0010491 LPO0010513 LPO0010521 '
        'LPO0010548 LPO0010571 LPO0010576 LPO0010590 LPO0010616 LPO0010636 LPO0010649 LPO0010654 LPO0010666 LPO0010706 '
        'LPO0010719 LPO0010721 LPO0010731 LPO0010752 LPO0010753 LPO0010780 LPO0010793 LPO0010820 LPO0010859 '
        'LPO0010895 LPO0010911 LPO0010924 LPO0010930 LPO0010933 LPO0010934 LPO0010942 LPO0010950 '
        'LPO0010954 LPO0010958 LPO0010967 LPO0010970 LPO0010978 LPO0010990 LPO0010997 LPO0011004 LPO0011005 LPO0011008 '
        'LPO0011035 LPO0011053 LPO0011055 LPO0011056 LPO0011076 LPO0011082 LPO0011083 LPO0011085 LPO0011086 LPO0011122 '
        'LPO0011126 LPO0011144 LPO0011160'
    ),
    '06': (
        'LPB0003735 LPB0004534 LPB9305109 LPB0005413 LPB0005965 LPB0006682 LPB0006703 LPB0006714 LPB0006925 LPB0006982 '
        'LPB0006983 LPB0007014 LPB0007193 LPB8607764 LPB0008001 LPB0008009 LPB0008019 LPB0008078 LPB0008119 '
        'LPB0008271 LPB0008480 LPB0008587 LPB0008671 LPB0008785 LPB0008965 LPB0009079 LPB0009111 LPB0009254 LPB8609434 '
        'LPB0009533 LPB0009573 LPB0009578 LPB0009645 LPB0009686 LPB0009688 LPB0009718 LPB9209889 LPB0010069 LPB0010073 '
        'LPB0010081 LPB0010082 LPB0010086 LPB0010087 LPB9810189 LPB9410205 LPB0010305 LPB0010306 LPB0010307 LPB0010328 '
        'LPB0010353 LPB0010384 LPB0010390 LPB0010392 LPB0010405 LPB0010411 LPB0010416 LPB0010436 LPB0010449 LPB0010465 '
        'LPB0010471 LPB0010484 LPB0010526 LPB0010551 LPB0010559 LPB0010579 LPB0010593 LPB0010600 LPB0010606 LPB0010620 '
        'LPB0010646 LPB0010695 LPB0010699 LPB0010751 LPB0010757 LPB0010807 LPB0010830 LPB0010851 LPB0010869 LPB0010891 '
        'LPB0010907 LPB0011028 LPB0011123 LPB0011138 LPB0011143 LPB0011154 LPB0011192 LPB0011207 LPB0011340 LPB0011347 '
        'LPB0011405 LPB0011454 LPB0011477 LPB0011518 LPB0011620 LPB0011634 LPB0011659 LPB0011684 LPB0011700 LPB0011745 '
        'LPB0011748 LPB0011752 LPB0011758 LPB0011759 LPB0411769 LPB0011800 LPB0011820 LPB0511825 LPB0011868 '
        'LPB0011873 LPB0011911 LPB0011929 LPB0011936 LPB0011950 LPB0011969 LPB0012002 LPB0012006 LPB0012011 LPB0012048 '
        'LPB0012086 LPB0012108 LPB0012154 LPB0012163 LPB0012172 LPB0012200 LPB0012207 LPB0012239 LPB0012245 LPB0012263 '
        'LPB0012268 LPB0012269 LPB0012276 LPB0012297 LPB0012329 LPB0012449 LPB0012458 LPB0012460 LPB0012461 LPB0012484 '
        'LPB0012490 LPB0012507 LPB0012556 LPB0012573 LPB0012605 LPB0012662 LPB0012704 LPB0012724 LPB0012754 LPB0012764 '
        'LPB0012765 LPB0012766 LPB0012803 LPB0012805 LPB0012807 LPB0012855 LPB0012871 LPB0012875 LPB0012988 LPB0013006 '
        'LPB0013010 LPB0013016 LPB0013026 LPB0013120 LPB0013169 LPB0013191 LPB0013201 LPB0013230 LPB0013236 LPB0013237 '
        'LPB0013272 LPB0013295 LPB0013312 LPB0013352 LPB0013360 LPB0013375 LPB0013380 LPB0013413 LPB0013433 LPB0013435 '
        'LPB0013453 LPB0013459 LPB0013470 LPB0013482 LPB0013487 LPB0013531 LPB0013552 LPB0013569 LPB0013574 LPB0013580 '
        'LPB0013592 LPB0013595 LPB0013617 LPB0013635 LPB0013688 LPB0013717 LPB0013744 LPB0013868 LPB0013880 LPB0013891 '
        'LPB0013917 LPB0013938 LPB0013942 LPB0013952 LPB0013977 LPB0013982 LPB0014005 LPB0014086 LPB0014095 LPB0014170 '
        'LPB0014191 LPB0014226 LPB0014263 LPB0014272 LPB0014301 LPB0014318 LPB0014321 LPB0014343 LPB0014374 LPB0014405 '
        'LPB0014417 LPB0014453 LPB0014473 LPB0014494 LPB0014519 LPB0014532 LPB0014547 LPB0014555 LPB0014556 LPB0014581 '
        'LPB0014583 LPB0014584 LPB0014628 LPB0014650 LPB0014657 LPB0014698 LPB0014719 LPB0014735 LPB0014744 LPB0014750 '
        'LPB0014783 LPB0014792 LPB0014798 LPB0014799 LPB0014828 LPB0014838 LPB0014848 LPB0014865 LPB0014876 LPB0014882 '
        'LPB0014888 LPB0014892 LPB0014904 LPB0014924 LPB0014996 LPB0015005 LPB0015018 LPB0015030 LPB0015042 LPB0015061 '
        'LPB0015094 LPB0015100 LPB0015105 LPB0015113 LPB0015114 LPB0015115 LPB0015131 LPB0015165 LPB0015188 LPB0015189 '
        'LPB0015198 LPB0015199 LPB0015200 LPB0015201 LPB0015296 LPB0015302 LPB0015329 LPB0015339 LPB0015348 LPB0015386 '
        'LPB0015395 LPB0015403 LPB0015413 LPB0015414 LPB0015419 LPB0015430 LPB0015431 LPB0015439 LPB0015459 LPB0015477 '
        'LPB0015491 LPB0015510 LPB0015514 LPB0015525 LPB0015526 LPB0015541 LPB0015553 LPB0015556 LPB0015571 LPB0015602 '
        'LPB0015618 LPB0015635 LPB0015636'
    ),
    '02': (
        'LPX0000003 LPX0000006 LPX0000028 LPX0000030 LPX0000031 LPX0000040 LPX0000050 LPX0000052 LPX0000054 '
        'LPX0000066 LPX0000071 LPX0000081 LPX0000089 LPX0000091 LPX0000120 LPX0000148 LPX0000153 LPX0000154 LPX0000156 '
        'LPX0000173 LPX0000210 LPX0000216 LPX0000223 LPX0000247 LPX0000260 LPX0000298 LPX0000303 LPX0000305 LPX0000325 '
        'LPX0000340 LPX0000341 LPX0000342 LPX0000360 LPX0000418 LPX0000447 LPX0000466 LPX0000472 LPX0000474 LPX0000477 '
        'LPX0000538 LPX0100590 LPX0000591 LPX0000600 LPX0000624 LPX0000628 LPX0000661 LPX0000662 LPX0000709 LPX0000710 '
        'LPX0000712 LPX0000752 LPX0000898 LPX0000899 LPX0000916 LPX0000921 LPX0000937 LPX0000955 LPX0001004 LPX0001040 '
        'LPX0001044 LPX0001073 LPX0001156 LPX0001240 LPX0001251 LPX0001264 LPX0001356 LPX0001384 LPX0001408 '
        'LPX0001493 LPX0001537 LPX0001540 LPX0001556 LPX0001624 LPX0001638 LPX0001666 LPX0001669 LPX0001687 LPX0001713 '
        'LPX0001723 LPX0001779 LPX0001799 LPX0001807 LPX0001820 LPX0001831 LPX0001854 LPX0001877 LPX0001892 LPX0001901 '
        'LPX0001906 LPX0001964 LPX0001973 LPX0002026 LPX0002033 LPX0002059 LPX0002102 LPX0002110 LPX0002132 LPX0002155 '
        'LPX0002176 LPX0002184 LPX0002189 LPX0002198 LPX0002201 LPX0002202 LPX0002213 LPX0002214 LPX0002217 LPX0002220 '
        'LPX0002221 LPX0002224 LPX0002263 LPX0002264 LPX0002265 LPX0002270 LPX0002318 LPX0002352 LPX0002443 LPX0002491 '
        'LPX0002511 LPX0002524 LPX0002579 LPX0002585 LPX0002586 LPX0002594 LPX0002597 LPX0002598 LPX0002599 LPX0002603 '
        'LPX0002624 LPX0002627 LPX0002634 LPX0002637 LPX0002652 LPX0002681 LPX0002697 LPX0002781 LPX0002792 LPX0002801 '
        'LPX0002808 LPX0002809 LPX0002854 LPX0002870 LPX0002875 LPX0002881 LPX0002894 LPX0002905 LPX0002930 LPX0002936 '
        'LPX0002939 LPX0002947 LPX0002957 LPX0002963 LPX0002972 LPX0003009 LPX0003021 LPX0003022 LPX0003055 LPX0003062 '
        'LPX0003073 LPX0003133 LPX0003166 LPX0003173 LPX0003212 LPX0003231 LPX0003246 LPX0003263 LPX0003266 LPX0003281 '
        'LPX0003285 LPX0003295 LPX0003301 LPX0003302 LPX0003328 LPX0003331 LPX0003341 LPX0003343 LPX0003361 LPX0003373 '
        'LPX0003391 LPX0003540 LPX0003546 LPX0003588 LPX0003665 LPX0003678 LPX0003704 LPX0003728 LPX0003799 LPX0003871 '
        'LPX0003875 LPX0003876 LPX0003882 LPX0003968 LPX0004007 LPX0004016 LPX0004036 LPX0004042 LPX0004043 LPX0004064 '
        'LPX0004120 LPX0004121 LPX0004203 LPX0004238 LPX0004333 LPX0004348 LPX0004376 LPX0004399 LPX0004407 '
        'LPX0004435 LPX0004467 LPX0004472 LPX0004496 LPX0004511 LPX0004631 LPX0004632 LPX0004736 LPX0004761 LPX0004786 '
        'LPX0004791 LPX0004824 LPX0004827 LPX0004830 LPX0004858 LPX0004950 LPX0004977 LPX0005008 LPX0005049 LPX0005191 '
        'LPX0005195 LPX0005213 LPX0005214 LPX0005227 LPX0005240 LPX0005241 LPX0005261 LPX0005300 LPX0005345 LPX0005420 '
        'LPX0005448 LPX0005454 LPX0005463 LPX0005464 LPX0005469 LPX0005629 LPX0005641 LPX0005650 LPX0005656 LPX0005669 '
        'LPX0005670 LPX0005671 LPX0005688 LPX0005707 LPX0005708 LPX0005735 LPX0005738 LPX0005742 LPX0005775 LPX0005785 '
        'LPX0005787 LPX0005822 LPX0005847 LPX0005861 LPX0005901 LPX0005955 LPX0005978 '
        'LPX0005988 LPX0005999 LPX0006026 LPX0006053 LPX0006083 LPX0006099 LPX0006100 LPX0006133 '
        'LPX0006151 LPX0006165 LPX0006354 LPX0006365 LPX0006390 LPX0006391 LPX0006392 LPX0006393 LPX0006394 LPX0006413 '
        'LPX0006439 LPX0006440 LPX0006457 LPX0006458 LPX0006466 LPX0006590 LPX0006591 LPX0006614 LPX0006639 '
        'LPX0006679 LPX0006684 LPX0006698 LPX0006701 LPX0006753 LPX0006755 LPX0006778 LPX0006780 LPX0006799 LPX0006803 '
        'LPX0006818 LPX0006852 LPX0006884 LPX0006889 LPX0006892 LPX0006904 LPX0006908 LPX0006924 LPX0006950 '
        'LPX0006964 LPX0006999'
    ),
}

# Títulos que en SAIJ no dicen de qué trata la ley.
TITULOS = {
    'LPO0011117': 'Modifica el Código de Convivencia Ciudadana (Ley N.º 10326)',
}

# Artículos que otra ley de la lista derogó y SAIJ publica sin marcar.
DEROGADOS = {
    'ley-mza-8729': ({9, *range(11, 25)}, 'Ley N.º 8990 de Mendoza, art. 34'),
    'ley-mza-8008': ({38}, 'Ley N.º 9040 de Mendoza, art. 83'),
    'ley-pba-8031': ({68}, 'Ley N.º 15041 de la Provincia de Buenos Aires, art. 1'),
    'ley-cba-8231': (set(range(97, 109)), 'Ley N.º 10731 de Córdoba, art. 89'),
    'ley-cba-9728': (set(range(96, 107)), 'Ley N.º 10731 de Córdoba, art. 89'),
    'ley-cba-9235': (set(range(1, 12)), 'Ley N.º 10954 de Córdoba, art. 58'),
    'ley-cba-9396': ({16}, 'Ley N.º 9944 de Córdoba, art. 121'),
    'ley-mza-7874': ({75}, 'Ley N.º 9099 de Mendoza, art. 196'),
    'ley-mza-5350': ({73, 82}, 'Ley N.º 5908 de Mendoza, arts. 36 y 39'),
    'ley-mza-5038': ({4, 5, 6}, 'Ley N.º 5908 de Mendoza, art. 60'),
    'ley-mza-3364': ({57}, 'Ley N.º 5908 de Mendoza, art. 26'),
    'ley-mza-5051': ({37}, 'Ley N.º 5908 de Mendoza, art. 29'),
    # El Título V completo.
    'ley-mza-8008 ': (set(range(46, 56)), 'Ley N.º 8928 de Mendoza, art. 36'),
}
# Leyes enteras que otra posterior derogó y SAIJ sigue publicando como vigentes.
DEROGADAS = {
    'ley-cba-7630': 'Ley N.º 10930 de Córdoba, art. 96',
    'ley-cba-9103': 'Ley N.º 9174 de Córdoba',
    'ley-caba-5464': 'Ley N.º 5587 de la Ciudad de Buenos Aires',
}
AVISOS_NOTA = {
    'ley-cba-8858': ' La Ley N.º 10543 de Córdoba, art. 81, la derogó, salvo los artículos 46, 53 y 55, en cada circunscripción o sede donde ya rige la nueva ley de mediación.',
}
# «Nota de redacción: artículo observado…, posteriormente derogado por…».
# «NOTA DE REDACCIÓN: ARTÍCULO DEROGADO. Texto anterior…».
TEXTO_DEROGADO = re.compile(r'^\W*nota de reda\w*\W*(art[íi]culo\s+|por art\.? \d+[^\n]{0,40}?(se encuentra|,)\s+)?derogad[oa]\b', re.I)
NOTA_DEROGADO = re.compile(r'^\W*((?:nota de redacci[óo]n|NDR)\b.*)?\bderogad[oa]s?\s+(impl[íi]citamente\s+)?por\b', re.I)


def derogado_por(nid, a):
    if nid in DEROGADAS:
        return DEROGADAS[nid]
    n = re.match(r'\d+$', a['numero'])
    return next((ley for k, (nums, ley) in DEROGADOS.items() if k.strip() == nid and n and int(n[0]) in nums), None)


# Los títulos en mayúsculas de SAIJ vienen sin acentos.
ACENTOS = {sin: con for con in (
    'acción accidentes administración adopción aprobación aplicación arancelaria básico área ámbito carácter código códigos conciliación '
    'constitución creación créditos defensa definición disposición días ejecución electrónico escalafón éticos exención género hábeas '
    'inmobiliario instalación instancia jurídica jurídicas jurídico licitación mediación ministerio niñas niños orgánica '
    'organización político político-administrativo previsión procedimiento promoción protección pública públicas público públicos '
    'reglamentación régimen registración regulación subsecretaría telefónicos tránsito tránsitos única único manipulación ocupación expropiación fiscalía'
).split() if (sin := con.translate(str.maketrans('áéíóú', 'aeiou'))) != con}
PROPIOS = [
    (r'provincia de buenos aires', 'Provincia de Buenos Aires'), (r'provincia de c[oó]rdoba', 'Provincia de Córdoba'),
    (r'provincia de mendoza', 'Provincia de Mendoza'), (r'\bley n[°º]', 'Ley N.º'), (r'\bN[°º]', 'N.º'),
    (r'\bde buenos aires\b', 'de Buenos Aires'), (r'habeas data', 'hábeas data'),
]


def cuidar(titulo):
    t = re.sub(r'[A-Za-zñÑ-]+', lambda m: (
        lambda c: c[:1].upper() + c[1:] if m[0][0].isupper() else c)(ACENTOS.get(m[0].lower(), m[0].lower()))
        if m[0].lower() in ACENTOS else m[0], titulo)
    for a, b in PROPIOS:
        t = re.sub(a, b, t, flags=re.I)
    return t.strip(' .-')


def pagina_oficial(saij, numero):
    d = saij[3:]
    return ('https://www.argentina.gob.ar/normativa/provincial/ley-%s-123456789-0abc-defg-%s-%s%svorpyel/actualizacion'
            % (numero, d[-3:][::-1], d[:4][::-1], saij[2].lower()))


def saij_de(x):
    return x['texto_actualizado'].rsplit('/', 1)[1]


def elegidas(origen):
    filas = {}
    for x in csv.DictReader(open(origen, encoding='utf-8-sig')):
        if x['provincia_id'] in PROVINCIAS and x['estado_vigencia'].startswith('Vigente'):
            filas.setdefault((x['provincia_id'], saij_de(x)), x)
            filas.setdefault((x['provincia_id'], x['numero_norma']), []).append(x)
    # La segunda tanda va después, para no correr el orden de la primera.
    for pid, claves in [(p, v[3]) for p, v in PROVINCIAS.items()] + list(AMPLIACION.items()):
        for clave in claves.split():
            x = filas.get((pid, clave))
            if isinstance(x, list):
                if len(x) > 1:
                    raise SystemExit(f'{clave} de {pid}: hay {len(x)} normas con ese número, usar el identificador de SAIJ')
                x = x[0]
            if not x:
                raise SystemExit(f'{clave} de {pid}: no está vigente en la base de SAIJ')
            yield pid, x


# Anexos en PDF: «Artículo 7º.- Epígrafe-.» y, en el Régimen de Faltas, «1.1.1.- Epígrafe -.».
ARTICULO_PDF = re.compile(
    r'^\s*(?:(?:Art[íi]culo|ART[ÍI]CULO|Art\.?)\s*(\d+)(?:\s*[°ºª])?(?:\s*(bis|ter|qu[áa]ter|quinquies|sexies)\b)?|(\d{1,2}(?:\.[1-9]\d{0,2}){1,5}))'
    r'\s*[°ºª]?\s*(?:[.:\-–—]\s*)+(?=[A-ZÁÉÍÓÚÑ"“«¿(]|$)(.*)$')
PIE = re.compile(r'^\s*(IF-\d{4}-\S+|P[áa]gina \d+ de \d+|\d{1,3})\s*$')
FIN_PDF = re.compile(r'^\s*(TABLA DE (ANTECEDENTES|EQUIVALENCIAS)|Observaciones Generales)', re.I)
TITULO_PDF = re.compile(r'^\s*(LIBRO|PARTE|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N)\b\s*([IVXLC]+|\d+|[ÚU]NIC[OA]|PRIMER[OA]|SEGUND[OA]|TERCER[OA]|CUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]PTIM[OA]|OCTAV[OA]|NOVEN[OA]|(?:UN|DUO)?D[ÉE]CIM[OA])?\b(?!,|\s+(?-i:de|del|y|o|al|con|en|se)\b)', re.I)
VINETA = re.compile(r'^\s*(\(?[a-zñ]{1,2}[.)]|\(?\d{1,2}[.)]|[IVX]+[.)]|[-•])\s')


def leer_anexo(archivo):
    """Artículos de un anexo en PDF y avisos. El texto sale tal como está: solo se
    juntan los renglones cortados y se sacan los pies de página."""
    crudo = subprocess.run(['pdftotext', '-layout', str(archivo), '-'], capture_output=True, text=True, check=True).stdout
    arts, avisos, donde, titulo, hueco, ultimo = [], [], {}, None, False, 0
    hoja = 1
    for linea in crudo.split('\n'):
        hoja += linea.count('\f')
        t = re.sub(r'\s+', ' ', linea).strip()
        if not t:
            hueco = True
            continue
        if PIE.match(t):
            continue
        if FIN_PDF.match(t) and arts:
            break
        m = TITULO_PDF.match(t)
        if m and len(t) < 90 and (m[2] or t.isupper()) and not re.search(r'[a-z],? [a-z]+ .*\.$', t):
            nivel = tdf.NIVELES.index(tdf.sin_acentos(m[1]))
            donde = {k: v for k, v in donde.items() if k < nivel}
            donde[nivel], titulo, hueco = t, nivel, False
            continue
        m = ARTICULO_PDF.match(t)
        if m and m[1]:
            n = int(m[1])
            if n != ultimo + 1 and not (m[2] and n == ultimo):
                sigue = re.search(rf'^\s*(Art[íi]culo|ART[ÍI]CULO|Art\.?)\s*{ultimo + 1}\s*[°ºª.\-–]', crudo, re.M)
                if n > ultimo + 1 and n - ultimo <= 10 and arts and not sigue:
                    avisos.append(f'salta del art. {ultimo} al {n}')
                elif arts or n != 1:
                    avisos.append(f'«Artículo {n}» quedó dentro del art. {ultimo}')
                    m = None
        if m:
            sufijo = tdf.sin_acentos(m[2]) if m[2] else ''
            ultimo = int(m[1]) if m[1] else ultimo
            clave = '-'.join(f'{int(k):02d}' for k in m[3].split('.')) if m[3] else f'{ultimo:03d}' + (f'-{sufijo}' if sufijo else '')
            # Código Fiscal: el epígrafe va en el renglón de arriba, con dos puntos.
            previas = arts[-1]['partes'] if arts else []
            arriba = previas.pop().strip(' :') if len(previas) > 1 and re.match(r'[A-ZÁÉÍÓÚÑ].{2,158}:$', previas[-1]) else None
            arts.append({'clave': clave, 'numero': m[3] or f'{ultimo} {sufijo}'.strip(), 'epigrafe': arriba,
                         'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None, 'modificado': False, 'partes': [], 'hoja': hoja})
            e = re.match(r'(.{3,160}?)\s*[-–—]\s*\.\s*(.*)$', m[4]) or re.match(r'([^.]{3,90})\.\s*[-–—]\s*(.*)$', m[4])
            if e:
                arts[-1]['epigrafe'] = e[1].strip(' .-–')
                t = e[2]
            else:
                t = m[4]
            titulo, hueco = None, False
            if t:
                arts[-1]['partes'].append(t)
            arts[-1]['abierto'] = bool(t) and not e
            continue
        if titulo is not None and t.upper() == t:
            donde[titulo] += ' ' + t
            continue
        titulo = None
        if not arts:
            continue
        x = arts[-1]
        if x['partes'] and not VINETA.match(t) and not re.search(r'[.:;]$', x['partes'][-1]):
            x['partes'][-1] += ' ' + t
        else:
            x['partes'].append(t)
        # El epígrafe que ocupa dos renglones.
        if x.pop('abierto', False) and len(x['partes']) == 1:
            e = re.match(r'(.{3,200}?)\s*[-–—]\s*\.\s*(.*)$', x['partes'][0])
            if e:
                x['epigrafe'], x['partes'] = e[1].strip(' .-–'), [e[2]] if e[2] else []
        hueco = False
    for x in arts:
        x.pop('abierto', None)
        x['texto'] = '\n'.join(x.pop('partes'))
        x['derogado'] = bool(tdf.DEROGADO.match(x['texto']))
        if not x['texto']:
            avisos.append(f"art. {x['numero']} sin texto")
    if len({x['clave'] for x in arts}) != len(arts):
        raise ValueError('artículos repetidos en el anexo')
    return arts, avisos


PUNTOS = re.compile(r'^(\d{1,2}(?:\.[1-9]\d{0,2}){2,5})\.?\s+(?=[A-ZÁÉÍÓÚÑ])(.*)$', re.S)


def leer_por_puntos(pagina):
    """Anexos numerados por puntos («6.1.11 Peatones…»), como el Código de Tránsito
    y Transporte de la Ciudad. Lo que va antes del primero queda como «Definiciones»."""
    a = pagina[pagina.find('<article'):]
    parrafos = [(m[1] or '', tdf.limpio(m[2])) for m in re.finditer(r"<p(?: class='([^']*)')?>(.*?)</p>", a[: a.find('</article>')], re.S)]
    desde = next((i for i, (c, _) in enumerate(parrafos) if c == 'titulo-anexo'), len(parrafos))
    if sum(bool(PUNTOS.match(t)) for _, t in parrafos[desde:]) < 20:
        return []
    arts, donde, vistos = [{'clave': 'def', 'numero': 'Definiciones', 'epigrafe': None, 'ubicacion': None, 'modificado': False, 'partes': []}], {}, set()
    # El título y el primer artículo del capítulo vienen en un mismo párrafo.
    corte = re.compile(r'\s+(?=CAP[ÍI]TULO\s+\d|\d{1,2}\.[1-9]\d{0,2}\.1\s+[A-ZÁÉÍÓÚÑ])')
    trozos = [x for _, t in parrafos[desde + 1:] for x in (corte.split(t) if re.search(r'\b(T[ÍI]TULO|CAP[ÍI]TULO)\s+\S*\d', t[-400:]) or TITULO_PDF.match(t) else [t])]
    for t in trozos:
        if not t:
            continue
        if FIN_PDF.match(t):
            break
        m = PUNTOS.match(t)
        if m and m[1] not in vistos:
            vistos.add(m[1])
            arts.append({'clave': '-'.join(f'{int(k):02d}' for k in m[1].split('.')), 'numero': m[1], 'epigrafe': None,
                         'ubicacion': ' · '.join(donde[k] for k in sorted(donde)) or None, 'modificado': False, 'partes': [m[2]]})
        elif (m := TITULO_PDF.match(t)) and len(t) < 200 and m[2]:
            nivel = tdf.NIVELES.index(tdf.sin_acentos(m[1]))
            donde = {k: v for k, v in donde.items() if k < nivel} | {nivel: t}
        else:
            arts[-1]['partes'].append(t)
    for x in arts:
        x['texto'] = '\n'.join(x.pop('partes'))
        x['derogado'] = bool(tdf.DEROGADO.match(x['texto']))
    return arts


APRUEBA = re.compile(r'apru[ée]b[ae]', re.I)


def numerar_codigo(arts):
    """Una ley que solo aprueba un código: los artículos del código van con su número
    («7») y los de la ley que lo aprueba, aparte («1 (ley que lo aprueba)»)."""
    ley = [a for a in arts if not a['clave'].startswith('x') and a['clave'] != 'previo']
    series = {a['clave'].split('-')[0] for a in arts if a['clave'].startswith('x')}
    if len(series) != 1 or len(ley) > 12 or len(arts) < 3 * len(ley) or not any(APRUEBA.search(a['texto'][:200]) for a in ley):
        return arts
    for a in arts:
        if a in ley:
            a['clave'], a['numero'] = 'ley-' + a['clave'], a['numero'] + ' (ley que lo aprueba)'
        elif a['clave'].startswith('x'):
            a['clave'], a['numero'] = a['clave'].split('-', 1)[1], re.sub(r' \(.*\)$', '', a['numero'])
    return arts


SOLO_COMUNIQUESE = re.compile(r'^\W*art\S*\s+\d+\W+comun[íi]quese.{0,40}$', re.I)
# Códigos de cientos de páginas con tablas y planos: se leen mejor en el PDF oficial.
SIN_ANEXO = {'LPX0006099', 'LPX0006100'}


def con_anexos(saij, pagina, anexos):
    """El articulado de la página más el de los anexos en PDF que enlaza."""
    arts, avisos = tdf.leer(pagina)
    if saij in SIN_ANEXO:
        return arts, avisos + ['código en el anexo PDF, sin cargar']
    for enlace, pdf in dict.fromkeys(re.findall(r'''href=['"]([^'"]*name:([\w-]+\.PDF)/archivo)''', pagina, re.I)):
        archivo = anexos / pdf.upper()
        if not archivo.exists():
            avisos.append(f'falta el anexo {pdf}')
            continue
        nuevos, otros = leer_anexo(archivo)
        if not nuevos:
            avisos.append(f'el anexo {pdf} no tiene artículos numerados')
            continue
        # A veces el PDF es una versión anterior de lo mismo que ya trae la página.
        numeros = {re.sub(r' \(.*', '', a['numero']) for a in arts}
        if sum(a['numero'] in numeros for a in nuevos) > len(nuevos) / 2:
            continue
        avisos = [a for a in avisos if a != tdf.SIN_ARTICULADO] + otros
        hay = {a['clave'].split('-', 1)[1] for a in arts if a['clave'].startswith('x')}
        # Régimen de Faltas: la página trae el Libro I y el PDF sigue con las faltas 1.1.1, 1.1.2…
        por_puntos = any('.' in a['numero'] for a in nuevos)
        nuevos = [a for a in nuevos if a['clave'] not in hay and ('.' in a['numero'] or not por_puntos or not hay)]
        for a in nuevos:
            a['clave'], a['numero'] = f"x1-{a['clave']}", a['numero'] + ' (Anexo)'
            a['url'] = f"{enlace}#page={a.pop('hoja')}"
        arts += nuevos
        avisos.append('texto del anexo en PDF')
    if nuevos := leer_por_puntos(pagina):
        avisos = [a for a in avisos if a != tdf.SIN_ARTICULADO]
        arts += [{**a, 'clave': 'x1-' + a['clave'], 'numero': a['numero'] + ' (Anexo)'} for a in nuevos]
    return numerar_codigo(arts), avisos


def nombre(x, pagina, donde):
    """«Ley N.º 9001 de Mendoza — Código Procesal Civil…». El tipo (ley, decreto-ley)
    sale del encabezado de la página: la base de SAIJ no siempre lo distingue."""
    titulo = TITULOS.get(saij_de(x)) or cuidar(tdf.oracion(re.sub(r'\s+', ' ', x['titulo_resumido'] or x['titulo_sumario'].split('.-')[0])))
    if x['tipo_norma'] == 'Constitución Provincial':
        return 'Constitución', titulo
    texto = tdf.limpio(pagina[pagina.find('<article'):][:6000])
    m = re.search(r'DECRETO[\s-]*LEY\s+N?[°º]?\s*[\d.]+(?:/(\d{2,4}))?', texto)
    if m or x['tipo_norma'] == 'Decreto Ley':
        anio = f'/{m[1][-2:]}' if m and m[1] else ''
        return 'Decreto-Ley', f"Decreto-Ley N.º {x['numero_norma']}{anio} {donde} — {titulo}"
    return 'Ley', f"Ley N.º {x['numero_norma']} {donde} — {titulo}"


def armar(origen, carpeta, anexos, salida, dia):
    salida.mkdir(parents=True, exist_ok=True)
    normas, articulos, informe = [], [], {}
    for i, (pid, x) in enumerate(elegidas(origen)):
        prefijo, ambito, donde, _ = PROVINCIAS[pid]
        saij = saij_de(x)
        constitucion = x['tipo_norma'] == 'Constitución Provincial'
        nid = f"{'cp' if constitucion else 'ley'}-{prefijo}" + ('' if constitucion else f"-{x['numero_norma']}")
        archivo = carpeta / f'{saij}.html'
        if not archivo.exists():
            informe[nid] = {'saij': saij, 'error': 'falta la página'}
            continue
        pagina = archivo.read_text(encoding='utf-8').replace('\xad', '')
        # «Artículo 1ro.-», «Artículo 2do.-».
        pagina = re.sub(r'(?i)\b(art[íi]culo\s+\d+)\s*(?:ro|do|to|mo|vo|no|er)(?=\s*\.\s*-)', r'\1º', pagina)
        # «^*Artículo 9:», «a. Artículo 3.-», «Artículo.- 7.», «Artícul 84.-».
        pagina = re.sub(r'Artícul (?=\d)', 'Artículo ', pagina)
        pagina = re.sub(r'\^\*(?=Art[íi]culo \d)|(?<=>)\s*a\. (?=Artículo \d)', '', pagina)
        pagina = re.sub(r'Artículo\.-\s*(\d+)\.', r'Artículo \1.-', pagina)
        if saij == 'LPB0012855':  # SAIJ numera 8 al primer artículo; el 3 lo cita como 1.
            pagina = pagina.replace('Artículo 8: Todo programa', 'Artículo 1: Todo programa', 1)
        try:
            arts, avisos = con_anexos(saij, pagina, anexos)
        except ValueError as e:
            informe[nid] = {'saij': saij, 'error': str(e)}
            continue
        # Restos de la ley que aprueba el texto ordenado: «ARTÍCULO 3º- Comuníquese, etc.».
        arts = [a for a in arts if a['clave'] != 'previo' or not SOLO_COMUNIQUESE.match(a['texto'])]
        if avisos:
            informe[nid] = {'saij': saij, 'avisos': avisos}
        tipo, titulo = nombre(x, pagina, donde)
        normas.append({
            'id': nid, 'tipo': tipo, 'titulo': titulo, 'ambito': ambito,
            'sancion': tdf.fecha(x['fecha']), 'publicacion': tdf.fecha(x['fecha_publicacion']),
            'nota': tdf.nota(avisos) + (' El código está en el anexo PDF de la página oficial.' if 'texto del anexo en PDF' in avisos else '')
            + (' El código no está cargado acá: se lee en el anexo PDF de la página oficial.' if any('sin cargar' in a for a in avisos) else '')
            + (' Tiene un anexo que no está cargado acá: se lee en la página oficial.' if any(a.startswith('falta el anexo') for a in avisos) else '')
            + (' Tiene un anexo escaneado, sin texto para copiar, que se lee en la página oficial.' if any('no tiene artículos numerados' in a for a in avisos) else '')
            + (f' Derogada por la {DEROGADAS[nid]}.' if nid in DEROGADAS else '') + AVISOS_NOTA.get(nid, ''), 'url': pagina_oficial(saij, x['numero_norma']),
            # Para proponer las voces de la segunda tanda; no se carga en la base.
            'descriptores': x['titulo_sumario'],
            # Después de las de Tierra del Fuego, en el orden de la lista.
            'orden': 3000 + i,
        })
        for k, a in enumerate(arts, 1):
            por = derogado_por(nid, a)
            derogado = a['derogado'] or bool(por) or bool(TEXTO_DEROGADO.match(a['texto'])) or (len(a['texto']) < 220 and bool(NOTA_DEROGADO.match(a['texto'])))
            articulos.append({
                'id': f"{nid}-{a['clave']}", 'norma_id': nid, 'orden': k, 'numero': a['numero'],
                'epigrafe': a['epigrafe'], 'ubicacion': a['ubicacion'], 'texto_vigente': a['texto'],
                'derogado': derogado,
                'vigente_segun': f'SAIJ en argentina.gob.ar, consultado el {dia}'
                + (' (artículo marcado como modificado)' if a['modificado'] else '')
                + (f'. Derogado por la {por}; SAIJ lo publica sin marcar' if por else ''),
                # Los que salen de un anexo en PDF abren el PDF en su página.
                'url': a.get('url'),
            })
    for archivo, datos in [('normas', normas), ('articulos', articulos), ('informe', informe)]:
        (salida / f'{archivo}.json').write_text(json.dumps(datos, ensure_ascii=False, indent=0), encoding='utf-8')
    print(f'{len(normas)} normas, {len(articulos)} artículos, {len(informe)} con avisos')


if __name__ == '__main__':
    if sys.argv[1] == 'lista':
        for _, x in elegidas(sys.argv[2]):
            print(saij_de(x), pagina_oficial(saij_de(x), x['numero_norma']))
    else:
        armar(sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4]), Path(sys.argv[5]), sys.argv[6])
