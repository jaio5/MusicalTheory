/**
 * El humo contra la copia publicada: lo primero que se pasa después de publicar.
 *
 *     pnpm humo https://tu-dominio
 *     pnpm humo https://tu-dominio --correo=tu+algo@tu-dominio
 *     pnpm humo https://tu-dominio --sin-registro
 *
 * Por HTTP, sin navegador, para poder pasarlo desde cualquier sitio. Mira:
 *
 * - que cada página pública conteste 200 y lo que no existe, 404;
 * - las cabeceras de seguridad de `src/proxy.ts`, y que nadie diga con qué está
 *   hecha;
 * - que por http se suba a https, y que el 3000 de Next no conteste desde fuera:
 *   si contesta, se llega a la aplicación sin pasar por el proxy y
 *   `TRUSTED_PROXY_HOPS` deja de valer;
 * - que el aviso legal, la privacidad y las condiciones no digan «sin configurar»;
 * - que lo que se sirve vaya comprimido (aviso, no fallo);
 * - y que el registro funciona de punta a punta: sin declarar la edad no crea la
 *   cuenta; con ella la crea, se entra, la cuenta es la suya, y **se borra al
 *   terminar**, así que no deja nada en la base.
 *
 * Registrarse manda el correo de confirmar: por defecto va a la dirección de
 * pruebas de Resend, que no entrega a nadie (`correoDePrueba`).
 *
 * El otro humo, `scripts/humo.mjs`, es el de la integración continua: abre cada
 * pantalla en un navegador contra el servidor de casa, sin base de datos. Este
 * es para la copia de verdad, con base y con titular.
 *
 * Lo que decide si algo está bien vive en `src/core/humo-publicada.ts`, con sus
 * tests; aquí solo están las peticiones.
 */

import {
  baseDeLaCopia,
  correoDePrueba,
  diceSinConfigurar,
  haySesion,
  juntarCookies,
  problemasDeCabeceras,
  RUTAS_PUBLICAS,
  RUTAS_QUE_NO_EXISTEN,
} from '../src/core/humo-publicada.ts';

const argumentos = process.argv.slice(2);
const base = baseDeLaCopia(argumentos.find((a) => !a.startsWith('--')));
if (typeof base === 'string') {
  console.error(base);
  process.exit(2);
}
const propio = argumentos.find((a) => a.startsWith('--correo='))?.slice('--correo='.length);
const sinRegistro = argumentos.includes('--sin-registro');
const porHttps = base.protocol === 'https:';

const fallos: string[] = [];
const avisos: string[] = [];
const bien: string[] = [];

/** Una petición que no sigue redirecciones y no espera más de diez segundos. */
function pedir(ruta: string, opciones: RequestInit = {}): Promise<Response> {
  return fetch(new URL(ruta, base), {
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
    ...opciones,
  });
}

async function paginas(): Promise<void> {
  for (const ruta of RUTAS_PUBLICAS) {
    const respuesta = await pedir(ruta);
    await respuesta.arrayBuffer();
    if (respuesta.status !== 200) {
      fallos.push(`${ruta} contesta ${respuesta.status}.`);
    }
  }
  for (const ruta of RUTAS_QUE_NO_EXISTEN) {
    const respuesta = await pedir(ruta);
    await respuesta.arrayBuffer();
    if (respuesta.status !== 404) {
      fallos.push(`${ruta} contesta ${respuesta.status} y no 404.`);
    }
  }
  bien.push(`${RUTAS_PUBLICAS.length} páginas y ${RUTAS_QUE_NO_EXISTEN.length} que no existen.`);
}

async function cabeceras(): Promise<void> {
  const respuesta = await pedir('/', { headers: { 'Accept-Encoding': 'br, zstd, gzip' } });
  await respuesta.arrayBuffer();
  const problemas = problemasDeCabeceras(respuesta.headers, porHttps);
  fallos.push(...problemas);
  if (problemas.length === 0) {
    bien.push('Cabeceras de seguridad.');
  }
  const codificacion = respuesta.headers.get('content-encoding');
  if (codificacion === null) {
    avisos.push('La portada llega sin comprimir.');
  } else {
    bien.push(`Comprimida con ${codificacion}.`);
  }
}

