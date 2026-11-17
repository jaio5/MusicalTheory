/**
 * El cobrador que no cobra.
 *
 * Cambia el plan en la base de datos y ya está. Es lo que permite que los tres
 * planes, los candados y los cupos estén escritos, probados y funcionando sin
 * tener una cuenta de Stripe ni un webhook accesible desde internet.
 *
 * Y es honesto en la pantalla: `charges` es `false`, así que la pantalla de
 * planes avisa de que aquí no se cobra nada. El día que se enchufe Stripe, esa
 * misma pantalla dejará de avisarlo sola.
 *
 * Lo que no hace, y por eso **no se usa en producción**: cualquiera con una cuenta
 * puede darse el plan Conservatorio. En producción sin Stripe lo que hay es
 * `CobroCerrado`, abajo, que no deja subir de plan (`billing()` en `index.ts`).
 */

import { finDelDesistimiento, type Periodo, type PlanId } from '@core/billing';

import { contratoParaDesistir, darDeAltaSinPasarela, reclamarDesistimiento } from '../contratos';
import { setPlan } from '../users';

import type { Billing, Desistimiento, EstadoDeLaSuscripcion, StartResult } from './port';

export const FakeBilling: Billing = {
  name: 'cobro de mentira',
  charges: false,

  async start({
    userId,
    plan,
    pedido,
  }: {
    userId: string;
    email: string;
    plan: PlanId;
    periodo: Periodo;
    pedido: () => Promise<string | null>;
  }): Promise<StartResult> {
    // Sin pedido apuntado no se da el plan, como con la pasarela: lo que se aceptó
    // tiene que quedar dicho antes.
    const apuntado = await pedido();
    if (apuntado === null) {
      return { kind: 'error', reason: 'no se ha podido guardar el pedido' };
    }
    // Aquí «no existe» y «no se ha podido» son lo mismo: quien llama está
    // mirando una pantalla y hay que decirle que no se ha podido.
    const ok = (await setPlan(userId, plan)) === 'ok';
    if (!ok) {
      return { kind: 'error', reason: 'no se ha podido guardar el plan' };
    }
    // El plan se da ya, así que el pedido se da de alta ya: es lo que deja probar
    // en desarrollo el botón de desistir. Si no se escribe, el plan sigue dado.
    await darDeAltaSinPasarela(apuntado, new Date());
    return { kind: 'listo', plan };
  },

  async cancel({ userId }: { userId: string }): Promise<{ ok: boolean }> {
    return { ok: (await setPlan(userId, 'gratis')) === 'ok' };
  },

  /** Aquí no hay periodo pagado: cancelar baja ya, y no hay nada que deshacer. */
  async programarBaja({
    userId,
    seguir,
  }: {
    userId: string;
    seguir: boolean;
  }): Promise<{ ok: boolean }> {
    return seguir ? { ok: false } : this.cancel({ userId });
  },

  /** Sin pasarela no hay renovación ni fecha de baja; el desistimiento sí. */
  async estado({ userId }: { userId: string }): Promise<EstadoDeLaSuscripcion> {
    const contrato = await contratoParaDesistir(userId, null, new Date());
    if (contrato === 'error') {
      return { kind: 'no-se-sabe' };
    }
    return {
      kind: 'viva',
      seCancelaEl: null,
      renuevaEl: null,
      desistirHasta:
        contrato?.contratadoEn == null ? null : finDelDesistimiento(contrato.contratadoEn),
    };
  },

  /** Desistir sin pasarela: se marca y se baja a gratis. No hay nada que devolver. */
  async desistir({ userId }: { userId: string }): Promise<Desistimiento> {
    return desistirSinCobro(userId);
  },

  async portal(): Promise<string | null> {
    // Aquí no se ha cobrado nunca, así que no hay tarjeta que cambiar ni
    // facturas que mirar. Nulo, y la pantalla no enseña el enlace.
    return null;
  },
};

/**
 * El que no deja pagar: lo que hay en producción sin Stripe configurado.
 *
 * Subir de plan contesta que no se ha podido, en vez de regalarlo. **Bajar a
 * gratis sí funciona**, porque no da nada que no se tenga y quien lo pide tiene
 * que poder dejar de tener un plan. No hay portal: aquí no se ha cobrado nunca.
 *
 * `charges` es `false`, así que la pantalla de planes sigue diciendo que aquí no
 * se cobra, que es verdad.
 */
export const CobroCerrado: Billing = {
  name: 'sin cobro configurado',
  charges: false,

  async start({
    userId,
    plan,
  }: {
    userId: string;
    email: string;
    plan: PlanId;
    periodo: Periodo;
    pedido: () => Promise<string | null>;
  }): Promise<StartResult> {
    // Sin pasarela no se contrata: el pedido no se apunta.
    if (plan === 'gratis') {
      return (await this.cancel({ userId })).ok
        ? { kind: 'listo', plan: 'gratis' }
        : { kind: 'error', reason: 'no se ha podido guardar el plan' };
    }
    return { kind: 'error', reason: 'esta copia no tiene pasarela de pago configurada' };
  },

  async cancel({ userId }: { userId: string }): Promise<{ ok: boolean }> {
    return FakeBilling.cancel({ userId });
  },

  async programarBaja(input: { userId: string; seguir: boolean }): Promise<{ ok: boolean }> {
    return FakeBilling.programarBaja(input);
  },

  async estado(): Promise<EstadoDeLaSuscripcion> {
    return { kind: 'sin-suscripcion' };
  },

  /** Aquí no se ha podido contratar nada, así que tampoco desistir. */
  async desistir(): Promise<Desistimiento> {
    return { kind: 'fuera-de-plazo' };
  },

  async portal(): Promise<string | null> {
    return null;
  },
};

async function desistirSinCobro(userId: string): Promise<Desistimiento> {
  const ahora = new Date();
  const contrato = await contratoParaDesistir(userId, null, ahora);
  if (contrato === 'error') {
    return { kind: 'error' };
  }
  if (contrato === null) {
    return { kind: 'fuera-de-plazo' };
  }
  const reclamado = await reclamarDesistimiento(contrato.id, ahora);
  if (reclamado !== true) {
    return reclamado === null ? { kind: 'error' } : { kind: 'fuera-de-plazo' };
  }
  return (await setPlan(userId, 'gratis')) === 'ok'
    ? { kind: 'hecho', devuelto: 0 }
    : { kind: 'error' };
}
