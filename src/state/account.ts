'use client';

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import {
  ANONYMOUS,
  DEFAULT_AI_MODEL,
  isSignedIn,
  planOf,
  type Account,
  type EstadoDelCorreo,
  type Periodo,
  type PlanId,
  VERSION_DE_LAS_CONDICIONES,
} from '@core/billing';

import { DEMASIADOS_INTENTOS } from '@core/auth-errors';

import { apiErrorFrom, apiErrorOf } from './api-error';
import { ponerElDuenoDelLienzo } from './dueno-del-lienzo';

/**
 * La cuenta, para el navegador.
 *
 * Aquí es donde vive `next-auth/react`, y en ningún otro sitio. Un `feature` que
 * importase la librería de sesión quedaría atado a ella; importando esto queda
 * atado a `useAccount`, que es tres funciones y un objeto.
 *
 * La cuenta **llega ya resuelta desde el servidor**, por el layout, y no se pide
 * con un `fetch` al montar. Así no hay un primer fotograma en el que todo parece
 * gratis y bloqueado y luego se abre solo, que es exactamente el parpadeo que el
 * avance en `localStorage` evita en la pantalla de aprender.
 *
 * `refresh` vuelve a pedirla cuando algo la ha podido cambiar: cambiar de plan, o
 * gastar una pregunta del cupo.
 */

/**
 * La librería de sesión, **cuando se va a usar y no antes**.
 *
 * Importada arriba, `next-auth/react` viajaba en el paquete de las nueve rutas
 * —7,4 KB comprimidos— porque el proveedor de la cuenta está en el layout, y lo
 * único que se usaba de ella eran `signIn` y `signOut`, que solo corren al pulsar
 * «Entrar» o «Salir». Nadie la necesita para pintar: la cuenta llega resuelta del
 * servidor. Así se descarga al pulsar, que es un instante que ya lleva su
 * «Un momento…», y el resto de visitas no la bajan nunca.
 */
function sesion() {
  return import('next-auth/react');
}

export interface AccountState {
  readonly account: Account;
  /** Si esta copia de la aplicación tiene cuentas configuradas. */
  readonly accounts: boolean;
  readonly signedIn: boolean;
  readonly planName: string;
  readonly refresh: () => Promise<void>;
}

const AccountContext = createContext<AccountState | null>(null);

/**
 * Lo que el layout pone alrededor de la aplicación.
 *
 * No es JSX porque este fichero es `.ts` y no `.tsx`: `state/` es la capa de
 * estado y no la de componentes. `createElement` a pelo para un proveedor sin
 * marcado propio es más honesto que convertir el fichero en un componente.
 */
export function AccountProvider({
  account,
  accounts,
  children,
}: {
  readonly account: Account;
  readonly accounts: boolean;
  readonly children: ReactNode;
}) {
  const [current, setCurrent] = useState(account);

  // Si el servidor vuelve a pintar con otra cuenta —al entrar, al salir, al
  // cambiar de plan— gana la del servidor. Se compara durante el render, que es
  // lo que React recomienda para esto, igual que hacía el ejercicio de tocar al cambiar de
  // escala.
  const [tracked, setTracked] = useState(account);
  if (tracked !== account) {
    setTracked(account);
    setCurrent(account);
  }

  // De quién es el lienzo de componer, que se guarda en este navegador y uno por
  // quien mira: sin esto, quien sale de su cuenta deja su canción a la vista del
  // siguiente. En un efecto y no al pintar porque cambia lo que hay en otro almacén.
  useEffect(() => {
    ponerElDuenoDelLienzo(current.email);
  }, [current.email]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/cuenta', { cache: 'no-store' });
      if (!response.ok) {
        return;
      }
      const body = (await response.json()) as { account?: unknown };
      setCurrent(readAccount(body.account));
    } catch {
      // Sin red se queda lo que había, que es más útil que vaciar la pantalla.
    }
  }, []);

  const value = useMemo<AccountState>(
    () => ({
      account: current,
      accounts,
      signedIn: isSignedIn(current),
      planName: planOf(current.plan).name,
      refresh,
    }),
    [current, accounts, refresh],
  );

  return createElement(AccountContext.Provider, { value }, children);
}

/**
 * La cuenta de quien está mirando.
 *
 * Fuera del proveedor devuelve la anónima en vez de reventar: así un componente
 * se puede probar suelto sin montar medio árbol, y una pantalla mal envuelta
 * enseña candados en vez de una pantalla en blanco.
 */
export function useAccount(): AccountState {
  const state = useContext(AccountContext);
  return (
    state ?? {
      account: ANONYMOUS,
      accounts: false,
      signedIn: false,
      planName: planOf(ANONYMOUS.plan).name,
      refresh: async () => {},
    }
  );
}

