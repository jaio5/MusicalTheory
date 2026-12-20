/**
 * Saca de un banco anotado lo que el modelo de acordes necesita para entrenarse:
 * **por cada ventana, su espectro por semitonos y el acorde que sonaba**.
 *
 *   node --import ./scripts/alias-de-src.ts scripts/modelo-de-acordes/exportar.ts \
 *     <carpeta-del-banco> <carpeta-de-salida>
 *
 * Las ventanas son las del diferido (`audio/offline-chords.ts`): mismo tamaño,
 * mismo salto y el mismo `spectrumDb`, y el plegado a semitonos es el de
 * `audio/espectro-por-semitonos.ts`, que es el que usará la aplicación. Lo que el
 * modelo ve al entrenar es, número a número, lo que verá en el navegador.
 *
 * Escribe, por toma, `<nombre>.f32` (ventanas × semitonos, Float32) y
 * `<nombre>.u16` (por ventana: fundamental 0–11 y sus notas en doce bits desde ella, o 65535 las dos), y un
 * `indice.json` con de quién es cada una. Los punteos van enteros como «sin
 * acorde»: el anotado es la armonía de fondo, que no se toca.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  SALTO_DEL_MODELO,
  VENTANA_DEL_MODELO,
  espectroPorSemitonos,
  SEMITONOS_DEL_MODELO,
} from '@audio/espectro-por-semitonos';
import { spectrumDb } from '@audio/fft';
import { leerEtiquetas } from '@core/music/medir-tomas';
import { leerWav } from '@core/wav';

const [carpeta, salida] = process.argv.slice(2);
if (carpeta === undefined || salida === undefined) {
  console.error('Uso: exportar.ts <carpeta-del-banco> <carpeta-de-salida>');
  process.exit(1);
}
mkdirSync(salida, { recursive: true });

/** Dónde está un fichero del banco: en la raíz o en una subcarpeta de un nivel. */
function rutaDe(fichero: string): string | null {
  if (existsSync(join(carpeta!, fichero))) {
    return join(carpeta!, fichero);
  }
  for (const sub of readdirSync(carpeta!)) {
    const ruta = join(carpeta!, sub, fichero);
    if (statSync(join(carpeta!, sub)).isDirectory() && existsSync(ruta)) {
      return ruta;
    }
  }
  return null;
}

/** Las notas del acorde como máscara de doce bits contada desde la fundamental. */
function mascaraDe(root: number, notes: readonly number[]): number {
  return notes.reduce((mascara, nota) => mascara | (1 << ((nota - root + 12) % 12)), 0);
}

/** Lo que se escribe en una ventana sin acorde anotado. */
const SIN_ACORDE = 0xffff;

const etiquetas = leerEtiquetas(readFileSync(join(carpeta, 'etiquetas.csv'), 'utf8'));
const indice: unknown[] = [];
const bloque = new Float32Array(VENTANA_DEL_MODELO);
const espectro = new Float32Array(VENTANA_DEL_MODELO / 2);

for (const toma of etiquetas.values()) {
  const ruta = rutaDe(toma.fichero);
  if (toma.tramos === undefined || ruta === null) {
    continue;
  }
  const { samples, sampleRate } = leerWav(new Uint8Array(readFileSync(ruta)));
  const ventanas = Math.max(
    0,
    Math.floor((samples.length - VENTANA_DEL_MODELO) / SALTO_DEL_MODELO) + 1,
  );
  const rasgos = new Float32Array(ventanas * SEMITONOS_DEL_MODELO);
  const acordes = new Uint16Array(ventanas * 2);
  for (let i = 0; i < ventanas; i += 1) {
    const desde = i * SALTO_DEL_MODELO;
    bloque.set(samples.subarray(desde, desde + VENTANA_DEL_MODELO));
    spectrumDb(bloque, espectro);
    rasgos.set(espectroPorSemitonos(espectro, sampleRate), i * SEMITONOS_DEL_MODELO);
    const centro = (desde + VENTANA_DEL_MODELO / 2) / sampleRate;
    const n = toma.tramos.findIndex((tramo) => tramo.desde <= centro && centro < tramo.hasta);
    // En un punteo el acorde anotado es la armonía de fondo, que no suena: nada.
    const acorde = n === -1 || toma.forma === 'punteo' ? undefined : toma.acordes[n];
    acordes[i * 2] = acorde === undefined ? SIN_ACORDE : acorde.root;
    acordes[i * 2 + 1] = acorde === undefined ? SIN_ACORDE : mascaraDe(acorde.root, acorde.notes);
  }
  const nombre = `${toma.micro}--${toma.fichero.replace(/\.wav$/i, '')}`;
  writeFileSync(join(salida, `${nombre}.f32`), Buffer.from(rasgos.buffer));
  writeFileSync(join(salida, `${nombre}.u16`), Buffer.from(acordes.buffer));
  indice.push({
    nombre,
    fichero: toma.fichero,
    guitarra: toma.guitarra,
    micro: toma.micro,
    forma: toma.forma,
    conjunto: toma.conjunto ?? 'ajuste',
    ventanas,
    sampleRate,
  });
}
writeFileSync(join(salida, 'indice.json'), JSON.stringify(indice));
console.log(`${indice.length} tomas en ${salida}`);
