import { describe, expect, it } from 'vitest';

import {
  baseDeLaCopia,
  correoDePrueba,
  diceSinConfigurar,
  haySesion,
  juntarCookies,
  problemasDeCabeceras,
  RUTAS_PUBLICAS,
  RUTAS_QUE_NO_EXISTEN,
} from './humo-publicada';

/**
 * Lo que decide el humo contra la copia publicada, sin red.
 *
 * Las cabeceras de aquí son una copia de las de `src/proxy.ts`; que las de
 * verdad pasan lo comprueba `src/proxy.humo.test.ts`, que sí puede importarlo.
 */

const POLITICA =
  "default-src 'self'; script-src 'self' 'nonce-abc' 'strict-dynamic'; object-src 'none'; frame-ancestors 'none'";

function delProxy(https: boolean): Headers {
  return new Headers({
    'content-security-policy': `${POLITICA}${https ? '; upgrade-insecure-requests' : ''}`,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'cross-origin-opener-policy': 'same-origin',
    'permissions-policy': 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()',
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
  });
}

function cambiadas(cambios: Record<string, string | null>, https = true): Headers {
  const cabeceras = new Headers(delProxy(https));
  for (const [nombre, valor] of Object.entries(cambios)) {
    if (valor === null) {
      cabeceras.delete(nombre);
    } else {
      cabeceras.set(nombre, valor);
    }
  }
  return cabeceras;
}

describe('la dirección de la copia', () => {
  it('se queda en el origen y pide https', () => {
    expect(String(baseDeLaCopia('https://caos.example.es/aprender?x=1'))).toBe(
      'https://caos.example.es/',
    );
    expect(String(baseDeLaCopia(' http://localhost:3000 '))).toBe('http://localhost:3000/');
    expect(String(baseDeLaCopia('http://127.0.0.1:3000'))).toBe('http://127.0.0.1:3000/');
    expect(baseDeLaCopia('http://caos.example.es')).toMatch(/https/);
    expect(baseDeLaCopia('ftp://localhost')).toMatch(/https/);
    expect(baseDeLaCopia('caos')).toMatch(/no es una dirección/);
    expect(baseDeLaCopia(undefined)).toMatch(/pnpm humo/);
    expect(baseDeLaCopia('  ')).toMatch(/pnpm humo/);
  });
});

describe('las rutas', () => {
  it('las públicas no repiten ninguna, y las que no existen no están entre ellas', () => {
    expect(new Set(RUTAS_PUBLICAS).size).toBe(RUTAS_PUBLICAS.length);
    for (const ruta of RUTAS_QUE_NO_EXISTEN) {
      expect(RUTAS_PUBLICAS).not.toContain(ruta);
    }
  });

  /**
   * Las dos a las que se llega desde un correo, sin sesión: si una de ellas no
   * contesta en la copia publicada, el enlace del buzón lleva a un error y la IA
   * se queda cerrada para quien lo abre.
   */
  it('las que abre un enlace del correo están, y entre ellas confirmar el correo', () => {
    expect(RUTAS_PUBLICAS).toContain('/olvidada');
    expect(RUTAS_PUBLICAS).toContain('/verificar');
  });
});

