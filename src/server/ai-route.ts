/**
 * El cuerpo de una ruta de IA, en un solo sitio.
 *
 * `ai-gate.ts` ya había traído aquí **las puertas** —el límite por minuto, el
 * proveedor y el cupo—, que era lo que costaba dinero repetir. Lo que se quedó
 * copiado tres veces fue todo lo demás, y es más de la mitad de cada ruta: leer
 * el cuerpo, validarlo, pedirle al modelo con su reintento, comprobar lo que
 * conteste y decidir qué código HTTP sale de cada final. Cuarenta líneas
 * idénticas en ideas —ya retiradas—, profesor y salidas.
 *
 * No es solo escribir menos. Lo que se repetía eran **decisiones**, y repetidas
 * se separan: cuántos reintentos, qué estado devuelve un modelo que no contesta
 * —502 y no 500, porque el fallo es de un tercero—, qué devuelve uno que
 * contesta algo que no vale, y que la respuesta que se le enseña a nadie pasa
 * por el validador del dominio. Tres copias son tres oportunidades de que una se
 * quede atrás.
 *
 * Lo que cambia de una ruta a otra entra por parámetro, y es poco: cómo se lee
 * la petición, cómo se escribe el prompt, qué esquema se le exige al modelo,
 * cómo se valida lo que vuelve y —si la ruta lo tiene— **qué contestar cuando el
 * modelo no da nada que valga**, el `respaldo`. Con él, la ruta no devuelve los dos
 * 502 de después de la puerta: la pregunta ya está cobrada, y una respuesta
 * construida por el dominio, que diga que lo es, sirve más que la pantalla de
 * error. El bucle de los intentos vive en `ai-intentos.ts`, que es lo que usa
 * también el examen del profesor.
 *
 * **Y hay una ruta que no le pregunta al modelo lo que contesta**: las salidas,
 * cuyas ideas elige el dominio y que solo llaman al modelo para leer tu texto
 * libre (adr/0155). Pasa las mismas puertas de la cuenta con `responderConElDominio`,
 * y solo toca el cupo cuando de verdad llama al modelo. Nada de eso vive aquí, y no puede: los
 * contratos están en `features/*​/contract.ts` y `server/` no importa de un
 * feature —la regla 5, que ESLint vigila en los dos sentidos—.
 */

import { NextResponse } from 'next/server';

import { costeDeUso, peorLlamadaMicros, type UsoDelModelo } from '@core/billing';

import {
  abrirPuertaDeIa,
  comprobarProveedor,
  exigirCorreoConfirmado,
  exigirPlan,
  frenarPorCuenta,
  frenarPorDireccion,
  type ConstructorDeError,
  type SinModelo,
} from './ai-gate';
import { asentarGasto } from './ai-gasto';
import { preguntarAlModelo, type OpcionesDeLaPregunta, type PreguntaAlModelo } from './ai-intentos';
import { configuredModel } from './ai-model';
import { currentSession } from './entitlements';
import type { PuertaDeIa } from './ai-gate';
import type { SlidingWindowRateLimiter } from './rate-limit';
import { readJsonBody } from './request-body';

/**
 * Lo que comparten las dos maneras de contestar: lo que es de HTTP, la cuenta y el
 * cuerpo.
 */
interface RutaConCuenta<Peticion> {
  /**
   * El de cada cuenta cuando no hay base de datos: en memoria y por instancia,
   * cada ruta el suyo. Con base, el contador es una fila compartida.
   */
  readonly limiter: SlidingWindowRateLimiter;
  readonly error: ConstructorDeError;
  /** Qué se está pidiendo, para el cupo y para la frase del plan. */
  readonly puerta: Omit<PuertaDeIa, 'error'>;
  /** Reconstruye la petición campo a campo. Nulo si no vale. */
  readonly parse: (body: unknown) => Peticion | null;
  /**
   * Por qué no vale, cuando hay algo más concreto que decir que la frase de
   * `invalid_request`. Solo se pregunta si `parse` ha dicho que no.
   *
   * Opcional, y es para el caso en que la petición está bien formada y aun así no
   * hay nada que pedir: treinta y un compases y «Continuar» no son «nos falta la
   * progresión», son «ya no cabe otra parte».
   */
  readonly porQueNoVale?: (body: unknown) => string | null;
}

/**
 * Lo que distingue a una ruta que pregunta al modelo de otra.
 *
 * Lo que se le pregunta al modelo y cómo se comprueba —el prompt, el esquema, el
 * validador y el respaldo— está en `PreguntaAlModelo` (`ai-intentos.ts`), que es
 * lo que usa también el examen del profesor. Aquí se añade lo que es de HTTP: el
 * limitador, los errores, la puerta del cupo y cómo se lee el cuerpo.
 */
export interface RutaDeIa<Peticion, Respuesta>
  extends PreguntaAlModelo<Peticion, Respuesta>, RutaConCuenta<Peticion> {}

