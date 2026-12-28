// Los datos que ya están contados en los hechos, para no volver a pedirlos. Sin
// IA: se buscan formas habituales de decirlos («nacida el…», «trabaja en…»). Lo
// que no se reconoce con claridad queda vacío, y lo que sale de acá se muestra
// señalado para que el abogado lo revise.
import { hoyISO, leerFecha } from '../fechas';
import { edadEn, escribirMonto, leerMonto, type CampoEscrito, type Valores } from './bloques';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = `(?:${MESES.join('|')}|setiembre)`;
const FECHA = `(?:(?:\\d{1,2}|1ro|1°|1º|primero) de ${MES} (?:de|del) \\d{4}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{4})`;
const NUMERO = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d{1,2})?';
const MONTO = `(?:\\$ ?${NUMERO}(?: mil(?:lones|lón)?\\b)?|${NUMERO}(?: mil(?:lones|lón)?)?(?: de)? pesos)`;

const MAYUS = 'A-ZÁÉÍÓÚÑÜ';
const MINUS = 'a-záéíóúñü';
// Palabras con mayúscula que no empiezan un nombre.
const NO_NOMBRE = '(?!(?:El|La|Los|Las|Un|Una|Se|Su|Sus|Desde|Hoy|No|Nunca|DNI|CUIT|CUIL|Con|En|Al|Ella|Ellos|También|Además|Quiere|Tiene|Tienen|Vive|Viven)(?![A-Za-záéíóúñ]))';
const PALABRA = `${NO_NOMBRE}[${MAYUS}][${MAYUS}${MINUS}'’-]*`;
const NOMBRE = `${PALABRA}(?: (?:(?:de|del|de la|de los) )?${PALABRA})*`;
const LUGAR = `${PALABRA}(?: (?:(?:de|del|de la|de los) )?${PALABRA})*`;

const CANTIDAD: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4 };
const NUMERALES = ['Uno', 'Dos', 'Tres', 'Cuatro'];

/** «14 de agosto de 2017» → «14/08/2017»; vacío si no es una fecha posible. */
function aFecha(t: string): string {
  const m = t.toLowerCase().replace('setiembre', 'septiembre').match(/^(\S+) de (\S+) del? (\d{4})$/);
  const dia = m && (/^(1ro|1°|1º|primero)$/.test(m[1]) ? '1' : m[1]);
  const f = m ? `${dia!.padStart(2, '0')}/${String(MESES.indexOf(m[2]) + 1).padStart(2, '0')}/${m[3]}` : t.split(/[/-]/).map((x) => x.padStart(2, '0')).join('/');
  return leerFecha(f) ? f : '';
}

/** «$ 2.000.000», «200 mil pesos» o «$ 2 millones», siempre en cifras. */
function aMonto(t: string): string {
  const veces = /mill[oó]n/.test(t) ? 1_000_000 : / mil\b/.test(t) ? 1000 : 1;
  const n = leerMonto(t.match(new RegExp(NUMERO))![0]);
  return n === null ? '' : escribirMonto(n * veces);
}

const recortar = (t: string) => t.trim().replace(/[\s,;.]+$/, '');

type Quien = 'cliente' | 'otro' | 'hijos' | 'los dos' | 'ajeno' | null;
type Hijo = { nombre: string; dni: string; nacimiento: string; edad: number | null; sexo: 'f' | 'm' | null };

const DE_ELLA = 'la clienta|la consultante|la actora|la madre|la mamá|la progenitora|la demandada|la esposa|la ex esposa|su esposa|su ex esposa|ella';
const DE_EL = 'el cliente|el consultante|el actor|el padre|el papá|el progenitor|el demandado|el marido|el ex marido|el esposo|el ex esposo|su marido|su ex marido|su esposo|su ex esposo|él';
const DEL_OTRO = 'el otro progenitor|la otra parte|la otra progenitora';

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `\b` no sirve junto a las letras con acento. */
const suelta = (t: string) => `(?<![${MAYUS}${MINUS}])(?:${t})(?![${MAYUS}${MINUS}])`;

/** En minúscula la primera letra de cada opción o en mayúscula, según empiece o no la oración. */
const alInicio = (t: string) => t.split('|').flatMap((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)]).join('|');

type Conocidos = { cliente?: string; otra_parte?: string };

