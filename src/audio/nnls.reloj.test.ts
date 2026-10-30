import { expect, it } from 'vitest';

import { rasguear } from './guitarra-sintetica';
import { acordesConNnls } from './nnls';
import { chordsOfRecording } from './offline-chords';

const SAMPLE_RATE = 48_000;

/**
 * Lo que cuesta, por segundo de audio, frente al diferido de picos.
 *
 * El tope es holgado a propósito (adr/0121): mide que el resolvedor no se ha
 * vuelto cuadrático en la grabación, no la máquina. En un portátil corriente sale
 * por los 13 ms por segundo, frente a unos 10 del diferido.
 */
it('analiza un segundo de audio en mucho menos de un segundo', async () => {
  const toma = { bpm: 90, antes: 0.5, pulsos: 16 };
  const senal = rasguear(
    [
      [48, 52, 55, 60, 64],
      [43, 47, 50, 55, 59, 67],
      [45, 52, 57, 60, 64],
      [41, 48, 53, 57, 60, 65],
    ].map((midis, i) => ({ start: i * 4, beats: 4, midis })),
    toma,
  );
  const segundos = senal.length / SAMPLE_RATE;

  // Una pasada de calentamiento: la primera monta el diccionario y la ventana.
  await acordesConNnls(senal, SAMPLE_RATE);

  const antes = performance.now();
  await acordesConNnls(senal, SAMPLE_RATE);
  const nnls = (performance.now() - antes) / segundos;

  const entre = performance.now();
  chordsOfRecording(senal, { sampleRate: SAMPLE_RATE });
  const picos = (performance.now() - entre) / segundos;

  console.info(`NNLS ${nnls.toFixed(1)} ms por segundo; picos ${picos.toFixed(1)}`);
  expect(nnls).toBeLessThan(100);
});