/**
 * Una ruta **que contesta el dominio** y solo le pide al modelo que lea algo antes,
 * cuando hace falta: las salidas, desde que las ideas las elige el dominio
 * (adr/0155).
 */
export interface RutaDelDominio<Peticion, Respuesta> extends RutaConCuenta<Peticion> {
  /**
   * Si esta petición necesita al modelo: en las salidas, directrices que el
   * diccionario no ha leído. Sin él no se toca ni el cupo ni el techo.
   */
  readonly necesitaElModelo: (peticion: Peticion) => boolean;
  /**
   * Lo que se le pregunta al modelo antes de contestar, ya dentro de la puerta y
   * con el gasto contado: leer el texto libre como una etiqueta del catálogo.
   * **Nunca tira**: si el modelo no sale, la petición sigue sin lo que iba a leer.
   */
  readonly preparar: (peticion: Peticion, opciones: OpcionesDeLaPregunta) => Promise<Peticion>;
  /**
   * Lo que contesta el dominio. `sinModelo` dice por qué no se preguntó al modelo
   * cuando hacía falta —la copia no tiene, se acabó el cupo o el techo de gasto—, y
   * es nulo si no hacía falta o se le preguntó.
   */
  readonly contestar: (peticion: Peticion, sinModelo: SinModelo | null) => Respuesta;
}

/**
 * Deja rastro de que el modelo no ha dado nada que valga, o de que no se le ha
 * podido preguntar.
 *
 * Sin esto, un modelo caído no se veía en ningún registro: el respaldo contesta un
 * 200 y desde fuera todo parece ir bien. **Solo el código, la ruta y el motivo**:
 * ni la pregunta ni las directrices, que son texto de quien lo escribe y un
 * registro no es sitio para él.
 */
function avisarDelFallo(ruta: string, codigo: number, motivo: string): void {
  console.warn(
    `[ia] el modelo no ha dado nada que valga: ruta=${ruta} codigo=${codigo} motivo=${motivo}`,
  );
}

/** La sesión de quien pide, como la devuelve `currentSession`. */
type Sesion = NonNullable<Awaited<ReturnType<typeof currentSession>>>;

/**
 * **La cuenta, su correo, su minuto y el cuerpo**, en ese orden: lo que pasan las
 * dos maneras de contestar después de las capas baratas.
 *
 * - **La cuenta, y su correo confirmado**, antes de leer el cuerpo. Una petición
 *   anónima se contesta 401, y una sin confirmar 403, sin hacer trabajo de dominio
 *   con lo que traiga.
 * - **El límite por minuto de esa cuenta.** Era por dirección y antes de saber
 *   quién pedía, y sin `TRUSTED_PROXY_HOPS` diez anónimas dejaban a todas las
 *   cuentas sin IA.
 * - **El cuerpo**, por el lector acotado: un cuerpo roto, vacío o de cincuenta
 *   megas llega como objeto vacío, y `ruta.parse` contesta nulo, que es el mismo
 *   400 que daba el `catch`. Lo que cambia es que ya no se junta en memoria lo que
 *   no cabe.
 */
async function laCuentaYElCuerpo<Peticion>(
  request: Request,
  ruta: RutaConCuenta<Peticion>,
  ahora: number,
): Promise<
  { readonly cerrada: NextResponse } | { readonly session: Sesion; readonly peticion: Peticion }
> {
  const puerta = { ...ruta.puerta, error: ruta.error };
  const session = await currentSession();
  if (session === null) {
    return { cerrada: NextResponse.json(ruta.error('account_required'), { status: 401 }) };
  }

  const sinConfirmar = exigirCorreoConfirmado(puerta, session);
  if (sinConfirmar !== null) {
    return { cerrada: sinConfirmar };
  }

  const porCuenta = await frenarPorCuenta(session.userId, ruta.limiter, ruta.error, ahora);
  if (porCuenta !== null) {
    return { cerrada: porCuenta };
  }

  const body = await readJsonBody(request);
  const peticion = ruta.parse(body);
  if (peticion === null) {
    const motivo = ruta.porQueNoVale?.(body) ?? undefined;
    return {
      cerrada: NextResponse.json(ruta.error('invalid_request', motivo), { status: 400 }),
    };
  }
  return { session, peticion };
}

/** Lo que gasta cada llamada según su `usage`, o su peor caso si no lo dice. */
function contadorDeGasto(feature: PuertaDeIa['feature']): {
  readonly alUsar: (uso: UsoDelModelo | null) => void;
  readonly gastado: () => number;
} {
  const modelo = configuredModel();
  const peor = peorLlamadaMicros(feature, modelo);
  let gastado = 0;
  return {
    alUsar: (uso) => {
      gastado += uso === null ? peor : costeDeUso(uso, modelo);
    },
    gastado: () => gastado,
  };
}

