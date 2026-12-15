/**
 * El motor de serie con el ajuste para una mezcla (`PARA_UNA_MEZCLA`): solo
 * mayores y menores y un parecido mínimo más bajo.
 *
 *     pnpm medir:tomas <carpeta> --motor scripts/motores/para-una-mezcla.ts
 *
 * Es para canciones grabadas, no para tomas de guitarra (`docs/MEDIR.md`).
 */
import { chordsOfRecording, PARA_UNA_MEZCLA } from '@audio/offline-chords';
import type { MotorDeAcordes } from '@core/music/medir-por-tiempo';

export const motor: MotorDeAcordes = async (samples, sampleRate) =>
  chordsOfRecording(samples, { sampleRate, ...PARA_UNA_MEZCLA });
