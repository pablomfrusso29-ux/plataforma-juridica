// Lo que se imprime desde el navegador, sin la fecha, el título, la dirección
// («about:blank») ni el número de página que el navegador agrega en los márgenes.
//
// Si la hoja no tiene margen, el navegador no tiene dónde escribirlos. El margen
// se arma adentro del documento: dos franjas vacías, arriba y abajo, que se
// repiten en cada página como el encabezado y el pie de una tabla (Chrome solo los
// repite con `break-inside: avoid`).

const MARGEN = '2cm';

/** El margen de `@page`, como lo escribe CSS: de uno a cuatro valores. */
function lados(margen: string): [string, string, string, string] {
  const [a, d = a, b = a, i = d] = margen.trim().split(/\s+/);
  return [a, d, b, i];
}

export function paraImprimir(html: string): string {
  const pagina = /@page\{size:A4;margin:([^;}]+)\}/;
  const [arriba, derecha, abajo, izquierda] = lados(pagina.exec(html)?.[1] ?? MARGEN);
  const estilo = `<style>@page{size:A4;margin:0}body{margin:0!important;padding:0!important;max-width:none!important}
.hoja{display:table;table-layout:fixed;width:100%}.franja-arriba{display:table-header-group;break-inside:avoid}.franja-abajo{display:table-footer-group;break-inside:avoid}
.franja-arriba>div{height:${arriba}}.franja-abajo>div{height:${abajo}}.texto{display:table-row-group}.texto>div{padding:0 ${derecha} 0 ${izquierda}}</style>`;
  return html
    .replace(pagina, '')
    .replace('</head>', () => `${estilo}</head>`)
    .replace(
      /<body>([^]*)<\/body>/,
      (_, cuerpo: string) => `<body><div class="hoja"><div class="franja-arriba"><div></div></div><div class="texto"><div>${cuerpo}</div></div><div class="franja-abajo"><div></div></div></div></body>`,
    );
}
