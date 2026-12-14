import { NextResponse, type NextRequest } from 'next/server';

import { origenDelDsn } from '@core/errores-sin-datos';

/**
 * Las cabeceras de seguridad, y el número de un solo uso que hace que la CSP
 * sirva de algo.
 *
 * Esta aplicación no carga **nada de fuera**: ni un guion, ni una hoja, ni una
 * fuente, ni una imagen, ni una petición —comprobado recorriendo las cinco
 * pantallas con el navegador—. Lo único que viaja fuera son símbolos a la ruta
 * de la IA, y eso lo hace el servidor. Así que la política puede ser `'self'` y
 * nada más, que es lo más apretado que se puede pedir.
 *
 * **El número va en la cabecera y no `'unsafe-inline'`.** Con `'unsafe-inline'`
 * la política deja de proteger de lo único de lo que protege una CSP: que
 * alguien consiga meter un `<script>` en la página. Aquí hay guiones en línea
 * —el del tema, que aplica el color antes de pintar, y los que Next escribe para
 * ir enviando la página a trozos—, así que hacen falta un número por petición y
 * un `strict-dynamic` para lo que esos guiones carguen después.
 *
 * Next reparte el número solo: al ver uno en la cabecera se lo pone a sus
 * guiones. Al nuestro se lo ponemos en `layout.tsx`, leyendo esta cabecera.
 *
 * **La única excepción es Sentry, y solo si hay DSN** (adr/0184): el navegador
 * le manda los fallos directamente, así que su origen —uno, el del DSN— entra en
 * `connect-src`. Sin `NEXT_PUBLIC_SENTRY_DSN`, `'self'` y nada más.
 *
 * `style-src` sí lleva `'unsafe-inline'`, y no es pereza: Tailwind y React
 * escriben estilos en el atributo `style` de los elementos —el ancho de un
 * bloque, el avance de una barra— y no hay número que valga para eso. Un estilo
 * inyectado puede afear la página; no puede ejecutar nada.
 */
