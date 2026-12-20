/**
 * Cuántas tomas de GuitarSet se leen solas como lo que son: acompañamiento o
 * punteo ([adr/0228](../docs/adr/0228-la-toma-se-lee-sola.md)).
 *
 *     pnpm medir:papel <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]
 *
 * Pasa por cada toma **el motor de tono como corre en vivo** —el mismo seguidor,
 * con sus umbrales de enganche y de seguimiento, un bloque de 2048 muestras cada
 * 50 ms— y le pregunta a `papelDeLoOido` qué era. La forma de cada toma viene en
 * `etiquetas.csv` (`pnpm guitarset:etiquetas`).
 *
 * Sin `--ciego` mide los guitarristas de ajuste (00 a 03); con él, solo los dos
 * que no se miraron al poner el corte. **El audio no sale de aquí**: se lee del
 * disco y se cuentan aciertos.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { crearDetectorDeTono } from '@audio/autocorrelation';
import { DEFAULT_PITCH_ENGINE_OPTIONS } from '@audio/pitch-engine';
import { crearSeguidorDeTono } from '@audio/seguidor-de-tono';
import { papelDeLoOido } from '@core/music/capture';
import { leerWav } from '@core/wav';

const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((a) => !a.startsWith('--'));
const ciego = argumentos.includes('--ciego');
const micro = argumentos[argumentos.indexOf('--micro') + 1] === 'pastilla' ? 'pastilla' : 'u87';
const etiquetas = carpeta === undefined ? '' : join(carpeta, 'etiquetas.csv');
if (carpeta === undefined || !existsSync(etiquetas)) {
  console.error('Uso: pnpm medir:papel <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]');
  process.exit(1);
}

const AUDIO = micro === 'u87' ? 'audio_mono-mic' : 'audio_mono-pickup_mix';
const BLOQUE = 2048;

const filas = readFileSync(etiquetas, 'utf8')
  .split('\n')
  .filter((linea) => linea !== '' && !linea.startsWith('#'))
  .slice(1)
  .map((linea) => linea.split(';'))
  .filter((campos) => campos[2] === micro && (campos[6] === 'ciego') === ciego);

const cuenta = { acompañamiento: { bien: 0, de: 0 }, punteo: { bien: 0, de: 0 } };
const fallos: string[] = [];

for (const [fichero, , , , forma] of filas) {
  const { samples, sampleRate } = leerWav(
    new Uint8Array(readFileSync(join(carpeta, AUDIO, fichero!))),
  );
  const seguidor = crearSeguidorDeTono(crearDetectorDeTono(), DEFAULT_PITCH_ENGINE_OPTIONS, 0);
  const paso = Math.round((sampleRate * DEFAULT_PITCH_ENGINE_OPTIONS.analysisIntervalMs) / 1000);
  const fotogramas: { midi: number | null; rms: number }[] = [];
  for (let desde = 0; desde + BLOQUE <= samples.length; desde += paso) {
    seguidor.analizar(
      samples.subarray(desde, desde + BLOQUE),
      sampleRate,
      (desde / sampleRate) * 1000,
    );
    // Con nota o sin ella: la altura no se mira, solo si la hay.
    fotogramas.push({ midi: seguidor.hayNota.value ? 0 : null, rms: seguidor.nivel.value });
  }
  const leido = papelDeLoOido(fotogramas);
  const era = forma === 'punteo' ? 'punteo' : 'acompañamiento';
  const acierta = leido === (era === 'punteo' ? 'punteo' : 'ritmica');
  cuenta[era].de += 1;
  cuenta[era].bien += acierta ? 1 : 0;
  if (!acierta) {
    fallos.push(`${fichero} (${era}) → ${leido ?? 'sin decidir'}`);
  }
}

const bien = cuenta.acompañamiento.bien + cuenta.punteo.bien;
const de = cuenta.acompañamiento.de + cuenta.punteo.de;
console.log(`${ciego ? 'Ciego' : 'Ajuste'}, ${micro}: ${bien} de ${de} tomas`);
console.log(`  acompañamientos: ${cuenta.acompañamiento.bien} de ${cuenta.acompañamiento.de}`);
console.log(`  punteos: ${cuenta.punteo.bien} de ${cuenta.punteo.de}`);
for (const fallo of fallos) {
  console.log(`  falla: ${fallo}`);
}
