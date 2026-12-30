-- Las páginas con partes ilegibles (20270306000000_paginas_ilegibles.sql).
\echo '-- ok: {2,4}, {} y {}'
select public.paginas_ilegibles(array['Bien.', 'Firma [ilegible]', '', '[Ilegible] y [ilegible]']), public.paginas_ilegibles('{}'), public.paginas_ilegibles(array['Bien.']);
