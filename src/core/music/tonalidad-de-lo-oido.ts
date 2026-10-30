/**
 * En qué tonalidad suena una grabación, sacado de sus acordes.
 *
 * Lo pide Ideas cuando la canción llega de un audio grabado o subido
 * ([adr/0154](../../../docs/adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)):
 * los acordes se escriben como grados de la tonalidad de la canción, y si el audio
 * está en otra, la mitad no cabe y se cae. Con esto se puede decir «suena más a Sol
 * mayor» en vez de enseñar una progresión mutilada sin explicar por qué.
 *
 * **Se decide como lo haría un músico, por pasos**, y no con los perfiles a secas:
 *
 * 1. **Primero, las tonalidades donde caben los acordes**, todos o casi todos: un
 *    acorde cabe si todas sus notas son de la escala (en menor, con la sensible, que
 *    es de donde sale el V mayor). Contado por lo que suena cada uno, para que un
 *    acorde de paso o mal leído no tire una tonalidad entera.
 * 2. **Entre ellas, la que mejor explica los cierres y lo que suena**: su tónica
 *    en el primer acorde, en el último y el tiempo que suena. Empatadas, los
 *    perfiles de siempre (`detectKey`), con cada nota pesando lo que sonó.
 *
 * Con los perfiles solos, G Bm Em C (BN3-119-G de GuitarSet) salía «B menor», cuando
 * todos caben en Sol mayor y el C no cabe en Si menor. Y la relativa —Mi menor, con
 * las mismas notas que Sol mayor— solo gana si los cierres la piden.
 */

import type { CapturedChord } from './capture';
import { detectKey, type KeyCandidate, type KeyMode } from './keys';
import type { PitchClass } from './notes';

/**
 * Qué parte de lo que suena puede quedarse fuera de una tonalidad sin descartarla:
 * un acorde de paso de medio compás en una canción de un minuto, o uno mal leído.
 */
const LO_QUE_PUEDE_NO_CABER = 0.05;

/** Los semitonos de la escala sobre la tónica: la mayor, y la menor con su sensible. */
const ESCALA: Readonly<Record<KeyMode, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10, 11],
};

/** La tercera del acorde de tónica de cada modo, y la del otro, que lo contradice. */
const TERCERA: Readonly<Record<KeyMode, { readonly suya: number; readonly otra: number }>> = {
  major: { suya: 4, otra: 3 },
  minor: { suya: 3, otra: 4 },
};

interface Sonado {
  readonly acorde: CapturedChord;
  readonly dura: number;
}

function cabe(acorde: CapturedChord, tonalidad: KeyCandidate): boolean {
  return acorde.notes.every((nota) =>
    ESCALA[tonalidad.mode].includes((nota - tonalidad.tonic + 12) % 12),
  );
}

/** Si un acorde es el de tónica: su fundamental, y sin la tercera del otro modo. */
function esSuTonica(acorde: CapturedChord, tonalidad: KeyCandidate): boolean {
  const otra = ((tonalidad.tonic + TERCERA[tonalidad.mode].otra) % 12) as PitchClass;
  return acorde.root === tonalidad.tonic && !acorde.notes.includes(otra);
}

/**
 * La tonalidad que mejor explica lo oído, o nula si no hay nada que pesar.
 *
 * `acabaEn` es cuándo acabó de sonar, en la escala de los `at`: es lo que mide
 * el último acorde.
 */
export function tonalidadDeLoOido(
  acordes: readonly CapturedChord[],
  acabaEn: number,
): KeyCandidate | null {
  const pesos = new Array<number>(12).fill(0);
  const sonados: Sonado[] = [];
  acordes.forEach((acorde, i) => {
    const hasta = acordes[i + 1]?.at ?? acabaEn;
    const dura = Math.max(0, hasta - acorde.at);
    for (const nota of acorde.notes) {
      pesos[nota] = pesos[nota]! + dura;
    }
    if (dura > 0) {
      sonados.push({ acorde, dura });
    }
  });
  // Las veinticuatro, con lo que dicen los perfiles: es el último desempate.
  const todas = detectKey(pesos, 24);
  if (todas.length === 0) {
    return null;
  }
  const total = sonados.reduce((suma, { dura }) => suma + dura, 0);
  const fuera = (tonalidad: KeyCandidate) =>
    sonados.reduce((suma, s) => suma + (cabe(s.acorde, tonalidad) ? 0 : s.dura), 0) / total;
  const menos = Math.min(...todas.map(fuera));
  const caben = todas.filter((tonalidad) => fuera(tonalidad) <= menos + LO_QUE_PUEDE_NO_CABER);

  const primero = sonados[0]!.acorde;
  const ultimo = sonados.at(-1)!.acorde;
  // Empezar en su tónica cuenta un punto, acabar en ella otro, y lo que suena su
  // tónica, hasta uno más: así una relativa que solo tiene el último acorde no le
  // gana a la que empieza en casa y suena la mitad del tiempo.
  const explica = (tonalidad: KeyCandidate) =>
    Number(esSuTonica(primero, tonalidad)) +
    Number(esSuTonica(ultimo, tonalidad)) +
    sonados.reduce((suma, s) => suma + (esSuTonica(s.acorde, tonalidad) ? s.dura : 0), 0) / total;
  return [...caben].sort((a, b) => explica(b) - explica(a))[0]!;
}
