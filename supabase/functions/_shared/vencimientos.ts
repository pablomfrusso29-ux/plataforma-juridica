// Los vencimientos que la app ya calculó y están en la agenda del caso. La IA no
// conoce la feria ni los feriados: si no los lee, cuenta los días por su lado y
// avisa que venció un plazo que sigue abierto.

export type Vencimiento = { titulo: string; fecha: string; norma: string | null; origen: string | null; plazo_dias: number | null };

const enTexto = (f: string) => f.split('-').reverse().map(Number).join('/');

export function bloqueDeVencimientos(vencimientos: Vencimiento[]): string {
  if (vencimientos.length === 0) return '';
  const lineas = vencimientos.map((v) => {
    const como = v.origen === 'calculado' ? `calculado por la app${v.plazo_dias ? `, ${v.plazo_dias} días` : ''}, con los feriados y la feria judicial que tiene cargados` : 'cargado por el abogado';
    return `- ${v.titulo}: vence el ${enTexto(v.fecha)} (${como}${v.norma ? `; ${v.norma}` : ''}).`;
  });
  return `<vencimientos_agendados>\n${lineas.join('\n')}\nUsá estas fechas: no vuelvas a contar los días ni digas que uno de estos plazos venció o está por vencer si su fecha no llegó.\n</vencimientos_agendados>`;
}