function politica(numero: string, porHttps: boolean): string {
  /*
    `eval` solo mientras se desarrolla, y con una razón concreta.

    El servidor de desarrollo de Next evalúa código para recargar en caliente y
    para dibujar su panel de errores. Sin esto, `pnpm dev` llena la consola de
    quejas de la política en pantallas que en producción no se quejan —medido:
    el repaso—, y una consola con ruido es una consola que se deja de mirar.

    En lo que se sirve de verdad no entra: ahí no hay `eval` que valga.
  */
  const enDesarrollo = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  const sentry = origenDelDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${numero}' 'strict-dynamic'${enDesarrollo}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // El audio grabado se reproduce desde un `blob:` del propio equipo.
    "media-src 'self' blob:",
    "font-src 'self'",
    // El único marco de fuera: el vídeo de una canción que se sigue en /tocar, y
    // solo cuando se pide. Va a `youtube-nocookie.com` y no carga su guion aquí:
    // se le habla con `postMessage` (adr/0207). `default-src 'self'` ya cerraba
    // cualquier otro marco; esto abre ese y deja cerrados los demás.
    'frame-src https://www.youtube-nocookie.com',
    `connect-src 'self'${sentry === null ? '' : ` ${sentry}`}`,
    // Nada de `<object>`, `<embed>` ni applets, que no se usan.
    "object-src 'none'",
    // Ni formularios que salgan fuera, ni esta página metida en el marco de
    // otra: es lo que evita que alguien la enmarque y recoja las pulsaciones.
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    // Que el navegador suba a https lo que se le haya colado en http. **Solo si
    // la página llegó por https**: servida por http desde otra dirección —el
    // Docker de casa abierto en el móvil, `http://192.168.1.20:3000`— pedía cada
    // guion y cada hoja por https a un servidor que no lo habla, y la portada se
    // quedaba sin dieciocho recursos con `ERR_SSL_PROTOCOL_ERROR`. En
    // `localhost` no se notaba porque el navegador lo exime.
    ...(porHttps ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/**
 * Si quien mira la página la recibió por https.
 *
 * Tres maneras de saberlo, y vale cualquiera: la propia petición, la cabecera
 * que pone el proxy que hace el TLS —Caddy y Vercel la ponen solos; nginx, con
 * `proxy_set_header X-Forwarded-Proto $scheme`— y `APP_URL`, que dice cuál es la
 * dirección pública. La cabecera la puede escribir cualquiera, y da igual: lo
 * único que consigue quien mienta es romperse su propia página.
 */
export function llegaPorHttps(request: NextRequest): boolean {
  if (request.nextUrl.protocol === 'https:') {
    return true;
  }
  // Con varios proxies en fila la cabecera trae una lista, y manda el primero:
  // es el que habló con el navegador.
  if (/^\s*https\s*(,|$)/i.test(request.headers.get('x-forwarded-proto') ?? '')) {
    return true;
  }
  return /^\s*https:/i.test(process.env['APP_URL'] ?? '');
}

/** Los métodos que no cambian nada: a estos no se les mira de dónde vienen. */
const SIN_EFECTOS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** El `host` —nombre y puerto— de una dirección, o nulo si no es una dirección. */
function hostDe(direccion: string): string | null {
  try {
    return new URL(direccion).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Los nombres con los que esta aplicación se conoce a sí misma: el de la petición,
 * la cabecera `Host`, la `X-Forwarded-Host` del proxy que hace el TLS —con un
 * nginx que no reenvía `Host`, la petición llega a `127.0.0.1:3000`— y `APP_URL`,
 * que es la dirección pública.
 *
 * Que alguien escriba esas cabeceras a mano no abre nada: un navegador no deja a
 * una página ajena poner `X-Forwarded-Host` sin preguntar antes por CORS, y aquí
 * no se contesta a CORS.
 */
function hostsPropios(request: NextRequest): Set<string> {
  const reenviado = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  return new Set(
    [
      request.nextUrl.host,
      request.headers.get('host'),
      reenviado,
      hostDe(process.env['APP_URL'] ?? ''),
    ]
      .filter((h): h is string => typeof h === 'string' && h !== '')
      .map((h) => h.toLowerCase()),
  );
}

/**
 * Si una ruta es de la API, **leída como la leería quien enruta**: decodificada,
 * sin barras repetidas y sin distinguir mayúsculas.
 *
 * Con `next start`, `/%61pi/plan`, `/api%2Fplan` y `/API/plan` dan 404 y `//api/plan`
 * redirige a `/api/plan` —medido—, así que comparar la ruta tal cual llega no deja
 * pasar nada hoy. Pero lo que haya delante en Vercel, o en otra versión de Next,
 * puede normalizar antes de enrutar, y entonces el filtro miraría una ruta y se
 * atendería otra. Mirar de más no cuesta nada: una ruta así, si no es de la API, da
 * 404 igualmente. Una secuencia `%` rota no se decodifica y se mira tal cual.
 */
function esDeLaApi(pathname: string): boolean {
  let ruta = pathname;
  try {
    ruta = decodeURIComponent(pathname);
  } catch {
    // Tal cual: `%zz` no es nada que un enrutador vaya a leer de otra forma.
  }
  return ruta
    .replace(/\/{2,}/g, '/')
    .toLowerCase()
    .startsWith('/api/');
}

/**
 * **Si una petición que cambia algo en `/api/` la manda otro sitio.**
 *
 * La cookie de sesión de Auth.js va con `SameSite=Lax` por defecto, y eso ya
 * impide que un `fetch` o un formulario de otro sitio la lleve en un `POST`; esto
 * es el cinturón encima de los tirantes para lo que mueve dinero o borra —pagar, cancelar, desistir,
 * borrar la cuenta—, y se pone en todas las rutas que cambian algo porque es más
 * sencillo y más difícil de olvidar que ruta a ruta. Lo que hace:
 *
 * - **`Sec-Fetch-Site` de otro sitio** —`cross-site`, o `same-site`, que es otro
 *   subdominio del mismo dominio— se rechaza. Todos los navegadores de hoy la
 *   mandan, y no la puede escribir una página.
 * - **Un `Origin` que no es el nuestro** se rechaza, también `null`, que es el de
 *   un marco aislado.
 * - **Sin ninguna de las dos** pasa: es el webhook de Stripe, o un `curl`, que no
 *   llevan la cookie de nadie y tienen su propia puerta —la firma, la sesión—.
 */
export function deOtroSitio(request: NextRequest): boolean {
  if (SIN_EFECTOS.has(request.method) || !esDeLaApi(request.nextUrl.pathname)) {
    return false;
  }
  const sitio = request.headers.get('sec-fetch-site');
  if (sitio === 'cross-site' || sitio === 'same-site') {
    return true;
  }
  const origen = request.headers.get('origin');
  if (origen === null) {
    return false;
  }
  const host = hostDe(origen);
  return host === null || !hostsPropios(request).has(host);
}

/**
 * Se llama `proxy` y no `middleware` desde Next 16, que dejó el nombre viejo en
 * desuso: hace lo mismo y lo único que cambian son el fichero y la función
 * (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`).
 * Lo que sí cambia sin decirlo es dónde corre: `proxy` va en Node por defecto,
 * donde el viejo iba en el runtime de borde. Aquí no importa —lo único que usa es
 * `crypto.randomUUID`, que está en los dos—, y no se puede fijar: `runtime` en
 * este fichero es un error.
 */
export function proxy(request: NextRequest) {
  if (deOtroSitio(request)) {
    return NextResponse.json(
      {
        error: {
          code: 'otro-sitio',
          message: 'Esta petición no sale de esta aplicación, así que no se atiende.',
        },
      },
      { status: 403 },
    );
  }

  const numero = crypto.randomUUID().replaceAll('-', '');

  const entrada = new Headers(request.headers);
  entrada.set('x-nonce', numero);

  const respuesta = NextResponse.next({ request: { headers: entrada } });

  respuesta.headers.set('Content-Security-Policy', politica(numero, llegaPorHttps(request)));
  // El navegador no adivina el tipo de un fichero: si el servidor dice que es
  // texto, es texto, aunque parezca un guion.
  respuesta.headers.set('X-Content-Type-Options', 'nosniff');
  // Al salir a otro sitio se manda el dominio, no la dirección entera: por la
  // dirección se sabe qué unidad estabas estudiando.
  respuesta.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Una ventana que abramos o que nos abra no se queda con un puntero a la otra:
  // sin esto, una página ajena abierta desde aquí podía leer `window.opener` y
  // mandar esta pestaña a otra dirección. Aquí no hay ventanas emergentes que lo
  // necesiten —el pago es una navegación entera, no un `window.open`—.
  respuesta.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  /*
    El micrófono, dicho en voz alta.

    Esta aplicación vive del micro, así que se declara; y se declara **solo** el
    micro, que es la manera de decir que la cámara, la ubicación y el resto no se
    piden nunca. Vale también para lo que se incruste dentro, que no hay nada.
  */
  respuesta.headers.set(
    'Permissions-Policy',
    'microphone=(self), camera=(), geolocation=(), payment=(), usb=()',
  );
  /*
    Y un año de https obligatorio. Por http el navegador se la salta, así que en
    el equipo de casa no estorba; publicando es lo que evita la primera visita
    en claro.
  */
  respuesta.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  return respuesta;
}

/**
 * Todo menos lo que sirve Next por su cuenta.
 *
 * Los ficheros de `_next/static` se sirven ya construidos y con su propia caché;
 * pasarlos por aquí solo añade trabajo por petición sin cambiar nada de lo que
 * el navegador hace con ellos.
 */
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
