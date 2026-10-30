import { describe, expect, it } from 'vitest';

import { degreesFor, salidasPosibles, type DegreeSymbol, type KeyMode } from '@core/music';

import { SIN_IA, respuestaSinIA } from './fake-model';

/**
 * El modelo que no piensa: lo que contesta el profesor sin modelo, y el cierre de
 * las salidas que el dominio construye solo.
 *
 * Todo lo que sale de aquí lo dice en su propio texto: en pantalla se lee «Sin IA»
 * y no una respuesta que parezca escrita por alguien.
 */

/**
 * **Un cierre es una cadencia, y una cadencia no empieza en casa.**
 *
 * Esto salía `I IV I` —en Mi mayor, «Mi La Mi»—: la tónica dos veces y sin
 * cadencia ninguna (adr/0051). Ningún test lo mataba porque ninguno miraba lo que
 * había **dentro** del cierre. Las ideas salen del menú, y el menú lo
 * ordena el juez, así que se mira cada cierre que hay en él y no solo el primero.
 */
describe('el cierre de las salidas del dominio', () => {
  /** Cada grado de los dos modos, que son los sitios donde puede acabar tu parte. */
  function todosLosFinales(): { mode: KeyMode; ultimo: DegreeSymbol }[] {
    return (['major', 'minor'] as KeyMode[]).flatMap((mode) =>
      (degreesFor(mode) as readonly DegreeSymbol[]).map((ultimo) => ({ mode, ultimo })),
    );
  }

  it('acabe tu parte donde acabe, cada cierre acaba en la tonica y la toca una sola vez', () => {
    for (const { mode, ultimo } of todosLosFinales()) {
      const tonica: DegreeSymbol = mode === 'minor' ? 'i' : 'I';
      const progression = [
        { degree: tonica, beats: 4 },
        { degree: ultimo, beats: 4 },
      ];
      const cierres = salidasPosibles(mode, 'continuar', progression)
        .flatMap((salida) => salida.secciones)
        .filter((seccion) => seccion.name === 'Cierre');

      for (const cierre of cierres) {
        const donde = `${mode}, acabando en ${ultimo}: ${cierre.steps.map((p) => p.degree).join(' ')}`;
        expect(cierre.steps.at(-1)!.degree, donde).toBe(tonica);
        expect(
          cierre.steps.filter((paso) => paso.degree === tonica),
          donde,
        ).toHaveLength(1);
      }
    }
  });
});

describe('la respuesta del profesor sin IA', () => {
  /**
   * Declara el tema como cualquier respuesta, porque el validador lo exige a
   * todo el mundo: un puerto falso que se salte una comprobación deja de servir
   * para lo que existe, que es probar el camino de verdad sin pagarlo.
   */
  it('lleva su tema y dice que no hay modelo conectado', () => {
    const respuesta = respuestaSinIA() as { tema: string; answer: string };

    expect(respuesta.tema).toBe('musica');
    expect(respuesta.answer).toMatch(/no hay modelo conectado/i);
  });

  /**
   * Sin clave ya se dice algo cierto: si la pregunta casa con el glosario, se
   * contesta con su entrada resuelta en la tonalidad, y dice de dónde sale.
   */
  it('si la pregunta es del glosario, contesta el glosario en su tonalidad', () => {
    const respuesta = respuestaSinIA({
      key: { tonic: 'G', mode: 'major' },
      question: '¿Qué es una cadencia plagal?',
    }) as { tema: string; answer: string };

    expect(respuesta.tema).toBe('musica');
    expect(respuesta.answer.startsWith(`${SIN_IA}, del glosario.`)).toBe(true);
    expect(respuesta.answer).toContain('IV → I: C → G');
  });

  it('si no casa con nada, dice lo de siempre', () => {
    const respuesta = respuestaSinIA({
      key: { tonic: 'G', mode: 'major' },
      question: '¿Cómo cambio las cuerdas?',
    }) as { answer: string };

    expect(respuesta.answer).toMatch(/no hay modelo conectado/i);
  });
});
