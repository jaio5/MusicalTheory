/**
 * La cuenta: quién eres, cómo se crea una y cómo se cambia lo tuyo.
 *
 * `GET` contesta lo mismo que el servidor le pasa a la portada al pintar, y
 * existe para después: cambiar de plan o gastar una pregunta cambia lo que aquí
 * se dice, y la pantalla lo vuelve a pedir sin recargar.
 *
 * `POST` registra. Los errores van con nombre y con frase en español, y ninguno
 * dice si un correo existe: el que ya está registrado y el que se acaba de
 * escribir mal se contestan distinto —hay que poder decir «ese correo ya
 * tiene cuenta»— pero eso solo pasa al registrarse, donde de todas formas se
 * sabría al intentar entrar.
 *
 * `PATCH` cambia el nombre o la contraseña de quien ya ha entrado. Las dos cosas
 * en la misma ruta porque son el mismo recurso —tu cuenta— y separarlas obligaría
 * a repetir la sesión, el límite de intentos y la traducción de errores.
 *
 * `DELETE` borra la cuenta y todo lo que cuelga de ella. Pide la contraseña, como
 * `PATCH`, y no tiene vuelta atrás.
 *
 * El correo **no se cambia aquí**, y no es un olvido: es el identificador de la
 * cuenta y cambiarlo pide confirmar la dirección nueva antes de mover nada. Sin
 * envío de correo eso no se puede hacer, y hacerlo a medias deja cuentas
 * apuntando a buzones que no existen.
 */

import { after, NextResponse } from 'next/server';

import { ANONYMOUS, MIN_PASSWORD_LENGTH } from '@core/billing';
import { configuredModel } from '@server/ai-model';
import { guardarGastoDelCorreo } from '@server/ai-usage';
import { billing } from '@server/billing';
import { MAX_PASSWORD_LENGTH } from '@server/password';
import { authAvailable } from '@server/auth';
import { currentAccount, currentSession } from '@server/entitlements';
import { tooManyRequests } from '@server/api-response';
import { readJsonBody } from '@server/request-body';
import { esperaPorFrecuencia } from '@server/rate-limit-db';
import { SlidingWindowRateLimiter } from '@server/rate-limit';
import { olvidarCuenta } from '@server/metricas';
import { changePassword, createUser, deleteAccount, setName } from '@server/users';
import { mailer } from '@server/mail';
import { mandarConfirmacion } from '@server/verificar-correo';

export const runtime = 'nodejs';

type Sesion = NonNullable<Awaited<ReturnType<typeof currentSession>>>;

/**
 * Cinco registros por minuto y dirección. Crear una cuenta cifra una contraseña,
 * y cifrar una contraseña cuesta cien milisegundos de procesador a propósito:
 * sin límite, esta ruta es la más fácil de usar para tumbar el servidor.
 */
const LIMITE_REGISTRO = { limit: 5, windowMs: 60_000 } as const;
const limiter = new SlidingWindowRateLimiter(LIMITE_REGISTRO);

export async function GET(): Promise<NextResponse> {
  if (!authAvailable()) {
    // Sin cuentas, la anónima, pero con el modelo de verdad: de él salen los
    // cupos que enseña la pantalla de planes, y ahí no hay nada que ocultar.
    return NextResponse.json({
      account: { ...ANONYMOUS, aiModel: configuredModel() },
      accounts: false,
    });
  }
  return NextResponse.json({ account: await currentAccount(), accounts: true });
}

const MENSAJES = {
  'sin-base-de-datos':
    'Esta copia de la aplicación no tiene cuentas. Todo lo demás funciona igual, y tu avance se guarda en este navegador.',
  menor:
    'Para crear una cuenta hace falta tener 14 años o más. Sin cuenta la aplicación funciona igual, con tu avance guardado en este navegador.',
  'correo-invalido': 'Ese correo no parece un correo. Revísalo y vuelve a probar.',
  'contrasena-corta': `La contraseña necesita entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`,
  'ya-existe': 'Ese correo ya tiene cuenta. Entra con ella o usa otro correo.',
  error: 'No hemos podido crear la cuenta. Vuelve a intentarlo en un minuto.',
} as const;