export function leerHechos(texto: string, conocidos: Conocidos = {}, hoy = hoyISO()) {
  const v: Valores = {};
  /** Vale lo primero que se cuenta. */
  const poner = (clave: string, valor: string | undefined | null) => {
    if (valor && !v[clave]) v[clave] = valor;
  };

  // El punto de una abreviatura no termina la oración.
  const oraciones = texto
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\b(Avda|Av|Dra|Dr|Sra|Sr|Gral|Gdor|Gob|Cnel|Tte|Cap|Pte|Pje|Dpto|Depto|Dto|Bvd|Bv|art|inc|N[°º]?|B[°º])\. /gi, '$1.~')
    .replace(/\n+/g, '\n¶')
    .split(/\n+|(?<=[.;])\s+/)
    .map((o) => o.replace(/~/g, ' ').trim())
    .filter(Boolean);

  // --- Quién es quién -------------------------------------------------------------
  const dice = (t: string) => new RegExp(suelta(alInicio(t))).test(texto);
  const pide = (t: string) => new RegExp(`${suelta(alInicio(t))} (?:consulta|quiere|pide|reclama|necesita)`).test(texto);
  const esClienta = (dice('la clienta|la consultante|la actora') || pide('la madre'));
  const esCliente = !esClienta && (dice('el cliente|el consultante|el actor') || pide('el padre'));
  const varon = dice('el padre|el papá|el progenitor|el demandado|el marido|el ex marido|el esposo|el ex esposo|su marido|su ex marido|su esposo|su ex esposo');
  const mujer = dice('la madre|la mamá|la progenitora|la demandada|la esposa|la ex esposa|su esposa|su ex esposa');
  // Si el texto no lo deja claro (dos madres, o dos padres), no se supone nada.
  const otro: 'm' | 'f' | null = esClienta ? (varon ? 'm' : null) : esCliente ? (mujer ? 'f' : null) : varon && !mujer ? 'm' : mujer && !varon ? 'f' : null;
  if (otro) poner('otra_como', otro === 'm' ? 'el demandado' : 'la demandada');

  const nombreOtra = (() => {
    if (conocidos.otra_parte?.trim()) return conocidos.otra_parte.trim();
    const pareja = texto.match(new RegExp(`(?:casó|casé|casad[oa]|matrimonio|[Cc]onvivió|[Cc]onviví|pareja|unión convivencial|divorciarse|separó|separé|hij[oa]s?|hij[oa]s? en común) (?:con|de) (${NOMBRE})`))?.[1];
    const rol = otro && texto.match(new RegExp(`${suelta(alInicio(otro === 'm' ? 'el padre|el progenitor|el demandado|su marido|su esposo' : 'la madre|la progenitora|la demandada|su esposa'))}(?:,| es)? (${NOMBRE})`))?.[1];
    return pareja || rol || '';
  })();
  const esDelCliente = (n: string) => !!conocidos.cliente && conocidos.cliente.toLowerCase().includes(n.toLowerCase());
  if (nombreOtra && !esDelCliente(nombreOtra)) poner('otra_parte', nombreOtra);

  const refOtro = [otro === 'm' ? DE_EL : otro === 'f' ? DE_ELLA : '', DEL_OTRO, nombreOtra && escapar(nombreOtra)].filter(Boolean).join('|');
  const refCliente = [otro === 'm' ? DE_ELLA : otro === 'f' ? DE_EL : 'la clienta|el cliente|el consultante|la consultante', conocidos.cliente?.trim() && escapar(conocidos.cliente.trim())].filter(Boolean).join('|');
  const LOS_HIJOS = 'la niña|el niño|la hija|el hijo|los niños|las niñas|los hijos|las hijas|su hija|su hijo|sus hijos|sus hijas|mi hija|mi hijo|mis hijos|mis hijas|la adolescente|el adolescente|la joven|el joven|los chicos|las chicas|las nenas|los nenes|la nena|el nene';

  let quien: Quien = null;
  const conQuien = oraciones.map((oracion) => {
    // En un párrafo nuevo no se arrastra de quién se venía hablando.
    if (oracion.startsWith('¶')) quien = null;
    const o = oracion.replace(/^¶\s*/, '').replace(/^(?:[-•*]|\d{1,2}[.)])\s+/, '');
    // «Desde ese día la niña vive…»: quién hace la acción puede venir después del cuándo.
    const inicio = o.replace(new RegExp(`^(?:También|Además|Hoy|Actualmente|Ahora),? |^(?:Desde|En|El|A partir de|Hasta)(?: el)? (?:ese día|entonces|esa fecha|ese momento|${FECHA}|${MES} (?:de|del) \\d{4}),? `, 'i'), '');
    const empieza = (t: string) => new RegExp(`^(?:${alInicio(t)})(?![${MAYUS}${MINUS}])`).test(inicio);
    if (empieza(refOtro)) quien = 'otro';
    else if (empieza(refCliente) || /^(?:Yo|Me|Mi trabajo|Trabajo|Gano|Cobro|Vivo) /.test(inicio)) quien = 'cliente';
    else if (empieza(LOS_HIJOS)) quien = 'hijos';
    else if (/^(?:Se (?:casaron|separaron|divorciaron)|Tienen|Tuvieron|Convivieron|Conviven|Nos |Ambos|Los dos)/.test(inicio)) quien = 'los dos';
    // Un tercero (el dueño de la casa, la abuela): lo suyo no es de ninguna de las partes.
    else if (/^(?:El|La|Los|Las|Su|Un|Una) (?!ve |visita |retira |gasto|alquiler|cuota)/.test(inicio)) quien = 'ajeno';
    return { o, quien };
  });

  // --- Los hijos ------------------------------------------------------------------
  const hijos: Hijo[] = [];
  let declarados = 0;
  const ajeno = /otra pareja|pareja anterior|otro matrimonio|matrimonio anterior|unión anterior/i;
  const esAdulto = (n: string) => esDelCliente(n) || (!!nombreOtra && nombreOtra.includes(n));
  const agregar = (nombre: string, sexo: Hijo['sexo']) => {
    const ya = hijos.find((h) => h.nombre === nombre || h.nombre.startsWith(`${nombre} `) || nombre.startsWith(`${h.nombre} `));
    if (ya) {
      if (nombre.length > ya.nombre.length) ya.nombre = nombre;
      ya.sexo ??= sexo;
    } else if (!esAdulto(nombre)) hijos.push({ nombre, dni: '', nacimiento: '', edad: null, sexo });
  };
  for (const { o } of conQuien) {
    if (ajeno.test(o)) continue;
    const cuantos = o.match(/(?:^|\s)(?:Tienen|tienen|Tuvieron|tuvieron|Tiene|tiene|Tenemos|tenemos|sus|mis|de|por) (una?|dos|tres|cuatro|\d) (?:hij[oa]s?|niñ[oa]s?)/);
    if (cuantos) declarados ||= CANTIDAD[cuantos[1]] ?? Number(cuantos[1]);
    const clave = new RegExp(`(?<![${MINUS}])(hij[oa]s?|niñ[oa]s?)((?:,? (?:menor(?:es)?(?: de edad)?|en común|de ambos|matrimonial(?:es)?|llamad[oa]s?|que se llaman?|con ${NOMBRE}(?=:)))*)[,:]? (${NOMBRE}(?:(?:, | y | e )${NOMBRE})*)`, 'g');
    for (const m of o.matchAll(clave)) {
      const uno = !m[1].endsWith('s');
      const ella = /a/.test(m[1].slice(-2));
      m[3].split(/, | y | e /).forEach((n) => agregar(n, ella ? 'f' : uno ? 'm' : null));
      // «Ana, de 9 años, y Juan, de 5»: los demás, por lo que se dice de cada uno.
      if (!uno) for (const x of o.slice(m.index + m[0].length).matchAll(new RegExp(`(?:, | y | e |; )(${NOMBRE}),? (?:nacid|nació|que nació|DNI|de \\d{1,2} años|\\(|que tiene \\d)`, 'g'))) agregar(x[1], null);
    }
  }
  if (hijos.length === 0) {
    const solo = texto.match(new RegExp(`(${NOMBRE}),? (?:nacid([oa])|nació|que nació) `));
    if (solo && !esAdulto(solo[1])) agregar(solo[1], solo[2] === 'a' ? 'f' : solo[2] === 'o' ? 'm' : null);
  }
  // «Su hija», sin que se hable de más hijos.
  if (!declarados && /(?<![a-z])(?:su|mi|la|el) (?:hij[oa]|niñ[oa])(?![a-z])/i.test(texto) && !/(?<![a-z])(?:hij[oa]s|niñ[oa]s|chic[oa]s|nen[ea]s)(?![a-z])/i.test(texto)) declarados = 1;
  const unico = Math.max(declarados, hijos.length) === 1;
  const nacio = `(?:nacid([oa])|nació)(?: en ${LUGAR}(?:, ${LUGAR})*,?)?(?: el| en fecha)?(?: día)? (${FECHA})`;
  for (const h of hijos) {
    // Lo que se dice de este hijo: desde su nombre hasta que se nombra a otro o termina la oración.
    const pila = escapar(h.nombre.split(' ')[0]);
    const otros = hijos.filter((x) => x !== h).map((x) => suelta(escapar(x.nombre.split(' ')[0])));
    for (const { o } of conQuien) {
      const desde = o.search(new RegExp(suelta(pila)));
      if (desde < 0) continue;
      const resto = o.slice(desde);
      const corte = otros.length ? resto.search(new RegExp(otros.join('|'))) : -1;
      const suyo = corte > 0 ? resto.slice(0, corte) : resto;
      const n = suyo.match(new RegExp(nacio, 'i'));
      if (n) {
        h.nacimiento ||= aFecha(n[2]);
        if (n[1]) h.sexo ??= n[1] === 'a' ? 'f' : 'm';
      }
      h.dni ||= suyo.match(/DNI(?: N[°º.]*)? ?(\d{1,2}\.?\d{3}\.?\d{3})\b/)?.[1] ?? '';
      const anios = suyo.match(/\b(\d{1,2}) años/);
      if (anios) h.edad ??= Number(anios[1]);
    }
  }
  // Con un solo hijo, «la niña nació el…» también es de él.
  const suelto: Hijo = hijos[0] ?? { nombre: '', dni: '', nacimiento: '', edad: null, sexo: null };
  if (unico) {
    const n = texto.match(new RegExp(`${suelta(alInicio(LOS_HIJOS))}[^.\\n]{0,40}?${nacio}`));
    if (n) suelto.nacimiento ||= aFecha(n[2]);
    if (/(?<![a-zñ])(?:hija|niña)(?![a-z])/i.test(texto) && !/(?<![a-zñ])(?:hijo|niño)(?![a-z])/i.test(texto)) suelto.sexo ??= 'f';
    if (/(?<![a-zñ])(?:hijo|niño)(?![a-z])/i.test(texto) && !/(?<![a-zñ])(?:hija|niña)(?![a-z])/i.test(texto)) suelto.sexo ??= 'm';
  }
  const losHijos = hijos.length ? hijos : unico ? [suelto] : [];
  for (const h of losHijos) {
    const iso = leerFecha(h.nacimiento);
    if (iso) h.edad = edadEn(iso, hoy);
  }

  // --- Matrimonio, convivencia y separación ------------------------------------------
  const DESDE = `(?:el (${FECHA})|(${MES} (?:de|del) \\d{4}))`;
  const desde = (m: RegExpMatchArray | null, i = 1) => (m ? (m[i] ? `el ${m[i]}` : m[i + 1]) : '');
  for (const { o } of conQuien) {
    if (/(?:casó|casaron|casé|casamos|contraj\S+ matrimonio)/.test(o) && !/(?:\bno|nunca) (?:se|nos|contraj)/i.test(o)) {
      const verbo = o.search(/casó|casaron|casé|casamos|matrimonio/);
      const resto = o.slice(verbo);
      poner('convivencia', 'Estuvieron casados');
      const f = resto.match(new RegExp(FECHA, 'i')) ?? o.match(new RegExp(FECHA, 'i'));
      if (f) poner('matrimonio_fecha', aFecha(f[0]));
      poner('matrimonio_lugar', resto.match(new RegExp(` en (${LUGAR}(?:, ${LUGAR})*)`))?.[1]);
    }
    if (/(?:nunca|no) (?:convivieron|convivimos)/i.test(o)) poner('convivencia', 'No convivieron');
    if (/convivieron|convivimos|convivió|conviví|conviviente|unión convivencial/i.test(o) && /(?:sin|no|nunca)(?: se)? (?:casarse|casaron|casarnos)/i.test(o)) poner('convivencia', 'Convivieron sin casarse');
    const separados = o.match(/(?:se|nos) separ(?:aron|amos|ó|é)|(?:están|estamos) separad|se fue de (?:la|su) (?:casa|vivienda|hogar)|se (?:fue|retiró) del hogar|dejaron de convivir|no conviven/i);
    if (separados) {
      const m = o.slice(separados.index).match(new RegExp(DESDE, 'i')) ?? o.match(new RegExp(`^(?:Desde |En )?${DESDE}`, 'i'));
      if (m?.[1]) poner('separacion_fecha', aFecha(m[1]));
      poner('separados_desde', desde(m));
    }
    poner('ultimo_domicilio', o.match(new RegExp(`último domicilio (?:conyugal|común|juntos)[^.]*? en (?:[^.]*, )?(${LUGAR})`, 'i'))?.[1]);
  }
  if (/(?:no tienen|no tuvieron|no tenemos|sin) hijos/i.test(texto)) poner('hijos_menores', 'No tienen');
  else if (losHijos.some((h) => h.edad !== null && h.edad < 18)) poner('hijos_menores', 'Tienen');

  // --- Dónde vive cada uno ------------------------------------------------------------
  const direccion = (t: string) => recortar(t.split(/;|, (?:que|donde|con|y|desde|pero|junto|a|cerca|en una?)\b| (?:desde|donde|junto|con|y (?!\d)|pero|hace)\s/)[0]);
  const ciudadDe = (d: string) => {
    const ultima = d.split(',').at(-1)!.trim();
    const antes = d.split(',').at(-2)?.trim();
    const c = /^Tierra del Fuego$|^Argentina$/i.test(ultima) && antes ? antes : ultima;
    return !/\d/.test(c) && new RegExp(`^${LUGAR}$`).test(c) ? c : '';
  };
  let escuela = '';
  const rutina: string[] = [];
  for (const { o, quien: q } of conQuien) {
    const m = o.match(new RegExp(`(?:vive[n]?|reside[n]?|vivo|vivimos)(?: sol[oa]| actualmente| hoy| principalmente)?(?: con (${refCliente}|${refOtro}|conmigo))? en ([^\\n]+)`));
    const d = m ? direccion(m[2]) : '';
    const con = m?.[1] && (new RegExp(`^(?:${refOtro})$`).test(m[1]) ? 'otro' : 'cliente');
    const de = con || q;
    // Sin número no es un domicilio: alcanza para la ciudad.
    if (d && /\d/.test(d)) {
      if (de === 'cliente') poner('domicilio_real', d);
      if (de === 'otro') poner('domicilio_otra', d);
    }
    const conviven = o.match(new RegExp(`vive[n]?(?: \\S+)? con (${refCliente}|${refOtro}|conmigo)(?![${MAYUS}${MINUS}])`))?.[1];
    if (conviven && (q === 'hijos' || new RegExp(suelta(alInicio(LOS_HIJOS))).test(o))) {
      const conOtro = new RegExp(`^(?:${refOtro})$`).test(conviven);
      poner('vive_con', conOtro ? 'El otro progenitor' : 'Quien demanda');
      if (d && /\d/.test(d)) poner('vive_domicilio', d);
      if (d) poner('ciudad', ciudadDe(d));
    } else if (q === 'hijos' && d) poner('ciudad', ciudadDe(d));
    escuela ||= o.match(new RegExp(`(?:escuela|colegio|jardín)[^.]*? en (${LUGAR})`))?.[1] ?? '';

    const contacto = o.match(/(?<![a-z])(?:La|Lo|Las|Los|la|lo|las|los) (?:ve|visita|retira) ((?:algunos|algunas|los|las|un|una|cada|todos|todas|dos|tres|de) [^.;]+)/);
    if (contacto && !/ no (?:la|lo|las|los) /i.test(` ${o}`)) {
      poner('ve_al_otro', 'Tienen contacto');
      poner('ve_dias', recortar(contacto[1]));
    }
    if (/(?:no hay|no existe|nunca hubo|sin)[^.]*(?:prohibición|restricción)(?: vigente)? de (?:contacto|acercamiento)/i.test(o)) poner('prohibicion', 'No');
    else if (/(?:hay|rige|dictó|dictaron|tiene)[^.]*(?:prohibición|restricción) de (?:contacto|acercamiento)/i.test(o) && !/vencid|venció|cesó|no rige/i.test(o)) poner('prohibicion', 'Sí');
    // «La madre lo lleva a la escuela» pasa al escrito como «Su madre lo lleva a la escuela».
    if ((q === 'cliente' || q === 'otro') && /(?<![a-z])(?:lo|la|los|las) (?:lleva|busca|acompaña|retira)(?![a-z])/.test(o)) {
      const elCliente = esClienta ? 'Su madre' : esCliente ? 'Su padre' : '';
      const frase = recortar(o).replace(/^(?:El cliente|La clienta)(?= )/, (x) => elCliente || x).replace(/^El padre(?= )/, 'Su padre').replace(/^La madre(?= )/, 'Su madre');
      if (/^Su /.test(frase)) rutina.push(frase);
    }
    const sin = o.match(new RegExp(`(?:no (?:la|lo|las|los) ve|no (?:tiene|tienen) contacto)[^.]*? desde ${DESDE}`, 'i')) ?? o.match(new RegExp(`desde ${DESDE}[^.]*?(?:no (?:la|lo|las|los) ve|no (?:tiene|tienen) contacto)`, 'i'));
    if (sin) {
      poner('ve_al_otro', 'No tienen contacto');
      poner('sin_contacto', desde(sin));
    }
  }
  poner('rutina', rutina.join('. '));
  if (!v.ciudad) poner('ciudad', (v.vive_con === 'Quien demanda' && v.domicilio_real && ciudadDe(v.domicilio_real)) || (v.vive_con === 'El otro progenitor' && v.domicilio_otra && ciudadDe(v.domicilio_otra)) || escuela);

  // --- Lo que aporta, lo que gana y lo que se gasta ---------------------------------------
  const gastos: Record<string, number> = {};
  const RUBRO: [string, RegExp][] = [
    ['gasto_comida', /^(?:la )?(?:comida|supermercado|alimentación)/],
    ['gasto_vivienda', /^(?:el |la |los )?(?:alquiler|vivienda|servicios|luz|gas|expensas|electricidad)/],
    ['gasto_educacion', /^(?:el |la |los )?(?:escuela|colegio|educación|transporte|útiles|cuota escolar|jardín)/],
    ['gasto_ropa', /^(?:la )?(?:ropa|calzado|vestimenta|indumentaria)/],
    ['gasto_salud', /^(?:la |los )?(?:salud|farmacia|medicamentos|remedios|médicos|obra social|prepaga)/],
    ['gasto_esparcimiento', /^(?:el |la |los )?(?:esparcimiento|deportes?|club|recreación|actividades)/],
    ['gasto_asistencia', /^(?:la |una )?(?:niñera|cuidadora|empleada)/],
  ];
  for (const { o, quien: q } of conQuien) {
    const cuando = desde(o.match(new RegExp(`desde ${DESDE}`, 'i')));
    if (q === 'otro' || q === null) {
      const parte = o.match(new RegExp(`(?:aporta|paga|pasa|deposita|transfiere)(?: solo| solamente| unos| alrededor de| apenas)* (${MONTO})`));
      if (parte && !/alquiler|(?:se|que) (?:fije|pague)/i.test(o)) {
        poner('aporta', 'Aporta una parte');
        if (v.aporta === 'Aporta una parte') {
          poner('aporte_monto', aMonto(parte[1]));
          poner('aporte_desde', cuando);
        }
      } else if (/\bno (?:le |les )?(?:aporta|pasa|paga|da|contribuye|colabora)(?: con)?(?: nada| dinero| alimentos| (?:la |ninguna )?cuota)|\bno aporta(?=[\s.,;]|$)|dejó de (?:aportar|pagar|pasar)/i.test(o) && !/una parte|solo|algo/i.test(o)) {
        poner('aporta', 'No aporta nada');
        if (v.aporta === 'No aporta nada') poner('aporte_desde', cuando);
      }
    }
    if (q === 'otro') {
      const gana = o.match(new RegExp(`(?:gana|percibe|cobra|ingresos|sueldo)[^.$\\d]*(${MONTO})`));
      if (gana) poner('ingresos', aMonto(gana[1]));
      const trabaja = o.match(/(?<!no )trabaja en ([^;]+)/i);
      if (trabaja) poner('trabajo', recortar(trabaja[1].split(/,? y (?:gana|percibe|cobra|tiene|su)\b|, (?:gana|percibe|cobra|donde)\b/)[0]));
      const bienes = o.match(/(?<!no )tiene ((?:un|una|dos|tres|varios|varias|el|la)\s[^;]*?(?:auto|camioneta|moto|vehículo|vivienda|casa|departamento|local|terreno|lote|inmueble|propiedad|campo|lancha)[^;]*)/);
      if (bienes) poner('bienes', recortar(bienes[1]));
    }
    if (q !== 'otro' && q !== 'ajeno' && /gast|paga|cuesta/i.test(o) && !/cuota (?:de|mensual|alimentaria)/i.test(o)) {
      for (const m of o.matchAll(new RegExp(`(${MONTO})(?: por mes| mensuales| al mes)?(?: en| de| para| por) ([${MINUS} ]+)`, 'g'))) {
        const rubro = RUBRO.find(([, r]) => r.test(m[2]))?.[0];
        if (rubro) gastos[rubro] = (gastos[rubro] ?? 0) + leerMonto(aMonto(m[1]))!;
      }
      const alquiler = o.match(new RegExp(`alquiler (?:de|por|cuesta|es de)(?: unos| alrededor de)? (${MONTO})`));
      if (alquiler) gastos.gasto_vivienda ??= leerMonto(aMonto(alquiler[1]))!;
    }
    if (q !== 'otro' && q !== 'ajeno') {
      const tareas = o.match(/se (?:ocupa|encarga)(?: sol[oa]| principalmente| todos los días| siempre)? de ([^;]+)/i);
      if (tareas) poner('tareas', recortar(tareas[1]));
      const debe = o.match(/(?:debe[n]?|adeuda[n]?) (un|dos|tres|cuatro|cinco|seis|\d+) (mes(?:es)?)/);
      if (debe && /alquil/i.test(o)) poner('urgencia', `se ${debe[1] === 'un' ? 'debe' : 'deben'} ${debe[1]} ${debe[2]} de alquiler`);
      const tiene = o.match(/^(?:Tiene|Tengo|Cuenta con|Acompaña|Trae|Conserva|Guarda|La clienta tiene|El cliente tiene) (.+)/);
      if (tiene && /partida|constancia|recibo|factura|contrato|comprobante|ticket|mensajes/i.test(tiene[1])) {
        const documentos = recortar(tiene[1]).split(/, (?:y )?| y (?=el |la |los |las )/).map((d) => d.trim());
        const juntos = (r: RegExp, no = /(?!)/) => documentos.filter((d) => r.test(d) && !no.test(d)).join(', ').replace(/, ([^,]+)$/, ' y $1');
        poner('prueba_gastos', juntos(/recibo|factura|ticket|comprobante|contrato de (?:alquiler|locación)/i, /sueldo|transferencia|haberes/i));
        const delCuidado = juntos(/(?:constancia|informe|nota|cuaderno)[^,]*(?:escuela|colegio|jardín|pediatra)/i);
        poner('prueba_cuidado', delCuidado);
        poner('prueba_actual', delCuidado);
      }
    }
  }
  for (const [rubro, n] of Object.entries(gastos)) poner(rubro, escribirMonto(n));

  // --- Lo que se pide, la mediación y la intimación -------------------------------------------
  const fijadas = conQuien.filter(({ o }) => /cuota/i.test(o) && /fij(?:ó|ada)|homolog|sentencia|acordaron/i.test(o) && !/nunca|(?<![a-z])no (?:hay|hubo|se|tiene)|sin cuota/i.test(o));
  for (const { o } of fijadas) {
    const m = o.match(new RegExp(`cuota[^.$\\d]*(${MONTO}|\\d{1,2} ?%[^.,;]*)`));
    if (!m) continue;
    poner('cuota_actual', m[1].includes('%') ? recortar(m[1]) : aMonto(m[1]));
    const f = o.match(new RegExp(FECHA, 'i'));
    if (f) poner('vig_fecha', aFecha(f[0]));
    poner('vig_origen', /homolog/i.test(o) ? 'convenio homologado' : /sentencia/i.test(o) ? 'sentencia' : '');
  }
  for (const { o } of conQuien) {
    if (/reclam|pedir|pide|solicit|quiere|que se fije|aument|elev/i.test(o) && !fijadas.some((f) => f.o === o)) {
      const definitiva = o.match(new RegExp(`cuota(?: mensual| alimentaria| de alimentos| por alimentos)*(?: de| a)(?: unos)? (${MONTO}|\\d{1,2} ?% de [^.,;]+)`));
      if (definitiva) poner('cuota', definitiva[1].includes('%') ? recortar(definitiva[1]) : aMonto(definitiva[1]));
      const provisoria = o.match(new RegExp(`(?:cuota provisoria|alimentos provisorios)(?: mensual)?(?: de)(?: unos)? (${MONTO})`));
      if (provisoria) poner('cuota_provisoria', aMonto(provisoria[1]));
      poner('actualizacion', recortar(o.match(/se actualice ((?:cada|por|una vez|todos|de manera|según|con) [^.,;]+)/)?.[1] ?? ''));
    }
    if (/pedir|pide|solicit|quiere|propone/i.test(o)) {
      const regimen = o.match(/régimen de comunicación (provisorio )?(?:con|de|para) ((?:los|las|un|una|dos|tres|cada|todos|fines)\s[^.;]+)/i);
      if (regimen) poner(regimen[1] ? 'pro_que' : 'reg_dias', regimen[1] ? `un régimen de comunicación ${recortar(regimen[2])}` : recortar(regimen[2]));
      if (/vacaciones/i.test(o)) poner('reg_fechas', o.match(/(por mitades(?:[, ]+(?:y )?de manera alternada)?|de manera alternada|un año cada uno)/i)?.[1]);
      poner('reg_medio', recortar(o.match(/por (videollamadas?[^.;]*|teléfono[^.;]*)/i)?.[1] ?? ''));
    }
    if (/mediación/i.test(o)) {
      const inicio = o.match(new RegExp(`(?:present|inici|ped|solicit)[^.]*?(${FECHA})`, 'i')) ?? (/present|inici|solicit/i.test(o) ? o.match(new RegExp(`^(?:El |Con fecha )(${FECHA})`, 'i')) : null);
      if (/present|inici|solicit/i.test(o) && inicio) {
        // «El 5 de octubre presentó… y terminó el 2 de noviembre»: vale la que va con la presentación.
        const antes = o.match(new RegExp(`^(?:El |Con fecha )(${FECHA})`, 'i'));
        poner('mediacion_fecha', aFecha((antes ?? inicio)[1]));
      }
      const fin = o.match(/(?:terminó|finalizó|cerró|concluyó|fracasó)[^.]*/i);
      if (fin && /sin acuerdo|fracasó|no hubo acuerdo/i.test(o)) {
        const f = fin[0].match(new RegExp(FECHA, 'i'));
        poner('mediacion_fin', `sin acuerdo${f ? ` el ${aFecha(f[0])}` : ''}`);
      }
    }
    if (/carta documento|telegrama|intimad/i.test(o) && /recib|fue intimad|notificad/i.test(o) && !/(?<![a-z])(?:no|nunca)(?![a-z])/i.test(o)) {
      const f = o.match(new RegExp(FECHA, 'i'));
      if (f) poner('intimacion_fecha', aFecha(f[0]));
    }
    if (new RegExp(`${suelta(alInicio(refOtro))} (?:se negó|no (?:lo |la )?(?:autoriza|quiere autorizar))`).test(o)) poner('consentimiento', 'Se negó');
    // --- El viaje ---
    if (/viaj/i.test(o)) {
      poner('destino', o.match(new RegExp(`viaj\\S*(?: con [^.,;]*?)? a (${LUGAR}(?:, ${LUGAR})?)`))?.[1]);
      const corta = o.match(new RegExp(`(?:del|desde el) (\\d{1,2})(?: de (${MES}))?(?: (?:de|del) (\\d{4}))? (?:al|hasta el) (\\d{1,2}) de (${MES}) (?:de|del) (\\d{4})`, 'i'));
      const larga = o.match(new RegExp(`(?:del|desde el) (${FECHA}) (?:al|hasta el) (${FECHA})`, 'i'));
      if (larga) {
        poner('salida', aFecha(larga[1]));
        poner('regreso', aFecha(larga[2]));
      } else if (corta) {
        const [, d1, m1, a1, d2, m2, a2] = corta;
        // «Del 28 de diciembre al 10 de enero de 2027»: sin el año de salida, no se supone.
        if (a1 || !m1 || MESES.indexOf(m1.toLowerCase()) <= MESES.indexOf(m2.toLowerCase())) poner('salida', aFecha(`${d1} de ${m1 ?? m2} de ${a1 ?? a2}`));
        poner('regreso', aFecha(`${d2} de ${m2} de ${a2}`));
      }
    }
  }
  if (nombreOtra) poner('documento_otra', texto.match(new RegExp(`${escapar(nombreOtra)}[ ,(]+DNI(?: N[°º.]*)? ?(\\d{1,2}\\.?\\d{3}\\.?\\d{3})\\b`))?.[1]);

  return { valores: v, hijos: losHijos, cuantos: Math.max(declarados, hijos.length) };
}

