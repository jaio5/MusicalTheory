/**
 * Mide la tablatura del punteo contra lo que tocaron guitarristas de verdad.
 *
 * GuitarSet grabó cada cuerda por separado: sus anotaciones (`.jams`) dicen, de
 * cada nota de un solo, en qué cuerda sonó. Aquí se le dan a `tabDelPunteo` las
 * alturas y los tiempos, sin la cuerda, y se cuenta en cuántas notas elige la
 * misma cuerda que el guitarrista. No hay una sola digitación buena, así que el
 * cien por cien no existe: la cifra sirve para comparar un ajuste con otro.
 *
 *   pnpm medir:tab ~/tomas-de-guitarra/guitarset/annotation
 *   pnpm medir:tab <carpeta> --guitarristas 00,01,02
 *
 * Los ficheros son `<guitarrista>_<estilo><n>-<tempo>-<tono>_solo.jams`. **Lo
 * que se ajusta mirando a unos guitarristas se mide con los otros** (`docs/MEDIR.md`).
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { STANDARD_TUNING } from '@core/instrument/guitar';
import { tabDelPunteo, type NotaParaTab } from '@core/instrument/tablatura-del-punteo';

interface Anotacion {
  readonly namespace: string;
  readonly annotation_metadata: { readonly data_source: string };
  readonly data: readonly {
    readonly time: number;
    readonly duration: number;
    readonly value: number;
  }[];
}

const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((uno) => !uno.startsWith('--'));
const deQuien = argumentos[argumentos.indexOf('--guitarristas') + 1];
const guitarristas = argumentos.includes('--guitarristas') ? (deQuien ?? '').split(',') : null;
if (carpeta === undefined) {
  console.error('Falta la carpeta de las anotaciones de GuitarSet (los .jams).');
  process.exit(1);
}

/** En GuitarSet la fuente 0 es la sexta; aquí la cuerda 6. */
const midiAlAire = new Map(STANDARD_TUNING.map((cuerda) => [cuerda.number, cuerda.midi]));

const porEstilo = new Map<string, { notas: number; bien: number }>();
let solos = 0;
let enteros = 0;
for (const fichero of readdirSync(carpeta).sort()) {
  if (!fichero.endsWith('_solo.jams')) {
    continue;
  }
  const [guitarrista = '', resto = ''] = fichero.split('_');
  if (guitarristas !== null && !guitarristas.includes(guitarrista)) {
    continue;
  }
  const estilo = resto.replace(/\d.*$/, '');
  const tempo = Number(resto.split('-')[1]);
  const jams = JSON.parse(readFileSync(join(carpeta, fichero), 'utf8')) as {
    annotations: Anotacion[];
  };
  const notas: NotaParaTab[] = [];
  const cuerdaDe = new Map<string, number>();
  for (const anotacion of jams.annotations) {
    if (anotacion.namespace !== 'note_midi') {
      continue;
    }
    const cuerda = 6 - Number(anotacion.annotation_metadata.data_source);
    for (const nota of anotacion.data) {
      const midi = Math.round(nota.value);
      // Un bend o un armónico pueden dejar la altura por debajo de la cuerda al aire.
      if (midi < midiAlAire.get(cuerda)!) {
        continue;
      }
      const id = `${cuerda}-${nota.time}`;
      cuerdaDe.set(id, cuerda);
      notas.push({
        id,
        midi,
        start: (nota.time * tempo) / 60,
        length: (nota.duration * tempo) / 60,
      });
    }
  }
  const tab = tabDelPunteo(notas);
  const cuenta = porEstilo.get(estilo) ?? { notas: 0, bien: 0 };
  let bien = 0;
  for (const nota of tab.notas) {
    bien += nota.cuerda === cuerdaDe.get(nota.id) ? 1 : 0;
  }
  cuenta.notas += tab.notas.length;
  cuenta.bien += bien;
  porEstilo.set(estilo, cuenta);
  solos += 1;
  enteros += bien === tab.notas.length ? 1 : 0;
}

const total = { notas: 0, bien: 0 };
for (const [estilo, cuenta] of [...porEstilo].sort()) {
  total.notas += cuenta.notas;
  total.bien += cuenta.bien;
  console.log(
    `${estilo.padEnd(8)} ${String(cuenta.notas).padStart(6)} notas  ${((100 * cuenta.bien) / cuenta.notas).toFixed(1)} %`,
  );
}
console.log(
  `${'Todo'.padEnd(8)} ${String(total.notas).padStart(6)} notas  ${((100 * total.bien) / Math.max(1, total.notas)).toFixed(1)} %  (${solos} solos, ${enteros} enteros)`,
);
