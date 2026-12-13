import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMASIADOS_INTENTOS } from '@core/auth-errors';

/**
 * Lo que el navegador hace con la cuenta.
 *
 * No es un envoltorio de `fetch`: aquí se decide **qué se le dice a quien está
 * mirando** cuando algo sale mal, y esas frases son la mitad de la función. Un
 * «no hemos podido» genérico donde el servidor había explicado el motivo obliga a
 * adivinar; y al revés, dejar salir el error crudo del servidor cuenta cosas que
 * no son de nadie.
 *
 * `next-auth/react` se sustituye porque en Node no carga. Lo que se prueba es lo
 * de aquí: cuándo se llama, con qué, y qué se contesta según lo que pase.
 */

const signIn = vi.fn();
const signOut = vi.fn();

vi.mock('next-auth/react', () => ({
  signIn: (...a: unknown[]) => signIn(...a),
  signOut: (...a: unknown[]) => signOut(...a),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

const {
  signInWithPassword,
  registerAccount,
  signOutHere,
  updateAccount,
  deleteAccount,
  billingPortalUrl,
  changePlan,
  mandarOtraVezLaConfirmacion,
  confirmarElCorreo,
  leerMiSuscripcion,
  cambiarMiSuscripcion,
} = await import('./account');

/** Una respuesta de `fetch` como la que da el servidor. */
function respuesta(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchFalso = vi.fn();

beforeEach(() => {
  signIn.mockReset();
  signIn.mockResolvedValue({ error: null });
  signOut.mockReset();
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('entrar', () => {
  it('no recarga la página al entrar', async () => {
    // Una recarga completa perdería la tonalidad detectada y el micro abierto.
    await signInWithPassword('a@b.c', 'contrasena');

    expect(signIn).toHaveBeenCalledWith('credentials', {
      email: 'a@b.c',
      password: 'contrasena',
      redirect: false,
    });
  });

  it('el mensaje de error no dice cuál de los dos campos falló', async () => {
    // Decirlo convertiría la pantalla de entrar en un buscador de cuentas.
    signIn.mockResolvedValue({ error: 'CredentialsSignin' });

    const result = await signInWithPassword('a@b.c', 'mal');

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).not.toMatch(/correo no existe|no registrado/i);
    expect(result.ok === false && result.message).toMatch(/correo o la contraseña/i);
  });

  /**
   * **Pasarse de intentos no es tener la contraseña mal**, y decir que lo es manda
   * a cambiar una contraseña que funciona. El servidor las distingue con su código
   * ([adr/0054](../../docs/adr/0054-entrar-tiene-tope-de-intentos.md)).
   */
  it('pasarse de intentos se dice como lo que es', async () => {
    signIn.mockResolvedValue({ error: 'CredentialsSignin', code: DEMASIADOS_INTENTOS });

    const result = await signInWithPassword('a@b.c', 'la-buena');

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toMatch(/demasiados intentos/i);
    expect(result.ok === false && result.message).not.toMatch(/correo o la contraseña/i);
  });

  it('si la red falla, lo dice sin culpar a las credenciales', async () => {
    signIn.mockRejectedValue(new Error('red'));

    const result = await signInWithPassword('a@b.c', 'contrasena');

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toMatch(/vuelve a intentarlo/i);
  });

  it('salir tampoco recarga', async () => {
    await signOutHere();

    expect(signOut).toHaveBeenCalledWith({ redirect: false });
  });

  // Borrar la cuenta sí se va: no queda nada de la pantalla de antes que guardar.
  it('con destino, se va allí', async () => {
    await signOutHere('/');

    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/' });
  });
});

describe('registrarse', () => {
  it('crea la cuenta y entra con ella, que es lo que espera quien se registra', async () => {
    fetchFalso.mockResolvedValue(respuesta(201, { email: 'a@b.c' }));

    const result = await registerAccount('a@b.c', 'contrasenaLarga', 'Javi');

    expect(result.ok).toBe(true);
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('el nombre solo viaja si lo hay', async () => {
    fetchFalso.mockResolvedValue(respuesta(201, {}));

    await registerAccount('a@b.c', 'contrasenaLarga');

    const enviado = JSON.parse((fetchFalso.mock.calls[0]![1] as { body: string }).body) as Record<
      string,
      unknown
    >;

    expect(enviado).not.toHaveProperty('name');
    // Y sin haber declarado la edad, viaja que no: el servidor no la crea.
    expect(enviado['mayorDe14']).toBe(false);
  });

  it('la edad declarada viaja tal cual', async () => {
    fetchFalso.mockResolvedValue(respuesta(201, {}));

    await registerAccount('a@b.c', 'contrasenaLarga', undefined, true);

    const enviado = JSON.parse((fetchFalso.mock.calls[0]![1] as { body: string }).body) as Record<
      string,
      unknown
    >;
    expect(enviado['mayorDe14']).toBe(true);
  });

  it('usa la frase que ha escrito el servidor, no una genérica', async () => {
    // El servidor ya sabe si el correo está repetido o si la contraseña es corta,
    // y su frase dice qué hacer. Sustituirla por un «no hemos podido» obliga a
    // adivinar.
    fetchFalso.mockResolvedValue(
      respuesta(409, { error: { message: 'Ese correo ya tiene cuenta.' } }),
    );

    const result = await registerAccount('a@b.c', 'contrasenaLarga');

    expect(result.message).toBe('Ese correo ya tiene cuenta.');
  });

  it('si el servidor falla sin explicarse, hay una frase de respaldo', async () => {
    fetchFalso.mockResolvedValue(new Response('vaya', { status: 500 }));

    const result = await registerAccount('a@b.c', 'contrasenaLarga');

    expect(result.ok).toBe(false);
    expect(result.message).toBeTruthy();
  });

  it('si la cuenta se crea pero no se puede entrar, se dice tal cual', async () => {
    // Es un caso raro y confuso: la cuenta existe. Decir «no hemos podido crear
    // la cuenta» haría que se intentara otra vez y saliera «ya existe».
    fetchFalso.mockResolvedValue(respuesta(201, {}));
    signIn.mockResolvedValue({ error: 'algo' });

    const result = await registerAccount('a@b.c', 'contrasenaLarga');

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/creada/i);
  });

  it('sin red, lo dice', async () => {
    fetchFalso.mockRejectedValue(new Error('sin red'));

    expect((await registerAccount('a@b.c', 'contrasenaLarga')).ok).toBe(false);
  });
});

describe('cambiar lo tuyo', () => {
  it('lo que no se manda no se toca', async () => {
    // Mandar `name: ''` sí borra el nombre —vacío es «no lo he dicho»— y no
    // mandarlo lo deja como estaba. Son dos cosas distintas a propósito.
    fetchFalso.mockResolvedValue(respuesta(200, {}));

    await updateAccount({ passwordActual: 'a', passwordNueva: 'bbbbbbbb' });

    const enviado = JSON.parse((fetchFalso.mock.calls[0]![1] as { body: string }).body) as Record<
      string,
      unknown
    >;

    expect(enviado).not.toHaveProperty('name');
    expect(enviado).toHaveProperty('passwordNueva');
  });

  it('usa la frase del servidor cuando la hay', async () => {
    fetchFalso.mockResolvedValue(
      respuesta(403, { error: { message: 'La contraseña actual no es esa.' } }),
    );

    const result = await updateAccount({ passwordActual: 'mal', passwordNueva: 'bbbbbbbb' });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toBe('La contraseña actual no es esa.');
  });

  it('y una de respaldo cuando no', async () => {
    fetchFalso.mockResolvedValue(new Response('', { status: 500 }));

    const result = await updateAccount({ name: 'Otro' });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toBeTruthy();
  });

  it('sin red, no se queda callado', async () => {
    fetchFalso.mockRejectedValue(new Error('sin red'));

    expect((await updateAccount({ name: 'Otro' })).ok).toBe(false);
  });
});

describe('borrar la cuenta', () => {
  it('pide la contraseña, y no cierra la sesion por su cuenta', async () => {
    // Cerrarla es cosa de quien llama: la cookie sigue firmada y viva, y sin
    // cerrarla quien acaba de borrarse se queda con una sesión que apunta a una
    // fila que ya no existe.
    fetchFalso.mockResolvedValue(respuesta(200, {}));

    const result = await deleteAccount('miContrasena');

    const [url, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/cuenta');
    expect(init.method).toBe('DELETE');
    expect(JSON.parse(init.body as string)).toEqual({ password: 'miContrasena' });
    expect(result).toEqual({ ok: true, devolucionAMano: null });
    expect(signOut).not.toHaveBeenCalled();
  });

  /**
   * **Borrada con la devolución a mano** (adr/0183): la pantalla tiene que decir
   * que se le debe, y cuánto si el servidor lo sabe.
   */
  it('dice si la devolución pasa a hacerse a mano, con la cifra si llega bien', async () => {
    fetchFalso.mockResolvedValueOnce(
      respuesta(200, { borrada: true, devolucionAMano: true, centimosAMano: 415 }),
    );
    expect(await deleteAccount('x')).toEqual({ ok: true, devolucionAMano: { centimos: 415 } });

    for (const rara of [undefined, 0, -3, 4.5, '415']) {
      fetchFalso.mockResolvedValueOnce(
        respuesta(200, { borrada: true, devolucionAMano: true, centimosAMano: rara }),
      );
      expect(await deleteAccount('x')).toEqual({ ok: true, devolucionAMano: { centimos: null } });
    }
  });

  it('una respuesta sin cuerpo que leer es un borrado sin nada más que decir', async () => {
    fetchFalso.mockResolvedValueOnce(new Response('', { status: 200 }));
    expect(await deleteAccount('x')).toEqual({ ok: true, devolucionAMano: null });
  });

  it('con la contraseña mal, la frase del servidor', async () => {
    fetchFalso.mockResolvedValue(
      respuesta(403, { error: { message: 'La contraseña no es esa.' } }),
    );

    const result = await deleteAccount('mal');

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toBe('La contraseña no es esa.');
  });

  it('si el servidor no se explica, una de respaldo', async () => {
    fetchFalso.mockResolvedValue(new Response('', { status: 500 }));

    expect((await deleteAccount('x')).ok).toBe(false);
  });

  it('sin red, tampoco se queda callado', async () => {
    fetchFalso.mockRejectedValue(new Error('sin red'));

    expect((await deleteAccount('x')).ok).toBe(false);
  });
});

describe('confirmar el correo', () => {
  it('pedir el enlace otra vez devuelve la frase del servidor', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { message: 'Te hemos mandado otro enlace.' }));

    expect(await mandarOtraVezLaConfirmacion()).toEqual({
      ok: true,
      message: 'Te hemos mandado otro enlace.',
    });
    expect(fetchFalso).toHaveBeenCalledWith('/api/cuenta/verificar', { method: 'POST' });
  });

  it('y si el servidor no la trae, una de casa', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, {}));

    expect((await mandarOtraVezLaConfirmacion()).message).toBe('Te hemos mandado otro enlace.');
  });

  it('si dice que no, por qué: demasiados, o que aquí no hay correo', async () => {
    fetchFalso.mockResolvedValue(
      respuesta(501, { error: { message: 'Esta copia no manda correo.' } }),
    );

    expect(await mandarOtraVezLaConfirmacion()).toEqual({
      ok: false,
      message: 'Esta copia no manda correo.',
    });
  });

  it('sin red, tampoco se queda callado', async () => {
    fetchFalso.mockRejectedValue(new Error('sin red'));

    expect((await mandarOtraVezLaConfirmacion()).ok).toBe(false);
  });

  it('gastar el vale lo manda tal cual', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { confirmado: true }));

    expect(await confirmarElCorreo('abc')).toEqual({ ok: true });
    const [url, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/cuenta/verificar');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ vale: 'abc' });
  });

  it('un vale que ya no sirve dice por qué, y sin red también dice algo', async () => {
    fetchFalso.mockResolvedValue(respuesta(400, { error: { message: 'Ese enlace ya no sirve.' } }));
    expect(await confirmarElCorreo('abc')).toEqual({
      ok: false,
      message: 'Ese enlace ya no sirve.',
    });

    fetchFalso.mockRejectedValue(new Error('sin red'));
    expect(await confirmarElCorreo('abc')).toEqual({
      ok: false,
      message: 'No hemos podido confirmar el correo. Comprueba la conexión.',
    });
  });
});

