import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Sentry en el servidor: **sin DSN no se carga nada**, y con él cada aviso sale
 * con identificadores y después de contestar (adr/0184).
 *
 * El SDK se sustituye por uno de mentira: lo que se prueba aquí es cuándo se le
 * llama y con qué. Lo que el SDK de verdad deja salir lo prueba
 * `errores.sdk.test.ts`.
 */

const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  captureMessage: vi.fn(),
  captureRequestError: vi.fn(),
  flush: vi.fn(() => Promise.resolve(true)),
}));
vi.mock('@sentry/nextjs', () => sdk);

const despues = vi.hoisted(() => ({ after: vi.fn() }));
vi.mock('next/server', () => despues);

import {
  arrancarSentry,
  avisarASentry,
  avisarDeLaPeticion,
  dsnDelNavegador,
  dsnDelServidor,
  INTEGRACIONES_FUERA,
  lineasDeArranque,
  mandaFallosASentry,
  opcionesDelServidor,
  programar,
  sentryEncendido,
} from './errores';

const DSN_UE = 'https://clave@o1.ingest.de.sentry.io/2';
const DSN_EEUU = 'https://clave@o1.ingest.us.sentry.io/2';

/** Que acaben las promesas sueltas: `programar` importa `next/server` dentro. */
async function esperar(): Promise<void> {
  await new Promise((listo) => setTimeout(listo, 0));
}

/** Lo que `after` recibió, hecho ya: como lo haría Next al contestar. */
async function contestar(): Promise<void> {
  await esperar();
  for (const [tarea] of despues.after.mock.calls) {
    await (tarea as () => Promise<void>)();
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  despues.after.mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('sin DSN', () => {
  it('no hay Sentry, y nada se importa ni se manda', async () => {
    vi.stubEnv('SENTRY_DSN', '');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');

    expect(sentryEncendido()).toBe(false);
    await arrancarSentry();
    avisarASentry({ clave: 'x', mensaje: 'x', ids: {} });
    await esperar();
    await avisarDeLaPeticion(
      new Error('x'),
      { path: '/', method: 'GET', headers: {} },
      {
        routerKind: 'App Router',
        routePath: '/',
        routeType: 'render',
        renderSource: 'server-rendering',
        revalidateReason: undefined,
      },
    );

    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.captureMessage).not.toHaveBeenCalled();
    expect(sdk.captureRequestError).not.toHaveBeenCalled();
    expect(despues.after).not.toHaveBeenCalled();
  });

  it('un DSN que no lo es cuenta como ninguno', () => {
    expect(dsnDelServidor({ SENTRY_DSN: 'http://clave@o1.ingest.de.sentry.io/2' })).toBeNull();
    expect(dsnDelServidor({ SENTRY_DSN: `  ${DSN_UE}  ` })).toBe(DSN_UE);
    expect(dsnDelServidor({})).toBeNull();
  });
});

describe('las opciones', () => {
  it('no recogen nada, no traen trazas y pasan todo por las cribas', () => {
    const opciones = opcionesDelServidor(DSN_UE, { NODE_ENV: 'production' });

    expect(opciones).toMatchObject({
      dsn: DSN_UE,
      environment: 'production',
      includeServerName: false,
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
    });
    expect(opciones).not.toHaveProperty('tracesSampleRate');
    expect(opciones).not.toHaveProperty('release');

    const evento = opciones.beforeSend!(
      { type: undefined, user: { email: 'a@b.es' }, message: 'a@b.es' },
      {},
    );
    expect(evento).toEqual({ message: '[correo]' });
    expect(opciones.beforeBreadcrumb!({ category: 'console', message: 'x' })).toBeNull();
    expect(
      opciones.beforeSendSpan!({
        trace_id: 't',
        span_id: 's',
        name: 'GET /x?y=1',
        start_timestamp: 0,
        status: 'ok',
        is_segment: true,
        attributes: {},
      }),
    ).toMatchObject({ name: 'GET /x' });
  });

  it('quitan la consola, las variables locales y la sesión del proceso de las de serie', () => {
    const integraciones = opcionesDelServidor(DSN_UE, {}).integrations as (
      i: { name: string }[],
    ) => { name: string }[];
    const nombres = integraciones([
      { name: 'Console' },
      { name: 'LocalVariablesAsync' },
      { name: 'ProcessSession' },
      { name: 'Http' },
    ]).map((i) => i.name);

    expect(nombres).toEqual(['Http']);
    expect(INTEGRACIONES_FUERA.has('LocalVariables')).toBe(true);
  });

  it('con Vercel, su entorno y su versión; con SENTRY_TRAZAS, trazas', () => {
    expect(
      opcionesDelServidor(DSN_UE, {
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_SHA: 'abc123',
        SENTRY_TRAZAS: '0.2',
      }),
    ).toMatchObject({ environment: 'preview', release: 'abc123', tracesSampleRate: 0.2 });
    expect(opcionesDelServidor(DSN_UE, {})).toMatchObject({ environment: 'development' });
  });
});

describe('al arrancar', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
  });

  it('arranca el SDK y dice a dónde manda, sin la clave', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await arrancarSentry({ SENTRY_DSN: DSN_UE });

    expect(sdk.init).toHaveBeenCalledWith(expect.objectContaining({ dsn: DSN_UE }));
    expect(info).toHaveBeenCalledWith(
      'sentry-arranque: los fallos del servidor van a o1.ingest.de.sentry.io.',
    );
    expect(info.mock.calls.flat().join()).not.toContain('clave');
    expect(warn).not.toHaveBeenCalled();
  });

  it('y avisa si el DSN no es de la UE', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await arrancarSentry({ SENTRY_DSN: DSN_EEUU });

    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^sentry-region: SENTRY_DSN /));
    expect(lineasDeArranque(DSN_UE)).toHaveLength(1);
  });

  /*
    El caso de Docker: la imagen se construyó con el DSN del navegador y arranca
    sin ninguno. Next escribe `process.env.NEXT_PUBLIC_SENTRY_DSN` al construir;
    en vitest esa forma lee `process.env` al correr, así que se prueba como la
    CSP de `src/proxy.test.ts`: poniendo la variable en el proceso.
  */
  it('sin el del servidor no carga el SDK, pero dice a dónde manda el navegador y si es la UE', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN_EEUU);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await arrancarSentry({});

    expect(sdk.init).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      'sentry-arranque: los fallos del navegador van a o1.ingest.us.sentry.io.',
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^sentry-region: NEXT_PUBLIC_SENTRY_DSN /),
    );
    expect(lineasDeArranque(null, DSN_UE)).toEqual([
      'sentry-arranque: los fallos del navegador van a o1.ingest.de.sentry.io.',
    ]);
  });
});

