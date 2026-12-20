/**
 * El espectro de una ventana **plegado a semitonos**: lo que mira el modelo de
 * acordes.
 *
 * El croma funde las octavas en doce casillas, y con eso se pierde justo lo que
 * distingue un `G` de un `G5` o un `Cmaj7` de un `Em`: en qué octava está cada
 * nota y cuál es la más grave. Aquí cada semitono de Do2 a Si6 tiene su casilla,
 * sin descontar armónicos: de aprender qué es armónico y qué es nota se encarga
 * el modelo, que para eso ve la serie entera.
 *
 * **Lo usan igual quien exporta para entrenar y quien lee en el navegador**: si
 * los dos no hicieran exactamente la misma cuenta, el modelo vería en casa de
 * quien toca algo distinto de lo que aprendió.
 */

/** La ventana y el salto del diferido (`offline-chords.ts`), en muestras. */
export const VENTANA_DEL_MODELO = 16_384;
export const SALTO_DEL_MODELO = 4096;

/** De Do2 (MIDI 36) a Si6 (MIDI 95): cinco octavas, lo que suena en una guitarra. */
export const MIDI_MAS_GRAVE = 36;
export const SEMITONOS_DEL_MODELO = 60;

/**
 * La amplitud que cae en cada semitono, comprimida.
 *
 * Suma potencias y saca la raíz, para que un semitono con tres casillas del
 * espectro no pese el triple que uno con una. El logaritmo aplana la diferencia
 * entre una cuerda que acaba de sonar y otra que se apaga: lo que importa es qué
 * notas hay, no cuánto de fuerte.
 */
export function espectroPorSemitonos(
  spectrumDb: Float32Array,
  sampleRate: number,
  destino: Float32Array = new Float32Array(SEMITONOS_DEL_MODELO),
): Float32Array {
  destino.fill(0);
  const hzPorCasilla = sampleRate / (spectrumDb.length * 2);
  for (let k = 1; k < spectrumDb.length; k += 1) {
    const midi = Math.round(69 + 12 * Math.log2((k * hzPorCasilla) / 440));
    const semitono = midi - MIDI_MAS_GRAVE;
    if (semitono < 0) {
      continue;
    }
    if (semitono >= SEMITONOS_DEL_MODELO) {
      break;
    }
    destino[semitono]! += 10 ** (spectrumDb[k]! / 10);
  }
  for (let i = 0; i < SEMITONOS_DEL_MODELO; i += 1) {
    destino[i] = Math.log1p(1000 * Math.sqrt(destino[i]!));
  }
  return destino;
}
