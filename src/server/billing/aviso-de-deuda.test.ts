import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Mail } from '../mail/port';
import type { Deuda } from '../reembolsos';

/**
 * El aviso de una devolución que hacer a mano (adr/0183): al registro siempre, y
 * al titular por correo si hay a quién y por dónde. **Nada de la cuenta**: es lo
 * que se acaba de borrar.
 */

const enviados: Mail[] = [];
const correo = {
  name: 'de prueba',
  sends: true,
  send: vi.fn(async (mail: Mail) => {
    enviados.push(mail);
    return true;
  }),
};
vi.mock('../mail', () => ({ mailer: () => correo }));

const { avisarDeLaDeuda, cartaDeLaDeuda } = await import('./aviso-de-deuda');

const DEUDA: Deuda = {
  cliente: 'cus_1',
  suscripcion: 'sub_1',
  pago: 'pi_1',
  importe: 415,
  moneda: 'eur',
  motivo: 'baja',
  fallo: 'charge_disputed',
  cortadaEl: new Date('2026-11-17T09:00:00Z'),
};
const SIN_SABER: Deuda = {
  ...DEUDA,
  cliente: null,
  pago: null,
  importe: null,
  moneda: null,
  fallo: null,
};

beforeEach(() => {
  enviados.length = 0;
  correo.sends = true;
  correo.send.mockClear();
  process.env['TITULAR_CORREO'] = 'titular@caos.test';
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  delete process.env['TITULAR_CORREO'];
  vi.restoreAllMocks();
});

describe('el aviso de una devolución a mano', () => {
  it('va al registro con los identificadores, y al titular por correo', async () => {
    await avisarDeLaDeuda([DEUDA, SIN_SABER]);

    expect(console.warn).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('suscripción sub_1, cliente cus_1, pago pi_1, 415 eur'),
    );
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('sin cliente, pago sin identificar, importe sin calcular'),
    );
    expect(enviados).toHaveLength(1);
    expect(enviados[0]!.to).toBe('titular@caos.test');
    expect(enviados[0]!.text).toContain('fallo charge_disputed');
    expect(enviados[0]!.text).toContain('docs/PARA-PUBLICAR.md');
  });

  it('sin titular o sin correo que salga, solo al registro', async () => {
    delete process.env['TITULAR_CORREO'];
    await avisarDeLaDeuda([DEUDA]);
    process.env['TITULAR_CORREO'] = 'titular@caos.test';
    correo.sends = false;
    await avisarDeLaDeuda([DEUDA]);

    expect(correo.send).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it('si el correo no sale, se dice, y no cambia nada más', async () => {
    correo.send.mockResolvedValueOnce(false);
    await expect(avisarDeLaDeuda([DEUDA])).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('no ha salido'));
  });

  it('la moneda que falte se dice que falta', () => {
    const carta = cartaDeLaDeuda('t@caos.test', [{ ...DEUDA, moneda: null }]);
    expect(carta.text).toContain('415 ¿moneda?');
  });
});