const ESTADOS = {
  'sin-base-de-datos': 501,
  menor: 400,
  'correo-invalido': 400,
  'contrasena-corta': 400,
  'ya-existe': 409,
  error: 500,
} as const;

export async function POST(request: Request): Promise<NextResponse> {
  if (!authAvailable()) {
    return NextResponse.json(
      { error: { code: 'sin-cuentas', message: MENSAJES['sin-base-de-datos'] } },
      { status: 501 },
    );
  }

  // La clave lleva para qué es: registrar y cambiar la cuenta son dos límites
  // distintos, y con la misma clave gastar los intentos de uno gastaría los del
  // otro. En memoria eran dos objetos; compartidos, son dos claves.
  const espera = await esperaPorFrecuencia(request, limiter, 'registro', LIMITE_REGISTRO);
  if (espera !== null) {
    return tooManyRequests(espera);
  }

  // Por el lector acotado como las demás rutas: un cuerpo roto —o uno de cincuenta
  // megas— llega aquí como objeto vacío.
  const record = await readJsonBody(request);

  // Y un cuerpo vacío se rechaza **aquí**, sin bajar a la base de datos.
  // `createUser` contestaría lo mismo —falta el correo—, pero abriría conexión
  // para decirlo: registrar basura no tiene por qué costar una consulta.
  if (Object.keys(record).length === 0) {
    return NextResponse.json(
      { error: { code: 'correo-invalido', message: MENSAJES['correo-invalido'] } },
      { status: 400 },
    );
  }

  const result = await createUser({
    email: record['email'],
    password: record['password'],
    name: record['name'],
    mayorDe14: record['mayorDe14'],
  });

  if (result.kind !== 'ok') {
    return NextResponse.json(
      { error: { code: result.kind, message: MENSAJES[result.kind] } },
      { status: ESTADOS[result.kind] },
    );
  }

  // **El enlace para confirmar el correo**, después de contestar: sin confirmarlo
  // la IA no se abre, y todo lo demás sí. Sin proveedor no se manda nada, y la
  // pantalla de la cuenta dice que aquí no se puede confirmar.
  const correo = mailer();
  if (correo.sends) {
    const userId = result.user.id;
    after(() => mandarConfirmacion(userId, correo));
  }

  // No se entra sola: la pantalla llama a `signIn` después, con las mismas
  // credenciales. Firmar la cookie aquí a mano sería reimplementar la mitad de
  // Auth.js para ahorrar una petición.
  return NextResponse.json({ email: result.user.email, plan: result.user.plan }, { status: 201 });
}

/**
 * Diez cambios por minuto y dirección.
 *
 * Su propio contador y no el de registrar: cambiar la contraseña comprueba la
 * actual, y comprobar una contraseña es exactamente lo que hace quien las prueba
 * a lo bruto. Que gastar los intentos de una cosa no gaste los de la otra es lo
 * que evita que probar contraseñas deje sin poder registrarse a quien comparte
 * salida a internet.
 */
const LIMITE_CUENTA = { limit: 10, windowMs: 60_000 } as const;
const patchLimiter = new SlidingWindowRateLimiter(LIMITE_CUENTA);

const MENSAJES_PATCH = {
  'sin-base-de-datos': MENSAJES['sin-base-de-datos'],
  'contrasena-corta': MENSAJES['contrasena-corta'],
  'no-coincide': 'La contraseña de ahora no es esa. Vuelve a escribirla.',
  error: 'No hemos podido guardar el cambio. Vuelve a intentarlo en un minuto.',
} as const;

const ESTADOS_PATCH = {
  'sin-base-de-datos': 501,
  'contrasena-corta': 400,
  'no-coincide': 403,
  error: 500,
} as const;

