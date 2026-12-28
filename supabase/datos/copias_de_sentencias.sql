-- Vincula fallos de la Biblioteca con el PDF de su sentencia. Se puede correr
-- más de una vez. Requiere la migración 20270222000000 y los PDF ya subidos.

begin;

-- 1. Los que ya enlazan a un fallo guardado.
update public.biblioteca_referencias r
set copia_ruta = f.pdf_ruta
from public.fallos f
where r.url = f.url and f.pdf_ruta is not null and f.controlado_el is not null;

-- 2. Los que no tenían enlace y se cotejaron por expediente con el PDF.
update public.biblioteca_referencias r
set copia_ruta = f.pdf_ruta, url = f.url
from (values
  ('%GARDE, RUBÉN ISIDORO S/ ACCIÓN DE LESIVIDAD»%057/95%', 'juris-74580'),
  ('%CÓCCARO HERMANOS%3635/2018%', 'juris-103836'),
  ('%GADA S.A.%4239/2021%', 'juris-109582')
) v (titulo, fallo_id)
join public.fallos f on f.id = v.fallo_id
where r.categoria like 'Jurisprudencia%' and r.titulo ilike v.titulo and r.url is null and f.pdf_ruta is not null;

-- 3. Fallos destacados del Superior Tribunal: carátula, expediente y fecha
-- cotejados con la primera página de cada PDF.
update public.biblioteca_referencias r
set copia_ruta = v.ruta, url = v.url
from (values
  ('%Georgeff%expte. 3627/18 SDO%19/06/2020', 'tdf-0054.pdf', 'https://justierradelfuego.gov.ar/wp-content/uploads/2020/08/Georgeff.pdf'),
  ('%Dabini%expte. 3729/18 SDO%25/02/2021', 'tdf-0045.pdf', 'https://justierradelfuego.gov.ar/wp-content/uploads/2021/04/101425.pdf'),
  ('%Suárez%expte. 3292/16 SDO%25/02/2021', 'tdf-0051.pdf', 'https://justierradelfuego.gov.ar/wp-content/uploads/2021/04/101408.pdf'),
  ('%Martínez%expte. 4103/2019 SDO%28/04/2023', 'tdf-0027.pdf', 'https://justierradelfuego.gov.ar/wp-content/uploads/2023/08/4103-Martinez-Movilidad-Jubilatoria-1.pdf'),
  ('%Calchaqui%expte. 2245/2015 STJ-SR%16/11/2017', 'tdf-0115.pdf', 'https://justierradelfuego.gov.ar/wp-content/uploads/2020/09/Calchaqu%C3%AD.-Expte.-2245-15.STJ-SR.pdf')
) v (titulo, ruta, url)
where r.categoria like 'Jurisprudencia%' and r.titulo like v.titulo and r.url is null;

-- 4. Palavecino: el acuerdo es del 28 de febrero de 2024 (p. 1, día manuscrito), no del 22.
update public.biblioteca_referencias
set fecha = '2024-02-28', titulo = replace(titulo, 'sentencia del 22/02/2024', 'sentencia del 28/02/2024')
where titulo like '%Palavecino%3952/2019%sentencia del 22/02/2024%';

-- 5. Wayro: carátula, fecha y resumen según la sentencia (45 páginas, RS-503-2022).
update public.biblioteca_referencias
set titulo = 'CPCA MAR DEL PLATA "WAYRO INGENIERÍA S.A. C/MUNICIPALIDAD DE OLAVARRÍA S/PRETENSIÓN ANULATORIA". EXPTE. N° C-11965-AZ1',
  fecha = '2022-09-20',
  url = 'https://www.scba.gov.ar/paginas.asp?id=50608',
  copia_ruta = 'scba-50608.pdf',
  texto = $t$La Cámara revocó la sentencia de primera instancia, hizo lugar a la demanda de Wayro Ingeniería S.A. y anuló los decretos 209/19, 733/19 y 1415/19 de la Municipalidad de Olavarría. El primero había adjudicado una obra en el hospital municipal a una empresa local, aunque su oferta era $ 2.735.887,28 más cara; los otros dos rechazaron los planteos de Wayro (p. 43).

Para llegar a eso declaró inconstitucional e inaplicable al caso el art. 156 bis del decreto-ley 6769/58, que permite dar prioridad a los oferentes del partido si su precio no supera en más del 5 % al de los demás. El problema fue cómo se usó: de manera mecánica y sorpresiva, sin que el pliego anticipara que se podía aplicar, contra los principios de igualdad, concurrencia y publicidad (pp. 25, 35 y 36).

La norma no es inválida en toda circunstancia: la Cámara admite, por ejemplo, que se prefiera al oferente local ante un empate de ofertas (p. 35).

La obra ya había empezado. Por eso la sentencia aclara que la nulidad conserva utilidad aunque no se pueda volver atrás, y deja abierta una reparación si se la reclama y corresponde en derecho. En este juicio no se fijó ninguna indemnización (pp. 38 y 39).$t$
where categoria like 'Jurisprudencia%' and titulo like 'CPCA MAR DEL PLATA%C-11965-AZ1%';

commit;