describe('las cabeceras de seguridad', () => {
  it('las del proxy pasan, por https y por http', () => {
    expect(problemasDeCabeceras(delProxy(true), true)).toEqual([]);
    expect(problemasDeCabeceras(delProxy(false), false)).toEqual([]);
  });

  it('por https pide subir lo que se cuele y un año de HSTS', () => {
    expect(problemasDeCabeceras(delProxy(false), true)).toEqual([
      'Servida por https y la política no pide upgrade-insecure-requests.',
    ]);
    expect(
      problemasDeCabeceras(cambiadas({ 'strict-transport-security': 'max-age=60' }), true),
    ).toEqual(['Strict-Transport-Security falta o dura menos de un año.']);
    expect(
      problemasDeCabeceras(cambiadas({ 'strict-transport-security': null }), true),
    ).toHaveLength(1);
  });

  it('sin política, o con una que no protege, falla', () => {
    expect(problemasDeCabeceras(cambiadas({ 'content-security-policy': null }), true)).toEqual([
      'Falta Content-Security-Policy.',
    ]);
    expect(
      problemasDeCabeceras(cambiadas({ 'content-security-policy': "default-src 'self'" }), false),
    ).toEqual([
      'La política no tiene script-src.',
      "La política no dice frame-ancestors 'none'.",
      "La política no dice object-src 'none'.",
    ]);
    expect(
      problemasDeCabeceras(
        cambiadas({
          'content-security-policy':
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'none'; object-src 'none';",
        }),
        false,
      ),
    ).toEqual([
      'script-src no lleva número de un solo uso.',
      "script-src lleva 'unsafe-inline'.",
      "script-src lleva 'unsafe-eval'.",
    ]);
  });

  it('las demás, por su nombre y con lo que se esperaba', () => {
    const problemas = problemasDeCabeceras(
      cambiadas({
        'x-content-type-options': null,
        'referrer-policy': 'no-referrer',
        'permissions-policy': 'camera=()',
        'x-powered-by': 'Next.js',
      }),
      true,
    );
    expect(problemas).toEqual([
      'x-content-type-options: falta; se espera «nosniff».',
      'referrer-policy: «no-referrer»; se espera «strict-origin-when-cross-origin».',
      'Permissions-Policy no dice microphone=(self).',
      'Permissions-Policy no dice geolocation=().',
      'Lleva X-Powered-By: dice con qué está hecha.',
    ]);
    expect(
      problemasDeCabeceras(cambiadas({ 'permissions-policy': null }), true).filter((p) =>
        p.startsWith('Permissions'),
      ),
    ).toHaveLength(3);
  });
});

describe('las páginas legales', () => {
  it('dicen si les falta el titular', () => {
    expect(diceSinConfigurar('<dd>Sin configurar</dd>')).toBe(true);
    expect(diceSinConfigurar('<dd>Nombre Apellido</dd>')).toBe(false);
    // Las condiciones lo dicen nombrando las variables.
    expect(diceSinConfigurar('<p>Faltan: TITULAR_NOMBRE, TITULAR_NIF.</p>')).toBe(true);
    expect(diceSinConfigurar('<p>un correo de contacto (TITULAR_CORREO).</p>')).toBe(true);
  });
});

describe('las cookies de la entrada', () => {
  it('se juntan, la nueva gana y la vacía se quita', () => {
    const primero = juntarCookies('', ['authjs.csrf-token=abc%7Cdef; Path=/; HttpOnly']);
    expect(primero).toBe('authjs.csrf-token=abc%7Cdef');

    const despues = juntarCookies(`${primero}; otra=1`, [
      'otra=2; Path=/',
      'authjs.callback-url=; Max-Age=0',
      '__Secure-authjs.session-token=x=y; Path=/; Secure',
    ]);
    expect(despues).toBe('authjs.csrf-token=abc%7Cdef; otra=2; __Secure-authjs.session-token=x=y');

    expect(juntarCookies('a=1', ['a=; Max-Age=0'])).toBe('');
  });

  it('saben si hay sesión, también partida en trozos', () => {
    expect(haySesion('a=1; authjs.session-token=x')).toBe(true);
    expect(haySesion('__Secure-authjs.session-token.0=x')).toBe(true);
    expect(haySesion('authjs.csrf-token=x')).toBe(false);
    expect(haySesion('')).toBe(false);
  });
});

describe('el correo de prueba', () => {
  it('lleva la etiqueta delante de la arroba, en el de Resend o en el propio', () => {
    expect(correoDePrueba('k1')).toBe('delivered+humo-k1@resend.dev');
    expect(correoDePrueba('k1', 'yo@caos.es')).toBe('yo+humo-k1@caos.es');
  });
});
