/**
 * Lo que la ley pide al contratar un plan, en cuentas que no dependen de nadie.
 *
 * Son tres cosas que tienen que salir igual en la pantalla, en el servidor y en el
 * correo de confirmación, y por eso viven aquí y no en cada sitio:
 *
 * - **Qué versión de las condiciones de contratación vale hoy**: se manda con el
 *   pedido y el servidor la guarda con la fecha (adr/0181). Si la pantalla se
 *   abrió con otra, el pedido no vale.
 * - **Hasta cuándo se puede desistir**: catorce días naturales desde que se
 *   celebra el contrato (TRLGDCU arts. 102.1 y 104), adr/0179.
 * - **Cuánto se devuelve** al desistir o al borrar la cuenta: lo pagado menos la
 *   parte de los días que se ha tenido el plan (art. 108.4), adr/0178 y 0179.
 *
 * **Todo esto es provisional** hasta que lo revise un abogado
 * (`docs/LEGAL-PARA-REVISAR.md`).
 */

/**
 * La versión de las condiciones de contratación que se enseñan hoy.
 *
 * Es una fecha porque es lo que se pregunta el día que algo no cuadra: «¿qué
 * condiciones había el 3 de marzo?». **Cambiar el texto de `/contratacion` pide
 * cambiar esto**, y con ello todo pedido abierto con la pantalla vieja se rechaza
 * y se vuelve a enseñar.
 */
export const VERSION_DE_LAS_CONDICIONES = '2026-11-17';

/** Catorce días naturales para desistir sin dar motivo (TRLGDCU art. 102.1). */
export const DIAS_PARA_DESISTIR = 14;

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/**
 * El último instante en que se puede desistir de un contrato celebrado en
 * `contratadoEn`.
 *
 * Catorce veces veinticuatro horas y no «hasta el final del día catorce»: el
 * reloj del servidor no sabe la zona de quien contrata, y contar en horas da a
 * todo el mundo el mismo plazo, que nunca es más corto que el de la ley.
 */
export function finDelDesistimiento(contratadoEn: Date): Date {
  return new Date(contratadoEn.getTime() + DIAS_PARA_DESISTIR * UN_DIA_MS);
}

/** Si a `ahora` aún se está dentro del plazo de desistimiento. */
export function puedeDesistir(contratadoEn: Date, ahora: Date): boolean {
  return ahora.getTime() < finDelDesistimiento(contratadoEn).getTime();
}

/** Cuántos días de un periodo se han tenido ya, y cuántos tiene. */
export interface DiasDelPeriodo {
  readonly usados: number;
  readonly total: number;
}

/**
 * Los días de un periodo pagado que se han tenido ya.
 *
 * **Un día empezado cuenta como tenido**, y el primero también: quien desiste a
 * la hora de pagar ha tenido el plan ese día. El total se redondea, que un mes
 * de Stripe no siempre mide un número exacto de días por el cambio de hora.
 *
 * Un periodo que no ha empezado da cero usados, y uno acabado los da todos.
 */
export function diasUsados(input: {
  readonly inicio: Date;
  readonly fin: Date;
  readonly ahora: Date;
}): DiasDelPeriodo {
  const total = Math.max(1, Math.round((input.fin.getTime() - input.inicio.getTime()) / UN_DIA_MS));
  const pasado = input.ahora.getTime() - input.inicio.getTime();
  if (pasado < 0) {
    return { usados: 0, total };
  }
  return { usados: Math.min(total, Math.max(1, Math.ceil(pasado / UN_DIA_MS))), total };
}

/**
 * Lo que se devuelve de un cobro, en la unidad menor de su moneda: lo pagado por
 * la parte de los días que **no** se han tenido, redondeado hacia abajo.
 *
 * Hacia abajo porque Stripe no devuelve fracciones de céntimo, y un céntimo de
 * más devuelto en cada desistimiento no lo pide la ley. La moneda da igual: con
 * Adaptive Pricing un cobro puede ser en florines, y la proporción es la misma.
 */
export function loQueSeDevuelve(pagado: number, dias: DiasDelPeriodo): number {
  if (pagado <= 0) {
    return 0;
  }
  return Math.floor((pagado * (dias.total - dias.usados)) / dias.total);
}

/**
 * Lo que acompaña a cada precio que se enseña: el precio ya lleva el IVA, y la
 * ley pide decirlo (LSSI-CE art. 10.1.f; TRLGDCU art. 97.1.e).
 */
export const IVA_INCLUIDO = 'IVA incluido';
