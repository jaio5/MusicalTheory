import { describe, expect, it } from 'vitest';

import {
  dsnDeLaUE,
  fraccionDeTrazas,
  limpiarEvento,
  limpiarMiga,
  limpiarTramo,
  LARGO_MAXIMO,
  limpiarValor,
  origenDelDsn,
  RECOGER_NADA,
  tacharTexto,
} from './errores-sin-datos';

/**
 * Lo que sale hacia Sentry no lleva datos de nadie (adr/0184).
 *
 * **El test que manda es el primero**: un evento con correo, cookie, IP, clave y
 * el texto libre de Ideas y del profesor metidos por todas partes, limpiado, y
 * buscado entero como texto. Si un cambio del SDK o de las cribas deja pasar
 * algo, sale aquí y no en el panel de Sentry.
 */

const CORREO = 'ana.lopez@ejemplo.es';
const COOKIE = 'authjs.session-token=eyJhbGciOiJkaXIi';
const TEXTO_LIBRE = 'quiero algo triste que suba al final como mi canción de verano';

/** Un evento con todo lo que no puede salir, donde el SDK suele ponerlo. */
function eventoSucio(): Record<string, unknown> {
  return {
    event_id: 'abc123',
    level: 'error',
    message: `no se ha podido mandar a ${CORREO}`,
    user: { id: 'u1', email: CORREO, ip_address: '83.45.12.9' },
    request: {
      method: 'POST',
      url: `https://caos.example/api/salidas?email=${encodeURIComponent(CORREO)}&t=1`,
      headers: {
        cookie: COOKIE,
        authorization: 'Bearer sk-ant-api03-secreto',
        'x-forwarded-for': '83.45.12.9',
      },
      cookies: { 'authjs.session-token': 'eyJhbGciOiJkaXIi' },
      data: { directrices: TEXTO_LIBRE },
      query_string: `email=${CORREO}`,
      env: { REMOTE_ADDR: '83.45.12.9' },
    },
    exception: {
      values: [
        {
          type: 'Error',
          value: `fallo con ${CORREO} desde 2001:db8:85a3:0:0:8a2e:370:7334`,
          stacktrace: {
            frames: [
              { filename: 'app:///ruta.js', vars: { pregunta: TEXTO_LIBRE, cookie: COOKIE } },
            ],
          },
        },
      ],
    },
    extra: { question: TEXTO_LIBRE, nota: `clave rk_live_1234567890abcdef y ${CORREO}` },
    contexts: {
      nextjs: { request_path: `/profesor?q=${encodeURIComponent(TEXTO_LIBRE)}` },
      profundo: { a: { b: { texto: TEXTO_LIBRE, headers: { cookie: COOKIE } } } },
    },
    breadcrumbs: [
      { category: 'console', message: `[cobro] la cuenta de ${CORREO}` },
      { category: 'ui.click', message: 'button.enviar' },
      {
        category: 'fetch',
        data: {
          method: 'POST',
          url: `/api/teacher?correo=${CORREO}`,
          status_code: 500,
          request_body: TEXTO_LIBRE,
          response_body_size: 12,
        },
      },
      { category: 'navigation', data: { from: '/aprender?x=1', to: '/profesor' } },
    ],
  };
}