describe('el DSN del navegador', () => {
  it('es el escrito al construir, y basta para que la política nombre a Sentry', () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', ` ${DSN_UE} `);

    expect(dsnDelNavegador()).toBe(DSN_UE);
    // Sin la variable en el entorno que se pasa: el navegador manda igual.
    expect(mandaFallosASentry({})).toBe(true);
  });

  it('sin él, o con uno que no es DSN, no hay', () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'no-es-un-dsn');
    expect(dsnDelNavegador()).toBeNull();
    expect(mandaFallosASentry({})).toBe(false);
    expect(mandaFallosASentry({ SENTRY_DSN: DSN_UE })).toBe(true);
  });
});

describe('un error de una petición', () => {
  it('va al SDK por captureRequestError', async () => {
    vi.stubEnv('SENTRY_DSN', DSN_UE);
    const error = new Error('se rompe');
    const peticion = { path: '/x', method: 'GET', headers: {} };
    const contexto = {
      routerKind: 'App Router',
      routePath: '/x',
      routeType: 'render',
      renderSource: 'server-rendering',
      revalidateReason: undefined,
    } as const;

    await avisarDeLaPeticion(error, peticion, contexto);

    expect(sdk.captureRequestError).toHaveBeenCalledWith(error, peticion, contexto);
  });
});

describe('un aviso con nombre', () => {
  it('sale después de contestar, con su etiqueta, sus identificadores y su huella', async () => {
    vi.stubEnv('SENTRY_DSN', DSN_UE);

    avisarASentry({
      clave: 'cobro-deuda',
      mensaje: 'cobro: una devolución',
      ids: { suscripcion: 'sub_1', importe: 500 },
      huella: ['cobro-deuda', 'sub_1'],
    });
    await esperar();
    expect(sdk.captureMessage).not.toHaveBeenCalled();
    await contestar();

    expect(sdk.captureMessage).toHaveBeenCalledWith('cobro: una devolución', {
      level: 'error',
      tags: { aviso: 'cobro-deuda' },
      extra: { suscripcion: 'sub_1', importe: 500 },
      fingerprint: ['cobro-deuda', 'sub_1'],
    });
    expect(sdk.flush).toHaveBeenCalledWith(2000);
  });

  it('sin huella se agrupa por la clave, y el nivel puede ser aviso', async () => {
    vi.stubEnv('SENTRY_DSN', DSN_UE);

    avisarASentry({ clave: 'ia-tope-cerca', mensaje: 'ia', ids: {}, nivel: 'warning' });
    await contestar();

    expect(sdk.captureMessage).toHaveBeenCalledWith(
      'ia',
      expect.objectContaining({ level: 'warning', fingerprint: ['ia-tope-cerca'] }),
    );
  });

  it('si el SDK falla, no lanza: lo dice en el registro', async () => {
    vi.stubEnv('SENTRY_DSN', DSN_UE);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    sdk.captureMessage.mockImplementationOnce(() => {
      throw new Error('sin red');
    });

    avisarASentry({ clave: 'cobro-webhook', mensaje: 'x', ids: {} });
    await contestar();

    expect(warn).toHaveBeenCalledWith('sentry-envio: no ha salido el aviso cobro-webhook.');
  });
});

describe('programar', () => {
  it('fuera de una petición, after lanza y se hace en el momento', async () => {
    despues.after.mockImplementation(() => {
      throw new Error('fuera de una petición');
    });
    const tarea = vi.fn(() => Promise.resolve());

    programar(tarea);
    await esperar();

    expect(tarea).toHaveBeenCalledOnce();
  });
});