async function legales(): Promise<void> {
  const antes = fallos.length;
  for (const ruta of ['/aviso-legal', '/privacidad', '/condiciones']) {
    const html = await (await pedir(ruta)).text();
    if (diceSinConfigurar(html)) {
      fallos.push(`${ruta} dice «sin configurar»: faltan variables TITULAR_*.`);
    }
  }
  // Solo si ninguna ha fallado: antes se daba por bueno a la vez que se apuntaban los fallos.
  if (fallos.length === antes)
    bien.push('Aviso legal, privacidad y condiciones, sin nada sin configurar.');
}

/** Lo que solo tiene sentido con certificado: subir a https y el 3000 cerrado. */
async function delante(): Promise<void> {
  if (!porHttps) {
    return;
  }
  const enClaro = new URL(base);
  enClaro.protocol = 'http:';
  try {
    const respuesta = await fetch(enClaro, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
    const destino = respuesta.headers.get('location') ?? '';
    if (respuesta.status >= 300 && respuesta.status < 400 && destino.startsWith('https:')) {
      bien.push('Por http se sube a https.');
    } else {
      fallos.push(`Por http contesta ${respuesta.status} sin llevar a https.`);
    }
  } catch {
    avisos.push('Por http no contesta: quien escriba la dirección sin https no llega.');
  }

  const directo = new URL(base);
  directo.protocol = 'http:';
  directo.port = '3000';
  try {
    await fetch(directo, { signal: AbortSignal.timeout(4_000) });
    fallos.push('El puerto 3000 contesta desde fuera: se llega a Next sin pasar por el proxy.');
  } catch {
    bien.push('El 3000 no contesta desde fuera.');
  }
}

async function registro(): Promise<void> {
  if (sinRegistro) {
    avisos.push('El registro no se ha probado (--sin-registro).');
    return;
  }
  const correo = correoDePrueba(Date.now().toString(36), propio);
  const contrasena = `humo-${crypto.randomUUID()}`;
  const json = { 'Content-Type': 'application/json' };

  const menor = await pedir('/api/cuenta', {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ email: correo, password: contrasena, mayorDe14: false }),
  });
  await menor.arrayBuffer();
  if (menor.status !== 400) {
    fallos.push(`Registrarse sin declarar la edad contesta ${menor.status} y no 400.`);
    return;
  }

  const creada = await pedir('/api/cuenta', {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ email: correo, password: contrasena, mayorDe14: true }),
  });
  if (creada.status !== 201) {
    fallos.push(`Registrarse contesta ${creada.status}: ${await creada.text()}`);
    return;
  }

  // Entrar como entra la pantalla: el vale de Auth.js y luego las credenciales.
  const vale = await pedir('/api/auth/csrf');
  let cookies = juntarCookies('', vale.headers.getSetCookie());
  const { csrfToken } = (await vale.json()) as { csrfToken: string };
  const entrada = await pedir('/api/auth/callback/credentials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies },
    body: new URLSearchParams({ csrfToken, email: correo, password: contrasena }),
  });
  await entrada.arrayBuffer();
  cookies = juntarCookies(cookies, entrada.headers.getSetCookie());
  if (!haySesion(cookies)) {
    fallos.push(
      `La cuenta se crea pero no se entra (${entrada.status}). Queda ${correo} en la base.`,
    );
    return;
  }

  const cuenta = (await (await pedir('/api/cuenta', { headers: { Cookie: cookies } })).json()) as {
    account?: { email?: string };
  };
  if (cuenta.account?.email !== correo) {
    fallos.push('Se entra, pero /api/cuenta no dice que la cuenta sea la recién creada.');
  }

  const borrada = await pedir('/api/cuenta', {
    method: 'DELETE',
    headers: { ...json, Cookie: cookies },
    body: JSON.stringify({ password: contrasena }),
  });
  await borrada.arrayBuffer();
  if (borrada.status !== 200) {
    fallos.push(`La cuenta de prueba no se borra (${borrada.status}): queda ${correo} en la base.`);
    return;
  }
  bien.push('Registro: sin edad no crea; con ella crea, entra y se borra.');
}

try {
  await paginas();
  await cabeceras();
  await legales();
  await delante();
  await registro();
} catch (error) {
  fallos.push(
    `No se ha podido terminar: ${error instanceof Error ? error.message : String(error)}`,
  );
}

console.log(`Humo contra ${base.origin}\n`);
for (const linea of bien) console.log(`bien   ${linea}`);
for (const linea of avisos) console.log(`aviso  ${linea}`);
for (const linea of fallos) console.log(`FALLA  ${linea}`);
console.log(
  fallos.length === 0 ? '\nLa copia contesta como se espera.' : `\n${fallos.length} fallos.`,
);
process.exit(fallos.length === 0 ? 0 : 1);
