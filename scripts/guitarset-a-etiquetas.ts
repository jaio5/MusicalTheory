/**
 * Las anotaciones de GuitarSet, traducidas al `etiquetas.csv` que lee el banco de
 * tomas (`pnpm medir:tomas`). La traducción es de `core/music/guitarset.ts`.
 *
 *     pnpm guitarset:etiquetas <carpeta-de-guitarset> [--partitura] [--solo-micro]
 *
 * La carpeta es la de GuitarSet ya descomprimida, **fuera del repositorio**
 * (`~/tomas-de-guitarra/guitarset/`): busca los `.jams` en `annotation/` y mira
 * qué carpetas de audio hay —`audio_mono-mic`, `audio_mono-pickup_mix`— para
 * escribir una fila por micro. El CSV se escribe en la propia carpeta.
 *
 * `--partitura` toma los acordes que se le dieron al guitarrista en vez de los
 * que tocó. `--solo-micro` deja fuera la pastilla aunque esté.
 *
 * **El audio no se toca**: esto solo lee los JAMS y escribe texto.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CABECERA_DE_ETIQUETAS,
  filasDeGuitarset,
  type MicroDeGuitarset,
} from '@core/music/guitarset';
import { nombreSinExtension } from '@core/music/medir-tomas';

const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((a) => !a.startsWith('--'));
if (carpeta === undefined || !existsSync(carpeta) || !statSync(carpeta).isDirectory()) {
  console.error(
    'Uso: pnpm guitarset:etiquetas <carpeta-de-guitarset> [--partitura] [--solo-micro]',
  );
  process.exit(1);
}

/** Los JAMS pueden estar en `annotation/` o sueltos, según cómo se descomprimió. */
const deAnotaciones = existsSync(join(carpeta, 'annotation'))
  ? join(carpeta, 'annotation')
  : carpeta;
const jams = readdirSync(deAnotaciones)
  .filter((f) => f.endsWith('.jams'))
  .sort();
if (jams.length === 0) {
  console.error(`No hay ficheros .jams en ${deAnotaciones}.`);
  process.exit(1);
}

const micros: MicroDeGuitarset[] = [];
if (existsSync(join(carpeta, 'audio_mono-mic'))) {
  micros.push('u87');
}
if (existsSync(join(carpeta, 'audio_mono-pickup_mix')) && !argumentos.includes('--solo-micro')) {
  micros.push('pastilla');
}
if (micros.length === 0) {
  // Sin audio todavía se escriben igual, para el micro: es la carpeta que se baja primero.
  micros.push('u87');
}

const fuente = argumentos.includes('--partitura') ? 'partitura' : 'tocado';
const filas = [
  `# GuitarSet (Zenodo 3371780, CC BY 4.0). Acordes: ${fuente === 'tocado' ? 'lo tocado' : 'la partitura'}. Generado por pnpm guitarset:etiquetas.`,
  CABECERA_DE_ETIQUETAS,
];
const fuera: string[] = [];
for (const fichero of jams) {
  try {
    const contenido: unknown = JSON.parse(readFileSync(join(deAnotaciones, fichero), 'utf8'));
    filas.push(...filasDeGuitarset(nombreSinExtension(fichero), contenido, micros, fuente));
  } catch (fallo) {
    fuera.push(`${fichero}: ${(fallo as Error).message}`);
  }
}

const destino = join(carpeta, 'etiquetas.csv');
writeFileSync(destino, `${filas.join('\n')}\n`);
console.log(
  `${filas.length - 2} filas en ${destino} (${jams.length} JAMS, micros: ${micros.join(', ')}).`,
);
for (const linea of fuera) {
  console.log(`  fuera: ${linea}`);
}
