import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * El cobrador que no cobra.
 *
 * Es el que hay puesto hoy, así que esto no prueba un respaldo: prueba **el
 * camino que recorre cualquiera que cambie de plan en la aplicación de verdad**.
 * Lo que fija es que cambiar de plan es cambiar una fila, que no hay portal que
 * enseñar y —lo importante— que declara que no cobra, que es lo que hace que la
 * pantalla de planes lo avise sola.
 */

const setPlan = vi.fn<(userId: string, plan: string) => Promise<string>>();

vi.mock('../users', () => ({ setPlan: (u: string, p: string) => setPlan(u, p) }));
const darDeAltaSinPasarela = vi.fn<(id: string, ahora: Date) => Promise<boolean>>();
const contratoParaDesistir = vi.fn();
const reclamarDesistimiento = vi.fn<(id: string, ahora: Date) => Promise<boolean | null>>();
vi.mock('../contratos', () => ({
  darDeAltaSinPasarela: (id: string, ahora: Date) => darDeAltaSinPasarela(id, ahora),
  contratoParaDesistir: (...a: unknown[]) => contratoParaDesistir(...a),
  reclamarDesistimiento: (id: string, ahora: Date) => reclamarDesistimiento(id, ahora),
}));

/** Apuntar el pedido: se llama solo si se va a contratar. */
const pedido = vi.fn<() => Promise<string | null>>();

const { CobroCerrado, FakeBilling } = await import('./fake');
const { billing } = await import('./index');

beforeEach(() => {
  setPlan.mockReset();
  setPlan.mockResolvedValue('ok');
  darDeAltaSinPasarela.mockReset();
  darDeAltaSinPasarela.mockResolvedValue(true);
  contratoParaDesistir.mockReset();
  contratoParaDesistir.mockResolvedValue(null);
  reclamarDesistimiento.mockReset();
  reclamarDesistimiento.mockResolvedValue(true);
  pedido.mockReset();
  pedido.mockResolvedValue('p1');
});

