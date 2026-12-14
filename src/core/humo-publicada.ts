/**
 * Lo que `pnpm humo https://…` mira de una copia publicada, sin red: las
 * cabeceras, el texto de las páginas legales y las cookies de la entrada.
 *
 * La red la pone `scripts/humo-publicada.ts`; aquí está lo que decide si lo que
 * contestó está bien, para poder probarlo sin servidor. **Lo que se espera es lo
 * que escribe `src/proxy.ts`**: si cambia allí, cambia aquí, y lo dice su test.
 */

/** Las páginas que tienen que contestar 200 a cualquiera, sin sesión. */
export const RUTAS_PUBLICAS = [
  '/',
  '/aprender',
  '/aprender/e1-grados',
  '/aprender/repaso',
  '/aprender/practica',
  '/aprender/simulacro',
  '/componer',
  '/afinar',
  '/tocar',
  '/profesor',
  '/planes',
  '/planes/basico',
  '/registro',
  '/cuenta',
  '/olvidada',
  // A donde lleva el enlace del correo para confirmarlo: sin sesión, porque se
  // abre donde esté el buzón. Sin vale contesta igual, diciendo cómo pedir otro.
  '/verificar',
  '/privacidad',
  '/aviso-legal',
  '/condiciones',
  '/contratacion',
] as const;

/** Direcciones que no existen y tienen que contestar 404, no 200 (adr/0120). */
export const RUTAS_QUE_NO_EXISTEN = ['/no-existe', '/aprender/no-existe'] as const;

/**
 * La base de la copia, sin barra final, o el porqué de que no valga.
 *
 * Solo `https:`, salvo en el propio equipo: lo que se publica sin certificado
 * no tiene micrófono, y probarlo por http diría que todo va bien de una copia
 * que no sirve.
 */
export function baseDeLaCopia(texto: string | undefined): URL | string {
  if (texto === undefined || texto.trim() === '') {
    return 'Falta la dirección: pnpm humo https://tu-dominio';
  }
  let url: URL;
  try {
    url = new URL(texto.trim());
  } catch {
    return `«${texto}» no es una dirección.`;
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    return 'Tiene que ser https: sin certificado no hay micrófono.';
  }
  return new URL(url.origin);
}

/** Qué le falta a la política de contenido, o nada. */
function problemasDeLaPolitica(csp: string, porHttps: boolean): string[] {
  const directivas = new Map(
    csp
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter((partes) => partes[0] !== '')
      .map(([nombre, ...valores]) => [nombre!.toLowerCase(), valores] as const),
  );
  const problemas: string[] = [];
  const guiones = directivas.get('script-src');
  if (guiones === undefined) {
    problemas.push('La política no tiene script-src.');
  } else {
    if (!guiones.some((v) => v.startsWith("'nonce-"))) {
      problemas.push('script-src no lleva número de un solo uso.');
    }
    for (const prohibido of ["'unsafe-inline'", "'unsafe-eval'"]) {
      if (guiones.includes(prohibido)) {
        problemas.push(`script-src lleva ${prohibido}.`);
      }
    }
  }
  if (directivas.get('frame-ancestors')?.join(' ') !== "'none'") {
    problemas.push("La política no dice frame-ancestors 'none'.");
  }
  if (directivas.get('object-src')?.join(' ') !== "'none'") {
    problemas.push("La política no dice object-src 'none'.");
  }
  if (porHttps && !directivas.has('upgrade-insecure-requests')) {
    problemas.push('Servida por https y la política no pide upgrade-insecure-requests.');
  }
  return problemas;
}

/**
 * Lo que falla en las cabeceras de seguridad de una página, o una lista vacía.
 * Son las de `src/proxy.ts`, más que nadie diga con qué está hecha.
 */
