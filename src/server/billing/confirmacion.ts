/**
 * El correo que confirma el contrato, al confirmarse el pago.
 *
 * Lo pide el TRLGDCU (art. 98.7): la confirmación en un soporte duradero, con la
 * información de antes de contratar y, aquí, con la solicitud de que el servicio
 * empezara ya. Sin ella el contrato es anulable (art. 100). **Link manda el recibo
 * y la factura, pero no las condiciones del titular** (`LEGAL-PARA-REVISAR.md`,
 * punto 1.2): esto es lo que faltaba
 * ([adr/0181](../../../docs/adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)).
 *
 * Lleva las condiciones enteras, con el mismo texto que `/contratacion`
 * (`condicionesDeContratacion`), y el modelo de formulario de desistimiento.
 *
 * **Sale una vez**: se reclama el pedido antes de mandar (`reclamarConfirmacion`),
 * y si el correo no sale se suelta para que el reintento de Stripe lo vuelva a
 * intentar. Y como el del impago, **nunca cambia lo que se le contesta a Stripe**.
 */

import { finDelDesistimiento, IVA_INCLUIDO, planOf, priceLabel } from '@core/billing';

import { appUrl } from '../app-url';
import { configuredModel } from '../ai-model';
import { condicionesDeContratacion } from '../contratacion';
import type { Contrato } from '../contratos';
import { reclamarConfirmacion, soltarConfirmacion } from '../contratos';
import { mailer } from '../mail';
import type { Mail } from '../mail/port';
import { titular } from '../titular';

export type Confirmacion = 'mandada' | 'ya-mandada' | 'sin-correo' | 'no-ha-salido';

/** Una fecha con su hora, en la de Madrid, que es la de quien publica. */
function cuando(fecha: Date): string {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Madrid',
  }).format(fecha);
}

/** El correo, en texto llano: el resumen del contrato y, debajo, las condiciones. */
export function cartaDeConfirmacion(contrato: Contrato & { readonly contratadoEn: Date }): Mail {
  const plan = planOf(contrato.plan);
  const condiciones = condicionesDeContratacion(titular(), configuredModel());
  return {
    to: contrato.email,
    subject: `Confirmación de tu plan ${plan.name} en Caos ordenado`,
    text: [
      `Se ha confirmado el pago de tu plan ${plan.name}: ${priceLabel(plan.id, contrato.periodo).toLowerCase()}, ${IVA_INCLUIDO}, renovable hasta que lo canceles. Este correo confirma el contrato; el recibo y la factura te los manda Link, que cobra el pago.`,
      '',
      `Alta: ${cuando(contrato.contratadoEn)}.`,
      `Aceptaste las condiciones de contratación, versión ${contrato.condiciones}, el ${cuando(contrato.aceptadasEn)}.`,
      `Pediste que el plan empezara ya, dentro del plazo de desistimiento, el ${cuando(contrato.empezarYaEn)}: si desistes, pagas la parte de los días que lo hayas tenido.`,
      `Declaraste ser mayor de edad el ${cuando(contrato.mayorDeEdadEn)}.`,
      `Puedes desistir hasta el ${cuando(finDelDesistimiento(contrato.contratadoEn))}, desde tu cuenta (${appUrl()}/cuenta) o con el formulario del final.`,
      '',
      'CONDICIONES DE CONTRATACIÓN',
      '',
      ...condiciones.flatMap((apartado) => [
        apartado.titulo.toUpperCase(),
        ...apartado.parrafos,
        '',
      ]),
      `También en ${appUrl()}/contratacion.`,
    ].join('\n'),
  };
}

/**
 * Manda la confirmación de un pedido dado de alta, si no se ha mandado ya.
 */
export async function confirmarElContrato(
  contrato: Contrato,
  ahora: Date = new Date(),
): Promise<Confirmacion> {
  const correo = mailer();
  if (!correo.sends) {
    return 'sin-correo';
  }
  if (contrato.contratadoEn === null || contrato.confirmadoEn !== null) {
    return 'ya-mandada';
  }
  const reclamada = await reclamarConfirmacion(contrato.id, ahora);
  if (reclamada === null) {
    return 'no-ha-salido';
  }
  if (!reclamada) {
    return 'ya-mandada';
  }
  const salio = await correo.send(
    cartaDeConfirmacion({ ...contrato, contratadoEn: contrato.contratadoEn }),
  );
  if (!salio) {
    await soltarConfirmacion(contrato.id);
    return 'no-ha-salido';
  }
  return 'mandada';
}
