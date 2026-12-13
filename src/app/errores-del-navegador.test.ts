import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Sentry en el navegador (adr/0184): sin consola, sin clics, sin sesiones, sin
 * trazas salvo que se pidan, y todo por las cribas. El SDK es de mentira: aquí
 * se mira qué se le pide.
 */

const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  breadcrumbsIntegration: vi.fn((opciones: unknown) => ({ name: 'Breadcrumbs', opciones })),
}));
vi.mock('@sentry/nextjs', () => sdk);

const DSN = 'https://k@o1.ingest.de.sentry.io/2';

const DE_SERIE = [
  'Console',
  'Breadcrumbs',
  'BrowserSession',
  'CultureContext',
  'BrowserTracing',
  'GlobalHandlers',
  'LinkedErrors',
].map((name) => ({ name }));

afterEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
});

describe('las opciones del navegador', () => {
  it('sin trazas: sin consola, sin sesiones, y las migas sin clics', async () => {
    const { opcionesDelNavegador } = await import('./errores-del-navegador');
    const opciones = opcionesDelNavegador(DSN, undefined);
    const integraciones = (opciones.integrations as (i: { name: string }[]) => unknown[])(
      DE_SERIE,
    ) as { name: string; opciones?: unknown }[];

    expect(integraciones.map((i) => i.name)).toEqual([
      'GlobalHandlers',
      'LinkedErrors',
      'Breadcrumbs',
    ]);
    expect(sdk.breadcrumbsIntegration).toHaveBeenCalledWith(
      expect.objectContaining({ dom: false, sentry: false }),
    );
    expect(opciones).not.toHaveProperty('tracesSampleRate');
    expect(opciones).toMatchObject({
      sendClientReports: false,
      dataCollection: { userInfo: false, cookies: false },
    });
    expect(opciones.beforeSend!({ type: undefined, user: { id: 'u' } }, {})).toEqual({});
    expect(opciones.beforeBreadcrumb!({ category: 'ui.click' })).toBeNull();
    expect(
      opciones.beforeSendSpan!({
        trace_id: 't',
        span_id: 's',
        name: 'x',
        start_timestamp: 0,
        status: 'ok',
        is_segment: true,
        attributes: { 'user.email': 'a@b.es' },
      }),
    ).toMatchObject({ attributes: {} });
  });

  it('con trazas pedidas, vuelve la integración que las hace', async () => {
    const { opcionesDelNavegador } = await import('./errores-del-navegador');
    const opciones = opcionesDelNavegador(DSN, '0.5');
    const nombres = (opciones.integrations as (i: { name: string }[]) => { name: string }[])(
      DE_SERIE,
    ).map((i) => i.name);

    expect(opciones).toMatchObject({ tracesSampleRate: 0.5 });
    expect(nombres).toContain('BrowserTracing');
  });
});

describe('arrancar y avisar', () => {
  it('arranca una vez, y una avería se manda como atrapada', async () => {
    const { arrancar, avisarDelError } = await import('./errores-del-navegador');
    const error = new Error('se rompe');

    arrancar(DSN, undefined);
    avisarDelError(error, DSN, undefined);

    expect(sdk.init).toHaveBeenCalledOnce();
    expect(sdk.captureException).toHaveBeenCalledWith(error, {
      mechanism: { handled: true, type: 'frontera-de-errores' },
    });
  });
});