describe('el portal de la pasarela', () => {
  it('devuelve la direccion cuando la hay', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { url: 'https://portal' }));

    expect(await billingPortalUrl()).toBe('https://portal');
  });

  it('nulo y no un error cuando no la hay', async () => {
    // No tener facturas que mirar es lo normal en una cuenta que nunca ha
    // pagado, y en una copia sin pasarela puesta lo es siempre.
    fetchFalso.mockResolvedValue(respuesta(200, {}));

    expect(await billingPortalUrl()).toBeNull();
  });

  it('una direccion vacia cuenta como no tenerla', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { url: '' }));

    expect(await billingPortalUrl()).toBeNull();
  });

  it('y si el servidor falla o no hay red, tambien nulo', async () => {
    fetchFalso.mockResolvedValue(new Response('', { status: 500 }));
    expect(await billingPortalUrl()).toBeNull();

    fetchFalso.mockRejectedValue(new Error('sin red'));
    expect(await billingPortalUrl()).toBeNull();
  });
});

describe('cambiar de plan', () => {
  it('con el cobrador de hoy, el plan cambia y ya', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { kind: 'listo', plan: 'medio' }));

    expect(await changePlan('medio')).toEqual({ kind: 'listo', plan: 'medio' });
  });

  it('manda el periodo: al mes si no se dice, al año si se pide', async () => {
    fetchFalso.mockResolvedValue(respuesta(200, { kind: 'listo', plan: 'basico' }));

    await changePlan('basico');
    await changePlan('basico', 'anual');

    const cuerpos = fetchFalso.mock.calls.map(
      (c) => JSON.parse((c[1] as RequestInit).body as string) as unknown,
    );
    expect(cuerpos).toEqual([
      { plan: 'basico', periodo: 'mensual' },
      { plan: 'basico', periodo: 'anual' },
    ]);
  });

  it('contempla el «vete a pagar a otro sitio» que hoy no llega nunca', async () => {
    // Es la forma que tendrá con Stripe, y dejarla escrita ahora cuesta cuatro
    // líneas y evita tocar esto entonces.
    fetchFalso.mockResolvedValue(respuesta(200, { kind: 'ir-a-pagar', url: 'https://pago' }));

    expect(await changePlan('medio')).toEqual({ kind: 'ir-a-pagar', url: 'https://pago' });
  });

  it('un plan que el servidor no reconoce se lee como el de siempre', async () => {
    // Nunca deja la pantalla sin plan: `planOf` traduce lo que no encaje.
    fetchFalso.mockResolvedValue(respuesta(200, { kind: 'listo', plan: 'inventado' }));

    expect((await changePlan('medio')).kind).toBe('listo');
  });

  it('usa la frase del servidor cuando se niega', async () => {
    fetchFalso.mockResolvedValue(respuesta(403, { error: { message: 'Hace falta una cuenta.' } }));

    const result = await changePlan('medio');

    expect(result).toEqual({ kind: 'error', message: 'Hace falta una cuenta.' });
  });

  it('y una de respaldo cuando no se explica, o no hay red', async () => {
    fetchFalso.mockResolvedValue(new Response('', { status: 500 }));
    expect((await changePlan('medio')).kind).toBe('error');

    fetchFalso.mockRejectedValue(new Error('sin red'));
    expect((await changePlan('medio')).kind).toBe('error');
  });
});

