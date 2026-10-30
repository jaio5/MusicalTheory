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
 * también el examen del profesor. Nada de eso vive aquí, y no puede: los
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
 * Lo que distingue a una ruta de otra.
 *
 * Lo que se le pregunta al modelo y cómo se comprueba —el prompt, el esquema, el
 * validador y el respaldo— está en `PreguntaAlModelo` (`ai-intentos.ts`), que es
 * lo que usa también el examen del profesor. Aquí se añade lo que es de HTTP: el
 * limitador, los errores, la puerta del cupo y cómo se lee el cuerpo.
 */
export interface RutaDeIa<Peticion, Respuesta> extends PreguntaAlModelo<Peticion, Respuesta> {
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
  /**
   * Lo que contesta el dominio solo cuando **no se llama al modelo** aunque quien
   * pide tiene derecho a ello: la copia no tiene modelo, se le acabó el cupo o la
   * copia llegó a su techo de gasto (adr/0151). No cuesta nada ni gasta cupo.
   *
   * Opcional: sin él, esos casos contestan su 503 o su 429 de siempre. Nulo es «no
   * tengo nada que decir», y sale el error. Las puertas de la cuenta, del correo y
   * del plan siguen delante.
   */
  readonly sinModelo?: (peticion: Peticion, porque: SinModelo) => Respuesta | null;
  /**
   * Lo que se le pregunta al modelo **antes** de la pregunta, ya dentro de la puerta
   * y con el gasto contado: en las salidas, leer el texto libre como una etiqueta
   * del catálogo. Devuelve la petición con lo que haya sacado.
   */
  readonly preparar?: (peticion: Peticion, opciones: OpcionesDeLaPregunta) => Promise<Peticion>;
}

/**
 * Deja rastro de que el modelo no ha dado nada que valga.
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

/**
 * Lo que contesta el dominio solo, o el error que tocaba si no sabe decir nada.
 * Deja rastro como un fallo del modelo: desde fuera, un 200 sin modelo no se ve.
 */
function contestaElDominio<Peticion, Respuesta>(
  ruta: RutaDeIa<Peticion, Respuesta>,
  peticion: Peticion,
  porque: SinModelo,
  siNo: NextResponse,
): NextResponse {
  /* v8 ignore next -- solo se llega aquí con `sinModelo`, que es lo que abre este camino */
  const respuesta = ruta.sinModelo?.(peticion, porque) ?? null;
  if (respuesta === null) {
    return siNo;
  }
  avisarDelFallo(ruta.puerta.feature, 200, porque);
  return NextResponse.json(respuesta);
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
 * 3. **La cuenta, y su correo confirmado**, antes de leer el cuerpo. Una
 *    petición anónima se contesta 401, y una sin confirmar 403, sin hacer trabajo
 *    de dominio con lo que traiga.
 * 4. **El límite por minuto de esa cuenta.** Era por dirección y antes de saber
 *    quién pedía, y sin `TRUSTED_PROXY_HOPS` diez anónimas dejaban a todas las
 *    cuentas sin IA.
 * 5. **El cuerpo**, por el lector acotado.
 * 6. **El plan, el techo de gasto y el cupo** (`abrirPuertaDeIa`), que escriben
 *    en la base: lo último antes del modelo.
 *
 * **Si la ruta sabe contestar con el dominio** (`sinModelo`, adr/0151), sin modelo
 * no se para en el 2: pasa las puertas de la cuenta, el minuto y el cuerpo,
 * comprueba el plan sin gastar nada y contesta el dominio. Y sin cupo o con el techo
 * de gasto, en el 6, también contesta él.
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

  // Sin modelo, la ruta que sabe contestar con el dominio sigue por las puertas de
  // la cuenta; la que no, se para aquí, antes de leer nada.
  const sinModelo = comprobarProveedor(puerta);
  if (sinModelo !== null && ruta.sinModelo === undefined) {
    return sinModelo;
  }

  const session = await currentSession();
  if (session === null) {
    return NextResponse.json(ruta.error('account_required'), { status: 401 });
  }

  const sinConfirmar = exigirCorreoConfirmado(puerta, session);
  if (sinConfirmar !== null) {
    return sinConfirmar;
  }

  const porCuenta = await frenarPorCuenta(session.userId, ruta.limiter, ruta.error, ahora);
  if (porCuenta !== null) {
    return porCuenta;
  }

  // Por el lector acotado: un cuerpo roto, vacío o de cincuenta megas llega como
  // objeto vacío, y `ruta.parse` contesta nulo, que es el mismo 400 que daba el
  // `catch`. Lo que cambia es que ya no se junta en memoria lo que no cabe.
  const body = await readJsonBody(request);

  const peticion = ruta.parse(body);
  if (peticion === null) {
    const motivo = ruta.porQueNoVale?.(body) ?? undefined;
    return NextResponse.json(ruta.error('invalid_request', motivo), { status: 400 });
  }

  // Sin modelo no se toca el cupo ni el techo: solo el plan, y contesta el dominio.
  if (sinModelo !== null) {
    return (
      exigirPlan(puerta, session.account) ??
      contestaElDominio(ruta, peticion, 'sin-modelo', sinModelo)
    );
  }

  const abierta =
    ruta.sinModelo === undefined
      ? await abrirPuertaDeIa(puerta, session)
      : await abrirPuertaDeIa(puerta, session, { conDominio: true });
  if (abierta instanceof NextResponse) {
    return abierta;
  }
  if ('sinModelo' in abierta) {
    return contestaElDominio(ruta, peticion, abierta.sinModelo, abierta.respuesta);
  }

  // Lo que dice `usage` de cada llamada, o su peor caso si no lo dice.
  const modelo = configuredModel();
  const peor = peorLlamadaMicros(ruta.puerta.feature, modelo);
  let gastado = 0;
  const alUsar = (uso: UsoDelModelo | null): void => {
    gastado += uso === null ? peor : costeDeUso(uso, modelo);
  };

  const preparada =
    ruta.preparar === undefined ? peticion : await ruta.preparar(peticion, { alUsar });
  const desenlace = await preguntarAlModelo(ruta, preparada, { alUsar });
  if (abierta.reserva !== null) {
    await asentarGasto(abierta.reserva, gastado);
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
