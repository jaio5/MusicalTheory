import { afterEach, describe, expect, it, vi } from 'vitest';

import { avisarDeLaAveria } from './avisar-de-la-averia';

/**
 * Una pantalla rota, a Sentry solo si hay DSN y solo si el fallo es del
 * navegador: los del servidor llegan con `digest` y ya los ha mandado
 * `onRequestError` (adr/0184).
 */

const navegador = vi.hoisted(() => ({ avisarDelError: vi.fn() }));
vi.mock('./errores-del-navegador', () => navegador);

const DSN = 'https://k@o1.ingest.de.sentry.io/2';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('una avería', () => {
  it('sin DSN no se manda', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    avisarDeLaAveria(new Error('x'));
    await vi.dynamicImportSettled();
    expect(navegador.avisarDelError).not.toHaveBeenCalled();
  });

  it('con DSN, la del navegador se manda y la del servidor no', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    vi.stubEnv('NEXT_PUBLIC_SENTRY_TRAZAS', '');
    const delServidor = Object.assign(new Error('x'), { digest: '123' });
    const delNavegador = new Error('y');

    avisarDeLaAveria(delServidor);
    avisarDeLaAveria(delNavegador);
    await vi.dynamicImportSettled();

    expect(navegador.avisarDelError).toHaveBeenCalledOnce();
    expect(navegador.avisarDelError).toHaveBeenCalledWith(delNavegador, DSN, '');
  });

  it('si el trozo no llega, la avería se ve igual', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    navegador.avisarDelError.mockImplementationOnce(() => {
      throw new Error('sin red');
    });

    expect(() => avisarDeLaAveria(new Error('z'))).not.toThrow();
    await vi.dynamicImportSettled();
  });
});