/** Interpreta lo que contesta `/api/cuenta`. Lo que no encaje es anónimo. */
function readAccount(raw: unknown): Account {
  if (typeof raw !== 'object' || raw === null) {
    return ANONYMOUS;
  }
  const record = raw as Record<string, unknown>;
  const email = typeof record['email'] === 'string' ? record['email'] : null;
  const name = typeof record['name'] === 'string' && record['name'] !== '' ? record['name'] : null;
  const model = record['aiModel'];
  return {
    email,
    name,
    plan: planOf(record['plan']).id,
    aiModel: typeof model === 'string' && model !== '' ? model : DEFAULT_AI_MODEL,
    aiLeftToday: asCount(record['aiLeftToday']),
    aiLeftMonth: asCount(record['aiLeftMonth']),
    ...asEstadoDelCorreo(record['correo']),
  };
}

const ESTADOS_DEL_CORREO: readonly EstadoDelCorreo[] = ['confirmado', 'por-confirmar', 'sin-envio'];

/**
 * El estado del correo, si llega uno que se conoce. Si no, ninguno: ausente es
 * «no se sabe», y no se da por confirmado lo que no dice serlo.
 */
function asEstadoDelCorreo(value: unknown): { correo?: EstadoDelCorreo } {
  const estado = ESTADOS_DEL_CORREO.find((conocido) => conocido === value);
  return estado === undefined ? {} : { correo: estado };
}

/** Un contador que llega del servidor, o nulo si no viene o no es un número. */
function asCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : null;
}

