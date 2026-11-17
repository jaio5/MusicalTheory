/**
 * Hablar con la API de Stripe: la versión fijada, la petición y la lectura de lo
 * que contesta.
 *
 * Aparte de `stripe.ts` para que lo usen el cobrador y lo que devuelve dinero
 * (`reembolso.ts`) sin importarse el uno al otro.
 */

const API = 'https://api.stripe.com/v1';

/**
 * La versión de la API de Stripe con la que se habla, **fijada**.
 *
 * Sin la cabecera `Stripe-Version`, Stripe contesta con la versión por defecto de
 * la cuenta, que es la del día en que se abrió y se cambia desde el panel. Y la
 * forma de los objetos depende de ella: desde `2025-03-31.basil` la factura ya no
 * trae `subscription` sino `parent.subscription_details.subscription`, y el cargo
 * ya no trae `invoice`. Lo que lee el webhook está escrito para esta versión; con
 * otra, los avisos de factura no encontrarían su suscripción y se ignorarían sin
 * decir nada.
 *
 * **El endpoint del webhook tiene que crearse con esta misma versión**: los
 * avisos llegan con la del endpoint, no con la de las peticiones. Si llega uno con
 * otra, el webhook lo escribe en el registro (`docs/DESPLIEGUE.md`).
 */
export const VERSION_DE_STRIPE = '2026-10-28.endive';

export interface Contestado {
  readonly status: number;
  readonly body: Record<string, unknown>;
}

/**
 * Cuánto se espera a Stripe como mucho en cada petición.
 *
 * Sin tope, una petición colgada tenía a su función esperando hasta que Vercel la
 * matara, y con ella el candado de los reembolsos sin soltar; y una función que
 * pasara de los quince minutos del candado (`CADUCIDAD_DEL_CANDADO_MS`) dejaría
 * entrar a otra con ella aún devolviendo. Veinticinco segundos sobran para una
 * API que suele contestar en menos de uno, y una devolución son unas pocas
 * peticiones en fila.
 */
export const TIEMPO_MAXIMO_DE_STRIPE_MS = 25_000;

/**
 * Ir a la API de Stripe y volver con lo que diga, o con nulo si no se ha podido.
 *
 * Nulo es la red caída, el tiempo agotado (`TIEMPO_MAXIMO_DE_STRIPE_MS`) o un
 * cuerpo que no es JSON. **Un tiempo agotado no dice que Stripe no lo haya hecho**:
 * quien corta lo pregunta después (`cortar` en `stripe.ts`).
 *
 * **El estado se devuelve**, y no solo «ha ido bien»: un 404 al buscar una
 * suscripción no es un fallo, es que ya no existe, y eso cambia lo que se hace
 * después.
 *
 * La clave se lee en cada llamada y no al cargar el módulo, porque en desarrollo
 * el `.env` puede aparecer después de que Next haya importado esto.
 */
async function stripeIrY(url: string, init: RequestInit): Promise<Contestado | null> {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_DE_STRIPE_MS),
      headers: {
        // Sin clave se manda vacía y Stripe contesta 401, que es «no se ha podido»:
        // le pasa al webhook, que puede tener su secreto sin tener la clave.
        Authorization: `Bearer ${process.env['STRIPE_SECRET_KEY'] ?? ''}`,
        'Stripe-Version': VERSION_DE_STRIPE,
        ...init.headers,
      },
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  } catch {
    return null;
  }
}

/** Si Stripe ha contestado que sí. */
export function bien(respuesta: Contestado | null): respuesta is Contestado {
  return respuesta !== null && respuesta.status >= 200 && respuesta.status < 300;
}

/**
 * Una llamada a la API de Stripe.
 *
 * Con `application/x-www-form-urlencoded`, que es lo que espera: la API de
 * Stripe no acepta JSON en el cuerpo.
 *
 * Con `clave`, la cabecera `Idempotency-Key`: lo que mueve dinero —un
 * reembolso— se manda con una, y si la misma petición llega dos veces Stripe
 * contesta la primera en vez de devolver dos veces.
 */
export async function stripeFetch(
  path: string,
  form: Record<string, string>,
  method = 'POST',
  clave?: string,
): Promise<Contestado | null> {
  return stripeIrY(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(clave === undefined ? {} : { 'Idempotency-Key': clave }),
    },
    body: new URLSearchParams(form).toString(),
  });
}

/** Una consulta a la API de Stripe. */
export async function stripeGet(path: string): Promise<Contestado | null> {
  return stripeIrY(`${API}${path}`, {});
}

/** Un objeto de una lista de Stripe, o nada. */
export function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null ? (valor as Record<string, unknown>) : null;
}

export function cadena(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' ? valor : null;
}
