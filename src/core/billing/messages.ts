/**
 * Lo que se le dice a quien se topa con un candado.
 *
 * Está en el dominio porque lo dicen los dos lados: las rutas cuando rechazan
 * una llamada al modelo y la pantalla cuando enseña el candado antes de
 * pulsarlo. Escrito dos veces, acabarían diciendo cosas distintas del mismo
 * plan, y eso se lee como que la aplicación no sabe lo que cuesta.
 *
 * Regla de escritura, la misma que en el resto: decir qué pasa y qué hacer. «No
 * tienes permiso» no es ninguna de las dos cosas.
 */

import { dailyAiRequests, monthlyAiRequests, unidadesDe } from './cost';
import { can, PLANS, priceLabel, type Plan, type PlanId } from './plans';

/**
 * Qué plan hace falta y cuánto cuesta.
 *
 * `what` es el sujeto de la frase y se escribe entero por quien llama —«Las
 * ideas para tu canción», «El Grado Profesional»— porque una frase armada a trozos suena a
 * formulario.
 *
 * Y por eso hay `plural`: el verbo concuerda con ese sujeto, y estuvo fijo en
 * singular hasta que se leyó en pantalla «Las ideas de la IA **entra** en el plan
 * Medio», cuando aún existía esa función (retirada en adr/0066). El comentario de aquí ya avisaba de que el verbo cambia con el número;
 * lo que faltaba era poder cambiarlo.
 */
export function needsPlanMessage(needed: Plan | null, what: string, plural = false): string {
  if (needed === null) {
    return plural ? `${what} no están disponibles.` : `${what} no está disponible.`;
  }
  const entra = plural ? 'entran' : 'entra';
  return `${what} ${entra} en el plan ${needed.name}: ${priceLabel(needed.id).toLowerCase()}.`;
}

/** El plan siguiente al que se tiene, o nulo si ya es el último. */
export function planAfter(id: PlanId): Plan | null {
  const at = PLANS.findIndex((plan) => plan.id === id);
  return at < 0 ? null : (PLANS[at + 1] ?? null);
}

/**
 * Lo que gastan las ideas, dicho para leerse: «las ideas solo gastan una cuando la
 * IA lee lo que escribes».
 *
 * **Las ideas las elige el dominio** (adr/0155): pedirlas no llama a ningún modelo
 * ni gasta cupo. Lo único que lo gasta es leer con la IA lo que escribes en «Cómo
 * quieres que suene», y solo cuando el diccionario no lo entiende. Sin esta frase
 * al lado, quien tiene el plan Medio leería que cada idea le cuesta una pregunta.
 */
export function gastoDeLasIdeas(modelId: string | undefined): string {
  const unidades = unidadesDe('salidas', modelId);
  /* v8 ignore next -- leer unas directrices cuesta menos que una pregunta con cualquier modelo (cost.test.ts) */
  const cuantas = unidades === 1 ? 'una' : String(unidades);
  return `las ideas solo gastan ${cuantas} cuando la IA lee lo que escribes`;
}

/**
 * El cupo de un plan en una frase: «148 preguntas al profesor al mes; las ideas
 * solo gastan una cuando la IA lee lo que escribes». La segunda mitad solo si el
 * plan tiene ideas: a quien no puede pedirlas no le dice nada.
 */
export function cupoEnPalabras(planId: PlanId, modelId: string | undefined): string {
  const base = `${monthlyAiRequests(planId, modelId)} preguntas al profesor al mes`;
  return can(planId, 'salidas') ? `${base}; ${gastoDeLasIdeas(modelId)}` : base;
}

/**
 * Se ha acabado el cupo.
 *
 * Dice **cuál de los dos topes** se ha tocado y con qué número, porque no se
 * arreglan igual: el del día se espera a mañana y el del mes se arregla subiendo
 * de plan o esperando al mes que viene. Un «has alcanzado el límite» sin decir
 * cuál obliga a adivinar.
 *
 * Y dice el número. Saber que eran ciento cincuenta explica lo que ha pasado;
 * ofrecer el plan siguiente con el suyo explica qué hacer. Al que ya está en el
 * último no se le ofrece nada: no hay nada que ofrecerle.
 *
 * Ya no dice cuántas gasta lo pedido: decía «una salida gasta 3» cuando las ideas
 * las elegía el modelo (adr/0067), y desde que las elige el dominio todo lo que
 * gasta cupo gasta una (adr/0155).
 */
export function quotaMessage(current: Plan, modelId: string, scope: 'dia' | 'mes'): string {
  const next = planAfter(current.id);

  if (scope === 'dia') {
    const hoy = dailyAiRequests(current.id, modelId);
    return `No te quedan preguntas suficientes de las ${hoy} de hoy. Se renuevan mañana.`;
  }

  const mes = monthlyAiRequests(current.id, modelId);
  const base = `No te quedan preguntas suficientes de las ${mes} de este mes`;
  if (next === null) {
    return `${base}. Se renuevan el día uno.`;
  }
  return `${base}: se renuevan el día uno, y con el plan ${next.name} son ${monthlyAiRequests(next.id, modelId)} al mes.`;
}
