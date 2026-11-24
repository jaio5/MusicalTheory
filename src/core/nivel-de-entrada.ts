/**
 * **El medidor de nivel de la entrada, en cuentas**: de un pico a decibelios, a
 * la barra que se enseña y al aviso de saturación
 * ([adr/0187](../../docs/adr/0187-el-canal-de-la-tarjeta-y-su-nivel.md)).
 *
 * El pico lo mide el worklet sobre la señal cruda, veinte veces por segundo
 * (`audio/procesador-de-tono.ts`); aquí solo se decide qué decir de él. Vive en
 * `core/` porque son números y nada más.
 */

/**
 * Desde aquí se avisa de que satura, en dBFS.
 *
 * **Un decibelio por debajo del techo y no el techo**: una tarjeta que ya recorta
 * entrega picos de 0,99 y no de 1, y el navegador puede bajar un poco al
 * convertir. Avisar en −1 dBFS es avisar cuando está recortando o a punto, que
 * es cuando bajar la ganancia todavía salva la toma.
 */
export const SATURA_DESDE_DBFS = -1;

/** El fondo de la barra, en dBFS: por debajo no se ve nada. */
export const SUELO_DEL_MEDIDOR_DBFS = -60;

/**
 * Cuánto sigue encendido el aviso después del último pico que satura, en ms.
 * Un golpe satura durante un bloque: sin sostenerlo, el aviso parpadearía en
 * una vigésima de segundo y nadie lo leería.
 */
export const SOSTENER_LA_SATURACION_MS = 2000;

/** Un pico lineal, de 0 a 1 (o más), en dBFS. El silencio es el suelo. */
export function aDbfs(pico: number): number {
  if (!(pico > 0)) {
    return SUELO_DEL_MEDIDOR_DBFS;
  }
  return Math.max(SUELO_DEL_MEDIDOR_DBFS, 20 * Math.log10(pico));
}

/** Lo que se llena de la barra, de 0 a 1: lineal en decibelios, como un vúmetro. */
export function anchoDelMedidor(pico: number): number {
  const db = aDbfs(pico);
  return Math.min(1, (db - SUELO_DEL_MEDIDOR_DBFS) / -SUELO_DEL_MEDIDOR_DBFS);
}

export interface LecturaDelMedidor {
  /** Lo que se llena de la barra, de 0 a 1. */
  readonly ancho: number;
  /** Si hay que avisar de que satura. */
  readonly satura: boolean;
}

/**
 * El medidor con su memoria: recuerda cuándo saturó por última vez para sostener
 * el aviso. `ahora` en ms de cualquier reloj monótono.
 */
export function crearMedidorDeNivel(): (pico: number, ahora: number) => LecturaDelMedidor {
  let saturoEn = Number.NEGATIVE_INFINITY;
  return (pico, ahora) => {
    if (aDbfs(pico) >= SATURA_DESDE_DBFS) {
      saturoEn = ahora;
    }
    return {
      ancho: anchoDelMedidor(pico),
      satura: ahora - saturoEn < SOSTENER_LA_SATURACION_MS,
    };
  };
}