export function problemasDeCabeceras(cabeceras: Headers, porHttps: boolean): string[] {
  const problemas: string[] = [];
  const csp = cabeceras.get('content-security-policy');
  if (csp === null) {
    problemas.push('Falta Content-Security-Policy.');
  } else {
    problemas.push(...problemasDeLaPolitica(csp, porHttps));
  }

  const exactas: ReadonlyArray<readonly [string, string]> = [
    ['x-content-type-options', 'nosniff'],
    ['referrer-policy', 'strict-origin-when-cross-origin'],
    ['cross-origin-opener-policy', 'same-origin'],
  ];
  for (const [nombre, esperado] of exactas) {
    const valor = cabeceras.get(nombre);
    if (valor?.toLowerCase() !== esperado) {
      problemas.push(
        `${nombre}: ${valor === null ? 'falta' : `«${valor}»`}; se espera «${esperado}».`,
      );
    }
  }

  const permisos = (cabeceras.get('permissions-policy') ?? '').replace(/\s+/g, '');
  for (const parte of ['microphone=(self)', 'camera=()', 'geolocation=()']) {
    if (!permisos.split(',').includes(parte)) {
      problemas.push(`Permissions-Policy no dice ${parte}.`);
    }
  }

  if (porHttps) {
    const hsts = /max-age=(\d+)/i.exec(cabeceras.get('strict-transport-security') ?? '');
    if (hsts === null || Number(hsts[1]) < 31_536_000) {
      problemas.push('Strict-Transport-Security falta o dura menos de un año.');
    }
  }

  if (cabeceras.has('x-powered-by')) {
    problemas.push('Lleva X-Powered-By: dice con qué está hecha.');
  }
  return problemas;
}

/**
 * Si una página legal dice que le falta algo del titular.
 *
 * Las tres no lo dicen igual: el aviso legal y la privacidad escriben «sin
 * configurar» en el dato, y las condiciones nombran las variables que faltan.
 * Mirando solo lo primero, unas condiciones sin titular pasaban por buenas.
 */
export function diceSinConfigurar(html: string): boolean {
  return /sin configurar|Faltan: TITULAR_|\(TITULAR_[A-Z]+\)/i.test(html);
}

/**
 * Las cookies de unas cabeceras `Set-Cookie`, juntas para mandarlas de vuelta,
 * sumadas a las que ya se tenían: la misma cookie que llega otra vez gana.
 * Una vacía es la librería borrándola, y se quita.
 */
export function juntarCookies(antes: string, nuevas: readonly string[]): string {
  const tarro = new Map<string, string>();
  for (const par of antes.split(';')) {
    const [nombre, ...resto] = par.trim().split('=');
    if (nombre !== undefined && nombre !== '') {
      tarro.set(nombre, resto.join('='));
    }
  }
  for (const cabecera of nuevas) {
    const [par] = cabecera.split(';');
    const [nombre, ...resto] = par!.trim().split('=');
    const valor = resto.join('=');
    if (valor === '') {
      tarro.delete(nombre!);
    } else {
      tarro.set(nombre!, valor);
    }
  }
  return [...tarro].map(([nombre, valor]) => `${nombre}=${valor}`).join('; ');
}

/** Si entre las cookies hay una sesión de Auth.js. */
export function haySesion(cookies: string): boolean {
  return /(^|;\s*)(__Secure-)?authjs\.session-token(\.\d+)?=/.test(cookies);
}

/**
 * Un correo para registrarse que no molesta a nadie.
 *
 * Registrarse manda el enlace de confirmar, así que el correo tiene que existir
 * o cada pasada es un rebote, y los rebotes cuentan contra el remitente. Por
 * defecto, la dirección de pruebas de Resend —que es el proveedor—, que acepta
 * etiquetas y no entrega a nadie. Con `--correo` se usa uno propio, con la
 * etiqueta delante de la arroba.
 */
export function correoDePrueba(marca: string, propio?: string): string {
  const base = propio ?? 'delivered@resend.dev';
  const arroba = base.lastIndexOf('@');
  return `${base.slice(0, arroba)}+humo-${marca}${base.slice(arroba)}`;
}