/** Cómo nombrar a un hijo, con las opciones que da cada escrito. */
function como(h: Hijo, opciones: string[]): string {
  if (!h.sexo) return '';
  const [art, hijo, edad] = h.sexo === 'f' ? ['la', 'hija', 'niña'] : ['el', 'hijo', 'niño'];
  if (opciones.includes(`${art} ${hijo}`)) return `${art} ${hijo}`;
  if (h.edad === null) return '';
  return `${art} ${h.edad < 13 ? edad : h.edad < 18 ? 'adolescente' : 'joven'}`;
}

// La misma clave no siempre pide lo mismo: en estos escritos no sale de los hechos.
const DE_LA_DEMANDA_DE_ALIMENTOS = ['trabajo', 'bienes', 'tareas', 'urgencia', 'prueba_gastos', 'prueba_cuidado'];
const NO_VA: Record<string, string[]> = {
  'alim-aumento-bloques': ['mediacion_fecha', 'mediacion_fin'],
  'divorcio-demanda-bloques': ['ingresos'],
  'divorcio-conjunto-bloques': ['ciudad'],
};

/** Los datos de los hechos que pide un escrito, por clave. */
export function datosDeLosHechos(
  textos: (string | null | undefined)[],
  escrito: { modelo: string; campos: CampoEscrito[] },
  conocidos: Conocidos = {},
  hoy = hoyISO(),
): Valores {
  const texto = [...new Set(textos.map((t) => t?.trim()).filter(Boolean))].join('\n');
  if (!texto) return {};
  const { valores, hijos, cuantos } = leerHechos(texto, conocidos, hoy);
  const v: Valores = { ...valores };
  const opciones = (clave: string) => escrito.campos.find((c) => c.clave === clave)?.opciones ?? [];
  const admiteVarios = opciones('cuantos').length > 0;

  if (cuantos >= 1 && cuantos <= 4) v.cuantos = NUMERALES[cuantos - 1];
  if (admiteVarios || cuantos === 1) {
    hijos.slice(0, 4).forEach((h, i) => {
      const clave = (c: string) => (i === 0 ? c : `${c}_${i + 1}`);
      v[clave('hijo')] = h.nombre;
      v[clave('hijo_dni')] = h.dni;
      v[clave('nacimiento')] = h.nacimiento;
      v[clave('hijo_como')] = como(h, opciones(clave('hijo_como')));
    });
  }
  // Los escritos que los piden juntos: solo si están todos. El DNI que falte queda señalado.
  if (hijos.length === cuantos && hijos.every((h) => h.nombre)) {
    const uno = (h: Hijo) => `${h.nombre}, DNI ${h.dni || '[completar: DNI]'}${h.edad ? `, de ${h.edad} ${h.edad === 1 ? 'año' : 'años'}` : ''}`;
    v.hijos = hijos.map(uno).join('; ');
    if (hijos.every((h) => h.edad !== null)) v.edad_ahora = hijos.map((h) => h.edad).join(', ').replace(/, (\d+)$/, ' y $1');
  }
  if (hijos.length === cuantos && hijos.length > 0 && hijos.every((h) => h.sexo)) {
    const ellas = hijos.every((h) => h.sexo === 'f');
    v.hijos_como = cuantos === 1 ? (ellas ? 'la hija' : 'el hijo') : ellas ? 'las hijas' : 'los hijos';
  }

  const fuera = new Set([...(NO_VA[escrito.modelo] ?? []), ...(escrito.modelo === 'alim-demanda-bloques' ? [] : DE_LA_DEMANDA_DE_ALIMENTOS)]);
  return Object.fromEntries(
    escrito.campos.filter((c) => v[c.clave] && !fuera.has(c.clave) && (!c.opciones || c.opciones.includes(v[c.clave]))).map((c) => [c.clave, v[c.clave]]),
  );
}

/** Los que todavía están vacíos, o como vienen al empezar: lo que ya se completó no se pisa. */
export function faltantesDeLosHechos(deHechos: Valores, v: Valores, inicial: Valores = {}): Valores {
  return Object.fromEntries(Object.entries(deHechos).filter(([c, valor]) => valor !== v[c] && (!v[c]?.trim() || (c === 'cuantos' && v[c] === inicial[c] && !v.hijo_2))));
}

/** Suma esos datos y anota cuáles salieron de los hechos. */
export const conDatosDeLosHechos = (v: Valores, nuevos: Valores): Valores => {
  const claves = Object.keys(nuevos);
  return claves.length ? { ...v, ...nuevos, de_hechos: [...clavesDeLosHechos(v), ...claves].join(',') } : v;
};
export const clavesDeLosHechos = (v: Valores) => (v.de_hechos ?? '').split(',').filter(Boolean);
