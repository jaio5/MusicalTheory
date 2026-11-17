/**
 * El aviso al titular de que **hay una devolución que hacer a mano**
 * ([adr/0183](../../../../docs/adr/0183-borrar-la-cuenta-aunque-la-devolucion-no-salga.md)).
 *
 * Cuando una devolución ha fallado las veces que se esperan y la cuenta se borra
 * igualmente, lo debido queda en `devoluciones_debidas` y alguien tiene que
 * enterarse. **Al registro, siempre**, con identificadores y nada más —ni correo
 * ni nombre, que es justo lo que se acaba de borrar—; y **por correo al titular**
 * (`TITULAR_CORREO`) si hay proveedor de correo. Cómo se devuelve y se marca
 * devuelta: `docs/PARA-PUBLICAR.md`.
 *
 * El correo es un aviso y no la prueba: lo que vale es la fila. Si no sale, no
 * cambia nada de lo hecho.
 */

import type { Deuda } from '../reembolsos';
import { mailer } from '../mail';
import type { Mail } from '../mail/port';
import { titular } from '../titular';

/** Una línea por deuda, con lo que hace falta para encontrarla en el panel de Stripe. */
function linea(deuda: Deuda): string {
  const importe =
    deuda.importe === null
      ? 'importe sin calcular'
      : `${deuda.importe} ${deuda.moneda ?? '¿moneda?'}`;
  return [
    `suscripción ${deuda.suscripcion}`,
    `cliente ${deuda.cliente ?? 'sin cliente'}`,
    `pago ${deuda.pago ?? 'sin identificar'}`,
    importe,
    `motivo ${deuda.motivo}`,
    `fallo ${deuda.fallo ?? 'sin código'}`,
    `cortada el ${deuda.cortadaEl.toISOString()}`,
  ].join(', ');
}

/** El correo al titular, en texto llano. */
export function cartaDeLaDeuda(to: string, deudas: readonly Deuda[]): Mail {
  return {
    to,
    subject: 'Caos ordenado: una devolución que hacer a mano',
    text: [
      'Se ha borrado una cuenta cuya devolución no ha salido tras varios intentos. Lo que se debe está en la tabla devoluciones_debidas, sin correo ni nombre:',
      '',
      ...deudas.map((d) => `- ${linea(d)}`),
      '',
      'Cómo se devuelve y se marca devuelta: docs/PARA-PUBLICAR.md, «Una devolución que no sale».',
    ].join('\n'),
  };
}

/** Avisa de las deudas: al registro siempre, y al titular si hay a quién y por dónde. */
export async function avisarDeLaDeuda(deudas: readonly Deuda[]): Promise<void> {
  for (const deuda of deudas) {
    console.warn(`[cobro] devolución que hacer a mano (devoluciones_debidas): ${linea(deuda)}.`);
  }
  const correo = titular().correo;
  const envio = mailer();
  if (correo === null || !envio.sends) {
    return;
  }
  if (!(await envio.send(cartaDeLaDeuda(correo, deudas)))) {
    console.warn('[cobro] el correo al titular de la devolución a mano no ha salido.');
  }
}
