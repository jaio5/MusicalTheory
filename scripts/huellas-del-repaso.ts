/**
 * Pone al día la referencia del candado del repaso
 * (`src/core/music/huellas-del-repaso.json`, adr/0173).
 *
 *     pnpm repaso:huellas             # añade al final lo nuevo
 *     pnpm repaso:huellas --rehacer   # la reescribe entera con lo de hoy
 *
 * **Sin opciones solo añade**: preguntas nuevas detrás de las de su unidad y
 * unidades nuevas. Si algo de lo guardado se ha movido, no escribe nada y dice qué
 * y dónde, igual que el test. `--rehacer` es la decisión a propósito —corregir una
 * pregunta sin cambiar lo que pregunta— y se cuenta en el commit.
 *
 * Las cuentas son de `core/music/huellas-del-repaso.ts`; esto solo lee, escribe y
 * pasa el resultado por Prettier, para que `pnpm format:check` no lo tumbe.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { format, resolveConfig } from 'prettier';

import {
  huellasDelRepaso,
  referenciaAmpliada,
  referenciaEscrita,
  type ReferenciaDelRepaso,
} from '@core/music/huellas-del-repaso';

const FICHERO = fileURLToPath(
  new URL('../src/core/music/huellas-del-repaso.json', import.meta.url),
);

const rehacer = process.argv.includes('--rehacer');

const antes: ReferenciaDelRepaso['unidades'] = existsSync(FICHERO)
  ? (JSON.parse(readFileSync(FICHERO, 'utf8')) as ReferenciaDelRepaso).unidades
  : {};

let despues: ReferenciaDelRepaso['unidades'];
try {
  despues = referenciaAmpliada(antes, huellasDelRepaso(), rehacer);
} catch (error) {
  console.error((error as Error).message);
  console.error('\nNo se ha escrito nada.');
  process.exit(1);
}

const texto = JSON.stringify(referenciaEscrita(despues), null, 2);
const opciones = (await resolveConfig(FICHERO)) ?? {};
writeFileSync(FICHERO, await format(texto, { ...opciones, filepath: FICHERO }));

const contar = (unidades: ReferenciaDelRepaso['unidades']) =>
  Object.values(unidades).reduce((total, lista) => total + lista.length, 0);
console.log(
  `${Object.keys(despues).length} unidades y ${contar(despues)} huellas ` +
    `(antes, ${Object.keys(antes).length} y ${contar(antes)}).` +
    (rehacer ? ' Rehecha: dilo en el commit.' : ''),
);
