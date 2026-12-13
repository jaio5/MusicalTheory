import * as Sentry from '@sentry/nextjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { opcionesDelServidor } from './errores';

/**
 * **Lo que sale de verdad del SDK**, con nuestras opciones y sin red (adr/0184).
 *
 * Las cribas se prueban solas en `core/errores-sin-datos.test.ts`; esto prueba
 * que el SDK las usa. Se arranca `@sentry/nextjs` tal cual con un transporte que
 * guarda los sobres en vez de mandarlos, se le da un fallo por el mismo camino
 * que en producción —`captureRequestError`, el de `onRequestError`— con una
 * petición que trae cookie, correo y texto libre, y se busca todo eso en lo que
 * habría salido. **Si una versión nueva del SDK recoge algo más, falla aquí.**
 */

const CORREO = 'ana.lopez@ejemplo.es';
const COOKIE = 'authjs.session-token=eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2';
const TEXTO_LIBRE = 'algo triste que suba al final como mi canción de verano';

const sobres: unknown[] = [];

beforeAll(() => {
  Sentry.init({
    // Con versión, como en Vercel: es lo que abre la sesión del proceso, que
    // lleva el usuario del ámbito sin pasar por las cribas. Sin ella este test
    // pasaba aquí y fallaba en la integración, donde el SDK la saca de `GITHUB_SHA`.
    ...opcionesDelServidor('https://clave@o1.ingest.de.sentry.io/2', {
      NODE_ENV: 'test',
      VERCEL_GIT_COMMIT_SHA: 'una-version',
    }),
    transport: () => ({
      send: (sobre: unknown) => {
        sobres.push(sobre);
        return Promise.resolve({});
      },
      flush: () => Promise.resolve(true),
    }),
  });
});

afterAll(async () => {
  await Sentry.close();
});

describe('el SDK de verdad, con nuestras opciones', () => {
  it('un fallo de una petición sale sin cookie, sin correo, sin IP y sin texto libre', async () => {
    Sentry.addBreadcrumb({ category: 'console', message: `escribió ${CORREO}` });
    Sentry.setUser({ id: 'u1', email: CORREO, ip_address: '83.45.12.9' });

    Sentry.captureRequestError(
      new Error(`no se ha podido con ${CORREO}`),
      {
        path: `/api/salidas?email=${encodeURIComponent(CORREO)}`,
        method: 'POST',
        headers: {
          cookie: COOKIE,
          authorization: 'Bearer sk-ant-api03-secretodeverdad',
          'x-forwarded-for': '83.45.12.9',
          'content-type': 'application/json',
        },
      },
      {
        routerKind: 'App Router',
        routePath: '/api/salidas',
        routeType: 'route',
      },
    );
    Sentry.captureMessage(`la pregunta era: ${TEXTO_LIBRE.slice(0, 0)}`, {
      extra: { question: TEXTO_LIBRE, directrices: TEXTO_LIBRE },
    });
    await Sentry.flush(2000);

    const salido = JSON.stringify(sobres);
    expect(sobres.length).toBeGreaterThan(0);
    // Que de verdad ha salido el fallo, y no un sobre vacío que pasaría el resto.
    expect(salido).toContain('no se ha podido con [correo]');
    expect(salido).toContain('/api/salidas');

    for (const prohibido of [
      CORREO,
      encodeURIComponent(CORREO),
      'eyJhbGciOiJkaXIi',
      'authjs.session-token',
      'sk-ant-api03',
      '83.45.12.9',
      TEXTO_LIBRE,
    ]) {
      expect(salido, `sale «${prohibido}»`).not.toContain(prohibido);
    }
    // Las líneas de código de alrededor sí salen —son de este fichero, que dice
    // `ip_address` arriba—; lo que no sale es el usuario.
    expect(salido).not.toContain('"user":');
  });
});
