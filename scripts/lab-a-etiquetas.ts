/**
 * Canciones grabadas con sus acordes anotados por otros, puestas en el
 * `etiquetas.csv` que lee el banco de tomas (`pnpm medir:tomas`). La traducción es
 * de `core/music/lab.ts`.
 *
 *     pnpm canciones:etiquetas <carpeta>
 *
 * En la carpeta, **fuera del repositorio**, va cada canción con su anotación al
 * lado y el mismo nombre: `mi-cancion.mp3` y `mi-cancion.lab`. El `.lab` es el
 * formato de Isophonics y de McGill Billboard: `inicio fin etiqueta` por línea.
 *
 * Una de cada tres canciones va al conjunto ciego, y lo decide su nombre
 * (`conjuntoDeUnaCancion`): `pnpm medir:tomas` no las analiza sin `--ciego`.
 *
 * **El audio no se toca ni se baja**: esto solo lee los `.lab` y escribe texto.
 * Las canciones las pone quien las tiene.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CABECERA_DE_ETIQUETAS } from '@core/music/guitarset';
import { conjuntoDeUnaCancion, filaDeUnaCancion } from '@core/music/lab';
import { nombreSinExtension } from '@core/music/medir-tomas';

const carpeta = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (carpeta === undefined || !existsSync(carpeta) || !statSync(carpeta).isDirectory()) {
  console.error('Uso: pnpm canciones:etiquetas <carpeta-con-audio-y-lab>');
  process.exit(1);
}

const ficheros = readdirSync(carpeta).sort();
const conAudio = new Set(
  ficheros.filter((f) => !/\.(lab|csv|txt|json)$/u.test(f)).map(nombreSinExtension),
);
// `cancion.otro.lab` no es la anotación de una canción: son los acordes que otro
// programa escribió para `cancion` (`scripts/motores/de-fichero.ts`).
const deOtroPrograma = (lab: string) => {
  const nombre = nombreSinExtension(lab);
  const cancion = nombreSinExtension(nombre);
  return cancion !== nombre && conAudio.has(cancion);
};
const labs = ficheros.filter((f) => f.endsWith('.lab') && !deOtroPrograma(f));
if (labs.length === 0) {
  console.error(`No hay ficheros .lab en ${carpeta}.`);
  process.exit(1);
}
const filas = [
  '# Canciones con sus acordes anotados (.lab). Generado por pnpm canciones:etiquetas.',
  CABECERA_DE_ETIQUETAS,
];
const fuera: string[] = [];
let ciegas = 0;
for (const lab of labs) {
  const nombre = nombreSinExtension(lab);
  if (!conAudio.has(nombre)) {
    fuera.push(`${lab}: no hay un fichero de audio que se llame igual.`);
    continue;
  }
  try {
    filas.push(filaDeUnaCancion(nombre, readFileSync(join(carpeta, lab), 'utf8')));
    ciegas += conjuntoDeUnaCancion(nombre) === 'ciego' ? 1 : 0;
  } catch (fallo) {
    fuera.push(`${lab}: ${(fallo as Error).message}`);
  }
}

const destino = join(carpeta, 'etiquetas.csv');
writeFileSync(destino, `${filas.join('\n')}\n`);
const escritas = filas.length - 2;
console.log(
  `${escritas} canciones en ${destino}: ${escritas - ciegas} de ajuste y ${ciegas} ciegas (${labs.length} .lab).`,
);
for (const linea of fuera) {
  console.log(`  fuera: ${linea}`);
}
