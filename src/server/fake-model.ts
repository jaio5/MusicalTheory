/**
 * El modelo que no piensa.
 *
 * Tercer puerto con la misma forma que los otros dos: el cobrador que no cobra
 * (`billing/fake.ts`) y el correo que no manda (`mail/none.ts`). Y por la misma
 * razón: sin él, media aplicación no se puede probar sin dar de alta un servicio
 * y empezar a pagar por tokens.
 *
 * **Lo que devuelve sale del dominio, no de un fichero de ejemplos**: el profesor
 * contesta con el glosario si la pregunta casa con él, y pasa el mismo validador
 * que pasaría una respuesta del modelo. Eso es lo que permite probar la pantalla
 * sin gastar un céntimo.
 *
 * Lo que **no** prueba, y hay que tenerlo claro: si el modelo de verdad contesta
 * algo que valga la pena. Por eso lo que sale de aquí lo dice: «Sin IA» en su
 * texto. Las salidas ya no pasan por aquí: sus ideas las elige siempre el dominio
 * (`app/api/salidas/salidas.ts`, adr/0155), y sin clave la lectura de tus
 * directrices contesta `ninguna`.
 */

import { pitchClassFromName, respuestaDelGlosario, type KeyMode, type NoteName } from '@core/music';

/** La marca que llevan todas las respuestas de aquí. Se lee en pantalla. */
export const SIN_IA = 'Sin IA';

/** Lo que hace falta de una pregunta al profesor para contestarla sin modelo. */
interface PreguntaSinIA {
  readonly key: { readonly tonic: NoteName; readonly mode: KeyMode };
  readonly question: string;
}

/**
 * Una respuesta del profesor que dice lo que es.
 *
 * **Si la pregunta casa con el glosario, contesta el glosario**, resuelto en la
 * tonalidad: sin clave ya se dice algo cierto, y es la misma teoría que va en el
 * prompt cuando hay modelo, así que pasa el mismo validador. Si no casa, dice que
 * no hay modelo y qué hacer, como siempre. Las dos llevan «Sin IA» delante.
 */
export function respuestaSinIA(pregunta?: PreguntaSinIA): unknown {
  const glosario =
    pregunta === undefined
      ? null
      : respuestaDelGlosario(pregunta.question, {
          tonic: pitchClassFromName(pregunta.key.tonic),
          mode: pregunta.key.mode,
        });
  if (glosario !== null) {
    return { tema: 'musica', answer: `${SIN_IA}, del glosario. ${glosario}` };
  }
  return {
    // Declara el tema como cualquier respuesta, porque el validador lo exige a
    // todo el mundo. Un puerto falso que se salte una comprobación deja de servir
    // para lo que existe: probar el camino de verdad sin pagarlo. Y por lo mismo
    // habla de música: el validador tira lo que dice `musica` y no la nombra.
    tema: 'musica',
    answer:
      'Aquí no hay modelo conectado, así que esto no es una respuesta de verdad: es lo que ' +
      'contesta la aplicación cuando le falta la clave. Pon ANTHROPIC_API_KEY u OPENAI_API_KEY y vuelve a ' +
      'preguntar. ' +
      'Mientras, contesta el glosario si nombras lo que buscas: una cadencia, un modo, un intervalo.',
  };
}
