// Honorarios y tiempo: tipos y cuentas del resumen mensual.
// Módulo sin dependencias de la app, para poder probarlo con node.

export type ModalidadHonorarios = 'consulta' | 'caso' | 'abono' | 'cuota_litis';

export const NOMBRE_MODALIDAD: Record<ModalidadHonorarios, string> = {
  consulta: 'Por consulta',
  caso: 'Por caso completo',
  abono: 'Abono mensual',
  cuota_litis: 'Cuota litis',
};

export type AcuerdoHonorarios = {
  id: string;
  cliente_id: string;
  caso_id: string | null;
  modalidad: ModalidadHonorarios;
  moneda: string;
  monto: number | null;
  cuotas: number | null;
  horas_incluidas: number | null;
  consultas_incluidas: number | null;
  porcentaje: number | null;
  desde: string;
  hasta: string | null;
  notas: string | null;
  created_at: string;
};

export type OrigenTiempo = 'audio' | 'analisis' | 'fuentes' | 'cronometro' | 'manual';

export const NOMBRE_ORIGEN: Record<OrigenTiempo, string> = {
  audio: 'Audios',
  analisis: 'Análisis de consultas',
  fuentes: 'Normas y fallos',
  cronometro: 'Cronómetro',
  manual: 'Cargado a mano',
};

export type RegistroTiempo = {
  id: string;
  cliente_id: string;
  caso_id: string | null;
  consulta_id: string | null;
  entrevista_id: string | null;
  origen: OrigenTiempo;
  fecha: string;
  minutos: number | null;
  inicio: string | null;
  fin: string | null;
  descripcion: string | null;
  created_at: string;
};

export type Cobro = {
  id: string;
  cliente_id: string;
  caso_id: string | null;
  acuerdo_id: string | null;
  fecha: string;
  monto: number;
  moneda: string;
  concepto: string | null;
  medio: string | null;
  created_at: string;
};

/** Mes en formato aaaa-mm. */
export type Mes = string;

export function mesDe(fechaISO: string): Mes {
  return fechaISO.slice(0, 7);
}

