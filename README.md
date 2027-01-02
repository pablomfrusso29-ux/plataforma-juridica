# A Término

App para abogados, en celular y web: clientes y casos (con o sin expediente), cálculo de plazos,
escritos precargados, buscador jurídico por voz, Resolver un caso y toma de
apuntes de entrevistas. La desarrollan Pablo Russo y Claude. Pensada para varias
provincias, que se suman por tandas: Tierra del Fuego, Mendoza, Córdoba, Buenos
Aires y la Ciudad de Buenos Aires.

**Etapa actual (2 de 6): plazos.** Sobre la base (ingreso de usuarios,
expedientes, partes, movimientos con adjuntos, notas y vencimientos), el motor
calcula vencimientos de Tierra del Fuego con su norma y los agenda en el
expediente.

## Tecnología

- React Native con Expo (TypeScript) y Expo Router, para Android, iPhone y web.
- Supabase: base de datos Postgres, ingreso de usuarios y archivos.
- La IA y la transcripción (etapas futuras) se llaman solo desde el servidor.

## Estructura

```
src/app/                 pantallas (cada archivo es una ruta)
  ingresar.tsx           ingreso y alta de cuenta
  (app)/index.tsx        Hoy: vencimientos atrasados, de hoy y de la semana
  (app)/clientes/        «Para atender» (lo que vence en 7 días), «Casos» y «Clientes»
                         con filtros, orden y páginas, y un solo buscador (reglas en
                         src/lib/asuntos.ts); ficha y alta
    [clienteId]/casos/   alta y ficha del caso, con pestañas: Resumen, Análisis,
                         Actuaciones, Documentos, Tareas y plazos
      [casoId]/audio     subir audio del cliente (WhatsApp) o de una entrevista
      [casoId]/entrevistas/  ver la transcripción y el resumen
      [casoId]/expedientes/  alta, ficha y edición del expediente (opcional)
  (app)/plazos.tsx       cálculo de plazos con norma, día por día, y agendado
  (app)/cuenta.tsx       datos de la cuenta y cierre de sesión
src/components/          piezas de interfaz y paleta (tomada de la maqueta)
src/lib/                 cliente de Supabase, sesión, consultas, fechas y tipos
src/lib/etapas.ts        etapas de cada tipo de caso y qué hacer en cada una (guía, sin plazos)
src/lib/plazos/          motor de plazos: reglas con su norma, calendario y pruebas
supabase/migrations/     esquema de la base, seguridad por filas y buckets de archivos
supabase/functions/      funciones del servidor (transcripción de entrevistas)
supabase/tests/          prueba de la seguridad por usuario en un Postgres común
```

## Modelo de datos

Un único proyecto de Supabase con tablas por módulo. El eje es el cliente:

```
cliente (persona o empresa) ──< consulta ──< problema jurídico ──> caso ──< expediente (opcional)
```

Todo empieza con una consulta: los audios del cliente (WhatsApp), la grabación
de la entrevista o un relato escrito. Se transcribe y el análisis con IA propone
uno o más problemas jurídicos, cada uno con hechos, pretensión, camino sugerido
(intimación, negociación contractual, conciliación, acción judicial,
contestación de demanda, trámite administrativo), urgencia, plazos, documentos
y preguntas pendientes. El abogado acepta o descarta cada uno: al aceptarlo se
abre el caso en la etapa que corresponde, con su primera tarea. También se
puede abrir un caso a mano.

Un caso avanza por etapas: consulta, intimación, negociación, conciliación o
mediación, juicio o trámite y cerrado (con su resultado: acuerdo, acuerdo en
mediación, sentencia, desistimiento, etc.).
Al cargarle un expediente, pasa solo a «Juicio o trámite».

| Tabla | Qué guarda |
|---|---|
| `perfiles` | Datos del abogado (se crea solo al registrarse) |
| `clientes` | Persona o empresa: nombre o razón social, DNI/CUIT, teléfono, correo, domicilio, contacto |
| `consultas` | Cada consulta del cliente: título, fecha, relato escrito y el estado y resumen del análisis |
| `problemas` | Problemas jurídicos propuestos por el análisis: hechos, pretensión, camino, urgencia, plazos, documentos, preguntas, estado (propuesto, aceptado, descartado), caso que abrió y normas y fallos encontrados con su enlace |
| `problema_argumentos` y `argumento_fuentes` | Matriz de argumentos del tablero: argumento, fundamento, objeción y respuesta, con las fuentes que lo sostienen o juegan en contra. La IA puede proponer el título y el fundamento vacíos (`proponer_argumentos`, Haiku, sin usar el cupo); `sugeridos` dice cuáles faltan revisar. El cotejo de cada cita está en `problema_fuentes.cotejada_el`. «Reanalizar» conserva las citas decididas, cotejadas o usadas en un argumento |
| `problema_cuadros` | Cuadro «Qué dice la demanda / Qué le contestamos» de un caso del demandado: cada punto con su postura (se niega, se reconoce o se discute), prueba y norma. Lo arma `cuadro-demanda` solo cuando el abogado lo pide; el cuadro lo escribe solo el servidor y el abogado guarda sus cambios en `cambios`. El servidor parte la demanda en tramos y avisa los que no quedaron en ningún punto; `redactar-escrito` avisa los puntos que la contestación no respondió |
| `tareas` | Próximos pasos de cada caso |
| `casos` | Cada asunto del cliente: título, materia, contraparte, etapa, resultado y fechas |
| `expedientes` | Del caso. Carátula, número, tipo (judicial o administrativo), organismo, jurisdicción, fuero, rol del cliente, estado, enlace al portal judicial |
| `buzones_avisos` y `avisos_portal` | Dirección a la que cada abogado reenvía los avisos del PJN y de la MEV, y los avisos sin resolver. Los ve solo su dueño; al resolverlos se borran |
| `partes` | Partes del expediente con su rol |
| `movimientos` | Historial: cédulas, providencias, escritos, audiencias |
| `adjuntos` | Archivos de cada movimiento, guardados en el bucket privado `adjuntos` |
| `notas` | Notas internas del caso |
| `vencimientos` | Agenda del caso; si es de un expediente, lo indica. Hoy se cargan a mano; el motor de plazos va a completar los días, el tipo de días y la norma (la base exige la norma en todo vencimiento calculado) |

Apuntes de entrevistas:

| Tabla | Qué guarda |
|---|---|
| `entrevistas` | De la consulta o del caso. Audio del cliente (WhatsApp), de la entrevista o resumen dictado, en el bucket privado `entrevistas`, consentimiento del cliente con fecha (obligatorio), transcripción por hablante y apuntes del abogado |

Biblioteca jurídica (pestaña «Biblioteca»: buscar por cita, tribunal, voz o sumario; filtrar por tipo y por cotejo; cargar a mano; marcar como cotejada; vincular a casos. También se guarda desde cada norma o fallo que encuentra el análisis de una consulta, sin duplicar el mismo enlace. Las voces se eligen del tesauro propio (tabla `voces` de Supabase, ver «Tesauro propio» más abajo), buscando también por sinónimos; una voz que no está queda marcada «fuera del tesauro» para proponerla):

| Tabla | Qué guarda |
|---|---|
| `fuentes` | Norma, fallo, dictamen o doctrina, con organismo, fecha, identificador, enlace obligatorio a la fuente pública, sumario, voces del tesauro y si el abogado la cotejó |
| `caso_fuentes` | Fuentes vinculadas a cada caso |

Cada abogado ve y modifica solo lo suyo: lo aseguran las políticas RLS de la
base, no la app.

Biblioteca normativa compartida (pestaña «Biblioteca» → «Todas las fuentes»; la cargan los administradores y todos los usuarios la leen):

| Tabla | Qué guarda |
|---|---|
| `biblioteca_normas`, `biblioteca_articulos` | Normas y su articulado vigente (la ficha de una norma muestra los artículos) |
| `biblioteca_versiones`, `biblioteca_modificaciones`, `biblioteca_reglamentacion`, `biblioteca_notas` | Historia y reglamentación de cada artículo (todavía no se muestran) |
| `biblioteca_referencias` | Fallos, dictámenes, resoluciones plenarias, doctrina y normativa relacionada. La app solo muestra las que tienen fuente pública (`enlace_interno = false`) y resumen revisado (`requiere_revision = false`) |
| `biblioteca_sumarios` | Sumarios de cada referencia: supuesto, regla resultante, fundamento y voces. Los escribe un editor (`"rol": "editor"` en app_metadata) y la app muestra solo los validados |

