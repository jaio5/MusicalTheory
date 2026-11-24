import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Los dos ganchos de Next hacia Sentry (adr/0184): el de arrancar lo prueba
 * `server/rate-limit.test.ts` con lo demás que se avisa al arrancar; aquí, que
 * `register` arranca Sentry y que `onRequestError` le pasa lo atrapado, solo en
 * Node. Y el del navegador, que sin DSN no pide el trozo del SDK.
 */

const errores = vi.hoisted(() => ({
  arrancarSentry: vi.fn(() => Promise.resolve()),
  avisarDeLaPeticion: vi.fn(() => Promise.resolve()),
}));
vi.mock('./server/errores', () => errores);

const navegador = vi.hoisted(() => ({ arrancar: vi.fn() }));
vi.mock('./app/errores-del-navegador', () => navegador);

const CONTEXTO = {
  routerKind: 'App Router',
  routePath: '/x',
  routeType: 'render',
  renderSource: 'server-rendering',
  revalidateReason: undefined,
} as const;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.resetModules();
});

describe('instrumentation.ts', () => {
  it('register arranca Sentry en Node', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('TRUSTED_PROXY_HOPS', '1');
    vi.stubEnv('AUTH_SECRET', 'un-secreto-de-mas-de-treinta-y-dos-caracteres');
    const { register } = await import('./instrumentation');

    await register();

    expect(errores.arrancarSentry).toHaveBeenCalledOnce();
  });

  it('onRequestError pasa el error en Node, y en el borde no', async () => {
    const { onRequestError } = await import('./instrumentation');
    const error = new Error('x');
    const peticion = { path: '/x', method: 'GET', headers: {} };

    vi.stubEnv('NEXT_RUNTIME', 'edge');
    await onRequestError(error, peticion, CONTEXTO);
    expect(errores.avisarDeLaPeticion).not.toHaveBeenCalled();

    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    await onRequestError(error, peticion, CONTEXTO);
    expect(errores.avisarDeLaPeticion).toHaveBeenCalledWith(error, peticion, CONTEXTO);
  });
});

describe('instrumentation-client.ts', () => {
  it('sin DSN no pide el SDK', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await import('./instrumentation-client');
    await vi.dynamicImportSettled();

    expect(navegador.arrancar).not.toHaveBeenCalled();
  });

  it('con DSN lo arranca, con sus trazas', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://k@o1.ingest.de.sentry.io/2');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_TRAZAS', '0.1');
    await import('./instrumentation-client');
    await vi.dynamicImportSettled();

    expect(navegador.arrancar).toHaveBeenCalledWith('https://k@o1.ingest.de.sentry.io/2', '0.1');
  });

  it('si el trozo no llega, no pasa nada', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://k@o1.ingest.de.sentry.io/2');
    navegador.arrancar.mockImplementationOnce(() => {
      throw new Error('sin red');
    });
    await import('./instrumentation-client');
    await vi.dynamicImportSettled();

    expect(navegador.arrancar).toHaveBeenCalledOnce();
  });
});
