/**
 * En cuántas tomas de GuitarSet pone la hoja la barra en su sitio
 * ([adr/0289](../docs/adr/0289-la-barra-sale-de-donde-cambian-los-acordes.md)).
 *
 *     pnpm medir:compas <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]
 *
 * Los acompañamientos de GuitarSet empiezan con el compás y van a 4/4, con el
 * tempo en el nombre (`00_BN1-129-Eb_comp_mic.wav` son 129). Cada uno se pasa
 * cuatro veces por el mismo camino que la aplicación —`acordesDeUnaGrabacion` y
 * `tempoDeUnaGrabacion`—: entero, y quitándole por delante uno, dos y tres
 * pulsos, que es entrar a mitad de compás. De cada pasada se mira si la primera
 * barra de la hoja cae en una barra de verdad: «antes» es ponerla en el primer
 * acorde, «ahora» es `anacrusaDe`.
 *
 * Se dan dos filas: las tomas cuyo tempo sale dentro de un 4 %, donde la
 * pregunta tiene una sola respuesta, y todas, donde un tempo a la mitad o al
 * doble hace los compases de la hoja de otro tamaño. Sin `--ciego`, los
 * guitarristas de ajuste (00 a 03); con él, los otros dos.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { acordesDeUnaGrabacion } from '@audio/acordes-de-una-grabacion';
import { tempoDeUnaGrabacion } from '@audio/tempo-de-una-grabacion';
import {
  anacrusaDe,
  PULSOS_POR_COMPAS,
  TEMPO_MAXIMO,
  TEMPO_MINIMO,
  TEMPO_POR_DEFECTO,
} from '@core/tutorial/hoja-de-lo-oido';
import { leerWav } from '@core/wav';

const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((a) => !a.startsWith('--'));
const ciego = argumentos.includes('--ciego');
const micro = argumentos[argumentos.indexOf('--micro') + 1] === 'pastilla' ? 'pastilla' : 'u87';
const etiquetas = carpeta === undefined ? '' : join(carpeta, 'etiquetas.csv');
const rutaDePesos = join(import.meta.dirname, '..', 'public', 'modelo-de-acordes.bin');
if (carpeta === undefined || !existsSync(etiquetas)) {
  console.error('Uso: pnpm medir:compas <carpeta-de-guitarset> [--ciego] [--micro u87|pastilla]');
  process.exit(1);
}
if (!existsSync(rutaDePesos)) {
  console.error('Faltan los pesos del modelo de acordes (public/modelo-de-acordes.bin).');
  process.exit(1);
}
const bytes = readFileSync(rutaDePesos);
const pesos = bytes.buffer.slice(
  bytes.byteOffset,
  bytes.byteOffset + bytes.byteLength,
) as ArrayBuffer;

const AUDIO = micro === 'u87' ? 'audio_mono-mic' : 'audio_mono-pickup_mix';
const MARGEN = 0.04;

const ficheros = readFileSync(etiquetas, 'utf8')
  .split('\n')
  .filter((linea) => linea !== '' && !linea.startsWith('#'))
  .slice(1)
  .map((linea) => linea.split(';'))
  .filter(
    (campos) =>
      campos[2] === micro && (campos[6] === 'ciego') === ciego && campos[0]!.includes('_comp_'),
  )
  .map((campos) => campos[0]!);

interface Cuenta {
  pasadas: number;
  antes: number;
  ahora: number;
  rotas: number;
}
const vacia = (): Cuenta[] =>
  Array.from({ length: PULSOS_POR_COMPAS }, () => ({ pasadas: 0, antes: 0, ahora: 0, rotas: 0 }));
const conTempo = vacia();
const todas = vacia();

for (const fichero of ficheros) {
  const real = Number(fichero.split('-')[1]);
  const { samples, sampleRate } = leerWav(
    new Uint8Array(readFileSync(join(carpeta, AUDIO, fichero))),
  );
  const pulsoReal = 60_000 / real;
  for (let quitados = 0; quitados < PULSOS_POR_COMPAS; quitados += 1) {
    const corte = samples.subarray(Math.round((quitados * pulsoReal * sampleRate) / 1000));
    const acordes = acordesDeUnaGrabacion(corte, { sampleRate }, pesos);
    const primero = acordes[0];
    if (primero === undefined) {
      continue;
    }
    const bpm = Math.round(
      Math.min(
        TEMPO_MAXIMO,
        Math.max(TEMPO_MINIMO, tempoDeUnaGrabacion(corte, sampleRate) ?? TEMPO_POR_DEFECTO),
      ),
    );
    const pulso = 60_000 / bpm;
    // La primera barra de verdad que no queda más de medio pulso antes del primer acorde.
    const barra =
      (Math.ceil((primero.at / pulsoReal - 0.5 + quitados) / PULSOS_POR_COMPAS) *
        PULSOS_POR_COMPAS -
        quitados) *
      pulsoReal;
    const deVerdad =
      ((Math.round((barra - primero.at) / pulso) % PULSOS_POR_COMPAS) + PULSOS_POR_COMPAS) %
      PULSOS_POR_COMPAS;
    const leida = anacrusaDe(acordes, pulso);
    const filas = Math.abs(bpm - real) <= MARGEN * real ? [conTempo, todas] : [todas];
    for (const fila of filas) {
      const cuenta = fila[quitados]!;
      cuenta.pasadas += 1;
      cuenta.antes += deVerdad === 0 ? 1 : 0;
      cuenta.ahora += leida === deVerdad ? 1 : 0;
      cuenta.rotas += deVerdad === 0 && leida !== 0 ? 1 : 0;
    }
  }
}

console.log(`${ficheros.length} acompañamientos (${ciego ? 'ciego' : 'ajuste'}, ${micro})`);
for (const [nombre, fila] of [
  ['con el tempo bien leído', conTempo],
  ['todas', todas],
] as const) {
  console.log(`\n${nombre}`);
  fila.forEach((cuenta, quitados) => {
    console.log(
      `  quitando ${quitados} ${quitados === 1 ? 'pulso' : 'pulsos'}: la barra en su sitio antes ${cuenta.antes}/${cuenta.pasadas}, ` +
        `ahora ${cuenta.ahora}/${cuenta.pasadas}; estaban bien y se mueven ${cuenta.rotas}`,
    );
  });
}