Normas de Tierra del Fuego (pantalla «Leyes de Tierra del Fuego», `src/app/(app)/biblioteca/leyes-tdf.tsx`): la tabla `normas_catalogo` (migración `20270107000000_normas_tdf.sql`, prueba `supabase/tests/99e-normas-tdf.sql`) tiene las 1.990 normas del índice de SAIJ con su estado, y `norma_id` lleva a la Biblioteca cuando el texto está cargado. Solo las vigentes van a `biblioteca_normas`, porque la búsqueda y el tablero tratan como vigente todo lo que hay ahí. Las leyes territoriales (hasta 1991) repiten números de las provinciales: su id empieza con `ley-tdf-t-`. Fuentes, las dos con licencia CC BY 4.0: el índice es la [Base SAIJ de Normativa Provincial](https://datos.jus.gob.ar/dataset/base-saij-de-normativa-provincial) y el texto sale de argentina.gob.ar/normativa. Para rehacer los datos: bajar las páginas (el sitio pide 10 segundos entre una y otra) y correr `python3 scripts/normas-tdf-desde-argentina.py <csv> <páginas> <salida>`; `informe.json` lista lo que hay que revisar. La migración también acelera `buscar_biblioteca` sin cambiar sus resultados.

Pantalla de la Biblioteca (`src/app/(app)/biblioteca/index.tsx`, piezas en `src/components/biblioteca/`): filtros, resultados y ficha de la fuente elegida en tres columnas; de 1000 a 1279 px los filtros se abren desde el costado, y en el celular desde abajo, con la ficha en su propia pantalla (`biblioteca/ficha/[id].tsx`). Los filtros se combinan (`src/lib/ordenBiblioteca.ts`) y cada número dice cuántas fuentes quedan al elegir esa opción. La materia sale de las voces: las normas sin voces no aparecen al filtrar por materia, y la pantalla lo avisa. La ficha muestra en qué problemas se usa la fuente y si está cotejada; al cotejarla queda en «Mis fuentes», con la fecha que pone la base (`fuentes.verificada_el`, migración `20270216000000_fecha_de_cotejo.sql`, prueba `supabase/tests/99zj-fecha-de-cotejo.sql`; sin la migración todo anda igual, sin fecha). Capturas en `docs/capturas/biblioteca-tres-columnas/`.

Orden de la Biblioteca (`src/lib/gruposNormas.ts`): constituciones, códigos, leyes, decretos, resoluciones y fallos, y en cada uno la Nación y cada provincia. El grupo sale del `tipo` y el título de la norma, y la jurisdicción, del `ambito`: una norma nueva se ubica sola y aparece en un solo lugar. Las leyes que modifican un código van en Leyes. El filtro de jurisdicción muestra lo de la elegida y, si no se destilda, lo nacional, y queda guardado en el dispositivo. El buscador (`src/lib/busquedaBiblioteca.ts`) entiende números con o sin punto y artículos («art. 1757 código civil»).

Leyes de otras provincias: las principales de Mendoza, Córdoba, Provincia de Buenos Aires y Ciudad de Buenos Aires, elegidas en `scripts/normas-provincias-desde-argentina.py` (constitución, códigos procesales, procedimiento administrativo, honorarios, consumo, familia, empleo público, municipios, tributario) y, en `AMPLIACION`, las demás de alcance general (salud, educación, tránsito, ambiente, vivienda, seguridad social, profesiones): 1.313 en total. Quedan afuera presupuestos, expropiaciones, donaciones, nombres de calles y las que solo modifican otra ley. SAIJ sigue publicando como vigentes algunas que otra posterior derogó: están sacadas de la lista o marcadas en `DEROGADAS` y `DEROGADOS`, con la norma que las deroga. No son todas y no entran en `normas_catalogo`, que es solo de Tierra del Fuego. Los ids empiezan con `ley-mza-`, `ley-cba-`, `ley-pba-`, `ley-caba-` y `cp-`. Fuentes y licencia, las mismas que las de Tierra del Fuego; algunos códigos de la Ciudad vienen en un anexo PDF de la misma página. Para rehacer los datos: `python3 scripts/normas-provincias-desde-argentina.py lista <csv>` muestra qué páginas bajar y `… armar <csv> <páginas> <anexos> <salida> <fecha>` escribe `normas.json`, `articulos.json` e `informe.json`. `python3 scripts/voces-provincias.py <salida>` propone las voces, todas como «sugerida»: elegidas una por una en `LEYES` y, para la ampliación, por el tema del título (`TEMAS`).

Cuatro normas provinciales que en SAIJ faltan o están desactualizadas salen de otros sitios oficiales, con `scripts/normas-provincias-otras-fuentes.py` (el encabezado dice qué archivos usa): Código Fiscal de Mendoza (`ley-mza-4362`, Administración Tributaria Mendoza, edición 2026), Estatuto del Empleado Público de Mendoza (`ley-mza-560`, Poder Judicial de Mendoza), compras y contrataciones de Córdoba (`ley-cba-10155`, Poder Judicial de Córdoba) y procedimiento administrativo de la Ciudad (`ley-caba-1510-97`, Juristeca). De la Ley 10.155 no hay un texto ordenado que se pueda bajar: es el sancionado, con las reformas de las leyes 10.620, 10.652 y 10.835 puestas en cada artículo y anotadas; falta el cuadro de índices del art. 11, que la versión digital de la Ley 10.620 no trae.

Códigos nacionales: los vigentes de la página «Códigos Nacionales» de InfoLEG, elegidos en `scripts/codigos-nacionales-desde-argentina.py`. El Civil y Comercial sigue aparte, en `ccyc_articulos`. InfoLEG rechaza las descargas automáticas, así que el texto sale de argentina.gob.ar, que publica el mismo. Para rehacer los datos: `… lista` muestra las páginas, `… armar <páginas> <salida> <fecha>` escribe `normas.json`, `articulos.json` e `informe.json`, y `python3 scripts/voces-provincias.py <salida>` propone las voces. Los códigos procesales llevan el ámbito «Justicia nacional y federal» y solo se proponen en casos de la jurisdicción `nacion` (migración `20270215000000_codigos_nacionales.sql`, prueba `supabase/tests/99zi-codigos-nacionales.sql`): en un caso de Tierra del Fuego rige el código procesal de la provincia. Del Código Alimentario está la ley, no los capítulos técnicos, que publica la ANMAT.

Leyes nacionales: 103 leyes de uso frecuente (trabajo, sociedades, seguros, tributario, previsional, administrativo, salud, penal y ambiente), elegidas en `scripts/leyes-nacionales-desde-argentina.py`, que se usa igual que el de los códigos y lee el articulado con el mismo código. `python3 scripts/voces-nacionales.py <salida>` propone las voces. Llevan el ámbito «Nacional» y se proponen en cualquier jurisdicción, salvo las que rigen solo para la justicia o la Administración nacional. No están las leyes 27.555 (teletrabajo) ni 14.546 (viajantes), que la 27.802 deroga desde el 1/1/2027.

Reglamentación laboral: los decretos vigentes que reglamentan la Ley de Contrato de Trabajo, la 27.802 y las leyes que la complementan, y la resolución de ARCA sobre el certificado de trabajo, elegidos en `scripts/reglamentacion-laboral.py`. Se usa igual que los anteriores y también escribe las voces. No están los decretos derogados (por ejemplo, el 146/2001 y el 1694/2006).

El texto no se mezcla entre jurisdicciones. `buscar_biblioteca` tiene el parámetro `jurisdiccion` (`tdf` si no se pasa, y entonces devuelve lo de siempre: Tierra del Fuego y lo nacional; `mendoza`, `cordoba`, `pba`, `caba`, `nacion` o `todas`), y `fuentes_por_voces` usa la de los expedientes del caso o, si no hay, la del perfil. Migraciones `20270210000000_leyes_de_otras_provincias.sql` y `20270210010000_voces_por_jurisdiccion.sql`, pruebas `supabase/tests/99ze-leyes-de-otras-provincias.sql` y `99zf-voces-por-jurisdiccion.sql`. El análisis con IA pasa la del caso.

### La provincia de cada caso

La app no supone una provincia. Cada consulta guarda la suya (`consultas.jurisdiccion`): nace con la del expediente del caso o, si no hay, con la del perfil (Cuenta → Dónde trabajás), y se cambia en el paso 1 del recorrido. Si el caso tiene expediente, manda la de ese expediente. Con ella la IA busca en la Biblioteca, elige plazos y redacta; las instrucciones fijas no nombran ninguna provincia.

- `supabase/functions/_shared/jurisdiccion.ts`: qué se le dice a la IA en cada jurisdicción, qué parte de las guías se usa fuera de Tierra del Fuego (solo la nacional) y el artículo de costas de cada código.
- `supabase/functions/_shared/plazos.ts`: los plazos de `src/lib/plazos/regimenes.ts` que puede elegir la IA. Un test controla que coincidan.
- Migración `20270228000000_provincia_de_cada_caso.sql` (prueba `supabase/tests/99zn-provincia-de-cada-caso.sql`). **Orden: primero la migración, después `analizar-consulta`, `redactar-escrito`, `leer-cedula` y `transcribir-entrevista`, y al final la app.** Sin la migración, las funciones siguen con Tierra del Fuego y el selector del caso no aparece.

Aclaratoria y reposición con IA: desde el expediente («Aclaratoria y reposición») o desde «Llegó una cédula», el editor suma «Redactar con IA» a la plantilla. La función `redactar-recurso` lee el expediente (la resolución elegida, el historial, los vencimientos y, si hay consulta, sus hechos y papeles), redacta con Sonnet y devuelve el texto sin guardarlo; la carátula y los datos del cliente y del letrado los pone la app. `supabase/functions/_shared/recursos.ts` dice qué artículos rigen en cada fuero, por plazo del motor, y suma hasta cinco del mismo código por lo que se plantea. Sin normas cargadas para esa provincia o ese fuero, el escrito sale con la marca para completarlas. La apelación en subsidio va solo si el abogado la tilda. Pruebas: `npm run test:escritos`. No lleva migración: primero la función, después la app.

Para sumar una provincia: el código en `src/lib/portales/portales.ts`, en `_shared/jurisdiccion.ts` y en los controles de la base (`perfiles`, `consultas`, `expedientes`, `ambitos_ajenos`, `buscar_biblioteca`); sus normas; y su régimen de plazos. Las guías por materia, en `supabase/datos/guias/<código>/`. En «Llegó una cédula», la vía administrativa de las otras provincias va con el plazo elegido de la lista. La caducidad, en `src/lib/plazos/caducidad-provincias.ts`.

Velocidad de la búsqueda: `buscar_biblioteca` compara lo escrito con el título de cada artículo, y esos títulos están guardados con un índice en `biblioteca_titulos` (migración `20270223000000_titulos_de_la_biblioteca.sql`, prueba `supabase/tests/99zl-titulos-de-la-biblioteca.sql`). La llenan los disparadores al cargar o cambiar una norma o un artículo: no hay que escribirla a mano. Si cambia cómo arma el título la vista `biblioteca_fuentes`, hay que cambiar también `titulo_de_articulo`.

La ficha de fuente (`src/app/(app)/biblioteca/[id].tsx`) tiene «Ver documento», «Copiar cita» y «Agregar al caso» (que guarda una copia en «Mis fuentes» y la vincula al caso). En la web, desde 900 px de ancho, muestra el análisis y el documento lado a lado; si el sitio oficial no deja embeber el documento en 4 segundos, ofrece abrirlo en una pestaña nueva. Capturas en `docs/capturas/ficha-de-fuente/`.

El original de la norma va al lado del articulado (`src/components/OriginalNorma.tsx`), también en las normas de argentina.gob.ar y de InfoLEG, que no se dejan embeber: como sus contenidos tienen licencia CC BY 4.0, la función `norma-original` guarda una copia del texto en `normas_originales` la primera vez que alguien abre la norma, con el enlace y la fecha, y la renueva a los 30 días. Al abrir un artículo, el original se corre hasta ahí y lo marca (`src/lib/ubicarArticulos.ts`). En el celular (web) son dos pestañas, «Articulado» y «Original». Antes de publicar la web: aplicar la migración `20270212000000_originales_de_normas.sql` (prueba `supabase/tests/99zg-originales-de-normas.sql`) y publicar la función. Capturas en `docs/capturas/norma-original/`.

Código Civil y Comercial comentado (`src/app/(app)/biblioteca/ccyc/[articulo].tsx`): texto oficial de cada artículo (tabla `ccyc_articulos`, de la Ley 26.994 en InfoLEG) y, a la derecha en la web, el comentario de Infojus (ed. 2022) en la página que indica `ccyc_indice` (arts. 1 a 2276). Para cargar el texto: guardar desde el navegador el texto actualizado (texact.htm) en InfoLEG y correr `python3 scripts/ccyc-desde-infoleg.py texact.htm > ccyc.sql`, después aplicar ese SQL. El texto ya cargado (texto actualizado al 20/12/2026) queda también en `supabase/datos/ccyc_articulos.json`. Capturas en `docs/capturas/ccyc/`.

## Tesauro propio

El tesauro de voces está escrito desde cero para la práctica del abogado particular: 444 voces en 17 materias (parte general civil, obligaciones, contratos, daños, consumo, derechos reales, familia, sucesiones, trabajo, seguridad social, comercial y concursos, tributario, procesal civil, penal, administrativo, contencioso administrativo y constitucional). No copia voces, códigos, notas ni relaciones de ningún tesauro institucional.

- La fuente es `supabase/datos/tesauro_propio.txt` (una voz por línea: nombre, sinónimos, nota de alcance y relacionadas).
- `python3 scripts/tesauro-propio.py > supabase/migrations/20261227000000_tesauro_propio.sql` regenera la migración y `supabase/datos/tesauro_propio.json`. El script frena si una voz se repite o si una relacionada no existe.
- La migración retira el tesauro anterior (ids 1 a 515) con `activa = false`, sin borrarlo, y la app deja de mostrar esas voces, también en las fuentes y en la revisión. Además sugiere voces para los artículos del Código Civil y Comercial cuyo epígrafe nombra una voz, para que el editor las valide.

## Recuperar la contraseña

«Olvidé mi contraseña», en Ingresar, manda un enlace que abre `/nueva-clave` en la versión web. Para que funcione, en Supabase → Authentication → URL Configuration tienen que estar *Site URL* `https://plataforma-juridica.expo.app` y, en *Redirect URLs*, `https://plataforma-juridica.expo.app/nueva-clave`. El correo que trae Supabase es solo para pruebas; con más usuarios hace falta un servicio de correo propio (SMTP).

## Estudios con varios abogados

Un abogado crea su estudio en Cuenta → Estudio e invita a colegas con un código de 8 letras que vence a los 7 días (se comparte por WhatsApp o se copia). Todos los miembros ven y trabajan los clientes, consultas, casos, expedientes, vencimientos, entrevistas y archivos de los demás. Roles: titular (invita, quita y cambia roles), abogado y secretaría; la secretaría no ve los acuerdos, cobros ni el tiempo de los demás, y cada uno corrige solo su propio tiempo. Lo aseguran las políticas RLS con `public.mis_colegas()` (migración `20261228000000_estudios.sql`, prueba en `supabase/tests/80-estudios.sql`). Las funciones del servidor usan `public.colegas_de()`; después de aplicar la migración hay que volver a publicar `analizar-consulta` y `transcribir-entrevista`.

## Avisos de vencimientos y calendario

En el teléfono, la pantalla Hoy ofrece activar los avisos: la víspera a las 9 y el mismo día a las 8 de cada vencimiento pendiente de los próximos 90 días (hasta 60 avisos). Son notificaciones locales (`expo-notifications`), que se reprograman cada vez que se abre la agenda; no pasan por ningún servidor. En la web, «Descargar calendario (.ics)» baja los mismos vencimientos para importarlos en Google Calendar, Outlook o el calendario del teléfono. La lógica está en `src/lib/avisos/plan.ts` (pruebas: `npm run test:avisos`).

## Avisar al cliente

Hoy muestra a qué clientes conviene escribirles, con el mensaje ya armado (`src/components/AvisarCliente.tsx`, ruta `/avisar`; reglas en `src/lib/avisosCliente.ts`, pruebas con `npm run test:avisos`). No usa IA y nada sale solo: el abogado lo corrige, lo manda desde su WhatsApp y confirma que lo mandó.

- **Novedad:** un movimiento o un escrito presentado en los últimos 7 días que todavía no se avisó.
- **Hablalo antes:** una sentencia, una resolución o un rechazo. Primero muestra qué contarle, con el plazo y su norma; el mensaje queda para después.
- **Sin novedades:** 15 días sin movimientos ni avisos (`DIAS_SIN_NOVEDADES`). Es un criterio de la app, no sale de una norma.
- **Responder una pregunta:** novedades, cuánto falta, qué pasó en la audiencia, qué documentos llevar y si tiene que ir. Lo que el caso no dice queda como `[completar]` y no se puede mandar así.

Los mensajes no incluyen la descripción interna de los movimientos ni los vencimientos, y no prometen fechas. Si el caso parece de violencia familiar, los avisos quedan apagados hasta elegir un medio seguro: en persona, una llamada en un horario u otro teléfono, al que solo va un mensaje neutro. «Preguntarle al cliente», en Falta saber, respeta lo mismo; si todavía no hay caso, no arma el mensaje. «WhatsApp» y «Llamar», en la ficha del cliente, miran todos sus casos y piden el medio antes de abrir. Lo mandado queda en la cronología del caso (`avisos_cliente`) y el medio, en `casos.medio_aviso` (migración `20270124000000_avisar_al_cliente.sql`, prueba `supabase/tests/99r-avisar-al-cliente.sql`). **La migración va antes que la app;** sin ella, estas pantallas no aparecen.

## Cuánto se puede pedir

En los casos que reclaman alimentos o compensación económica, los pasos 3 y 4 muestran un estimado de cada monto con la cuenta a la vista (`src/components/recorrido/Estimado.tsx`, reglas en `src/lib/estimado.ts`, pruebas en `npm run test:tablero`). La IA solo lee los datos del caso, y solo si el abogado toca «Estimar con los datos del caso» (Haiku, acción `datos_estimado` de `redactar-escrito`); también se cargan a mano.

Los gastos de los hijos van por rubro y la app los suma (`src/lib/gastos-del-hijo.ts`). Se cargan una vez: lo que se contesta en la pregunta al cliente se usa en los montos, y al revés; de ahí pasa a la demanda con IA y a la demanda por bloques. Si solo se sabe el total, se sigue igual y la demanda marca el detalle para completar.

- **Cuota y provisorios:** un porcentaje del ingreso, con el 20% de arranque en los dos. Con sueldo se pide en porcentaje; si trabaja por su cuenta, la demanda lo pide como parte de la canasta de crianza (hasta los 12 años; después, por el índice de precios al consumidor), y la app avisa que los fallos son de empleados. Sin el ingreso, parte de la mitad de la canasta de crianza.
- **Reembolso:** lo gastado desde la separación hasta la intimación o la demanda, por la parte de la otra persona, menos lo que pagó (CCyC, art. 669).
- **Compensación:** dos referencias. La ley no da una fórmula, así que la app no propone un monto.

Lo elegido va a la demanda que redacta la IA por el mismo lugar que la liquidación laboral, y a un mensaje de WhatsApp que manda el abogado. También se puede asentar que se avisó de otra forma. No lleva migración: los datos se guardan como una respuesta del problema y el aviso en `avisos_cliente`, con los montos en `hecho`. La demanda por bloques, sin IA, todavía no toma estos montos.

**Alimentos aparte.** Si un caso reclama alimentos y algo más, salen dos demandas (`demandasDelCaso`, en `src/lib/reclamos.ts`): los alimentos no se acumulan a otra pretensión (CCyC, art. 543). El reembolso va con los otros reclamos, porque es un crédito del progenitor por derecho propio (art. 669). Cada una recibe solo sus reglas, sus normas y sus montos. En «Lo voy a hacer así» el abogado puede elegir una sola. Para publicarlo: `redactar-escrito` y `analizar-consulta`, y después la app.

**Hay que actualizar a mano** la canasta de crianza (INDEC, cada mes) y el salario mínimo (cargado hasta abril de 2027, tomado de la prensa); la app avisa cuando quedan viejos. **Para publicarlo:** primero `redactar-escrito` y después la app. Capturas, con un caso inventado, en `docs/capturas/cuanto-se-pide/`.

## Novedades: leyes y fallos nuevos

En Cuenta → Panel de administración → «Novedades», un editor o el administrador busca con un botón lo que salió en los sitios oficiales y decide qué se agrega (`src/app/(app)/administracion/novedades.tsx`; servidor en `supabase/functions/buscar-novedades/`; pruebas con `npm run test:novedades`). No usa IA ni tiene costo por uso.

| Fuente | Qué detecta | Qué pasa al aceptarla |
|---|---|---|
| Base SAIJ de Normativa Provincial (sale una vez por mes) | Leyes de Tierra del Fuego que no están en `normas_catalogo` y cambios de estado | La ley entra con su articulado, leído de argentina.gob.ar. Si la numeración deja dudas, queda solo en el índice y «Falta cargar el texto». Una derogada lo dice en el título |
| Infoleg, vínculos | Lo publicado desde el 1/12/2026 que modifica o complementa una norma nacional cargada, incluido el Código Civil y Comercial | La ficha de la norma lleva un aviso y queda pendiente de actualizar. El texto no se cambia solo |
| Infoleg, por número | Leyes nacionales nuevas | Entra con su resumen oficial y el enlace, sin articulado |
| Oficina Provincial de Contrataciones | Resoluciones O.P.C., sin adjudicaciones ni llamados | Igual que la anterior |
| Tribunal Superior de CABA | Fallos de los últimos 30 días. La primera vez anota los ya publicados como conocidos | Queda anotado para cargar |

Juris (Tierra del Fuego) y la Corte bloquean la descarga automática y Jurisemia (Córdoba) la prohíbe: no se consultan desde el servidor. La pantalla da el enlace y anota cuándo se miraron.

Puesta en marcha: la migración `20270205000000_novedades.sql` (prueba `supabase/tests/99s-novedades.sql`) y publicar `buscar-novedades` con sus dos archivos, sin verificación de JWT en la puerta de entrada, porque la función controla la sesión y el permiso.

## Caducidad de instancia por inactividad

Cada juicio activo de las seis jurisdicciones con plazos tiene en su ficha «Caducidad por inactividad» (`src/components/Caducidad.tsx`; cálculo en `src/lib/plazos/caducidad.ts`, pruebas con `npm run test:plazos`). Avisa en el expediente, en el resumen del caso y en Hoy:

- **«Mové el expediente»**, si lo tiene que impulsar el cliente: desde 60 días antes y urgente desde 10. En el teléfono avisa 60, 30 y 10 días antes, la víspera y el último día hábil. Las anticipaciones son un criterio de la app, no salen de la norma.
- **«Ya podés pedir la caducidad»**, si la tiene que impulsar la otra parte: desde el primer día hábil después del vencimiento.

En Tierra del Fuego, el plazo sale del tipo de proceso y de lo que se tramita (Ley 147, art. 326; amparo, Ley 1496, art. 19; contencioso, por remisión del art. 66 de la Ley 133). Corre en días inhábiles, sin contar ferias ni tiempo en pausa (art. 327). No corre en el juicio laboral, la ejecución de sentencia, los sucesorios y voluntarios (art. 329) ni la ejecución fiscal provincial (Ley 1075, art. 134).

**«¿Es ejecución de sentencia?»** Algunos tribunales caratulan «ejecutivo» lo que es una ejecución de sentencia. El recuadro lo pregunta en todos los juicios, con la norma de esa jurisdicción, salvo donde la caducidad ya no corre o donde confirmarlo no la excluye (los incidentes). Hasta que el abogado confirma, la alerta sigue. La respuesta se guarda en `expedientes.ejecucion_sentencia` (migración `20270322000000_confirmar_ejecucion_de_sentencia.sql`, prueba `supabase/tests/99zzh-ejecucion-de-sentencia.sql`) sin tocar el tipo de proceso, así que se puede deshacer. **La migración va antes que la app:** sin ella la ficha anda igual, pero avisa que la respuesta no se puede guardar.

La app no decide qué movimiento impulsa el proceso: lo confirma el abogado (`movimientos.impulsa`), y mientras falte confirmar alguno cuenta desde el último confirmado y lo pregunta. No calcula el plazo de prescripción menor del art. 326.3: lo recuerda en la ficha. El tipo de proceso se guarda en `expedientes.tipo_proceso` y las suspensiones en `expediente_pausas` (migración `20270118000000_caducidad_de_instancia.sql`, prueba `supabase/tests/99m-caducidad.sql`). **La migración va antes que la app:** las pantallas ya leen las columnas nuevas.

Cada feria judicial se carga a mano en `src/lib/plazos/calendario.ts`; si falta una, la ficha lo avisa.

Las reglas de Nación, Buenos Aires, CABA, Córdoba y Mendoza están en `src/lib/plazos/caducidad-provincias.ts`, cada una con su artículo. Nación, Buenos Aires y CABA no cuentan las ferias; Córdoba descuenta solo enero y solo en los plazos de hasta seis meses (Ley 8465, art. 340); Mendoza cuenta días corridos, también los de feria (Ley 9001, art. 79.III), y la primera instancia deja de caducar cuando se admite la prueba (art. 78.II), que se anota en la ficha (`expedientes.prueba_admitida_el`). Lo que no surge de la norma leída devuelve «confirmar» y no se calcula: el laboral de Nación, Buenos Aires, CABA y Córdoba, varios amparos y ejecuciones fiscales, y los incidentes de Buenos Aires.

## Expedientes

«Expedientes» (`src/app/(app)/expedientes.tsx`, piezas en `src/components/expedientes/`, cálculo en `src/lib/seguimiento.ts`) reúne los juicios en trámite, primero lo que no puede esperar. Cada uno muestra:

- **El semáforo de caducidad.** Rojo con 30 días o menos para impulsar o con el plazo cumplido, amarillo hasta 60 y verde con más; azul si lo tiene que impulsar la otra parte; gris si no corre, está en pausa, falta un dato o la regla está a confirmar. Los umbrales son un criterio de la app. Un vencimiento sube el juicio en la lista, pero no pinta el semáforo.
- **El próximo paso**, que escribe el abogado: en análisis, para hacer, o a quién se espera. «Reiterar» abre el mensaje en WhatsApp o en el correo, respeta el medio acordado con el cliente (`envioPara`) y se anota solo cuando el abogado confirma que lo mandó. «Marcar hecho» pregunta si fue una gestión o algo que quedó en el expediente; solo lo segundo, y confirmado como impulso, mueve el plazo.

El paso se guarda en `expedientes.paso*` (migración `20270316000000_proximo_paso_del_expediente.sql`, prueba `supabase/tests/99zzb-proximo-paso.sql`) y también se ve en la ficha del expediente. Pruebas: `npm run test:clientes` y `npm run test:plazos`.

## Tablero de administración

Cuenta → Panel de administración (`src/app/(app)/administracion/index.tsx`, piezas en `src/components/administracion/`). Lo ve solo el administrador; quien edita la biblioteca ve nada más que las novedades. El control está en la base: `resumen_administracion()` y la tabla `fallas` rechazan a cualquier otra cuenta. No muestra clientes, casos ni expedientes.

- **Hoy**: lo pendiente, primero lo urgente, y si responden los servicios.
- **Errores**: una fila por falla distinta, con cuántas veces pasó y en cuántas cuentas, y un pedido listo para pegarle a Claude. Si vuelve a pasar después de marcarla resuelta, se reabre sola.
- **Facturación**: el lugar para cuando haya cobros. No muestra montos.
- **Costo de IA**: lo que está en `uso_ia`, con los precios de `src/lib/saldoIA.ts`, por trabajo, modelo, mes y cuenta (`src/lib/costoIA.ts`).
- **Contenido**: normas, fallos, voces sin confirmar, novedades, ferias sin cargar e índices.
- **Sistema**: si responde cada función (un pedido `OPTIONS`, sin gastar IA), respaldo y espacio.

Qué se anota como falla: una pantalla que no abre o un error suelto (`src/lib/fallas.ts`), una respuesta mala del servidor (`fetchQueAnota`, el `fetch` de Supabase) y un trabajo de la IA que termina en error (disparadores en la base). No se anotan la sesión vencida, los topes del plan, los avisos escritos para el abogado ni los cortes de conexión (`esFalla`, `esAjeno`). Antes de guardar se sacan textos entre comillas, correos, enlaces y números, en la app y otra vez en la base (`limpiar_falla`); de la base de datos se guarda solo el código. Hay un tope de 100 por cuenta y por día. Una función nueva del servidor se suma a `FUNCIONES`, en `src/lib/fallasTextos.ts`.

**Orden para publicar: la migración `20270323000000_tablero_de_administracion.sql` y después la app.** Sin ella, el panel lo avisa y siguen las novedades y el respaldo. Pruebas: `npm run test:administracion` y `supabase/tests/99zzi-tablero-de-administracion.sql`. Capturas, con errores inventados, en `docs/capturas/tablero-administracion/`.

## Importar causas

Expedientes → «Importar planilla» (o Clientes → «Traer mis causas desde una planilla»). Trae en una sola carga las causas de un estudio, su historial y los enlaces al portal, desde Excel (.xlsx) o CSV: el que ya usa el abogado o el que exporta otro sistema. Se lee en el dispositivo, sin IA y sin guardar el archivo. Hasta 10 MB, 1000 causas y 5000 movimientos por vez; el .xls viejo se rechaza con la indicación de guardarlo como .xlsx.

1. **Hojas.** Propone qué trae cada una: causas, historial, las dos cosas o nada.
2. **Columnas.** Las reconoce por el título y, si no alcanza, por el contenido (números, carátulas, fechas, juzgados, enlaces). Todo se corrige.
3. **Revisión.** Separa lo listo, lo dudoso y lo que ya estaba. Lo dudoso no se carga hasta que se resuelve.
4. **Carga.** Todo o nada, con `importar_planilla`. «Deshacer» borra lo que entró, salvo lo que ya se trabajó.

El historial puede venir en una hoja aparte, en una hoja por causa (se reconoce por el nombre de la hoja o por lo que tiene arriba), en una fila por movimiento con los datos de la causa repetidos, o escrito en una celda o en varias columnas de la fila de la causa: en ese caso se separa por las fechas (`partirHistorial`).

La causa de cada movimiento se busca en la columna que más causas encuentra, se llame como se llame (`unirConCausas`), por número, carátula, enlace o nombre de la hoja. También entiende el número junto con la carátula, el que Excel convirtió en fecha y las celdas combinadas. Lo que solo se parece (un incidente, otro sufijo, un solo apellido) no se da por bueno: se pregunta una vez por cada número en «¿De qué causa son?», donde además se puede elegir otra columna o decir que la fila sin número es la de arriba. Antes de cargar y al terminar, la pantalla dice cuántas filas quedan afuera y por qué (`afueraDe`).

Reglas:

- Lo que la planilla no trae queda como «falta». El rol del cliente se toma de la carátula solo cuando el cliente figura de un lado, y la pantalla lo avisa.
- En un juicio importado, la fecha de inicio no cuenta como impulso: sin «Último impulso», queda sin semáforo. Tampoco cuentan el «Último movimiento» ni los del historial, hasta que se confirmen.
- El cliente que no estaba se crea con el nombre de la columna «Cliente», y al terminar se muestra con sus causas. «Nuevo cliente» avisa si ya hay uno con ese nombre o uno parecido.
- Un cliente que ya existe se reutiliza y sus datos no se tocan. Un expediente o un movimiento repetido no se carga de nuevo; si solo se parece a otro del mismo día, se pregunta.
- En una hoja de historial, el detalle, los montos y las columnas no reconocidas empiezan sin marcar. Los dictámenes y las notas internas, también. Las columnas con enlaces a sitios que no son un portal judicial quedan afuera.
- El enlace se guarda en «Enlace en el portal» solo si es del portal de esa justicia y la causa no tenía uno. Se lee el destino del hipervínculo, no el texto de la celda.
- Las fechas programadas y los vencimientos futuros entran con «(importado, sin controlar)».
- En la hoja de causas, los vencimientos pasados, el monto, la etapa y las columnas no reconocidas van a una nota del caso.

Límites: una sola hoja de causas por carga (las demás se suben después, sin repetir), y los archivos adjuntos no se traen.

Código en `src/lib/importar/` y `src/components/importar/`. **Orden para publicar: las migraciones `20270317000000_importar_causas.sql` y `20270319000000_importar_historial.sql`, y después la app**; sin ellas, la pantalla avisa y no deja importar. Pruebas: `npm run test:importar`, `supabase/tests/99zzc-importar-causas.sql` y `99zze-importar-historial.sql`. Capturas en `docs/capturas/importar-causas/`.

## Pegar proveído

Los plazos que fija el proveído se confirman y agendan con la misma lista que las cédulas (`PlazosLeidos.tsx`); la app compara contra el texto pegado y avisa si nombra un plazo que la IA no explicó.

Desde «Expedientes» o desde el historial de un expediente (`src/components/PegarProveido.tsx`, ruta `/proveido`), el abogado pega el texto que copió del portal o de un correo.

- **El expediente** lo encuentra la app, sin IA, por el número (`src/lib/proveido/proveido.ts`). Si solo coinciden los nombres de las dos partes, lo sugiere y lo confirma el abogado.
- **La lectura** la hace la función `leer-proveido` (reglas en `_shared/proveido.ts`): propone tipo, fecha, resumen y próximo paso. Comprueba que el expediente sea de quien llama o de su estudio, no escribe en el expediente y no guarda el texto. Usa el cupo de cédulas y Claude Opus 5.5.
- **Lo que no está en el texto falta**: una fecha, un plazo o una cita que no aparecen en lo pegado no se cargan, y la app lo dice. No se supone la fecha de hoy.
- **Lo que decide el abogado**: si el acto hace avanzar el juicio (la IA no opina; «No estoy seguro» deja `impulsa` en nulo) y si cambia el próximo paso que ya tenía. Un plazo o una audiencia no se agendan solos: queda el botón para cargarlos.

También se puede completar a mano, sin IA. No lleva migración. Para publicarlo: primero `npx supabase functions deploy leer-proveido --no-verify-jwt` (controla la sesión adentro) y después la app. Pruebas: `npm run test:cedula`. Capturas en `docs/capturas/pegar-proveido/`.

## Compartir desde WhatsApp

En Android, un audio compartido desde WhatsApp (o cualquier app) abre la pantalla `compartido`, que pide elegir el caso y lleva al formulario de audio con el archivo ya cargado. Usa la función experimental de recibir archivos de `expo-sharing` y necesita una compilación propia de la app (no funciona en Expo Go ni en la web). En iPhone requiere una extensión de compartir, que queda para cuando se publique en la App Store.

## Subí la cédula

En la pantalla Plazos, «Subí la cédula» manda un PDF o una foto (JPG, PNG, WEBP, hasta 10 MB) a la función del servidor `leer-cedula`. Claude lee tribunal, carátula, expediente, fecha de notificación, qué se notifica y elige, si encaja claramente, uno de los plazos cargados, con fragmentos de la cédula que lo respaldan. La IA no calcula nada: la app valida la fecha y el plazo (`src/lib/cedula/lectura.ts`) y el vencimiento lo calcula el motor de plazos, con la norma de cada paso. El archivo no se guarda. También se puede compartir una cédula desde WhatsApp (Android).

La lee Claude Sonnet 5.6. De los 394 plazos cargados van solo los de las provincias del abogado (`provincias`) y los nacionales; si la cédula es de otra justicia, la función la lee de nuevo con los suyos. El 1/1/2027, con seis cédulas inventadas (cuatro PDF y dos fotos), dio las mismas fechas, los mismos plazos y la misma regla que Opus con la lista entera: cada una pasó de US$0,19 a US$0,04, y la de otra provincia a US$0,10. Las fotos eran de texto impreso: no se probó con letra manuscrita. Las actuaciones del expediente siguen con Opus. Orden: primero `leer-cedula`, después la app.

Avisos que siempre se muestran: confirmar la fecha con la constancia de diligenciamiento; si el plazo es común, corre desde la última notificación (Ley 147, art. 168); y en las notificaciones electrónicas, el momento en que se tienen por notificadas lo fija la reglamentación del Superior Tribunal, que la app todavía no tiene cargada.

Usa la misma clave `ANTHROPIC_API_KEY` y los reintentos del servidor ante rechazos (`fallbacks: "default"`).

## Kayen y PDF del expediente

La app no ingresa a Kayen ni guarda claves: el portal pide usuario, no ofrece una conexión publicada para otros programas y no se deja mostrar dentro de otra página. En cada expediente judicial de Tierra del Fuego, «Abrir en Kayen» abre el enlace guardado (`expedientes.enlace_kayen`, migración `20270101000000_enlace_kayen.sql`, prueba `supabase/tests/98-kayen.sql`; solo acepta direcciones de `kayen.justierradelfuego.gov.ar`). Sin enlace, abre el buscador y copia el número.

En el historial, «Subir PDF del expediente» manda la actuación que bajó el abogado a `leer-cedula` con `modo: 'movimiento'`. La IA propone tipo, fecha, título y detalle; la app valida la fecha, avisa si el número es de otro expediente (`src/lib/kayen/movimiento.ts`) y guarda el movimiento con el PDF solo cuando el abogado lo confirma. Usa el cupo de cédulas. Pruebas: `npm run test:kayen`.

Para publicarlo: primero la migración, después `leer-cedula` y recién entonces la app, porque el formulario del expediente ya escribe la columna nueva.

## Portales de otras jurisdicciones

Cada expediente tiene su jurisdicción (`expedientes.jurisdiccion`: `tdf`, `nacion`, `caba`, `pba`, `cordoba`, `mendoza` u `otra`). El botón del expediente abre el portal oficial que le corresponde (`src/lib/portales/portales.ts`), con el número copiado o en el enlace guardado (`enlace_portal`; en Tierra del Fuego, `enlace_kayen`). La app no ingresa a ningún portal ni guarda claves. Fuera de Tierra del Fuego calcula plazos con el código de esa jurisdicción (salvo en `otra`), y muestra solo los modelos de escritos generales.

### Avisos por correo (PJN y MEV)

El PJN manda un correo por los movimientos de las causas favoritas, y la MEV por las de los sets de búsqueda. El abogado los reenvía a su dirección (`<clave al azar>@<dominio>`), y la pantalla «Avisos de los portales» muestra qué expedientes nombran (`src/lib/portales/avisos.ts`, sin IA) para que anote el movimiento. Recorrido: correo → `servicios/correo-avisos/worker.js` (Cloudflare) → función `recibir-avisos` → tabla `avisos_portal`. Solo se guardan los que vienen de `pjn.gov.ar`, `scba.gov.ar` o del verificador de Gmail. El remitente se puede falsificar: el aviso es una propuesta y se controla en el portal.

**Está apagado hasta configurar un dominio.** Sin `EXPO_PUBLIC_DOMINIO_AVISOS` la app no lo muestra. Para encenderlo:

1. Aplicar la migración `20270207000000_portales_judiciales.sql`.
2. Cargar el secreto `AVISOS_SECRETO` (largo y al azar) en Supabase y publicar `recibir-avisos` con `--no-verify-jwt`.
3. Llevar el DNS de un dominio propio a Cloudflare y activar Email Routing.
4. Crear el Worker con `servicios/correo-avisos/worker.js`, la variable `FUNCION_URL` y el mismo secreto, y dirigirle la regla «catch-all».
5. Sumar los avisos y a Cloudflare, como proveedor, en la política de privacidad (`src/app/privacidad.tsx`).
6. Poner el dominio en `.env.production` y publicar la app.

Falta cotejar el reconocimiento de números con un aviso real de cada portal: las pruebas usan textos inventados. Pruebas: `npm run test:portales` y `supabase/tests/99t-portales.sql`.

## Escritos

En cada expediente, «Escritos» lista los escritos guardados y los modelos para empezar uno (`src/lib/escritos/modelos.ts`, 14 modelos redactados desde cero: presentación, documental, pronto despacho, autorización, contestación de traslado, reposición, aclaratoria y apelación de interlocutoria del CPCC, y reconsideración, jerárquico, aclaratoria y vista en el procedimiento administrativo). Los campos comunes salen del expediente, del cliente y del perfil; lo que falta queda marcado «[completar: …]». Los modelos que se fundan en un plazo citan la norma de esa regla del motor de plazos, ya cotejada; los demás no citan normas. La excepción son los 13 de alimentos (`src/lib/escritos/alimentos.ts`), que citan artículos cotejados con la Biblioteca (`NORMAS_COTEJADAS`, controlado por un test) y muestran avisos que no van en el escrito; la cuota nunca se sugiere. El texto se corrige en la app y se guarda en la tabla `escritos` (migración `20261229000000_escritos.sql`, visible para el estudio).

Descarga: Word con la librería `docx` y PDF con `expo-print` en el teléfono (se abre el menú de compartir) y con el diálogo de impresión del navegador en la web («Guardar como PDF»). Formato A4, Times New Roman 12, interlineado 1,5.

**Un solo camino para redactar.** «Redactar escrito» abre siempre la misma pantalla: con IA (usa el cupo) o desde una plantilla con los hechos y las citas del análisis (sin IA). Los dos quedan guardados en `problema_escritos` y se editan igual; en las plantillas `modelo` queda nulo. Con IA, el abogado tilda qué argumentos de la matriz van, en qué orden y qué objeciones se contestan; una objeción que no se contesta no se nombra, y su fuente no entra. El pedido y los párrafos que salieron de cada argumento quedan en `problema_escritos.argumentos` (migración `20270209000000_escrito_con_argumentos.sql`, la escribe solo el servidor). En un caso sin análisis, lleva a los modelos del expediente.

**Los datos ya cargados se completan solos** (`src/lib/escritos/completar.ts`): las marcas «[completar: …]» se reemplazan en el dispositivo con la ficha del cliente, el expediente (si hay uno solo) y los datos del abogado, que se cargan en Cuenta. No se mandan a la IA. Si la marca no se reconoce con seguridad, queda para completar. También se proponen los datos de un expediente nuevo (`src/lib/expediente-sugerido.ts`). Migración `20270120000000_datos_y_plantillas.sql`, que **va antes que la app**; prueba en `supabase/tests/99b-redaccion.sql`.

**La cédula leída queda cargada de una vez** (`src/components/GuardarCedula.tsx`, `src/lib/cedula/expediente.ts`): si ya hay un expediente con ese número y año, se anota ahí; si no, se crea con la carátula, el número y el tribunal leídos, junto con el caso y el cliente si hacen falta. En los dos casos quedan la notificación en el historial y su vencimiento. No agrega llamadas a la IA. Usa la función `cargar_cedula` (migración `20270122000000_cargar_cedula.sql`, que **va antes que la app**; prueba en `supabase/tests/99p-cargar-cedula.sql`).

**Marcar como presentado** (`src/components/Presentar.tsx`), en los proyectos del análisis y en los escritos hechos con un modelo: pide la fecha, el expediente, la constancia (opcional), si impulsa el proceso cuando es un juicio, y qué vencimientos y tareas quedan cumplidos. La función `presentar_escrito` guarda todo junto: la fecha en el escrito, el movimiento «Escrito propio» con la constancia y lo cumplido. Solo propone tildado el vencimiento del paso para el que se redactó el escrito (`src/lib/presentar.ts`). Sin expediente, la constancia queda en los documentos del caso. El texto presentado no se edita, salvo que se quite la marca.

**«Llegó una cédula»** (`src/components/LlegoCedula.tsx`, ruta `/cedula`, desde Hoy o desde el expediente): el abogado dice en qué expediente, qué le notificaron y cuándo, y la app propone qué presentar, hasta cuándo, las tareas y el modelo de escrito. Son reglas fijas, sin IA (`src/lib/cedula/flujo.ts`); los días salen del motor de plazos, con su norma, y donde la ley no fija el plazo no se supone: lo escribe el abogado. «Agendar todo» guarda la notificación, los vencimientos y las tareas de una vez con `agendar_cedula` (migración `20270123000000_llego_una_cedula.sql`, que **va antes que la app** y después de la de `cargar_cedula`; prueba en `supabase/tests/99q-llego-una-cedula.sql`). El fuero elegido queda en el expediente si no lo tenía. El escrito cita la norma del plazo elegido (`valores.regla_id`), no la del modelo. Pruebas: `npm run test:cedula`.

Lo primero que pregunta es si llegó electrónica o en papel, y si el archivo no coincide lo avisa. **Papel:** un PDF con todo o una foto por hoja. **Electrónica:** se sube el PDF y la app lista lo que trae como enlace (resoluciones y copias), con «Abrir en Kayen» y si falta subir o ya se leyó (`src/lib/cedula/archivos-sumados.ts`); Kayen pide el usuario del abogado, así que la app no los abre sola. Se suben de a uno o todos juntos, también arrastrándolos en la computadora; si no se sabe cuál es cuál, se pregunta. Se leen al tener todas las resoluciones, o antes si el abogado lo pide, y queda lo que ya había completado. Se puede agendar sin ellas, con el aviso de que puede faltar algún plazo.

**«Llegó una cédula» en Nación, CABA, Buenos Aires, Córdoba y Mendoza** (civil y comercial, laboral, familia, contencioso administrativo y, en CABA, consumo; la justicia ordinaria de CABA usa las normas nacionales): `src/lib/cedula/provincias.ts`, `provincias-laboral.ts`, `provincias-familia.ts` y `provincias-contencioso.ts` unen cada notificación con su plazo de `src/lib/plazos`. Si la ley cuenta desde que se dictó la resolución (laboral de Mendoza), se pide esa fecha. Si el plazo depende del trámite y el expediente no lo dice, se pregunta. Si la ley deja el plazo al juez, se piden los días. `src/lib/cedula/electronica.ts` calcula desde cuándo corre la notificación electrónica en cada justicia. La vía administrativa, y «Otra cosa», van con la lista de plazos. Las cédulas de Tierra del Fuego vienen en papel (transcriben la resolución y el día de entrega suele estar en blanco) o de Kayen (solo listan la resolución y las copias, que son enlaces: la app los muestra y los abre el abogado, `archivosDeLaCedula`). Se pueden leer hasta seis archivos juntos (otras hojas, la resolución o la demanda), con `adjuntos` en `leer-cedula`, que **va antes que la app**. Si la cédula no trae el plazo pero acompaña una demanda, se sugiere «Traslado de una demanda» y se pregunta el trámite. La electrónica de Kayén corre desde que queda disponible (Acordada STJ 27/2020, Anexo I, art. 21), salvo en los casos que exceptúa su punto 1.º: en concursos y quiebras no se afirma nada y los recursos exceptuados van en un aviso. Si la cédula fija más de un plazo (o uno que no es una de las notificaciones previstas), se confirman uno por uno en `PlazosLeidos.tsx` y se agendan juntos: `_shared/plazos-leidos.ts` los pide, `src/lib/cedula/plazos-leidos.ts` los controla y suma los que el texto nombra y la IA no explicó, y `plan-de-plazos.ts` arma vencimientos y tareas. Los que cumple otro también van a la agenda, con quién los cumple. La fecha de notificación arranca vacía; si el expediente ya tiene ese vencimiento, avisa. Antes de subir el archivo la app controla que la sesión siga abierta en el servidor. Si una pantalla falla, `src/components/PantallaDeError.tsx` avisa; si es porque se publicó otra versión con la pestaña abierta, recarga sola una vez. A `leer-cedula` se le mandan los plazos de todas, primero los de las provincias del abogado, y cuáles son esas: la función elige los que lee la IA. `leer-cedula` devuelve además de qué justicia es la cédula y el día en que quedó disponible; la app anda igual con la versión anterior de la función, pero sin reconocer la provincia.

**El vencimiento se agenda solo** al aceptar un problema, o cuando termina el análisis si se aceptó antes (`src/lib/useAgendarPlazos.ts`, regla en `plazoParaAgendar`). Toma la próxima fecha límite con su norma; si depende de confirmar la cédula, lo dice en el título. Se agenda una sola vez (`problemas.plazo_agendado_at`): si el abogado lo borra, no vuelve a aparecer. No se corrige solo si después cambia el análisis.

Las dos usan la migración `20270119000000_presentar_escritos.sql` (prueba `supabase/tests/99n-presentar.sql`). **La migración va antes que la app:** las listas de escritos ya leen las columnas nuevas.

## Seguridad de la cuenta

**Verificación en dos pasos** (`src/app/dos-pasos.tsx`, se activa en Cuenta). Quien vincula una app autenticadora no ve ni cambia nada hasta poner el código. Lo controlan tres lugares, y la app es solo la cara visible:

- La base: política restrictiva «dos pasos» en todas las tablas y en los archivos, y `antes_de_cada_pedido()`, que corre antes de cada pedido a la API y cubre las funciones `security definer` (migración `20270301020000_dos_pasos.sql`, prueba `99zq-dos-pasos.sql`). Toda tabla nueva lleva su política «dos pasos»: la prueba falla si falta.
- Las funciones del servidor: `faltaDosPasos` en `supabase/functions/_shared/acceso.ts`.

Es optativa hasta que se la haga obligatoria. **Orden:** activar TOTP en el panel (Authentication → Multi-Factor), aplicar la migración, publicar las funciones y la app, y recién después:

```sql
update public.ajustes_app set dos_pasos_obligatorio = true;  -- false para volver atrás
```

Si alguien pierde el teléfono: panel de Supabase → Authentication → Users → la cuenta → borrar su factor. En el celular, la sesión va cifrada en el Llavero o el Keystore (`src/lib/almacenSeguro.ts`).

**Baja de cuenta** (Cuenta → Borrar la cuenta; función `borrar-cuenta`, migración `20270301010000_baja_de_cuenta.sql`, prueba `99zp-baja-de-cuenta.sql`). Pide la contraseña, deja el estudio a otro titular, borra los archivos y al final la cuenta, que arrastra sus tablas. Toda tabla nueva que apunte a `auth.users` tiene que decir qué pasa al borrar (`on delete cascade` o `set null`): la prueba falla si no. El administrador no puede borrarse desde la app.

**Textos legales** (`/privacidad` y `/terminos`): son borradores hasta que se completen los datos de `src/lib/responsable.ts`. Con los datos cargados, desaparece el aviso y al crear la cuenta se pide aceptarlos; la versión aceptada queda en los datos de la cuenta.

## Cupos y costo de IA

Cada llamada a la IA o a la transcripción deja una fila en `uso_ia` (tipo, tokens de entrada y salida, búsquedas web, minutos de audio y modelo), y el plan de cada abogado está en `planes_usuario`. Todos los planes tienen tope por mes calendario y por caso, en la tabla `limites_ia` (migración `20270301000000_topes_ia.sql`, pruebas `95-cupos.sql` y `99zo-topes-ia.sql`):

| Plan | Análisis y búsquedas | Cédulas | Minutos de audio | Pedidos por caso |
|---|---|---|---|---|
| `gratuito` | 5 | 10 | 60 | 30 |
| `pago` (propuesta, sin decidir) | 60 | 100 | 600 | 60 |
| `pruebas` | 500 | 500 | 3000 | 300 |

Antes de llamar a la IA, las funciones preguntan con `pedir_ia` (solo rol de servicio), que anota el pedido en `pedidos_ia` o devuelve el mensaje para el abogado (429). El tope por caso cuenta también los pasos que no descuentan del cupo, como los resúmenes. Los pedidos que fallan no descuentan, pero a las cinco veces el tope del mes se frenan. Para cambiar un número: `update limites_ia set limite = 80 where plan = 'pago' and grupo = 'analisis';`. En Cuenta se ve el uso del mes (`mi_cupo`, `mi_plan`).

Para pasar a alguien al plan pago (desde el editor SQL de Supabase):

```sql
insert into planes_usuario (user_id, plan, hasta) values ('<id del usuario>', 'pago', '2027-12-31')
on conflict (user_id) do update set plan = excluded.plan, hasta = excluded.hasta, updated_at = now();
```

Cuando la app pide dos demandas juntas, manda `tanda` y `redactar-escrito` pone primero lo que comparten y lo guarda en la caché (`_shared/tanda.ts`, prueba `src/lib/tanda.test.ts`). La segunda arranca unos segundos después y lo aprovecha. Medido el 1/1/2027: 44.845 tokens compartidos, US$0,06 menos por par. Un escrito suelto no usa caché, porque guardarla cuesta un 25% más. En el análisis tampoco: cada paso lleva otras instrucciones y otro formato, y no llegan a compartir nada.

Costo estimado del mes por modelo, en dólares por millón de tokens de entrada y salida: Opus 5.5, 4 y 20; Sonnet 5.6, 2 y 10; Haiku 5.5, 0,10 y 0,50 (0,50 y 2,50 si el pedido pasa los 100.000 tokens). La búsqueda web cuesta US$10 cada mil; el audio se calcula aparte con el precio de Deepgram de la planilla de costos:

```sql
select tipo, modelo, count(*) as llamadas, sum(cantidad) as cantidad,
  round(sum((coalesce(tokens_entrada, 0) * p.entrada + coalesce(tokens_salida, 0) * p.salida) / 1e6
        + coalesce(busquedas_web, 0) * 10 / 1e3), 2) as usd_claude
from uso_ia cross join lateral (
  select case when modelo like '%haiku%' then case when tokens_entrada > 100000 then 0.5 else 0.1 end when modelo like '%sonnet%' then 2 else 4 end as entrada,
         case when modelo like '%haiku%' then case when tokens_entrada > 100000 then 2.5 else 0.5 end when modelo like '%sonnet%' then 10 else 20 end as salida
) p
where created_at >= date_trunc('month', now()) group by tipo, modelo order by tipo, modelo;
```

### Contador de créditos

Es una propuesta: no hay precios decididos ni cobro, la pantalla lo dice y sin saldo se puede seguir igual. Las reglas están en `src/lib/saldoIA.ts` (prueba en `npm run test:clientes`): 1 crédito son US$0,14 de IA, y lo gastado sale de los tokens de `uso_ia` desde `INICIO_CONTADOR`. El plan elegido y las compras de prueba quedan en el dispositivo (`src/lib/useSaldoIA.ts`), sin tocar la base.

Un botón nuevo que llame a la IA pregunta antes con `confirmarGasto(...)`, que muestra el aviso si hace falta y devuelve si se puede empezar. Los pasos chicos que la app hace sola (repartir respuestas, leer los datos de la liquidación, preparar preguntas) no avisan, pero descuentan. Antes de cobrar de verdad, el saldo y el freno tienen que pasar al servidor.

## Panel de administración y respaldo físico

Cuenta → «Panel de administración» (`src/app/(app)/administracion/`): una tarjeta por tarea (`TarjetaPanel`), con su estado a la vista. Lo ven los editores y los administradores; cada tarjeta puede pedir un permiso más estricto.

**Respaldo** (`src/components/administracion/Respaldo.web.tsx`, `src/lib/respaldo/`): el administrador baja toda la app a un disco externo, en un solo archivo cifrado. Se hace desde la computadora (en Chrome y Edge se elige el disco; en Firefox y Safari va a Descargas).

- **Qué copia:** todas las tablas, las cuentas (para volver a entrar con la misma contraseña; no las sesiones), los archivos de todos los depósitos y la estructura de la base. No copia el código ni las claves de los servicios.
- **Cifrado:** ZIP con AES-256, que se abre con 7-Zip y la clave aunque la app no exista. La clave se crea en el navegador, no se guarda y no llega al servidor. Adentro hay otro ZIP, así que tampoco se ven los nombres de los archivos.
- **Quién:** solo quien tiene `"administrador": true` en app_metadata. La función `respaldar` lo lee de la base en cada pedido, pide la contraseña de la cuenta y da un permiso de 3 horas. Cada respaldo queda anotado en `respaldos`.
- **Comprobación:** al terminar, la app vuelve a abrir el archivo guardado y lo lee entero. «Comprobar una copia guardada» hace lo mismo con una vieja.
- **Restaurar:** `LEEME.txt` y `base/restaurar.sql`, dentro de la copia, rehacen la base en un proyecto nuevo. La copia trae la estructura real de la base, que no coincide del todo con `supabase/migrations/`.
- Las tablas se copian una después de otra: conviene no cargar datos mientras tanto.

Para publicarlo: primero la migración `20270204000000_administracion.sql` (prueba `supabase/tests/99zb-administracion.sql`), después la función `respaldar` y al final la app. Para dar el permiso, desde el editor SQL (después hay que volver a ingresar):

```sql
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"administrador": true}' where email = '<correo>';
```

Pruebas: `npm run test:respaldo`.

## Política de privacidad

Pública en `/privacidad` (se ve sin iniciar sesión y está enlazada desde Ingresar y Cuenta). Está redactada sobre la Ley 25.326, cotejada con el texto de InfoLEG (arts. 6, 12, 14, 15 y 16). Es un borrador: faltan nombre, CUIT, domicilio y correo del responsable.

## Herramientas públicas

`/herramientas` se usa sin cuenta: la calculadora de plazos (la misma de la app, sin subir cédulas ni agendar) y el contador de días hábiles entre dos fechas (`src/lib/plazos/contador.ts`, probado contra el motor de plazos). Están enlazadas desde Ingresar.

## Base propia de fallos

El tablero cita fallos de esta base (migración `20270106000000_base_de_fallos.sql`, prueba `supabase/tests/99e-base-de-fallos.sql`), no de la web.

- `fallos`: la ficha con el enlace oficial. Sin `controlado_el` no se cita; sin `publicado` los usuarios no lo ven (falta resolver el permiso para mostrarlos en un servicio pago).
- `fallo_paginas`: el texto por página, solo para el servidor.
- `fallo_pasajes`: el pasaje literal con su página, qué decide y a quién ayuda. La base rechaza un pasaje verificado que no esté copiado de esa página. En los escaneados una persona puede controlarlo contra el PDF, y queda su firma.
- `fuente_voces` con `fuente_tipo = 'fallo'`: las voces del tesauro.
- `buscar_fallos(q, voces, limite)`: solo para el servidor. Una fila por página, hasta 2 por fallo. El análisis la llama una vez por cuestión jurídica (sin los hechos del caso, que no están en los fallos y bajan el parecido) y junta los resultados: hasta 15 fallos entre los que elige la IA. Al reanalizar, los fallos que el problema ya tenía vuelven a ser candidatos.

Para preparar una carga: poné los PDF bajados del sitio oficial y `fichas.csv` en una carpeta fuera del repositorio y corré `python3 scripts/cargar-fallos.py CARPETA > carga.sql` (necesita `poppler-utils`, `tesseract-ocr` y `tesseract-ocr-spa`). El script controla que cada PDF sea el fallo de su ficha, no descarga nada y no se conecta a ninguna base.

### Ficha de cada fallo

`fallo_fichas` (migración `20270110000000_fichas_de_fallos.sql`, prueba `supabase/tests/99f-fichas-de-fallos.sql`) guarda, una sola vez por fallo, quién ganó y por qué, los hechos que lo distinguen, la doctrina con su pasaje y de quién es, y los precedentes. La base rechaza un pasaje que no esté copiado de su página. Nace como `no_revisada`; un abogado la pasa a `revisada`.

La arma la función `leer-fallos`, que no hace nada sin una orden en `fallo_ordenes`. El id de la orden es la clave: sirve una vez y vence a los 15 minutos. Los pasos son `extraer`, `recoger`, `controlar` (segunda lectura completa, que busca errores en la ficha) y `recoger`. Las respuestas y su costo quedan en `fallo_lecturas`. Una persona resuelve las objeciones del control y recién ahí se carga la ficha. Entre lecturas, en el servidor queda publicada una versión que no hace nada.

La primera lectura, de 72 fallos, costó US$7,18 con las dos pasadas. El tope de US$15 cuenta todo lo gastado desde el principio.

## Fallos con texto completo

La pantalla «Fallos» (`src/app/(app)/biblioteca/fallos/`) reúne los de Tierra del Fuego, la Corte Suprema y la Cámara Contencioso Administrativo Federal, Buenos Aires, la Ciudad de Buenos Aires, Mendoza y Córdoba. Las tablas conservan el nombre con el que nacieron (`fallos_prueba`, `fallos_prueba_paginas`, `fallos_prueba_voces`). Los ven todas las cuentas: cada una queda anotada en `fallos_prueba_lectores` y `fallos_lectores` al crearse (migración `20270302000000_fallos_para_todas_las_cuentas.sql`, prueba `99zr-fallos-para-todas.sql`). La base sigue controlando esas tablas, por si hay que volver a restringir. Mendoza, Buenos Aires y la Ciudad no numeran páginas: su texto va en partes (`con_paginas` en false).

El análisis también los consulta (`buscar_fallos_por_cuestion`, migraciones `20270311000000_fallos_por_cuestion.sql` y `20270312000000_fallos_sin_voces.sql`, prueba `supabase/tests/99zy-fallos-por-cuestion.sql`; **la migración va antes de publicar la función `analizar-consulta`, y la app al final**):

- **Por cada cuestión:** la IA arma de 4 a 8 cuestiones (cada defensa, cada rubro, lo que opondría la otra parte) y se busca por separado para cada una. Al analizar de nuevo parte de las defensas que ya tiene el caso.
- **Expresiones, no palabras sueltas:** «contrato a plazo fijo» tiene que estar escrita así. Además el fallo tiene que tener alguna expresión de la materia (`rama`), para que «plazo fijo» no traiga depósitos bancarios. Si hay menos de cinco, valen los que tienen todas las palabras en una misma página.
- **Revisión previa** (`revisarFallos`): de hasta 96 fallos hallados, alternando los de la jurisdicción del caso (hasta 5 por cuestión) y los de afuera, Haiku mira el resumen, qué venía decidido, un tramo y cómo terminó, y separa para cada cuestión los que están a favor y en contra del cliente. Quedan solo los que resolvieron ese punto: no se completan los lugares. Si falla, se reparten por puntaje.
- **Lugares** (`supabase/functions/_shared/fallos.ts`, `npm run test:tablero`): hasta 20 fallos (24 con dos reclamos, 30 con tres o más): uno a favor por cuestión, después uno en contra, y así. Si no hubo revisión, de a uno por cuestión: van primero los de la jurisdicción del caso (hasta 3), después uno de la Nación y después los de otras provincias, si tratan el tema casi tanto como el mejor. De ahí la IA elige hasta 10 (12 o 15 con varios reclamos), a favor y en contra. Entre los de otra jurisdicción pesa más el parecido de los hechos que la jerarquía del tribunal.
- **Fallos por voz** (`buscar_fallos_por_voz`, migración `20270329000000_fallos_por_voz.sql`, prueba `supabase/tests/99zzl-fallos-por-voz.sql`): hasta 18 de esos 96 lugares son para fallos que no tienen las palabras buscadas pero comparten una voz con un reclamo. La voz abre la puerta; si sirven lo decide la IA. Un fallo sin voces solo entra por palabras. Si la migración no está, sigue como antes.
- **Un lugar para cada reclamo**: la IA separa los reclamos del problema, busca cuestiones de cada uno y dice para cuál sirve cada fuente.
- **De qué trata**: los fallos sin resumen del tribunal llegan a la IA con el `tema` anotado al cargarlos. Además, la primera lectura va en dos listas, los de la provincia y los de afuera: en una sola, los de la provincia se pasaban por alto. Y los de la provincia cuyo `tema` es el del reclamo (`delTemaDelReclamo`, hasta 3 por reclamo) se leen siempre, sin que la IA los pueda saltear.
- **Control final por reclamo** (`_shared/control-de-reclamos.ts`, sin IA): cada reclamo tiene que tener norma, un fallo a favor, uno en contra y plazo. Si falta una norma o un fallo, se busca una sola vez más con otras palabras (`buscarOtraVez`, con Haiku) y se le pregunta a la IA solo por eso (`completarReclamos`); puede contestar que ninguno sirve. Lo que sigue faltando queda en `problemas.tablero_huecos` como «Reclamo: no encontré…» y la app lo muestra en el recuadro de ese reclamo. Si está completo, no se paga nada.
- **Seguir las citas** (`_shared/seguir-citas.ts`, sin IA): los fallos de la Biblioteca que citan los leídos, si nombran una de las cuestiones, entran entre los que se leen (hasta 4; se reconocen por el expediente, y en Tierra del Fuego también por la carátula). Los artículos que aplican los fallos elegidos y las normas de base que nadie eligió se suman a los que lee la estrategia. Lo que no está cargado se avisa. No se siguen los códigos procesales, las leyes de honorarios ni una ley cuyo número puede ser de otra provincia.
- **Qué modelo lee qué** (1/1/2027): los comentarios del Código (`leerComentarios`) los lee siempre Haiku, y a la IA que elige las fuentes se le mandan solo las reglas de esa tarea (`INSTRUCCIONES_ELEGIR`). Medido en un caso inventado de familia con tres reclamos: los comentarios bajan de US$ 0,06 a 0,004 y la elección, unos US$ 0,012, con las mismas fuentes elegidas. Hacer que la IA no copie los artículos cortos no bajó el costo.
- **Cuánto se lee:** el tramo de la página que trata el tema (`extractoDe`), el resumen del tribunal y cómo terminó.
- **Permiso:** busca con la cuenta de quien pide el análisis: si no puede leerlos, no trae nada. La usa solo el servidor. `buscar_fallos_de_la_base` y `buscar_fallos` ya no se usan en el análisis; quedan por si hay que volver a la versión anterior.
- **Peso:** un fallo de otra provincia o de una cámara nacional queda siempre como «orientadora», y la cita dice de dónde es. No lo decide la IA.
- **Pasaje** (`completarPasajes`): si un fallo elegido queda sin pasaje, se busca en el fallo entero (Haiku lee las tres partes más probables) y se guarda la parte donde está. Siempre se controla que esté copiado del texto real; si no aparece, queda sin pasaje.
- **Cita:** se guarda la página, así se lee con el pasaje marcado sin salir de la app.
- **`fallos`:** sus fallos están copiados acá para leerlos y buscarlos. La ficha sigue en `fallo_fichas`, con el mismo id, y el análisis la usa.

Cómo busca la pantalla:

- **Por nombre:** `buscar_fallos_prueba` compara cómo suenan las palabras (`clave_de_nombre`: «vizotti», «Vizzotti» y «Vizzoti» son lo mismo) y tolera una o dos letras cambiadas en las palabras largas. También busca iniciales («V., J. E.») y el nombre conocido (`nombres`), si no sale de la carátula. Suma los fallos que lo nombran en su texto.
- **Por palabras:** en el texto completo, con la página donde aparece.
- **Carátulas:** quedan como las publicó el tribunal. En familia, menores, violencia, penal, salud, migraciones y las publicadas con iniciales de la Nación, `por_nombre` va en `false`.
- **Sin resumen:** si la fuente solo dice cómo se resolvió, va en `resultado_oficial` y la pantalla lo avisa.
- **Qué se carga:** solo lo que coincide en el control contra la fuente. Las voces son propuestas sin validar.

Los textos no van al repositorio.

## Índice de fallos de Tierra del Fuego

Tabla `fallos_tdf` (migración `20261231000000_fallos_tdf.sql`, prueba `supabase/tests/97-fallos.sql`): por cada fallo publicado en el sitio oficial del Poder Judicial se guardan la cita, el enlace oficial, un sumario propio y voces del tesauro; el texto completo no se copia. Hoy está vacía y ninguna pantalla la usa: los fallos de la provincia se buscan en «Fallos».

Lo carga la función `indexar-fallos`, solo para el administrador (encabezado `x-indexar-token` igual al secreto `INDEXAR_TOKEN`):
- `{ "accion": "descubrir" }` lista los PDF del sitio (API de medios de WordPress) y los deja pendientes; descarta por nombre las acordadas, resoluciones y leyes.
- `{ "accion": "indexar", "limite": 10 }` arma las fichas con Claude (hasta 20 por llamada) y devuelve los tokens usados.

## Puesta en marcha

1. Creá un proyecto en [Supabase](https://supabase.com/dashboard).
2. Aplicá las migraciones en orden: pegá cada archivo de `supabase/migrations/`
   en el editor SQL del panel, o con la CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROYECTO
   npx supabase db push
   ```
3. Copiá `.env.example` como `.env` y completá la URL y la clave publicable
   (Project Settings → API).
4. Instalá y arrancá:
   ```bash
   npm install
   npx expo start        # celular con Expo Go, o tecla w para web
   ```

## Transcripción de entrevistas

El abogado sube el audio desde la ficha del caso (el que mandó el cliente por
WhatsApp, la grabación de la entrevista o un resumen dictado), marca el
consentimiento del cliente y la app llama a la función del servidor
`transcribir-entrevista` (`supabase/functions/transcribir-entrevista/index.ts`).
La función le pasa a Deepgram (modelo Nova-3, español, con separación de
hablantes y `mip_opt_out=true` para que no use el audio para entrenar) un
enlace temporal al audio, y guarda el resultado en la entrevista.

Puesta en marcha:

1. Aplicá la migración `20261219020000_entrevistas.sql`.
2. Cargá el secreto `DEEPGRAM_API_KEY` en Supabase → Edge Functions →
   Secrets (o `npx supabase secrets set DEEPGRAM_API_KEY=...`). La clave
   nunca va en la app ni en el repositorio.
3. Publicá la función: `npx supabase functions deploy transcribir-entrevista`,
   o desde el panel (Edge Functions → Deploy a new function → Via Editor,
   con el nombre `transcribir-entrevista`, pegando `index.ts`). La función
   verifica la sesión por su cuenta, así que la verificación de JWT de la
   plataforma va apagada (`supabase/config.jsonc`).

Resumen con IA: si además está cargado el secreto `ANTHROPIC_API_KEY`, al
terminar de transcribir la misma función arma un resumen con Claude Opus 5.5
(hechos, lo que pide el cliente, fechas, documentos, próximos pasos y puntos a
aclarar, sin citar normas ni opinar). También se puede pedir de nuevo desde la
ficha de la entrevista. Necesita la migración `20261220000000_resumen_entrevistas.sql`.

Límites: audios de hasta 50 MB; la función corre hasta 150 s en el plan
gratuito de Supabase (400 s en el pago), de sobra para una entrevista típica.

Honorarios y tiempo:

| Tabla | Qué guarda |
|---|---|
| `acuerdos_honorarios` | Cómo se le cobra al cliente o a un caso. Se pueden combinar: por consulta, por caso completo (de una vez o en cuotas), abono mensual (con horas o consultas incluidas) y cuota litis (porcentaje al cerrar) |
| `registros_tiempo` | Tiempo trabajado por cliente, consulta o caso. Se anota solo: duración de cada audio, cada análisis de consulta y cada búsqueda de normas y fallos (los minutos de estos dos se eligen en Cuenta). Además, cronómetro y carga a mano. Todo se puede corregir |
| `cobros` | Pagos del cliente, a cuenta de un acuerdo si corresponde |

La ficha del cliente muestra el resumen del mes: tiempo, pactado, cobrado y
saldo pendiente, con aviso cuando se pasa de las horas o consultas del abono.
La cuota litis no suma al saldo hasta que se cobra. Las cuentas están en
`src/lib/honorarios.ts` (pruebas: `npm run test:honorarios`).

## Análisis de consultas y búsqueda de fuentes

La función `analizar-consulta` (`supabase/functions/analizar-consulta/index.ts`)
trabaja siempre desde el servidor. Los problemas de la consulta se separan con
Claude Haiku 5.5 (`MODELO_PROBLEMAS`). El tablero se arma también con Haiku, o
con Sonnet 5.6 si el abogado toca «Análisis profundo» (`modelo: 'sonnet'` en
la acción `tablero`). Los escritos se redactan con Sonnet 5.6
(`_shared/modelo-de-escritos.ts`); lo demás usa Claude Opus 5.5. Para que los pedidos queden
por debajo de los 100.000 tokens, donde Haiku cuesta la quinta parte, el primer
paso dice qué regímenes especiales toca el problema (`REGIMENES`) y se leen
solo sus normas y, si hace falta,
se recortan los textos más largos (`LARGO_PEDIDO`).

Supabase apaga cada corrida a los 400 segundos (150 en el plan gratis: si se
vuelve a ese plan, hay que bajar `FIN_DE_LA_CORRIDA`). Si un escrito no entra, `redactar` guarda los párrafos completos y pide otra
corrida (`redactar_seguir`) que sigue desde ahí, y descuenta del cupo una sola
vez, al terminar. El análisis, el reparto de respuestas y el resumen de una
entrevista se repiten en otra corrida, hasta tres veces, con la IA pensando menos.

Dos de sus acciones:

- `analizar`: lee el relato, las transcripciones y los apuntes de la consulta y
  propone los problemas jurídicos. No cita normas ni fallos en este paso.
- `fuentes`: para un problema, busca en la web solo en sitios oficiales
  (Poder Judicial y Legislatura de Tierra del Fuego, InfoLEG, SAIJ, Boletín
  Oficial, CSJN, argentina.gob.ar, MPF) y en la biblioteca del abogado. Cada
  norma o fallo que se guarda sale de un fragmento que la búsqueda devolvió de
  verdad, con su enlace; el servidor descarta lo que no tenga fuente. Lo que
  falte se informa como «a buscar». Siempre hay que abrir y cotejar la fuente.

Puesta en marcha: aplicá la migración `20261222000000_consultas.sql`, cargá el
secreto `ANTHROPIC_API_KEY` y publicá la función con
`npx supabase functions deploy analizar-consulta` (la verificación de JWT de la
plataforma va apagada, como en la otra función).

## Sistema de voces: versiones, revisión y publicación

Migración `20270125000000_modelo_de_voces.sql`, prueba `supabase/tests/99s-modelo-de-voces.sql`. Cada materia, voz, cuestión y criterio tiene un identificador permanente y versiones, con ocho estados: borrador, propuesto, en revisión, observado, validado, publicado, suspendido y obsoleto.

- **La app no cambia de tablas.** Sigue leyendo `voces` (`activa`) y `fuente_voces` (`estado`), que ahora calcula la base. No se escriben a mano: el estado real de una asociación es `fuente_voces.ciclo`, y el contenido de una voz está en `voz_versiones`.
- **Cambiar un estado:** solo con `cambiar_estado`. Validar, publicar, fusionar (`fusionar_voz`), dividir (`dividir_voz`), cerrar un lote (`cerrar_lote`) y cerrar una materia (`cambiar_modo_de_materia`) exigen la sesión de un editor. La IA propone y no aprueba.
- **Publicación por materia:** en `transicion` se ve también lo sugerido; en `solo_publicado`, nada más que lo publicado. Se puede volver atrás.
- **Nada se borra:** una voz retirada queda con `retirada = true` y `sustituciones` dice a cuál pasó. Todo paso queda en `historial_registros`.
- **Catálogo de materias** (`20270126000000_catalogo_de_materias.sql`, prueba `99t-catalogo-de-materias.sql`): 49 materias y 4 agrupadores. Un agrupador solo ordena la navegación: no lleva versiones, voces ni fuentes. `materia_relaciones` une materias entre sí y no clasifica ninguna fuente.
- **Relaciones y términos** (`20270127000000_tipos_de_relacion_y_terminos.sql`): una jerarquía (`TG`) dice si es `genero_especie` o `todo_parte`; `TR` es asociación. De un término, solo `sinonimo` genera equivalencia. Una `variante` se publica en `voces.variantes`, que la app todavía no usa. Una voz nueva (desde la 2001) no se ve hasta publicarse.
- **Lotes de voces:** cada lote auditado se carga con su migración, como propuesto (`20270128000000_voces_lote_e4_01.sql`, prueba `99u-voces-lote-e4-01.sql`; `20270129000000_voces_lote_e4_02.sql`, prueba `99v-voces-lote-e4-02.sql`; `20270130000000_voces_lote_e4_03.sql`, prueba `99w-voces-lote-e4-03.sql`; `20270131000000_voces_lote_e4_04.sql`, prueba `99x-voces-lote-e4-04.sql`; `20270201000000_voces_lote_e4_05.sql`, prueba `99y-voces-lote-e4-05.sql`; `20270202000000_voces_lote_e4_06.sql`, prueba `99z-voces-lote-e4-06.sql`; `20270203000000_voces_lote_e4_07.sql`, prueba `99za-voces-lote-e4-07.sql`; `20270220000000_voces_lote_e4_08.sql`, prueba `99zb-voces-lote-e4-08.sql`; `20270220010000_voces_lote_e4_09.sql`, prueba `99zc-voces-lote-e4-09.sql`; `20270220020000_voces_lote_e4_10.sql`, prueba `99zf-voces-lote-e4-10.sql`; `20270220030000_voces_lote_e4_11.sql`, prueba `99zh-voces-lote-e4-11.sql`; `20270220040000_voces_lote_e4_12.sql`, prueba `99zi-voces-lote-e4-12.sql`; `20270221000000_voces_lote_e5_01.sql`, prueba `99zj-voces-lote-e5-01.sql`). Las de la etapa 5 van de `20270221000000` a `20270221160000`, lotes E5-01 a E5-17 (de E5-03 a E5-17, prueba `99zl-voces-lotes-e5-03-a-17.sql`). La de E5-01 se aplicó el 2/1/2027; las demás **no están aplicadas**: van en orden y cada una necesita la confirmación expresa de Pablo. Un término opuesto o solo relacionado se carga con clase `remision` y su `vinculo`: nunca amplía la búsqueda. Un término ambiguo se carga en cada voz a la que corresponde, siempre marcado.
- **Cargas nuevas:** insertar en `fuente_voces` funciona igual que antes, pero la fuente tiene que existir.

## Buscar por voces (sin IA)

El apartado «Fuentes» del tablero trae normas, dictámenes y fallos por las voces del tesauro que comparten con el caso. No llama a la IA ni gasta cupo.

- **Llegar sin IA:** «Seguir sin IA», en «Analizar un caso» y en la consulta, abre el tablero para definir el problema a mano con el relato ya cargado (`crear_problema_sin_ia`).
- **Voces:** `voces_del_problema` compara el título, los hechos y la pretensión con los nombres y sinónimos de la materia, y suma las que se miran casi siempre (`guias_materia.voces_fijas`; las tildadas, en `voces_tildadas`).
- **Resultados:** `fuentes_por_voces` ordena por cantidad de voces en común. Suma los artículos de la guía de la materia que nombran la voz en su texto, y el resto de la guía al final. Deja afuera el material del Tribunal de Cuentas y lo que tiene enlace interno (`fuera_de_los_analisis`).
- **Elegir:** `marcar_fuente_por_voces` guarda «A favor», «En contra» o «Descartar» en `problema_fuentes` (`por_voces`).
- **«Analizar con IA»** es aparte y opcional (`src/components/AnalizarConIA.tsx`): pide `tablero` con `solo_elegidas: true` y la IA lee solo lo aceptado. Con `false` busca todo, como antes. Sin ese dato, retoma lo que quedó a medias.

Migración `20270121000000_buscar_por_voces.sql` y prueba `supabase/tests/99o-buscar-por-voces.sql`. La migración también copia a las voces vigentes los vínculos del tesauro anterior con igual nombre o sinónimo, revisados de a uno; los anteriores no se tocan. **La migración va antes que la app, y la función `analizar-consulta` se publica apenas se fusiona:** hasta entonces «Analizar con IA» busca todo, como antes.

## «Falta este»: sumar un fallo o una norma que el análisis no trajo

Al pie de cada reclamo, en «Evaluar» (si el caso es de un solo reclamo, en el recuadro de en qué se basa). Se busca en la Biblioteca y en «Mis fuentes»: los fallos por carátula, expediente o palabras; las normas por ley y artículo. Si no está, se sube el PDF o se anota como pendiente de conseguir.

- **El PDF** queda en el depósito privado `mis-fuentes` y lo ve solo la cuenta que lo subió, ni siquiera los colegas del estudio. Ellos ven la cita y «qué resolvió» en el caso y en «Mis fuentes». Si se borra de «Mis fuentes», se borra el archivo y la cita sale de los análisis.
- **La lectura** la hace la función `leer-fuente` con Claude Haiku (reglas en `_shared/fuente-propia.ts`): propone carátula, tribunal, fecha, expediente, qué resolvió y un pasaje. Antes de mandar el texto tapa DNI y CUIT, pero los nombres van. El pasaje se guarda solo si está textual en el documento. De un escaneado se mandan las páginas tal cual, sin poder tapar nada, y no sale pasaje. Si la lectura falla, se completa a mano.
- **Sin documento no se cita:** lo pendiente está en `analisis_faltantes` y nunca entra a `problema_fuentes`. Lo sumado entra con `por_voces`, así sobrevive a «Analizar de nuevo».
- **Casos de prueba:** cada faltante guarda en `contexto` la materia, la jurisdicción y qué había traído el análisis.

Migración `20270330120000_falta_este.sql` y prueba `supabase/tests/99zzm-falta-este.sql`. Para publicarlo: primero la migración, después `npx supabase functions deploy leer-fuente --no-verify-jwt` (controla la sesión adentro) y por último la app. Sin la migración, el botón no aparece. Pruebas: `npm run test:tablero`. Capturas en `docs/capturas/falta-este/`.

## Publicación web

La versión web se publica sola en Expo (EAS Hosting) cada vez que se suma un cambio a `main`. Lo hace GitHub Actions con `.github/workflows/publicar-web.yml`, que usa las variables públicas de `.env.production` y el secreto `EXPO_TOKEN` del repositorio (una clave de acceso de Expo; si vence o se borra, hay que cargar otra). El proyecto de Expo es `plataforma-juridica`, de la organización `plataforma-juridica`. El historial se ve en la pestaña Actions del repositorio, y desde ahí también se puede publicar a mano. Los flujos de Expo no se usan porque su plan gratuito tiene 60 minutos por mes.

Intereses y actualización de créditos laborales (`src/lib/creditos.ts`, en «Actualizar un monto a hoy» del caso, en la liquidación y en «Cuánto se arriesga»): LCT, art. 276, o Ley 27.802, art. 55, según cuándo empezó el juicio, con el criterio de los tribunales de cada provincia (`criterio`, controlado en la fecha `CRITERIOS_AL`: hay que revisarlo cuando salga un fallo nuevo). Los índices salen de `tas5_ser.txt`, del Banco Central: los trae la función `indices-bcra` cuando faltan días y quedan en `indices_diarios`. Migración `20270310000000_indices_bcra.sql`, prueba `supabase/tests/99zx-indices-bcra.sql`, y `npm run test:tablero`. **Orden: la migración, después `indices-bcra` y `redactar-escrito`, y al final la app.** Capturas en `docs/capturas/actualizar-credito/`.

## Datos que faltan en el escrito

En «Actuar», cada marca «[completar: …]» está unida a su pregunta (`src/components/escritos/DatosQueFaltan.tsx`). En la computadora la lista queda al costado, sigue la lectura y, al entrar en un campo, el texto va hasta su lugar; tocar lo amarillo lleva a la pregunta. En el celular el campo se abre debajo del párrafo. Qué preguntas corresponden a lo que se ve y cuál sigue está en `src/lib/escritos/lugar-del-dato.ts`, con `npm run test:escritos`. Capturas en `docs/capturas/datos-que-faltan/`.

## Hablar con la IA

En «Evaluar» y en «Actuar» el abogado pregunta, corrige o cuenta un dato, y la IA propone cambios de a uno (`src/components/recorrido/Dialogo.tsx`, función `dialogar`). Nada cambia hasta que los acepta; aceptar, descartar y deshacer no usa IA. En el escrito también puede hablar de un solo punto. Los datos que cuenta quedan en `problema_respuestas`, salvo que toque «No guardarlo».

- Lo que no gasta IA está en `supabase/functions/_shared/dialogo.ts`: numerar, aplicar, deshacer y buscar los párrafos que quedaron con el dato anterior. Lo que se le manda a la IA, en `dialogo-pedido.ts`; el análisis como renglones, en `analisis-en-renglones.ts`. Los títulos de pasos, defensas y opciones no se cambian, porque las decisiones se guardan con ese título.
- El primer mensaje lee el caso; los que siguen dentro de los cinco minutos aprovechan esa lectura (caché de Anthropic). Para eso `problema_dialogo` guarda, palabra por palabra, lo que se mandó y lo que contestó, en columnas que la app no puede leer. Si se cambia el formato de esos mensajes, se pierde el ahorro.
- Si el abogado nombra un artículo o pide fallos, la IA los busca en la Biblioteca antes de contestar (`_shared/biblioteca-en-la-charla.ts`), hasta dos veces por mensaje. Cita con una marca y el servidor escribe la cita; una marca que no salió de la Biblioteca queda como [completar]. Los fallos hallados se guardan en `problema_fuentes` y en `problema_dialogo.fallos`, a favor o en contra.
- Costo medido el 31/12/2026 con un caso inventado, en créditos: 1,1 el primer mensaje de un escrito, 0,6 sobre un punto, 0,7 en el análisis y 0,2 los que siguen. El 1/1/2027, con IA real, completar tres artículos y buscar fallos en una demanda corta gastó 0,5, y pedir después fallos de otras provincias, 0,7. Buscar fallos suma cerca de 0,3. Escribir de nuevo la contestación gastó 3,8. «Actualizar la conclusión» gasta entre 0,5 y 0,9.
- **Orden para publicar: las migraciones `20270321000000_dialogo_con_la_ia.sql` y `20270325000000_fallos_en_la_charla.sql`, después `npx supabase functions deploy dialogar --no-verify-jwt` (controla la sesión adentro) y al final la app.** Sin la migración, la charla no aparece y todo sigue como antes. Pruebas: `npm run test:tablero` y `supabase/tests/99zzg-dialogo-con-la-ia.sql`.

## Lectura crítica del escrito

En «Actuar», el abogado puede pedir que la IA lea el escrito terminado como si fuera el abogado de la otra parte (`src/components/recorrido/LecturaCritica.tsx`, función `lectura-critica`). Marca hasta diez puntos débiles, con la frase que se ataca, qué pueden decir y qué conviene cambiar. No toca el escrito: «Corregir con la IA» arma el mensaje para la charla, y cada cambio se acepta ahí. Sirve para cualquier escrito.

- Lo que se le pide y lo que se controla sin IA está en `supabase/functions/_shared/lectura-critica.ts`. Antes de mostrar un punto, el servidor revisa que la frase citada esté en el escrito y saca las oraciones que nombran una norma o un fallo que la IA no leyó. La IA tiene que anotar qué dice ya el escrito sobre el tema antes de decir que falta.
- Recibe los avisos de «Antes de firmar» para no repetirlos, y los puntos que el abogado descartó en lecturas anteriores.
- Puede leer artículos y buscar fallos en la Biblioteca, hasta dos veces por lectura.
- Costo medido el 1/1/2027 con IA real y escritos inventados, en créditos: 1,4 una demanda de familia que fue a buscar leyes y fallos, 0,5 una demanda corta y 0,3 una carta documento. Con muchos documentos en el caso gasta más. Corregir los puntos en la charla se paga aparte.
- **Orden para publicar: la migración `20270331000000_lectura_critica.sql`, después `npx supabase functions deploy lectura-critica --no-verify-jwt` (controla la sesión adentro) y al final la app.** Sin la migración, la lectura no aparece y todo sigue como antes. Pruebas: `npm run test:tablero` y `supabase/tests/99zzn-lectura-critica.sql`. Capturas en `docs/capturas/lectura-critica/`.

### Datos que sirven para el siguiente escrito

- Lo que el abogado completa en un escrito se guarda en `problemas.datos_escritos` y se pone solo en los demás del mismo problema (`src/lib/escritos/datos-guardados.ts`). Solo se pone sin preguntar lo que identifica a una persona o una cosa: DNI, nombre, domicilio. Un monto o un testigo se ofrece escrito y se confirma.
- Los nombres, documentos, domicilios y testigos se ponen en el dispositivo, sin IA. Lo demás se le pasa a la IA solo si el abogado toca «Ajustar el escrito» (ver «Que el escrito use lo que se completa»).
- **Orden para publicar: la migración `20270401000000_datos_de_los_escritos.sql`, después `redactar-escrito` y al final la app.** Sin la migración, se vuelve a pedir el dato, como antes. Pruebas: `npm run test:escritos` y `supabase/tests/99zzo-datos-de-los-escritos.sql`.

### Fallos a favor en cada escrito

- Los fallos a favor que eligió el análisis llegan a quien redacta en una lista aparte, con los de la provincia primero y solo los del reclamo de ese escrito (`supabase/functions/_shared/fallos-a-favor.ts`). Tiene que usarlos todos o explicar en los avisos por qué dejó alguno.
- «Antes de firmar» nombra los que no se citaron ni se explicaron. Si se eligió no citar fallos, no avisa.
- **Para publicar: `redactar-escrito` y después la app.** Pruebas: `npm run test:tablero`.

## Cuota, reembolso y fallos de hijos mayores

- `partesDistintas` y `pagoMasDeLoQueGana` (`src/lib/estimado.ts`) avisan si la cuota y el reembolso cargan partes distintas del gasto, y si el cliente dice haber pagado más de lo que gana. En la demanda queda un `[completar: …]` con qué lo pagó.
- `avisoDeHijoMayor` (`_shared/fallos-a-favor.ts`) avisa si se cita un fallo del art. 663 (hijo mayor que estudia) en el caso de un niño sin decirlo.

## Que el escrito use lo que se completa

Lo que el abogado completa se pega donde estaba la marca. Para que además cambie el escrito:

- «Ajustar el escrito» (`src/lib/escritos/ajustar.ts`) manda por la charla las respuestas que cambian algo: bienes, ingresos, mediación, búsqueda de trabajo, para quién trabajaba. No manda nombres, documentos, domicilios ni testigos. Van también las que contestó en otro escrito del mismo caso.
- Las reglas las agrega el servidor (`_shared/ajuste.ts`): rehacer las oraciones pegadas, usar cada dato en los argumentos, la prueba y los pedidos, preguntar lo que no cierra y no tocar los montos. Devuelve cambios que el abogado acepta o descarta, y los datos quedan en el caso.
- Gasta cerca de 1,5 créditos por escrito: con la IA real, dos demandas de familia gastaron 1,4 y 1,5.
- Al bajar o copiar, `puntuarListas` (`src/lib/citas-cortas.ts`) cierra la lista de incisos en punto, aunque se haya aceptado un cambio y descartado el que seguía.
- En Tierra del Fuego la cuota se pide desde el formulario de mediación (Ley 147, art. 592.1, leído en la Biblioteca) o desde la demanda, lo que ocurra primero. El artículo va siempre entre las fuentes de la demanda de alimentos, y «Antes de firmar» avisa si se pide solo desde la demanda. En otras provincias, los arts. 548 y 669 del Código.
- Lo que no se decidió no va en el Word. Mientras haya cambios sin decidir, la guía de «Actuar» empieza por ahí, el escrito se abre en esos cambios y al bajarlo se avisa.
- Sin IA: la app pone los testigos ya nombrados en otro escrito, aclara al preguntar si el dato es de entonces y avisa si el ingreso de la otra parte es facturación.
- **Para publicar: `dialogar`, `redactar-escrito` y después la app.** Pruebas: `npm run test:escritos`.

## La página de cada cita de un fallo

La página que se guarda de un fallo es la del pasaje que se copió. Lo que el fallo resolvió casi siempre está en otra, así que `redactar-escrito` lee también las últimas páginas y le pasa a la IA «Cómo terminó», con su número (`_shared/fallos-a-favor.ts`, `loResuelto`). La IA cita con `[[F3]]` (la del pasaje), `[[F3 p. 9]]` (la de lo resuelto) o `[[F3 sin página]]` (lo que sale solo de la explicación). El servidor no deja salir una página que no se haya leído. Si la oración cuenta qué resolvió y la marca vino sola, la cita lleva las dos páginas. `src/lib/citas-cortas.ts` reconoce la cita de un fallo con cualquiera de esas formas.

## Probar la seguridad de la base

Con un Postgres 15 o superior local:

```bash
createdb pjtest   # (00-esquema-simulado.sql también la crea)
psql -f supabase/tests/00-esquema-simulado.sql
psql -d pjtest -f supabase/migrations/20261219000000_base_expedientes.sql
psql -d pjtest -f supabase/migrations/20261219010000_permisos_usuarios.sql
psql -d pjtest -f supabase/migrations/20261219020000_entrevistas.sql
psql -d pjtest -f supabase/migrations/20261220000000_resumen_entrevistas.sql
psql -d pjtest -f supabase/tests/10-seguridad-por-usuario.sql
psql -d pjtest -f supabase/tests/20-entrevistas.sql
psql -d pjtest -1 -f supabase/migrations/20261221000000_clientes_y_casos.sql
psql -d pjtest -f supabase/tests/30-clientes-y-casos.sql
psql -d pjtest -1 -f supabase/migrations/20261222000000_consultas.sql
psql -d pjtest -f supabase/tests/40-consultas.sql
psql -d pjtest -1 -f supabase/migrations/20261223000000_honorarios.sql
psql -d pjtest -f supabase/tests/50-honorarios.sql
psql -d pjtest -1 -f supabase/migrations/20261224000000_biblioteca_normativa.sql
psql -d pjtest -1 -f supabase/migrations/20261224010000_biblioteca_sumarios.sql
psql -d pjtest -f supabase/tests/60-biblioteca.sql
psql -d pjtest -1 -f supabase/migrations/20261225000000_ccyc.sql
psql -d pjtest -1 -f supabase/migrations/20261226000000_voces.sql
# … el resto de las migraciones, en orden, hasta:
psql -d pjtest -1 -f supabase/migrations/20270102000000_tablero_analisis.sql
psql -d pjtest -f supabase/tests/99-tablero.sql
psql -d pjtest -1 -f supabase/migrations/20270103000000_redaccion_escritos.sql
psql -d pjtest -f supabase/tests/99b-redaccion.sql
psql -d pjtest -1 -f supabase/migrations/20270105000000_tablero_por_pasos.sql
psql -d pjtest -f supabase/tests/99d-tablero-por-pasos.sql
psql -d pjtest -1 -f supabase/migrations/20270106000000_base_de_fallos.sql
psql -d pjtest -f supabase/tests/99e-base-de-fallos.sql
psql -d pjtest -1 -f supabase/migrations/20270111000000_preguntas_averiguadas.sql
psql -d pjtest -f supabase/tests/99f-preguntas.sql
psql -d pjtest -1 -f supabase/migrations/20270112000000_cotejo_y_argumentos.sql
psql -d pjtest -f supabase/tests/99g-cotejo-y-argumentos.sql
psql -d pjtest -1 -f supabase/migrations/20270113000000_etapas_por_tipo.sql
psql -d pjtest -f supabase/tests/99h-etapas-por-tipo.sql
psql -d pjtest -1 -f supabase/migrations/20270114000000_decisiones_del_tablero.sql
psql -d pjtest -f supabase/tests/99i-decisiones.sql
psql -d pjtest -1 -f supabase/migrations/20270115000000_respuestas_falta_saber.sql
psql -d pjtest -f supabase/tests/99j-respuestas.sql
psql -d pjtest -1 -f supabase/migrations/20270116000000_lectura_de_documentos.sql
psql -d pjtest -f supabase/tests/99k-documentos.sql
psql -d pjtest -1 -f supabase/migrations/20270117000000_preguntas_al_cliente.sql
psql -d pjtest -f supabase/tests/99l-preguntas-al-cliente.sql
# … el resto de las migraciones, en orden, hasta:
psql -d pjtest -1 -f supabase/migrations/20270125000000_modelo_de_voces.sql
psql -d pjtest -f supabase/tests/99s-modelo-de-voces.sql
psql -d pjtest -f supabase/tests/99t-catalogo-de-materias.sql
```

Las líneas marcadas «debe fallar» tienen que terminar en error.

## Motor de plazos

Todo el cálculo vive en `src/lib/plazos/` y no depende de la base ni de la red.

- `reglas.ts`: cada plazo con días, tipo de días, desde qué acto corre y su
  norma con enlace. Regímenes cargados: procedimiento administrativo (Ley 141),
  contencioso administrativo (Ley 133) y Código Procesal Civil, Comercial,
  Laboral, Rural y Minero (Ley 147). Las reglas cuya fuente no es el texto
  oficial quedan marcadas `oficial: false` y la app lo muestra.
- `calendario.ts`: feriados nacionales (Ley 27.399, con el traslado del art. 6
  y el Decreto 614/2025), feriado provincial (Ley 7), días turísticos por año
  y ferias judiciales por acordada del STJ.
- `motor.ts`: cuenta desde el día siguiente a la notificación sin días
  inhábiles, da el plazo de gracia y el recorrido día por día. Ante la duda
  (días no laborables, datos que faltan) cuenta el día como hábil y avisa, así
  el vencimiento nunca queda después del real.

- Los plazos que tiene la Administración para resolver (`obligado:
  'administracion'`, por ejemplo el silencio de 45 días) dicen «Se cumple» en
  lugar de «Vence», no llevan plazo de gracia y explican qué se puede hacer al
  día siguiente.

**Otras jurisdicciones** (Nación, CABA, Buenos Aires, Córdoba y Mendoza):

- `regimenes.ts`: un régimen por código procesal, con su cómputo, su plazo de
  gracia, sus plazos y los avisos que siempre hay que controlar (notificación
  electrónica, distancia, asuetos). Cargados: CPCCN (Ley 17.454), CPCC de Buenos
  Aires (Decreto-Ley 7425/68), de Córdoba (Ley 8465) y de Mendoza (Ley 9001), y en
  la Ciudad el contencioso (Ley 189) y el de consumo (Ley 6407). Lo civil y lo
  laboral de la Ciudad usan las normas y el calendario nacionales.
- `regimenes-fueros.ts`: laboral, familia, contencioso y vía administrativa. Nación:
  Ley 18.345. Ciudad: DNU 1510/97. Buenos Aires: Ley 15.057 (sin la apelación, que
  no rige hasta que haya cámaras del trabajo: Resolución SCBA 1840/24), CPCC libro
  VIII, Ley 12.008 y Decreto-Ley 7647/70. Córdoba: Leyes 7987, 10.305, 7182 y 5350.
  Mendoza: Leyes 2144, 9120, 3918 y 9003. El tipo `corridos` existe solo para la
  demanda de la Ley 3918 de Mendoza. **A vigilar:** la apertura del fuero laboral de
  la Ciudad (Ley 6790) y de las cámaras del trabajo bonaerenses.
- `FALTA_CARGAR` dice en pantalla qué no está.
- `calendarios-otras.ts`: feriados locales y ferias. Lo que solo se encontró en una
  fuente secundaria queda `no_laborable`: se cuenta como hábil y se avisa.
- `calcularPlazo` recibe `fuero` (Tierra del Fuego) o `regimen`. «Llegó una
  cédula» propone el plazo en Tierra del Fuego y en lo civil y comercial y lo laboral de las otras.
- Cada año: feria de invierno (`INVIERNO`) y asuetos de fin de año.

**Mantenimiento anual de Tierra del Fuego y feriados nacionales** (en `calendario.ts`): días turísticos del año
(`TURISTICOS`), traslados de feriados que caen en fin de semana
(`TRASLADOS_FIN_DE_SEMANA`) y ferias judiciales de verano e invierno
(`FERIAS_JUDICIALES`). Mientras falten, el cálculo lo avisa.

```bash
npm run test:plazos
```

## Leyes provinciales y guías por materia

- **Leyes 141 y 133**: `scripts/leyes-tdf-desde-pdf.py` lee el PDF oficial de la
  Legislatura y arma los artículos (`supabase/datos/ley_141_articulos.json` y
  `ley_133_articulos.json`) y la carga (`supabase/datos/leyes_141_133.sql`). Cada
  artículo guarda el enlace a su página (`biblioteca_articulos.url`). Si falta o
  se repite un artículo, el script no escribe nada.
- **Empleo público**: `scripts/empleo-publico-tdf.py` arma la Ley 22.140 y el
  Decreto 1797/80 (InfoLEG) y el convenio colectivo general de la Provincia
  (PDF escaneado), y la carga (`supabase/datos/empleo_publico.sql`). El convenio
  se lee dos veces, con el texto del PDF y con tesseract: si las dos lecturas
  difieren en algo que nadie revisó, el script frena.
- **Guías** (`supabase/datos/guias/<materia>.md`): lo que la app lee antes de
  analizar un caso de esa materia (qué preguntar, normas, plazos, trampas y
  escritos). El encabezado dice qué materias abarca y qué artículos se ofrecen
  siempre en el Tablero. Para sumar una materia (la próxima es familia): copiá
  `_molde.md`, completalo con fuentes leídas, dejalo en `borrador` hasta que
  esté aprobado y corré `python3 scripts/guias-a-sql.py`. Los tests de plazos
  controlan que cada plazo de la guía exista en el motor con la misma norma.
  Las de la raíz son de Tierra del Fuego; las de otra provincia van en una
  carpeta con su código (`guias/mendoza/`, `guias/caba/`, `guias/pba/`, `guias/cordoba/`; la justicia federal, en `guias/nacion/`). Donde falta la local se usa solo la
  parte nacional, y la laboral local se suma a la nacional. Orden de
  publicación: migración `20270402000000_guias_por_provincia.sql`, funciones
  `analizar-consulta` y `redactar-escrito`, y al final `guias.sql`.

El régimen de contrataciones de la Provincia (dos decretos con sus cambios, resoluciones
y comunicaciones de la Oficina Provincial de Contrataciones) está en los `.txt` de
`supabase/datos/` y se arma con `python3 scripts/contrataciones-tdf.py`. Si aparece otro
decreto que modifica a uno cargado, el texto nuevo va en su `*_cambios.txt`.

Puesta en marcha: migración `20270104000000_guias_y_enlace_por_articulo.sql`,
después `supabase/datos/leyes_141_133.sql`, `supabase/datos/empleo_publico.sql`, `supabase/datos/contrataciones_tdf.sql` y `supabase/datos/guias.sql` (las cuatro
cargas se pueden repetir) y volver a publicar `analizar-consulta`. Prueba en
`supabase/tests/99c-guias.sql`.

## Estilo de la app

Toda la app usa «Mesa de trabajo»: paneles blancos sobre gris, azul para las
acciones, durazno solo para lo que vence y letra del sistema. Los colores están en
`src/components/tema.ts` y las piezas en `src/components/ui.tsx`: `Pantalla` arma la
franja del título con sus acciones, `Columnas` parte el contenido en dos desde
1000 px y `Lista` con `Fila` son los paneles con renglones. La navegación
(`src/components/Navegacion.tsx`) va al costado en escritorio y abajo en el celular.

## Recorrido de la consulta

Un caso se abre en el **camino corto**: una sola tarea por pantalla, en tres etapas
(Contar, Decidir, Bajar), con un solo botón destacado. En la computadora, al lado se
va completando la hoja del escrito. Qué pantalla toca se decide en
`src/lib/camino-corto.ts` (pruebas en `npm run test:tablero`) y las pantallas están en
`src/components/camino/`. Se preguntan hasta tres cosas, primero las decisivas, y se
contestan mientras el análisis corre. Si el relato trae montos, al confirmar el caso la
IA los lee y quedan para revisar. No lleva migración ni cambios en el servidor.
Capturas, con un caso inventado, en `docs/capturas/camino-corto/`.

Con los escritos ya redactados también va de a una cosa (`pasoDelEscrito`): completar lo
que falta, ajustar a lo contestado, decidir cada cambio de la IA y, al final, bajar.
Cada paso se puede saltear; «Bajar así» baja los Word como están. En la ficha del
cliente, dos casos con títulos parecidos dicen cuándo se empezaron y cuántos escritos
tienen (`seDistingue`, en `src/lib/asuntos.ts`).

«Todo el caso» abre los cinco pasos, con todo lo demás; «Ir paso a paso» vuelve. Los
enlaces que apuntan a un paso, a un apartado o a un escrito abren ahí directamente.

### Los cinco pasos

Es una sola pantalla con cinco pasos: Entrevista, Problema, Lo que
falta, Análisis y Estrategia. Cada paso tiene un título grande y, abajo, un solo
botón destacado con lo que sigue. Las reglas están en `src/lib/recorrido.ts`
(pruebas en `npm run test:tablero`) y las piezas en `src/components/consulta/`.

- Los pasos 3 a 5 se habilitan al confirmar el problema, que abre su caso.
- Al entrar se retoma donde quedó. La dirección vieja (`/tablero`) redirige.
- «Lo que falta» junta los documentos para marcar (`problemas.documentos_recibidos`)
  con las preguntas, y arma un solo mensaje para el cliente.
- `consultas.relato_at` permite avisar que el relato cambió después del análisis.
- «Estrategia» suma escritos o tareas que el análisis no propuso.

La guía del paso (`src/components/recorrido/Guia.tsx`, reglas en
`src/lib/guia-del-paso.ts`) lista las partes de cada paso, cuál sigue y cuál es
optativa: en la computadora va arriba de la columna del caso y en el celular en un
renglón que se abre. Cada parte de la pantalla va dentro de una `Seccion`, y la guía
la lleva a la vista. La barra de abajo dice qué toca ahora. Si el caso lleva
alimentos y algo más, «Evaluar» abre con las dos demandas elegidas
(`caminoConLasDos`). En «Actuar», los escritos vigentes van separados de los
reemplazados (`Borradores.tsx`). No lleva migración ni cambios en el servidor.
Capturas, con un caso inventado, en `docs/capturas/guia-del-paso/`.

En el Análisis, los apartados van en una tira y el documento de la fuente se ve al
lado desde 1000 px; en celular se abre encima.

Puesta en marcha: migración `20270214000000_recorrido_de_la_consulta.sql`, antes de
publicar la app. Prueba en `supabase/tests/99zg-recorrido-de-la-consulta.sql`.

Dos cosas de Evaluar (`src/components/recorrido/`):

- **Las dos preguntas decisivas** (`Decisivas.tsx`). El análisis marca hasta dos en
  `clases_preguntas[].decide`, con qué cambia según la respuesta. Al contestarlas, la
  acción `actualizar` de `analizar-consulta` revisa solo la conclusión, sin buscar
  fuentes, y deja en `cambios` qué cambió. No descuenta del cupo de análisis. Si
  falla, el análisis queda como estaba. En el mismo recuadro se contesta todo lo demás
  que falta: cada respuesta se guarda sin IA y se paga una sola actualización por todas.
  Al actualizar no se marcan decisivas nuevas, y «No se sabe» solo no llama a la IA.
- **«Lo voy a hacer así»** (`Confirmar.tsx`, `src/lib/como-se-hace.ts`). Antes de
  redactar muestra cómo sale el escrito, completo desde el caso, y cada dato se cambia
  en su renglón. Lo elegido viaja en `indicaciones`.

No llevan migración. `analizar-consulta` se publica antes que la app.

«Qué hacer» pone arriba lo urgente (`src/lib/que-hacer.ts`, pruebas en
`npm run test:tablero`). El análisis indica en cada paso para cuándo es (`ya`,
`proximos`, `despues`), cuál cumple el plazo y si es una decisión con sus opciones.
Las fechas las calcula el motor de plazos con su norma; si la notificación indicó
otros días, se muestra también esa fecha, por confirmar. A 5 días o menos del
vencimiento, el paso que lo cumple va siempre en «Hacer ya». La opción elegida se
guarda en `problemas.decisiones` (migración `20270114000000_decisiones_del_tablero.sql`).
Los tableros armados antes se ven como lista, sin grupos, hasta que se reanalicen.

Si el problema reúne varios reclamos (alimentos, vivienda, compensación), se analizan
juntos pero Evaluar los separa (`PorReclamo.tsx`, `src/lib/reclamos.ts`): cómo
combinarlos, los pasos compartidos una sola vez y un recuadro por reclamo con sus pasos,
opciones, plazo y escrito. De quién es cada paso está en `estrategia[].reclamos`; la
lista y cómo combinarlos, en `problemas.reclamos`, null con un solo reclamo y en los
análisis viejos, que se ven como antes. «Lo voy a hacer así» muestra qué reclamos lleva
el escrito y deja cambiarlos; viajan en `indicaciones`. **Orden para publicar: la
migración `20270327000000_reclamos_del_problema.sql`, después `analizar-consulta` y al
final la app:** sin la columna, la función no puede guardar el análisis. Prueba en
`supabase/tests/99zzk-reclamos-del-problema.sql`.

## Límite de tiempo del servidor

Supabase apaga cada corrida de una función a los 150 segundos, sin avisar. Por eso
el Tablero se arma en cuatro pasos (voces, sitios oficiales, fuentes y estrategia),
cada uno en su propio pedido. Las fuentes de la Biblioteca se eligen y se muestran
mientras sigue la búsqueda en sitios oficiales, que se corta a los 60 segundos. Lo que falta hacer queda en `tablero_borradores`: si
un paso se corta, se repite solo una vez y, si vuelve a fallar, la app muestra el
error con «Reintentar», que sigue desde ese paso. El cupo se descuenta recién
cuando el tablero queda listo. Puesta en marcha: migración
`20270105000000_tablero_por_pasos.sql` y volver a publicar `analizar-consulta`.

## Papeles, preguntas y revisión

Los datos del caso salen de tres lugares, en este orden: los papeles, la entrevista y lo que decide el abogado. Un papel prueba que alguien dijo algo, no que sea cierto.

- **Los papeles** (paso 1): `analizar` saca los datos de cada documento con quién lo dice, la hoja y la frase copiada, y marca los que se contradicen. El servidor busca la frase en el texto: si no está, la app avisa que hay que controlarla en el original. Se guarda en `consultas.datos_papeles` (`_shared/papeles.ts`).
- **Las preguntas** (paso 1): cada una dice por qué se hace y trae opciones, en `problemas.clases_preguntas`. Si se elige una que no coincide con un papel, se avisa en el momento y sin IA. Lo que se escribe pasa por la acción `controlar_respuesta` (Haiku, esfuerzo medio), que mira si contesta esa pregunta y si choca con un papel. No gasta el cupo del caso; tiene un tope propio de 600 por cuenta cada 30 días, y si falla la respuesta queda guardada igual.
- **La revisión** (paso 4): lo que se contradice, lo que no coincide, lo que nadie sabe si es clave o si alguna respuesta perjudica, y lo que puede perjudicar (`_shared/revision.ts`). La decisión va en `problemas.decisiones` y vale mientras no cambien las versiones. El análisis, el cuadro de la demanda y el escrito siguen lo decidido; lo que quedó sin decidir no se afirma ni se niega y va como `[completar: …]`.

Los casos anteriores se ven como antes hasta que se vuelven a leer. Para publicarlo: migración `20270313000000_datos_de_los_papeles.sql`, después `analizar-consulta`, `cuadro-demanda` y `redactar-escrito`, y al final la app. Pruebas: `npm run test:tablero` y `supabase/tests/99zz-datos-de-los-papeles.sql`. Capturas en `docs/capturas/papeles-y-revision/`.

## Lo que mandó el cliente y revisar un contrato

Desde la ficha del cliente, desde Hoy o compartiendo desde WhatsApp se cargan audios, fotos, PDF, Word y un mensaje. La función `revisar-contrato` los lee y propone qué pide el cliente; el abogado lo confirma y, si es un contrato, a quién representa. Recién ahí se revisa.

- **La revisión** pone un color a cada cláusula, desde la parte que se representa: riesgosa, a negociar, falta o correcta. Una primera llamada (Haiku) elige los artículos del índice y la segunda (Sonnet) revisa con su texto vigente. Solo puede citar esos: si nombra otra norma, la app avisa que hay que controlarla. Si una parte del contrato no quedó en ninguna cláusula, también se avisa.
- **La salida**: el abogado corrige, acepta o deja cada cambio. Baja un Word con control de cambios, que lleva el texto pero no el formato del original, y un mensaje para el cliente. Nada se manda solo.
- **Límites**: 60 páginas, 30 de ellas escaneadas. De los Word se leen los .docx, no los .doc viejos.
- **Word**: se lee en el servidor sin IA (`_shared/word.ts`), con la numeración automática escrita. Los cambios marcados se leen como aceptados; eso, los comentarios, el texto oculto y las imágenes grandes se avisan. No tiene número de hoja.
- **Costo medido el 31/12/2026**: un contrato de dos o tres hojas, US$ 0,13; uno de treinta cláusulas, US$ 0,28; cada hoja en foto, US$ 0,01.

Reglas en `_shared/contrato.ts`, pedidos a la IA en `revisar-contrato/ia.ts`, estado en la tabla `contratos`. Para publicarlo: migraciones `20270315000000_revisar_contratos.sql` y `20270324000000_contratos_en_word.sql`, después `npx supabase functions deploy revisar-contrato --no-verify-jwt` (controla la sesión adentro) y al final la app, que ya consulta la tabla. Pruebas: `npm run test:clientes` y `supabase/tests/99zza-revisar-contratos.sql`. Capturas en `docs/capturas/contratos/`.

## Controles antes de subir cambios

```bash
npx tsc --noEmit
npx expo lint
npm run test:plazos && npm run test:voces && npm run test:avisos && npm run test:cedula && npm run test:kayen && npm run test:portales && npm run test:escritos
```

## Reglas del proyecto

- La app se escribe desde cero, sin material, datos ni código del Tribunal de Cuentas.
- Cada regla de plazos lleva su norma. Nunca se inventan fallos, normas ni citas.
- En ejemplos se usan partes inventadas o roles, nunca personas reales.

### Voces de la biblioteca

Las voces de cada fuente salen de `fuente_voces` (migración `20261226000000_voces.sql`, que documenta `voces` y `fuente_voces` sin recrearlas). Cuentan las `validada`; mientras una fuente no tiene ninguna, se muestran las `sugerida` con la leyenda «Voz sugerida, sin revisar». La columna `voces` de `biblioteca_referencias` ya no se usa.

- `biblioteca/voz/[id]`: la voz con su nota de alcance, voz superior, sinónimos y relacionadas, y sus fuentes en cuatro pestañas: Normativa (por jerarquía), Precedentes (resoluciones plenarias y dictámenes) y Fallos (lo más reciente arriba), y Doctrina (por obra).
- `biblioteca/revisar` (solo rol editor, `"rol": "editor"` en app_metadata): cola de sugeridas en tandas de 20 para validar, descartar o cambiar la voz. La base solo deja hacerlo a un editor y exige que quede firmado con su usuario y la hora.
- Pruebas: `npm run test:voces` (búsqueda y armado de voces) y `supabase/tests/70-voces.sql` (permisos). Capturas en `docs/capturas/voces/`.


Fallos sin efecto: cuando otro tribunal anula una sentencia, se completa `fallos_prueba.sin_efecto` con una oración («Anulado por … el … (expte. …).») y `sin_efecto_por` con el id del fallo que la anuló, si está en la Biblioteca. El fallo se sigue leyendo, con el aviso arriba, pero no entra en los análisis, la charla por tema ni los bloques de escritos. No se marca el que fue revocado solo en parte. Migración `20270403000000_fallos_sin_efecto.sql`, prueba `supabase/tests/99zzq-fallos-sin-efecto.sql`. **Orden: la migración, después `analizar-consulta`, `dialogar` y `lectura-critica`, y al final la app.**