describe('lo declarado al pagar', () => {
  it('viaja con la versión de las condiciones de este paquete', async () => {
    const { VERSION_DE_LAS_CONDICIONES } = await import('@core/billing');
    fetchFalso.mockResolvedValue(respuesta(200, { kind: 'ir-a-pagar', url: 'https://pago' }));

    await changePlan('medio', 'anual', { empezarYa: true, mayorDeEdad: true });

    expect(JSON.parse((fetchFalso.mock.calls[0]![1] as RequestInit).body as string)).toEqual({
      plan: 'medio',
      periodo: 'anual',
      empezarYa: true,
      mayorDeEdad: true,
      condiciones: VERSION_DE_LAS_CONDICIONES,
    });
  });
});

describe('tu suscripción', () => {
  it('viva, con sus fechas, y lo que no es una fecha se queda en nulo', async () => {
    fetchFalso.mockResolvedValue(
      respuesta(200, {
        estado: 'viva',
        seCancelaEl: '2026-12-17T09:00:00.000Z',
        renuevaEl: 3,
        desistirHasta: '',
      }),
    );
    expect(await leerMiSuscripcion()).toEqual({
      estado: 'viva',
      seCancelaEl: '2026-12-17T09:00:00.000Z',
      renuevaEl: null,
      desistirHasta: null,
    });
    expect(fetchFalso).toHaveBeenCalledWith('/api/suscripcion');
  });

  it('sin suscripción, o sin saber', async () => {
    fetchFalso.mockResolvedValueOnce(respuesta(200, { estado: 'sin-suscripcion' }));
    expect(await leerMiSuscripcion()).toEqual({ estado: 'sin-suscripcion' });
    fetchFalso.mockResolvedValueOnce(respuesta(200, { estado: 'no-se-sabe' }));
    expect(await leerMiSuscripcion()).toEqual({ estado: 'no-se-sabe' });
    fetchFalso.mockResolvedValueOnce(respuesta(401, { error: {} }));
    expect(await leerMiSuscripcion()).toEqual({ estado: 'no-se-sabe' });
    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect(await leerMiSuscripcion()).toEqual({ estado: 'no-se-sabe' });
  });

  it('cancelar, seguir o desistir, con la frase del servidor si no sale', async () => {
    fetchFalso.mockResolvedValueOnce(respuesta(200, { ok: true }));
    expect(await cambiarMiSuscripcion('cancelar')).toEqual({ ok: true });
    expect(JSON.parse((fetchFalso.mock.calls[0]![1] as RequestInit).body as string)).toEqual({
      accion: 'cancelar',
    });

    fetchFalso.mockResolvedValueOnce(
      respuesta(409, { error: { code: 'fuera-de-plazo', message: 'Ya no se puede desistir.' } }),
    );
    expect(await cambiarMiSuscripcion('desistir')).toEqual({
      ok: false,
      message: 'Ya no se puede desistir.',
    });

    fetchFalso.mockRejectedValueOnce(new Error('sin red'));
    expect((await cambiarMiSuscripcion('seguir')).ok).toBe(false);
  });
});
