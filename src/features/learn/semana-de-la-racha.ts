import type { Progress } from '@core/music';

/** El número de día de una fecha `AAAA-MM-DD`, contado desde el 1 de enero de 1970. */
function numeroDeDia(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Date.UTC(anio!, mes! - 1, dia!) / 86_400_000;
}

/**
 * Qué días de esta semana, de lunes a domingo, se practicó: lo que pintan los siete
 * pilotos de la hoja del día (`ui/SemanaDePilotos`).
 *
 * **Sin guardar nada nuevo.** El avance no lleva un diario, pero sí el último día
 * que se practicó y cuántos seguidos llevaba entonces, y eso basta: si el último
 * fue el jueves con tres de racha, se practicó martes, miércoles y jueves. Lo que
 * hubiera antes de un hueco no se sabe y no se enciende, que es la verdad que se
 * puede afirmar. La racha rota también cuenta para la semana: si practicaste el
 * lunes y hoy es jueves, el lunes estuvo encendido aunque hoy la racha sea cero.
 */
export function semanaDeLaRacha(
  progress: Progress,
  hoy: string,
): { readonly practicados: readonly boolean[]; readonly hoy: number } {
  const dia = numeroDeDia(hoy);
  // El 1 de enero de 1970 fue jueves: tres días después de un lunes.
  const enLaSemana = (((dia + 3) % 7) + 7) % 7;
  const lunes = dia - enLaSemana;
  // Sin último día es `NaN`, y toda comparación con él sale falsa: nada encendido.
  const ultimo = progress.lastDay === null ? Number.NaN : numeroDeDia(progress.lastDay);
  const practicados = Array.from({ length: 7 }, (_, indice) => {
    const este = lunes + indice;
    return este <= dia && este <= ultimo && este > ultimo - progress.streak;
  });
  return { practicados, hoy: enLaSemana };
}