export type SignInResult = { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Entrar con correo y contraseña.
 *
 * `redirect: false` porque la pantalla ya sabe qué hacer después y una recarga
 * completa perdería la tonalidad detectada y el micro abierto. El mensaje de
 * error no distingue si el correo existe: eso convertiría la pantalla de entrar
 * en un buscador de cuentas.
 */
export async function signInWithPassword(email: string, password: string): Promise<SignInResult> {
  try {
    const { signIn } = await sesion();
    const result = await signIn('credentials', { email, password, redirect: false });
    if (result?.error !== undefined && result.error !== null) {
      // **Pasarse de intentos no es tener la contraseña mal**, y decir que lo es
      // manda a cambiar una contraseña que está bien. El servidor lo distingue con
      // su código y aquí se traduce
      // ([adr/0054](../../docs/adr/0054-entrar-tiene-tope-de-intentos.md)).
      return result.code === DEMASIADOS_INTENTOS
        ? { ok: false, message: 'Demasiados intentos. Espera un minuto y vuelve a probar.' }
        : { ok: false, message: 'El correo o la contraseña no son correctos.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'No hemos podido entrar. Vuelve a intentarlo en un minuto.' };
  }
}

export interface RegisterResult {
  readonly ok: boolean;
  readonly message?: string;
}

/**
 * Una petición con cuerpo JSON, que es la forma de las cuatro de aquí.
 *
 * Eran cuatro copias del mismo `fetch` —mismo encabezado, mismo `JSON.stringify`—
 * y lo único que cambiaba era la dirección, el verbo y qué se manda. Lo que se
 * gana no es escribir menos: es que el día que haya que añadir algo a todas las
 * peticiones de la cuenta haya **un** sitio donde añadirlo.
 */
async function pedir(url: string, method: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/**
 * Crear la cuenta y entrar con ella, que es lo que espera quien se registra.
 *
 * `mayorDe14` es lo que la persona ha declarado en el formulario, y viaja tal
 * cual: quien decide si vale es el servidor (adr/0111). Por defecto, no: sin
 * haberlo dicho no se crea.
 */
export async function registerAccount(
  email: string,
  password: string,
  name?: string,
  mayorDe14 = false,
): Promise<RegisterResult> {
  try {
    const response = await pedir('/api/cuenta', 'POST', {
      email,
      password,
      ...(name === undefined ? {} : { name }),
      mayorDe14,
    });

    if (!response.ok) {
      // `apiErrorFrom` es quien sabe leer el sobre que contestan todas las rutas
      // de esta aplicación. Estaba escrito a mano aquí cuatro veces, una por
      // función, justo en el fichero que aquel módulo decía tener en cuenta.
      return {
        ok: false,
        message: (await apiErrorFrom(response, 'No hemos podido crear la cuenta.')).message,
      };
    }

    const entered = await signInWithPassword(email, password);
    return entered.ok
      ? { ok: true }
      : {
          ok: false,
          message: 'La cuenta está creada, pero no hemos podido entrar. Prueba a entrar.',
        };
  } catch {
    return { ok: false, message: 'No hemos podido crear la cuenta. Vuelve a intentarlo.' };
  }
}

/**
 * Cerrar la sesión.
 *
 * Sin destino se queda en la pantalla —`redirect: false`— y quien llama repinta.
 * Con destino, la librería lleva allí con una navegación completa: es lo que pide
 * borrar la cuenta, donde no queda nada de la pantalla de antes que conservar.
 */
export async function signOutHere(destino?: string): Promise<void> {
  const { signOut } = await sesion();
  await (destino === undefined ? signOut({ redirect: false }) : signOut({ callbackUrl: destino }));
}

export type ProfileResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Cambiar lo tuyo: el nombre, la contraseña, o las dos cosas.
 *
 * Una sola función porque es una sola petición y un solo sitio donde traducir lo
 * que conteste. Los campos van sueltos y opcionales: lo que no se manda no se
 * toca, y por eso mandar `name: ''` sí borra el nombre —vacío es «no lo he
 * dicho»— mientras que no mandarlo lo deja como estaba.
 */
export async function updateAccount(changes: {
  readonly name?: string;
  readonly passwordActual?: string;
  readonly passwordNueva?: string;
}): Promise<ProfileResult> {
  try {
    const response = await pedir('/api/cuenta', 'PATCH', changes);

    if (!response.ok) {
      return {
        ok: false,
        message: (await apiErrorFrom(response, 'No hemos podido guardar el cambio.')).message,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'No hemos podido guardar el cambio. Vuelve a intentarlo.' };
  }
}

/**
 * Lo que se le debe a quien se acaba de borrar y se le devolverá a mano
 * (adr/0183): `centimos` en euros si el servidor lo sabe entero, y nulo si no.
 */
export interface DevolucionAMano {
  readonly centimos: number | null;
}

export type DeleteResult =
  | { readonly ok: true; readonly devolucionAMano: DevolucionAMano | null }
  | { readonly ok: false; readonly message: string };

/**
 * Borra la cuenta. Pide la contraseña, y no tiene vuelta atrás.
 *
 * No cierra la sesión: eso lo hace quien llama, porque la cookie sigue firmada y
 * viva. Sin cerrarla, quien acaba de borrarse se queda con una sesión que apunta
 * a una fila que ya no existe y todo parece roto en vez de parecer cerrado.
 *
 * **Y dice si la devolución ha pasado a hacerse a mano**: la cuenta se ha borrado
 * igualmente, y quien se va tiene que saber que se le debe y que nadie se ha
 * olvidado. Una cifra que no sea un entero positivo no se cree: sin cifra se dice
 * igual, y una mal leída diría que se le debe otra cosa.
 */
export async function deleteAccount(password: string): Promise<DeleteResult> {
  try {
    const response = await pedir('/api/cuenta', 'DELETE', { password });

    if (!response.ok) {
      return {
        ok: false,
        message: (await apiErrorFrom(response, 'No hemos podido borrar la cuenta.')).message,
      };
    }
    return { ok: true, devolucionAMano: await laDevolucionAMano(response) };
  } catch {
    return { ok: false, message: 'No hemos podido borrar la cuenta. Vuelve a intentarlo.' };
  }
}

/** Lo que dice de la devolución la respuesta de borrar, o nulo si no dice nada. */
async function laDevolucionAMano(response: Response): Promise<DevolucionAMano | null> {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (body === null || body['devolucionAMano'] !== true) {
    return null;
  }
  const centimos = body['centimosAMano'];
  return {
    centimos:
      typeof centimos === 'number' && Number.isSafeInteger(centimos) && centimos > 0
        ? centimos
        : null,
  };
}

/** Salga bien o mal, con la frase que hay que leer. */
export interface ResultadoConFrase {
  readonly ok: boolean;
  readonly message: string;
}

/**
 * Pide que manden otra vez el enlace para confirmar el correo.
 *
 * Devuelve la frase del servidor en los dos casos —mandado, o por qué no— porque
 * quien pulsa necesita leer qué ha pasado, y el servidor es quien sabe si esta
 * copia manda correo y cuántos lleva pedidos.
 */
export async function mandarOtraVezLaConfirmacion(): Promise<ResultadoConFrase> {
  const fallo = 'No hemos podido pedir el enlace. Vuelve a intentarlo en un minuto.';
  try {
    const response = await fetch('/api/cuenta/verificar', { method: 'POST' });
    if (!response.ok) {
      return { ok: false, message: (await apiErrorFrom(response, fallo)).message };
    }
    const body = (await response.json()) as { message?: unknown };
    return {
      ok: true,
      message: typeof body.message === 'string' ? body.message : 'Te hemos mandado otro enlace.',
    };
  } catch {
    return { ok: false, message: fallo };
  }
}

/**
 * Gasta el vale del enlace y deja el correo confirmado. No hace falta haber
 * entrado: el enlace se abre donde esté el buzón.
 */
export async function confirmarElCorreo(vale: string): Promise<ProfileResult> {
  const fallo = 'No hemos podido confirmar el correo.';
  try {
    const response = await pedir('/api/cuenta/verificar', 'PUT', { vale });
    if (!response.ok) {
      return { ok: false, message: (await apiErrorFrom(response, fallo)).message };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: `${fallo} Comprueba la conexión.` };
  }
}

/**
 * La dirección del portal de la pasarela, o nulo si no hay ninguna.
 *
 * Nulo y no un error: no tener facturas que mirar es lo normal en una cuenta que
 * nunca ha pagado, y en una copia sin pasarela puesta lo es siempre.
 */
export async function billingPortalUrl(): Promise<string | null> {
  try {
    const response = await fetch('/api/plan', { method: 'PUT' });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { url?: unknown };
    return typeof body.url === 'string' && body.url !== '' ? body.url : null;
  } catch {
    return null;
  }
}

export type ChangePlanResult =
  | { readonly kind: 'listo'; readonly plan: PlanId }
  | { readonly kind: 'ir-a-pagar'; readonly url: string }
  | { readonly kind: 'error'; readonly message: string };

/**
 * Pedir un plan.
 *
 * Contempla ya la respuesta «vete a pagar a otro sitio» aunque el cobrador de
 * hoy no la use nunca: es la forma que tendrá cuando haya Stripe, y dejarla
 * escrita ahora cuesta cuatro líneas y evita tocar esta función entonces.
 *
 * El periodo elige el precio, al mes o al año (adr/0106); el plan es el mismo.
 *
 * Un plan de pago va con lo que se ha declarado en la ventana de pago —que empiece
 * ya y la mayoría de edad— y la versión de las condiciones que se han enseñado,
 * que es la de este paquete (adr/0181): si el servidor tiene otra, lo rechaza.
 */
export async function changePlan(
  plan: PlanId,
  periodo: Periodo = 'mensual',
  declarado?: { readonly empezarYa: boolean; readonly mayorDeEdad: boolean },
): Promise<ChangePlanResult> {
  try {
    const response = await pedir('/api/plan', 'POST', {
      plan,
      periodo,
      ...(declarado === undefined ? {} : { ...declarado, condiciones: VERSION_DE_LAS_CONDICIONES }),
    });
    // Aquí se interpreta el cuerpo una sola vez porque el camino bueno también lo
    // necesita, así que el error se lee con `apiErrorOf` —el de un cuerpo ya
    // interpretado— y no con `apiErrorFrom`, que volvería a leer la respuesta.
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;

    if (!response.ok) {
      return {
        kind: 'error',
        message: apiErrorOf(body, 'No hemos podido cambiar el plan.').message,
      };
    }
    if (body?.['kind'] === 'ir-a-pagar' && typeof body['url'] === 'string') {
      return { kind: 'ir-a-pagar', url: body['url'] };
    }
    return { kind: 'listo', plan: planOf(body?.['plan']).id };
  } catch {
    return { kind: 'error', message: 'No hemos podido cambiar el plan. Vuelve a intentarlo.' };
  }
}

/** Cómo está tu suscripción, como lo cuenta `GET /api/suscripcion`. */
export type MiSuscripcion =
  | { readonly estado: 'sin-suscripcion' | 'no-se-sabe' }
  | {
      readonly estado: 'viva';
      readonly seCancelaEl: string | null;
      readonly renuevaEl: string | null;
      readonly desistirHasta: string | null;
    };

function fechaOnulo(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' ? valor : null;
}

/**
 * Cómo está tu suscripción: si se renueva, si se cancela y cuándo, y hasta cuándo
 * puedes desistir. `no-se-sabe` si el servidor no contesta.
 */
export async function leerMiSuscripcion(): Promise<MiSuscripcion> {
  try {
    const response = await fetch('/api/suscripcion');
    const body = (await response.json()) as Record<string, unknown>;
    if (!response.ok || body['estado'] === 'no-se-sabe') {
      return { estado: 'no-se-sabe' };
    }
    if (body['estado'] !== 'viva') {
      return { estado: 'sin-suscripcion' };
    }
    return {
      estado: 'viva',
      seCancelaEl: fechaOnulo(body['seCancelaEl']),
      renuevaEl: fechaOnulo(body['renuevaEl']),
      desistirHasta: fechaOnulo(body['desistirHasta']),
    };
  } catch {
    return { estado: 'no-se-sabe' };
  }
}

/**
 * Cancelar la suscripción al final de lo pagado, deshacerlo o desistir (adr/0178,
 * adr/0179). Con la frase del servidor si no sale.
 */
export async function cambiarMiSuscripcion(
  accion: 'cancelar' | 'seguir' | 'desistir',
): Promise<ProfileResult> {
  const fallo = 'No hemos podido hacerlo.';
  try {
    const response = await pedir('/api/suscripcion', 'POST', { accion });
    if (!response.ok) {
      return { ok: false, message: (await apiErrorFrom(response, fallo)).message };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: `${fallo} Comprueba la conexión.` };
  }
}