describe('un evento, limpio', () => {
  it('no lleva correo, cookie, IP, clave ni el texto libre, en ningún sitio', () => {
    const limpio = JSON.stringify(limpiarEvento(eventoSucio()));

    for (const prohibido of [
      CORREO,
      encodeURIComponent(CORREO),
      'eyJhbGciOiJkaXIi',
      'authjs.session-token',
      '83.45.12.9',
      '2001:db8',
      'sk-ant-api03',
      'rk_live_1234567890abcdef',
      TEXTO_LIBRE,
      encodeURIComponent(TEXTO_LIBRE),
      'ip_address',
      'REMOTE_ADDR',
    ]) {
      expect(limpio, `se cuela «${prohibido}»`).not.toContain(prohibido);
    }
  });

  it('y lo que sirve para arreglar el fallo sigue ahí', () => {
    const limpio = limpiarEvento(eventoSucio()) as Record<string, unknown>;

    expect(limpio['event_id']).toBe('abc123');
    expect(limpio['message']).toBe('no se ha podido mandar a [correo]');
    expect(limpio['request']).toEqual({ method: 'POST', url: 'https://caos.example/api/salidas' });
    expect(limpio['user']).toBeUndefined();
    expect(JSON.stringify(limpio['exception'])).toContain('app:///ruta.js');
    expect(limpio['contexts']).toMatchObject({ nextjs: { request_path: '/profesor' } });
  });

  it('las migas: solo navegación y red, sin cuerpos ni consultas', () => {
    const limpio = limpiarEvento(eventoSucio()) as { breadcrumbs: unknown[] };

    expect(limpio.breadcrumbs).toEqual([
      { category: 'fetch', data: { method: 'POST', url: '/api/teacher', status_code: 500 } },
      { category: 'navigation', data: { from: '/aprender', to: '/profesor' } },
    ]);
  });

  it('una petición sin método ni dirección se queda vacía, y lo del SDK no se toca', () => {
    const metadatos = { capturedSpanScope: new (class Ambito {})() };
    const limpio = limpiarEvento({
      request: { headers: { cookie: COOKIE } },
      sdkProcessingMetadata: metadatos,
    }) as Record<string, unknown>;

    expect(limpio['request']).toEqual({});
    expect(limpio['sdkProcessingMetadata']).toBe(metadatos);
  });

  it('no toca el original', () => {
    const sucio = eventoSucio();
    limpiarEvento(sucio);
    expect((sucio['user'] as { email: string }).email).toBe(CORREO);
  });
});

describe('una miga, sola', () => {
  it('sin categoría no sale', () => {
    expect(limpiarMiga({ message: 'algo' })).toBeNull();
  });

  it('de red sin datos sale sin datos', () => {
    expect(limpiarMiga({ category: 'http', message: `GET /x?${CORREO}` })).toEqual({
      category: 'http',
      message: 'GET /x',
      data: {},
    });
  });
});

describe('un tramo de traza', () => {
  it('sin los atributos que son de alguien, y el nombre sin consulta', () => {
    const tramo = limpiarTramo({
      span_id: 'a1',
      name: `GET /api/teacher?correo=${CORREO}`,
      attributes: {
        'http.request.header.cookie': COOKIE,
        'client.address': '83.45.12.9',
        'user.email': CORREO,
        'url.query': `?q=${TEXTO_LIBRE}`,
        'gen_ai.input.messages': TEXTO_LIBRE,
        'http.response.status_code': 500,
        'url.full': `https://caos.example/x?email=${CORREO}`,
      },
    });

    expect(tramo).toEqual({
      span_id: 'a1',
      name: 'GET /api/teacher',
      attributes: { 'http.response.status_code': 500, 'url.full': 'https://caos.example/x' },
    });
  });

  it('sin nombre ni atributos se queda con los atributos vacíos', () => {
    expect(limpiarTramo({ span_id: 'a1' })).toEqual({ span_id: 'a1', attributes: {} });
  });
});