export function sumarMeses(mes: Mes, n: number): Mes {
  const [a, m] = mes.split('-').map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

function mesesEntre(desde: Mes, hasta: Mes): number {
  const [a1, m1] = desde.split('-').map(Number);
  const [a2, m2] = hasta.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function nombreMes(mes: Mes): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
}

/** El acuerdo rige en algún día del mes. */
export function vigenteEnMes(a: Pick<AcuerdoHonorarios, 'desde' | 'hasta'>, mes: Mes): boolean {
  return mesDe(a.desde) <= mes && (!a.hasta || mesDe(a.hasta) >= mes);
}

/** Lo pactado que corresponde a un mes, por moneda. La cuota litis no suma: se cobra al cerrar. */
export function pactadoEnMes(acuerdos: AcuerdoHonorarios[], fechasConsultas: string[], mes: Mes): Record<string, number> {
  const total: Record<string, number> = {};
  const sumar = (moneda: string, n: number) => {
    total[moneda] = (total[moneda] ?? 0) + n;
  };
  const consultasDelMes = fechasConsultas.filter((f) => mesDe(f) === mes).length;
  for (const a of acuerdos) {
    if (a.monto == null) continue;
    if (a.modalidad === 'abono' && vigenteEnMes(a, mes)) sumar(a.moneda, a.monto);
    if (a.modalidad === 'consulta' && vigenteEnMes(a, mes) && consultasDelMes > 0) {
      // Si hay abono que incluye consultas, las incluidas no se cobran aparte.
      const incluidas = acuerdos
        .filter((b) => b.modalidad === 'abono' && vigenteEnMes(b, mes))
        .reduce((s, b) => s + (b.consultas_incluidas ?? 0), 0);
      sumar(a.moneda, a.monto * Math.max(0, consultasDelMes - incluidas));
    }
    if (a.modalidad === 'caso') {
      const cuotas = a.cuotas ?? 1;
      const n = mesesEntre(mesDe(a.desde), mes);
      if (n >= 0 && n < cuotas) sumar(a.moneda, redondear(a.monto / cuotas));
    }
  }
  return total;
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

export type ResumenMes = {
  mes: Mes;
  minutos: number;
  minutosPorOrigen: Partial<Record<OrigenTiempo, number>>;
  consultas: number;
  pactado: Record<string, number>;
  cobrado: Record<string, number>;
  /** Pactado desde el primer acuerdo hasta este mes, menos todo lo cobrado hasta este mes. */
  saldo: Record<string, number>;
  alertas: string[];
  cuotaLitis: AcuerdoHonorarios[];
  cronometro: RegistroTiempo | null;
};

export function resumenDelMes(args: {
  mes: Mes;
  acuerdos: AcuerdoHonorarios[];
  registros: RegistroTiempo[];
  cobros: Cobro[];
  fechasConsultas: string[];
}): ResumenMes {
  const { mes, acuerdos, registros, cobros, fechasConsultas } = args;
  const delMes = registros.filter((r) => mesDe(r.fecha) === mes && r.minutos != null);
  const minutosPorOrigen: Partial<Record<OrigenTiempo, number>> = {};
  for (const r of delMes) minutosPorOrigen[r.origen] = (minutosPorOrigen[r.origen] ?? 0) + (r.minutos ?? 0);
  const minutos = delMes.reduce((s, r) => s + (r.minutos ?? 0), 0);
  const consultas = fechasConsultas.filter((f) => mesDe(f) === mes).length;

  const pactado = pactadoEnMes(acuerdos, fechasConsultas, mes);
  const cobrado: Record<string, number> = {};
  for (const c of cobros.filter((c) => mesDe(c.fecha) === mes)) cobrado[c.moneda] = redondear((cobrado[c.moneda] ?? 0) + c.monto);

  const saldo: Record<string, number> = {};
  const primero = acuerdos.map((a) => mesDe(a.desde)).sort()[0];
  if (primero) {
    for (let m = primero; m <= mes; m = sumarMeses(m, 1)) {
      for (const [moneda, n] of Object.entries(pactadoEnMes(acuerdos, fechasConsultas, m))) {
        saldo[moneda] = redondear((saldo[moneda] ?? 0) + n);
      }
    }
  }
  for (const c of cobros.filter((c) => mesDe(c.fecha) <= mes)) saldo[c.moneda] = redondear((saldo[c.moneda] ?? 0) - c.monto);

  const alertas: string[] = [];
  for (const a of acuerdos.filter((a) => a.modalidad === 'abono' && vigenteEnMes(a, mes))) {
    if (a.horas_incluidas != null && minutos > a.horas_incluidas * 60) {
      alertas.push(`Se pasó del abono: ${formatoHoras(minutos)} trabajadas de ${formatoHoras(a.horas_incluidas * 60)} incluidas.`);
    }
    if (a.consultas_incluidas != null && consultas > a.consultas_incluidas) {
      alertas.push(`Se pasó del abono: ${consultas} consultas de ${a.consultas_incluidas} incluidas.`);
    }
  }

  return {
    mes,
    minutos,
    minutosPorOrigen,
    consultas,
    pactado,
    cobrado,
    saldo,
    alertas,
    cuotaLitis: acuerdos.filter((a) => a.modalidad === 'cuota_litis'),
    cronometro: registros.find((r) => r.origen === 'cronometro' && !r.fin && r.inicio && r.minutos == null) ?? null,
  };
}

export function formatoHoras(minutos: number): string {
  const m = Math.round(minutos);
  const h = Math.floor(m / 60);
  const resto = m % 60;
  if (h === 0) return `${resto} min`;
  return resto === 0 ? `${h} h` : `${h} h ${resto} min`;
}

export function formatoMonto(n: number, moneda = 'ARS'): string {
  const signo = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  const entero = Math.floor(abs)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = Math.round((abs - Math.floor(abs)) * 100);
  const prefijo = moneda === 'ARS' ? '$' : moneda === 'USD' ? 'US$' : moneda;
  return `${signo}${prefijo} ${entero}${dec ? ',' + String(dec).padStart(2, '0') : ''}`;
}

/** Lee un número escrito a la argentina: «500.000», «1.234,5» o «1234.5». */
export function leerMonto(texto: string): number | null {
  const t = texto.replace(/[$\s]/g, '').trim();
  if (!t) return null;
  let normal: string;
  if (t.includes(',')) normal = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normal = t.replace(/\./g, '');
  else normal = t;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Describe el acuerdo en una línea. */
export function describirAcuerdo(a: AcuerdoHonorarios): string {
  const monto = a.monto != null ? formatoMonto(a.monto, a.moneda) : '';
  switch (a.modalidad) {
    case 'consulta':
      return `${monto} por consulta`;
    case 'caso':
      return a.cuotas && a.cuotas > 1
        ? `${monto} por el caso, en ${a.cuotas} cuotas de ${formatoMonto(redondear((a.monto ?? 0) / a.cuotas), a.moneda)}`
        : `${monto} por el caso, de una vez`;
    case 'abono': {
      const incluye = [
        a.horas_incluidas != null ? `${formatoHoras(a.horas_incluidas * 60)}` : null,
        a.consultas_incluidas != null ? `${a.consultas_incluidas} consultas` : null,
      ].filter(Boolean);
      return `${monto} por mes${incluye.length ? `, incluye ${incluye.join(' y ')}` : ''}`;
    }
    case 'cuota_litis':
      return `${a.porcentaje} % de lo que se obtenga, al cerrar el caso`;
  }
}
