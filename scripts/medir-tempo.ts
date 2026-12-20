/**
 * Cuántas tomas de GuitarSet salen con su tempo
 * ([adr/0230](../docs/adr/0230-el-tempo-de-una-grabacion-sale-del-audio.md)).
 *
 *     pnpm medir:tempo <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]
 *
 * El tempo de cada toma va en su nombre (`00_BN1-129-Eb_comp_mic.wav` son 129).
 * Se da por bueno dentro de un 4 %, que es lo que se usa para medir esto, y lo que
 * falla se reparte en lo que es —la mitad, el doble, un tresillo— y lo que no es
 * nada. Sin `--ciego`, los guitarristas de ajuste (00 a 03); con él, los otros dos.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { tempoDeUnaGrabacion } from '@audio/tempo-de-una-grabacion';
import { leerWav } from '@core/wav';

const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((a) => !a.startsWith('--'));
const ciego = argumentos.includes('--ciego');
const micro = argumentos[argumentos.indexOf('--micro') + 1] === 'pastilla' ? 'pastilla' : 'u87';
const etiquetas = carpeta === undefined ? '' : join(carpeta, 'etiquetas.csv');
if (carpeta === undefined || !existsSync(etiquetas)) {
  console.error('Uso: pnpm medir:tempo <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]');
  process.exit(1);
}

const AUDIO = micro === 'u87' ? 'audio_mono-mic' : 'audio_mono-pickup_mix';
const MARGEN = 0.04;
const PARIENTES: readonly (readonly [number, string])[] = [
  [1, 'bien'],
  [0.5, 'la mitad'],
  [2, 'el doble'],
  [2 / 3, 'dos tercios'],
  [1.5, 'una vez y media'],
  [1 / 3, 'un tercio'],
  [3, 'el triple'],
];

const filas = readFileSync(etiquetas, 'utf8')
  .split('\n')
  .filter((linea) => linea !== '' && !linea.startsWith('#'))
  .slice(1)
  .map((linea) => linea.split(';'))
  .filter((campos) => campos[2] === micro && (campos[6] === 'ciego') === ciego);

const cuenta = new Map<string, number>();
for (const [fichero] of filas) {
  const real = Number(fichero!.split('-')[1]);
  const { samples, sampleRate } = leerWav(
    new Uint8Array(readFileSync(join(carpeta, AUDIO, fichero!))),
  );
  const leido = tempoDeUnaGrabacion(samples, sampleRate);
  const que =
    leido === null
      ? 'sin tempo'
      : (PARIENTES.find(([por]) => Math.abs(leido - real * por) <= MARGEN * real * por)?.[1] ??
        'otra cosa');
  cuenta.set(que, (cuenta.get(que) ?? 0) + 1);
}

console.log(`${ciego ? 'Ciego' : 'Ajuste'}, ${micro}: ${filas.length} tomas`);
for (const [que, cuantas] of [...cuenta].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${que}: ${cuantas}`);
}