describe('el cobrador de mentira', () => {
  it('declara que no cobra, y por eso la pantalla lo avisa', () => {
    // El día que se enchufe Stripe, esa misma pantalla dejará de avisarlo sola.
    expect(FakeBilling.charges).toBe(false);
  });

  it('cambiar de plan es cambiar una fila, sin pasar por ninguna pasarela', async () => {
    expect(
      await FakeBilling.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'medio',
        periodo: 'mensual',
        pedido,
      }),
    ).toEqual({
      kind: 'listo',
      plan: 'medio',
    });
    expect(setPlan).toHaveBeenCalledWith('u1', 'medio');
    // El plan se da ya, y el pedido se da de alta ya: así se prueba el desistimiento.
    expect(darDeAltaSinPasarela).toHaveBeenCalledWith('p1', expect.any(Date));
  });

  it('cancelar desde «Cuenta» baja ya, y no hay nada que deshacer', async () => {
    expect(await FakeBilling.programarBaja({ userId: 'u1', seguir: false })).toEqual({ ok: true });
    expect(setPlan).toHaveBeenCalledWith('u1', 'gratis');
    expect(await FakeBilling.programarBaja({ userId: 'u1', seguir: true })).toEqual({ ok: false });
  });

  it('el estado dice hasta cuándo se puede desistir, y nada de renovar', async () => {
    const alta = new Date('2026-11-17T09:00:00Z');
    contratoParaDesistir.mockResolvedValueOnce({ id: 'p1', contratadoEn: alta });
    expect(await FakeBilling.estado({ userId: 'u1' })).toEqual({
      kind: 'viva',
      seCancelaEl: null,
      renuevaEl: null,
      desistirHasta: new Date(alta.getTime() + 14 * 24 * 60 * 60 * 1000),
    });
    expect(await FakeBilling.estado({ userId: 'u1' })).toEqual(
      expect.objectContaining({ desistirHasta: null }),
    );
    contratoParaDesistir.mockResolvedValueOnce('error');
    expect(await FakeBilling.estado({ userId: 'u1' })).toEqual({ kind: 'no-se-sabe' });
  });

  it('desistir marca el contrato y baja a gratis, sin nada que devolver', async () => {
    contratoParaDesistir.mockResolvedValue({ id: 'p1', contratadoEn: new Date() });
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'hecho', devuelto: 0 });
    expect(setPlan).toHaveBeenCalledWith('u1', 'gratis');

    reclamarDesistimiento.mockResolvedValueOnce(false);
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    reclamarDesistimiento.mockResolvedValueOnce(null);
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    setPlan.mockResolvedValueOnce('error');
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
    contratoParaDesistir.mockResolvedValueOnce(null);
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    contratoParaDesistir.mockResolvedValueOnce('error');
    expect(await FakeBilling.desistir({ userId: 'u1' })).toEqual({ kind: 'error' });
  });

  it('sin pedido apuntado no se da el plan', async () => {
    pedido.mockResolvedValue(null);

    expect(
      (
        await FakeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
    expect(setPlan).not.toHaveBeenCalled();
  });

  it('si no se puede guardar, se dice que no se ha podido', async () => {
    // Aquí «no existe» y «no se ha podido» son lo mismo: quien llama está
    // mirando una pantalla y hay que decirle algo.
    setPlan.mockResolvedValue('no-existe');

    expect(
      (
        await FakeBilling.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
  });

  it('cancelar baja a gratis', async () => {
    expect(await FakeBilling.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(setPlan).toHaveBeenCalledWith('u1', 'gratis');
  });

  it('y si falla, lo dice', async () => {
    setPlan.mockResolvedValue('error');

    expect(await FakeBilling.cancel({ userId: 'u1' })).toEqual({ ok: false });
  });

  it('no hay portal, porque no se ha cobrado nunca', async () => {
    // No hay tarjeta que cambiar ni facturas que mirar: nulo, y la pantalla no
    // enseña el enlace.
    expect(await FakeBilling.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();
  });
});

describe('en producción sin Stripe', () => {
  /*
    `billing()` daba el de mentira también en producción: a una copia publicada a
    la que le faltara una sola de las cinco variables de Stripe, cualquiera le
    sacaba el plan Pro pulsando un botón. Ahora se cierra, como el correo.
  */
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('el cobrador es el que no deja pagar, no el de mentira', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(billing()).toBe(CobroCerrado);

    vi.stubEnv('NODE_ENV', 'development');
    expect(billing()).toBe(FakeBilling);
  });

  it('con Stripe puesto, Stripe, esté donde esté', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_x');
    vi.stubEnv('STRIPE_PRICE_BASICO', 'p1');
    vi.stubEnv('STRIPE_PRICE_MEDIO', 'p2');
    vi.stubEnv('STRIPE_PRICE_BASICO_ANUAL', 'p3');
    vi.stubEnv('STRIPE_PRICE_MEDIO_ANUAL', 'p4');

    expect(billing().name).toBe('Stripe');
  });

  it('subir de plan no se regala, y no se toca la fila', async () => {
    expect(
      (
        await CobroCerrado.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'medio',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
    expect(setPlan).not.toHaveBeenCalled();
    // Sin pasarela no se contrata, y un pedido apuntado sería uno que no existe.
    expect(pedido).not.toHaveBeenCalled();
    expect(CobroCerrado.charges).toBe(false);
  });

  it('bajar a gratis sí, porque no da nada', async () => {
    expect(
      await CobroCerrado.start({
        userId: 'u1',
        email: 'a@b.c',
        plan: 'gratis',
        periodo: 'mensual',
        pedido,
      }),
    ).toEqual({
      kind: 'listo',
      plan: 'gratis',
    });
    expect(await CobroCerrado.cancel({ userId: 'u1' })).toEqual({ ok: true });
    expect(setPlan).toHaveBeenCalledWith('u1', 'gratis');

    setPlan.mockResolvedValue('error');
    expect(
      (
        await CobroCerrado.start({
          userId: 'u1',
          email: 'a@b.c',
          plan: 'gratis',
          periodo: 'mensual',
          pedido,
        })
      ).kind,
    ).toBe('error');
  });

  it('y no hay portal, ni suscripción, ni nada de lo que desistir', async () => {
    expect(await CobroCerrado.portal({ userId: 'u1', email: 'a@b.c' })).toBeNull();
    expect(await CobroCerrado.estado({ userId: 'u1' })).toEqual({ kind: 'sin-suscripcion' });
    expect(await CobroCerrado.desistir({ userId: 'u1' })).toEqual({ kind: 'fuera-de-plazo' });
    expect(await CobroCerrado.programarBaja({ userId: 'u1', seguir: false })).toEqual({
      ok: true,
    });
  });
});
