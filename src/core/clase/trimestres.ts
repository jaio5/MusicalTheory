/**
 * El año escolar de una clase y sus tres trimestres.
 *
 * Cada clase guarda cuatro fechas —el primer día, el último del primer y del
 * segundo trimestre, y el último del curso— y con ellas se cuenta el progreso por
 * trimestre. **Hay valores de serie y el profesor los corrige**: el segundo
 * trimestre acaba antes de Semana Santa, que cada año cae en un sitio, y cada
 * comunidad tiene su calendario. Los de serie son una aproximación, y así se dice.
 *
 * Los días van como `AAAA-MM-DD`, igual que en el resto del dominio, y se
 * comparan como texto: en ese formato el orden del texto es el del calendario.
 */

import { isDay } from '../music';

/** Las cuatro fechas de un año escolar, todas incluidas en su trimestre. */
export interface Trimestres {
  /** El primer día del curso. */
  readonly inicio: string;
  /** El último día del primer trimestre. */
  readonly finPrimero: string;
  /** El último día del segundo trimestre. */
  readonly finSegundo: string;
  /** El último día del curso. */
  readonly fin: string;
}

export type Trimestre = 1 | 2 | 3;

/** Lo que se mira en el progreso: un trimestre o el curso entero. */
export type Periodo = Trimestre | 'curso';

export const PERIODOS: readonly Periodo[] = [1, 2, 3, 'curso'];

const UN_DIA_MS = 86_400_000;

function sumarDias(dia: string, dias: number): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + dias * UN_DIA_MS).toISOString().slice(0, 10);
}

/**
 * El domingo de Pascua de un año, por el algoritmo anónimo del calendario
 * gregoriano (Meeus/Jones/Butcher). Sin tablas: vale para cualquier año.
 */
export function domingoDePascua(anyo: number): string {
  const a = anyo % 19;
  const b = Math.floor(anyo / 100);
  const c = anyo % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anyo}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * El año escolar en que cae un día, por el año en que empieza: de septiembre a
 * agosto. El 3 de marzo de 2027 es del curso 2026.
 */
export function anyoEscolarDe(dia: string): number {
  const anyo = Number(dia.slice(0, 4));
  return Number(dia.slice(5, 7)) >= 9 ? anyo : anyo - 1;
}

/**
 * Los trimestres de serie del curso que empieza en `anyo`: del 1 de septiembre al
 * 22 de diciembre, de ahí a la víspera del Domingo de Ramos, y de ahí al 30 de
 * junio. Son los que más se parecen a los calendarios escolares, no los de
 * ninguno en concreto.
 */
export function trimestresDeSerie(anyo: number): Trimestres {
  return {
    inicio: `${anyo}-09-01`,
    finPrimero: `${anyo}-12-22`,
    // El Domingo de Ramos es una semana antes de Pascua; su víspera, ocho días.
    finSegundo: sumarDias(domingoDePascua(anyo + 1), -8),
    fin: `${anyo + 1}-06-30`,
  };
}

/** Lo más que puede durar un curso, en días: algo más de un año, por si empieza en agosto. */
const DIAS_MAXIMOS_DEL_CURSO = 400;

/**
 * Si unas fechas sirven: que sean días de verdad, en orden estricto y que el
 * curso no dure más de un año y poco. Lo comprueba el servidor antes de guardar,
 * y la pantalla antes de mandar.
 */
export function sonTrimestresValidos(t: Trimestres): boolean {
  const dias = [t.inicio, t.finPrimero, t.finSegundo, t.fin];
  return (
    dias.every((dia) => isDay(dia)) &&
    dias.every((dia, indice) => indice === 0 || dias[indice - 1]! < dia) &&
    t.fin <= sumarDias(t.inicio, DIAS_MAXIMOS_DEL_CURSO)
  );
}

/** El trimestre en que cae un día, o nulo si cae fuera del curso. */
export function trimestreDe(dia: string, t: Trimestres): Trimestre | null {
  if (dia < t.inicio || dia > t.fin) {
    return null;
  }
  if (dia <= t.finPrimero) {
    return 1;
  }
  return dia <= t.finSegundo ? 2 : 3;
}

/**
 * Lo que se enseña de partida en el progreso: el trimestre de hoy, o el curso
 * entero si hoy cae fuera (el verano, o una clase recién archivada).
 */
export function periodoDeHoy(hoy: string, t: Trimestres): Periodo {
  return trimestreDe(hoy, t) ?? 'curso';
}

/** El primer y el último día de un periodo, los dos incluidos. */
export function rangoDelPeriodo(
  periodo: Periodo,
  t: Trimestres,
): { readonly desde: string; readonly hasta: string } {
  switch (periodo) {
    case 1:
      return { desde: t.inicio, hasta: t.finPrimero };
    case 2:
      return { desde: sumarDias(t.finPrimero, 1), hasta: t.finSegundo };
    case 3:
      return { desde: sumarDias(t.finSegundo, 1), hasta: t.fin };
    case 'curso':
      return { desde: t.inicio, hasta: t.fin };
  }
}

/** Si un día cae dentro de un periodo. */
export function caeEn(dia: string, periodo: Periodo, t: Trimestres): boolean {
  const { desde, hasta } = rangoDelPeriodo(periodo, t);
  return dia >= desde && dia <= hasta;
}