describe('un texto, tachado', () => {
  it('correos, portadores, claves e IPs', () => {
    expect(tacharTexto(`hola ${CORREO}`)).toBe('hola [correo]');
    expect(tacharTexto('Authorization: Bearer abc.def')).toBe('Authorization: Bearer [clave]');
    expect(tacharTexto('whsec_abcdefghij y sk-proj-abcdefghij y re_abcdefghij')).toBe(
      '[clave] y [clave] y [clave]',
    );
    expect(tacharTexto('desde 10.0.0.1')).toBe('desde [ip]');
    // Lo que se parece y no es: un núcleo de Linux y una ruta de pnpm.
    expect(tacharTexto('6.6.114.1-microsoft')).toBe('6.6.114.1-microsoft');
    expect(tacharTexto('.pnpm/@vitest+runner@4.1.11/dist')).toBe(
      '.pnpm/@vitest+runner@4.1.11/dist',
    );
  });

  it('lo muy largo se recorta antes de buscar', () => {
    const tachado = tacharTexto('a'.repeat(200_000));

    expect(tachado).toHaveLength(LARGO_MAXIMO + '…[recortado]'.length);
    expect(tachado.endsWith('…[recortado]')).toBe(true);
    expect(tacharTexto('a'.repeat(LARGO_MAXIMO))).toHaveLength(LARGO_MAXIMO);
  });

  it('la consulta de una dirección o de una ruta, y nada más', () => {
    expect(tacharTexto('https://a.example/b?c=d#e')).toBe('https://a.example/b#e');
    expect(tacharTexto('pide /api/x?y=1 y ya')).toBe('pide /api/x y ya');
    expect(tacharTexto('¿qué? ¿y a las 12:30:45?')).toBe('¿qué? ¿y a las 12:30:45?');
  });
});

describe('un valor cualquiera', () => {
  it('lo que no es texto ni objeto pasa tal cual', () => {
    expect(limpiarValor(42)).toBe(42);
    expect(limpiarValor(null)).toBeNull();
  });

  it('lo demasiado hondo no sale', () => {
    let hondo: Record<string, unknown> = { fin: 'x' };
    for (let i = 0; i < 20; i++) {
      hondo = { dentro: hondo };
    }
    expect(JSON.stringify(limpiarValor(hondo))).toContain('[hondo]');
    expect(JSON.stringify(limpiarValor(hondo))).not.toContain('fin');
    let lista: unknown = [1];
    for (let i = 0; i < 20; i++) {
      lista = [lista];
    }
    expect(JSON.stringify(limpiarValor(lista))).toContain('"[hondo]"');
    expect(limpiarValor(5, 99)).toBe(5);
  });
});

describe('el DSN', () => {
  it('su origen, si es https y lleva clave', () => {
    expect(origenDelDsn('https://k@o1.ingest.de.sentry.io/2')).toBe(
      'https://o1.ingest.de.sentry.io',
    );
    expect(origenDelDsn(' https://k@o1.ingest.de.sentry.io/2 ')).toBe(
      'https://o1.ingest.de.sentry.io',
    );
    expect(origenDelDsn('https://o1.ingest.de.sentry.io/2')).toBeNull();
    expect(origenDelDsn('http://k@o1.ingest.de.sentry.io/2')).toBeNull();
    expect(origenDelDsn('no es una dirección')).toBeNull();
    expect(origenDelDsn('')).toBeNull();
    expect(origenDelDsn(undefined)).toBeNull();
  });

  it('de la UE solo si su ingesta es de .de.sentry.io', () => {
    expect(dsnDeLaUE('https://k@o1.ingest.de.sentry.io/2')).toBe(true);
    expect(dsnDeLaUE('https://k@o1.ingest.us.sentry.io/2')).toBe(false);
    expect(dsnDeLaUE('https://k@o1.ingest.sentry.io/2')).toBe(false);
    expect(dsnDeLaUE(undefined)).toBe(false);
  });
});

describe('las trazas', () => {
  it('entre 0 y 1, y 0 si no se entiende', () => {
    expect(fraccionDeTrazas(undefined)).toBe(0);
    expect(fraccionDeTrazas(' ')).toBe(0);
    expect(fraccionDeTrazas('diez')).toBe(0);
    expect(fraccionDeTrazas('-1')).toBe(0);
    expect(fraccionDeTrazas('0.1')).toBe(0.1);
    expect(fraccionDeTrazas('7')).toBe(1);
  });
});

describe('lo que recoge el SDK', () => {
  it('nada: cada categoría apagada', () => {
    expect(RECOGER_NADA).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      genAI: { inputs: false, outputs: false },
    });
  });
});
