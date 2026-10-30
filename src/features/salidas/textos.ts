/**
 * Lo que dice la pantalla de Ideas, fuera de los componentes.
 *
 * Aparte por lo mismo que `contract.ts`: son frases que dependen de un código, de
 * un motivo o de un número, y se prueban sin pintar nada. **Todas en llano**: quien
 * pide ideas no tiene por qué saber qué es un grado ni un modelo (adr/0153).
 */

import { MAX_SALIDAS_DEGREES } from '@core/billing';
import type { AiErrorCode } from '@core/ai-errors';
import { MAX_PARTS, type Color } from '@core/music';

import type { PorQueContestaElDominio, SalidaStepOut } from './contract';

/**
 * Los colores de una idea, dichos como se oyen.
 *
 * Los de `menu.ts` (`COLORES`) son los del prompt, cortos y en minúscula; estos son
 * los chips de la tarjeta, y dicen hacia dónde tira comparada con la tuya.
 */
export const COLORES_EN_LLANO: Readonly<Record<Color, string>> = {
  oscurece: 'Más oscura',
  aclara: 'Más luminosa',
  tension: 'Con más tensión',
  prestado: 'Con un acorde prestado',
  cierra: 'Acaba en casa',
  abierto: 'Se queda abierta',
  'mas-lento': 'Más lenta',
  'mas-rapido': 'Más movida',
  'mas-corto': 'Más corta',
  cuadra: 'Cuadra los pulsos',
};

const CUANTAS = ['Ninguna idea', 'Una idea', 'Dos ideas', 'Tres ideas'] as const;

/** «Tres ideas para «Estrofa»»: la cabecera de lo que llega. */
export function cabeceraDeLasIdeas(cuantas: number, parte: string): string {
  /* v8 ignore start -- el tope del contrato son tres ideas */
  const dichas = CUANTAS[cuantas] ?? `${cuantas} ideas`;
  /* v8 ignore stop */
  return `${dichas} para «${parte}»`;
}

/**
 * Por qué estas las eligió la aplicación sola, dicho una vez arriba.
 *
 * Una frase por motivo, porque no piden lo mismo de quien lo lee: esperar un
 * minuto, pedirlo otra vez o saber que aquí no hay IA (adr/0151).
 */
export function porQueLasEligioLaAplicacion(motivo: PorQueContestaElDominio | undefined): string {
  switch (motivo) {
    case 'model_unavailable':
      return 'La IA no ha contestado. Estas las ha elegido la aplicación sola. Prueba otra vez en un minuto.';
    case 'unparseable_response':
      return 'La IA no ha dado con nada que encaje. Estas las ha elegido la aplicación sola.';
    case 'sin-cupo':
      return 'Hoy ya has gastado tus peticiones a la IA. Estas las ha elegido la aplicación sola, sin gastar nada.';
    case 'tope':
      return 'La IA ha llegado a su límite de gasto por ahora. Estas las ha elegido la aplicación sola.';
    default:
      return 'Esta copia no tiene IA. Estas ideas las elige la aplicación sola.';
  }
}

/**
 * Lo que se dice cuando pedir no ha salido, por su código.
 *
 * Las del contrato (`ERROR_MESSAGES`) hablan de «salidas» y las comparten la ruta y
 * el examen; estas son las de la pantalla. `invalid_request` deja la del servidor,
 * que es la que sabe qué le falta a esta canción (`porQueNoHaySalidas`).
 */
export function loQueHaFallado(code: AiErrorCode | null, delServidor: string): string {
  switch (code) {
    case 'account_required':
      return 'Entra con tu cuenta para pedir ideas.';
    case 'email_unverified':
      return 'Confirma tu correo para pedir ideas.';
    case 'plan_required':
      return 'Pedir ideas es del plan Medio.';
    case 'quota_exhausted':
      return 'Hoy ya has pedido todas tus ideas. Mañana hay más.';
    case 'rate_limited':
      return 'Has pedido muchas seguidas. Espera un momento.';
    case 'unparseable_response':
      return 'Lo que ha llegado no encaja con tu canción. Pide otra vez.';
    case 'invalid_request':
      return delServidor;
    default:
      return 'No hemos podido pedir las ideas. Vuelve a intentarlo en un minuto.';
  }
}

/** Lo que se dice cuando usar una idea dejaría la canción con más partes de las que caben. */
export const NO_CABEN_LAS_PARTES = `No cabe: tu canción ya tiene ${MAX_PARTS} partes. Quita una o elige una idea que cambie lo que hay.`;

/** Con la canción en el tope, detrás no cabe nada: solo se puede cambiar lo que hay. */
export const SOLO_CAMBIAR = 'Tu canción ya está en el máximo: solo se puede cambiar lo que hay.';

/**
 * Lo que se dice cuando la parte se pasa del tope: se mandan los primeros compases,
 * y se dice cuántos se quedan fuera en vez de cortarlos en silencio.
 */
export function compasesQueNoViajan(tiene: number): string {
  return `Se mandan los primeros ${MAX_SALIDAS_DEGREES} compases de ${tiene}: los otros ${tiene - MAX_SALIDAS_DEGREES} se quedan fuera.`;
}

/** Cómo ha cambiado un compás de la idea respecto al tuyo. */
export type Cambio = 'nuevo' | 'cambia' | 'igual';

/**
 * Si un compás de la idea es nuevo, ha cambiado o sigue igual.
 *
 * **Tres maneras de cambiar sin cambiar de grado**: de especie (el `I` que pasa a
 * `Imaj7`), de duración (el V de un ii–V partido) o por un movimiento declarado.
 * Cualquiera de las tres se resalta.
 */
export function cambioDe(step: SalidaStepOut): Cambio {
  if (step.from === null) {
    return 'nuevo';
  }
  const cambia =
    step.from !== step.degree ||
    (step.fromSymbol !== undefined && step.fromSymbol !== step.symbol) ||
    (step.fromBeats !== undefined && step.fromBeats !== step.beats) ||
    step.move !== null;
  return cambia ? 'cambia' : 'igual';
}
