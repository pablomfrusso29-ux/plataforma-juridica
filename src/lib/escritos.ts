// Escritos precargados: esqueletos propios, escritos desde cero, que el
// tablero completa con los hechos del problema y las citas aceptadas.
// No traen normas ni citas fijas: las citas salen siempre de las fuentes del
// tablero (con su enlace o su registro en la Biblioteca). Lo que falta queda
// marcado entre corchetes para que el abogado lo complete.
//
// Si se agrega o cambia un id, actualizar ESCRITOS_IDS en
// supabase/functions/analizar-consulta/index.ts (un test lo controla).

import type { CaminoJuridico } from './tipos';

export type Escrito = {
  id: string;
  titulo: string;
  /** Camino jurídico para el que se sugiere por defecto. */
  camino: CaminoJuridico | null;
  /**
   * Plantilla con marcadores: {{fecha}}, {{cliente}}, {{contraparte}},
   * {{hechos}}, {{pretension}}, {{fundamentos}}, {{citas}}.
   */
  plantilla: string;
};

export const ESCRITOS: Escrito[] = [
  {
    id: 'carta-documento-intimacion',
    titulo: 'Carta documento de intimación',
    camino: 'intimacion',
    plantilla: `[Lugar], {{fecha}}

Destinatario: {{contraparte}}

Por la presente, y en representación de {{cliente}}, le hago saber lo siguiente:

{{hechos}}

En consecuencia, lo/la intimo para que en el plazo de [plazo] días de recibida la presente {{pretension}}, bajo apercibimiento de iniciar las acciones legales que correspondan.

Fundamento: {{fundamentos}}

Queda usted debidamente notificado/a.`,
  },
  {
    id: 'propuesta-negociacion',
    titulo: 'Nota con propuesta de acuerdo',
    camino: 'negociacion_contractual',
    plantilla: `[Lugar], {{fecha}}

Destinatario: {{contraparte}}

En representación de {{cliente}} me dirijo a usted para proponer una solución acordada sobre la siguiente cuestión:

{{hechos}}

Propuesta: {{pretension}}

Antecedentes que respaldan la propuesta: {{fundamentos}}

Quedo a disposición para conversar los términos.`,
  },
  {
    id: 'pedido-conciliacion',
    titulo: 'Pedido de conciliación o mediación previa',
    camino: 'conciliacion',
    plantilla: `SOLICITA AUDIENCIA DE CONCILIACIÓN

Sr./Sra. [órgano]:

{{cliente}}, con el patrocinio letrado de [abogado/a], con domicilio constituido en [domicilio], se presenta y solicita se convoque a audiencia de conciliación con {{contraparte}}.

I. HECHOS
{{hechos}}

II. OBJETO DEL RECLAMO
{{pretension}}

III. FUNDAMENTOS
{{fundamentos}}

IV. PETITORIO
Se fije audiencia y se cite a la parte requerida.

[Firma]`,
  },
  {
    id: 'demanda',
    titulo: 'Demanda',
    camino: 'accion_judicial',
    plantilla: `PROMUEVE DEMANDA

Sr./Sra. Juez/a:

{{cliente}}, con el patrocinio letrado de [abogado/a], con domicilio constituido en [domicilio], se presenta y promueve demanda contra {{contraparte}}, con domicilio en [domicilio], conforme a los siguientes fundamentos.

I. OBJETO
{{pretension}}

II. HECHOS
{{hechos}}

III. DERECHO
{{fundamentos}}

IV. PRUEBA
[Ofrecer prueba]

V. PETITORIO
[Petitorio]

[Firma]`,
  },
  {
    id: 'contestacion-demanda',
    titulo: 'Contestación de demanda',
    camino: 'contestacion_demanda',
    plantilla: `CONTESTA DEMANDA

Sr./Sra. Juez/a:

{{cliente}}, con el patrocinio letrado de [abogado/a], en los autos caratulados [carátula], se presenta y contesta la demanda promovida por {{contraparte}}.

I. NEGATIVAS
[Negativa general y particular de los hechos]

II. LA VERDAD DE LOS HECHOS
{{hechos}}

III. DERECHO
{{fundamentos}}

IV. PRUEBA
[Ofrecer prueba]

V. PETITORIO
{{pretension}}

[Firma]`,
  },
  {
    id: 'reclamo-administrativo',
    titulo: 'Reclamo administrativo',
    camino: 'tramite_administrativo',
    plantilla: `INTERPONE RECLAMO

Sr./Sra. [autoridad]:

{{cliente}}, con domicilio constituido en [domicilio], se presenta ante {{contraparte}} e interpone reclamo administrativo.

I. HECHOS
{{hechos}}

II. OBJETO
{{pretension}}

III. FUNDAMENTOS
{{fundamentos}}

IV. PETITORIO
[Petitorio]

[Firma]`,
  },
];

export function buscarEscrito(id: string | null | undefined): Escrito | undefined {
  return id ? ESCRITOS.find((e) => e.id === id) : undefined;
}

export function escritoPorCamino(camino: CaminoJuridico): Escrito | undefined {
  return ESCRITOS.find((e) => e.camino === camino);
}

/** Completa la plantilla. Lo que falta queda entre corchetes. */
export function completarEscrito(e: Escrito, datos: Partial<Record<string, string | null>>): string {
  return e.plantilla.replace(/\{\{(\w+)\}\}/g, (_, clave: string) => {
    const v = datos[clave]?.trim();
    return v ? v : `[${clave}]`;
  });
}