/**
 * La sesión que puede tocar la cuenta, ya frenada, o la respuesta que dice por
 * qué no.
 *
 * Cambiar y borrar piden lo mismo —haber entrado, y no estar probando a lo
 * bruto— y lo pedían con nueve líneas calcadas. Lo único que cambia es cómo
 * acaba la frase del 401, porque no es lo mismo pedir la cuenta para cambiar el
 * nombre que para borrarla entera.
 */
async function sesionQuePuedeTocarLaCuenta(
  request: Request,
  paraQue: string,
): Promise<Sesion | NextResponse> {
  const session = await currentSession();
  if (session === null) {
    return NextResponse.json(
      { error: { code: 'sin-sesion', message: `Entra con tu cuenta para ${paraQue}.` } },
      { status: 401 },
    );
  }

  const espera = await esperaPorFrecuencia(request, patchLimiter, 'cuenta', LIMITE_CUENTA);
  if (espera !== null) {
    return tooManyRequests(espera);
  }

  return session;
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const session = await sesionQuePuedeTocarLaCuenta(request, 'cambiar esto');
  if (session instanceof NextResponse) {
    return session;
  }

  const record = await readJsonBody(request);

  // La contraseña primero: si se piden las dos cosas a la vez y la contraseña
  // actual no es la que dice, no se guarda tampoco el nombre. Quien no sabe la
  // contraseña no cambia nada de la cuenta, ni siquiera lo inofensivo.
  if ('passwordNueva' in record) {
    const result = await changePassword(
      session.userId,
      record['passwordActual'],
      record['passwordNueva'],
    );
    if (result.kind !== 'ok') {
      return NextResponse.json(
        { error: { code: result.kind, message: MENSAJES_PATCH[result.kind] } },
        { status: ESTADOS_PATCH[result.kind] },
      );
    }
  }

  if ('name' in record) {
    const user = await setName(session.userId, record['name']);
    if (user === null) {
      return NextResponse.json(
        { error: { code: 'error', message: MENSAJES_PATCH.error } },
        { status: 500 },
      );
    }
  }

  // La cuenta entera y recién leída, para que la pantalla se pinte con lo que hay
  // guardado y no con lo que acaba de escribir quien la usa.
  return NextResponse.json({ account: await currentAccount() });
}

const MENSAJES_DELETE = {
  'sin-base-de-datos': MENSAJES['sin-base-de-datos'],
  'no-coincide': 'La contraseña no es esa. Sin ella no se borra nada.',
  error: 'No hemos podido borrar la cuenta. Vuelve a intentarlo en un minuto.',
  'sin-cancelar':
    'No hemos podido cancelar tu suscripción, así que no hemos borrado nada: borrada la cuenta, te seguiría cobrando. Vuelve a intentarlo en un minuto.',
  'devolucion-pendiente':
    'Tu suscripción ya está cancelada y no se te volverá a cobrar, pero la devolución de lo que no has usado no ha salido todavía. No hemos borrado la cuenta para no perderla: la reintentamos sola, y puedes volver a borrarla dentro de un rato. Si tras unos intentos sigue sin salir, la borraremos igualmente y te la devolveremos a mano.',
} as const;

const ESTADOS_DELETE = {
  'sin-base-de-datos': 501,
  'no-coincide': 403,
  error: 500,
  // El que ha fallado es la pasarela, no nosotros.
  'sin-cancelar': 502,
  'devolucion-pendiente': 502,
} as const;