/**
 * Contesta una petición de IA de principio a fin.
 *
 * **El orden de las puertas no es un detalle**, y va de lo que no cuesta nada a
 * lo que cuesta dinero (adr/0114):
 *
 * 1. **La dirección**, en memoria o en una fila: una capa barata con su propia
 *    clave, que para a quien aporrea sin leer ni la sesión.
 * 2. **Que haya modelo**: sin él nada de lo de abajo tiene sentido.
 * 3. **La cuenta, su correo, su minuto y el cuerpo** (`laCuentaYElCuerpo`).
 * 4. **El plan, el techo de gasto y el cupo** (`abrirPuertaDeIa`), que escriben
 *    en la base: lo último antes del modelo.
 *
 * Y después del modelo, **lo gastado de verdad** se asienta en el techo.
 */
export async function responderConModelo<Peticion, Respuesta>(
  request: Request,
  ruta: RutaDeIa<Peticion, Respuesta>,
): Promise<NextResponse> {
  const ahora = Date.now();
  const puerta = { ...ruta.puerta, error: ruta.error };

  const porDireccion = await frenarPorDireccion(request, ruta.error, ahora);
  if (porDireccion !== null) {
    return porDireccion;
  }

  const sinModelo = comprobarProveedor(puerta);
  if (sinModelo !== null) {
    return sinModelo;
  }

  const leida = await laCuentaYElCuerpo(request, ruta, ahora);
  if ('cerrada' in leida) {
    return leida.cerrada;
  }

  const abierta = await abrirPuertaDeIa(puerta, leida.session);
  if (abierta instanceof NextResponse) {
    return abierta;
  }

  const gasto = contadorDeGasto(ruta.puerta.feature);
  const desenlace = await preguntarAlModelo(ruta, leida.peticion, { alUsar: gasto.alUsar });
  if (abierta.reserva !== null) {
    await asentarGasto(abierta.reserva, gasto.gastado());
  }

  if (desenlace.kind === 'error') {
    avisarDelFallo(ruta.puerta.feature, 502, desenlace.fallo);
    return NextResponse.json(ruta.error(desenlace.fallo), { status: 502 });
  }
  if (desenlace.kind === 'respaldo') {
    avisarDelFallo(ruta.puerta.feature, 200, desenlace.fallo);
  }
  return NextResponse.json(desenlace.respuesta);
}

/**
 * Contesta una petición que **responde el dominio**, y solo llama al modelo si la
 * petición lo necesita (adr/0155).
 *
 * Las puertas de quien pide son las de siempre: la dirección, la cuenta, el
 * correo, el minuto, el cuerpo y **el plan, que se comprueba sin gastar nada**
 * (`exigirPlan`): sin el plan, el 402 aunque no haga falta ningún modelo, porque lo
 * que se cobra es la capacidad.
 *
 * Lo que cambia es **el gasto**:
 *
 * - **Si no hace falta el modelo**, contesta el dominio: ni cupo ni techo.
 * - **Si hace falta y la copia no tiene modelo**, contesta el dominio con
 *   `sin-modelo`.
 * - **Si hace falta y lo hay**, la puerta del techo y el cupo (`abrirPuertaDeIa`
 *   con `conDominio`): sin cupo o con el techo, contesta el dominio con su motivo;
 *   si no se ha podido contar, el 503 de siempre. Abierta, se le pregunta al
 *   modelo (`preparar`), se asienta lo gastado y contesta el dominio con lo leído.
 */
export async function responderConElDominio<Peticion, Respuesta>(
  request: Request,
  ruta: RutaDelDominio<Peticion, Respuesta>,
): Promise<NextResponse> {
  const ahora = Date.now();
  const puerta = { ...ruta.puerta, error: ruta.error };

  const porDireccion = await frenarPorDireccion(request, ruta.error, ahora);
  if (porDireccion !== null) {
    return porDireccion;
  }

  const leida = await laCuentaYElCuerpo(request, ruta, ahora);
  if ('cerrada' in leida) {
    return leida.cerrada;
  }
  const { session } = leida;
  let { peticion } = leida;

  const sinPlan = exigirPlan(puerta, session.account);
  if (sinPlan !== null) {
    return sinPlan;
  }

  let porque: SinModelo | null = null;
  if (ruta.necesitaElModelo(peticion)) {
    const abierta =
      comprobarProveedor(puerta) === null
        ? await abrirPuertaDeIa(puerta, session, { conDominio: true })
        : ({ sinModelo: 'sin-modelo' } as const);
    if (abierta instanceof NextResponse) {
      return abierta;
    }
    if ('sinModelo' in abierta) {
      porque = abierta.sinModelo;
      avisarDelFallo(ruta.puerta.feature, 200, porque);
    } else {
      const gasto = contadorDeGasto(ruta.puerta.feature);
      peticion = await ruta.preparar(peticion, { alUsar: gasto.alUsar });
      if (abierta.reserva !== null) {
        await asentarGasto(abierta.reserva, gasto.gastado());
      }
    }
  }

  return NextResponse.json(ruta.contestar(peticion, porque));
}