/**
 * Lo que va entre comprobar la contraseña y borrar, **en este orden** (adr/0114):
 *
 * 1. **Guardar lo gastado del mes por la huella del correo.** Sin esto, borrarse
 *    y volver con el mismo correo devolvía el cupo entero. Va primero porque no
 *    tiene vuelta atrás que deshacer: si luego no se borra, no ha cambiado nada.
 * 2. **Cortar la suscripción en la pasarela y devolver lo no usado** (adr/0077,
 *    adr/0178): primero se para el cobro. Borrar sin cancelar dejaba a Stripe
 *    cobrando cada mes a una cuenta que ya no existe, y sus avisos contestaban
 *    «esa cuenta ya no está». No es el botón de cancelar de «Cuenta», que deja el
 *    plan hasta el final de lo pagado: una cuenta borrada no puede seguir con él,
 *    así que se corta ya y se devuelve la parte de los días que faltan. Si no
 *    sale, no se borra; **tras unos intentos fallidos, sí**, y lo debido pasa a
 *    devolverse a mano (adr/0183): retener el borrado para siempre choca con el
 *    RGPD art. 17. `aMano` lo anota para la respuesta, con cuánto en céntimos
 *    de euro si la pasarela lo sabe entero.
 */
function antesDeBorrar(
  session: Sesion,
  aMano: { devolucion: boolean; centimos: number | null },
): () => Promise<'ok' | 'sin-cancelar' | 'devolucion-pendiente' | 'error'> {
  return async () => {
    const email = session.account.email;
    if (email !== null && !(await guardarGastoDelCorreo(session.userId, email))) {
      return 'error';
    }
    const baja = await billing().cancel({ userId: session.userId });
    if (baja.devolucionPendiente === true) {
      return 'devolucion-pendiente';
    }
    aMano.devolucion = baja.devolucionAMano === true;
    aMano.centimos = baja.centimosAMano ?? null;
    return baja.ok ? 'ok' : 'sin-cancelar';
  };
}

/**
 * Borrar la cuenta.
 *
 * Comparte el contador de `PATCH` a propósito: las dos comprueban la contraseña
 * actual, y comprobar contraseñas es justo lo que hace quien las prueba a lo
 * bruto. Dos contadores separados para lo mismo darían el doble de intentos.
 *
 * Se va con ella el avance, las canciones y el contador de IA. Lo que no se va es
 * lo que nunca estuvo aquí: no hay audio que borrar, porque no sale del
 * equipo. **Y lo que se queda hasta fin de mes**: la huella del correo con el
 * número de preguntas gastadas, que es lo que impide recuperar el cupo
 * borrándose (`antesDeBorrar`).
 */
export async function DELETE(request: Request): Promise<NextResponse> {
  const session = await sesionQuePuedeTocarLaCuenta(request, 'borrarla');
  if (session instanceof NextResponse) {
    return session;
  }

  const record = await readJsonBody(request);

  const aMano: { devolucion: boolean; centimos: number | null } = {
    devolucion: false,
    centimos: null,
  };
  const result = await deleteAccount(
    session.userId,
    record['password'],
    antesDeBorrar(session, aMano),
  );
  if (result !== 'ok') {
    return NextResponse.json(
      { error: { code: result, message: MENSAJES_DELETE[result] } },
      { status: ESTADOS_DELETE[result] },
    );
  }

  // Lo que quedaba de ella en la analítica, que no cuelga de `users` y no se va
  // con el `on delete cascade`: un seudónimo y sus días (adr/0110).
  await olvidarCuenta(session.userId);

  // La cookie sigue firmada y viva, así que la pantalla tiene que cerrar sesión
  // después. Si no, quien acaba de borrarse se queda con una sesión que apunta a
  // una fila que ya no existe: `currentSession` devuelve nulo y todo parece roto
  // en vez de parecer cerrado.
  // **Borrada aunque la devolución no haya salido** (adr/0183): tras unos intentos,
  // lo debido ha pasado a devolverse a mano y la pantalla lo dice, con la cifra si
  // se sabe. Solo el número: ni de qué pago ni de quién, que eso ya no es de nadie
  // que haya entrado.
  if (!aMano.devolucion) {
    return NextResponse.json({ borrada: true });
  }
  return NextResponse.json(
    aMano.centimos === null
      ? { borrada: true, devolucionAMano: true }
      : { borrada: true, devolucionAMano: true, centimosAMano: aMano.centimos },
  );
}
