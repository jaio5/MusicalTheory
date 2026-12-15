/**
 * Las anotaciones de acordes de canciones grabadas, en el formato que usa la
 * comunidad —un `.lab` por canción, como los de Isophonics o McGill Billboard—,
 * traducidas a las filas del `etiquetas.csv` del banco (`docs/MEDIR.md`).
 *
 * Cada línea de un `.lab` es `inicio fin etiqueta`, en segundos y con la etiqueta
 * en la sintaxis de Harte (`A:min7`, `N` donde no suena ningún acorde). La
 * traducción de la etiqueta es la misma que la de GuitarSet (`cifradoDeHarte`):
 * sin tensiones ni bajo, y lo que la aplicación no sabe escribir queda como hueco.
 *
 * **El audio no viene con las anotaciones**: las canciones son de quien las tiene.
 * Esto solo lee texto.
 */
import { parseChordSymbol } from './chord-symbols';
import { cifradoDeHarte } from './guitarset';
import type { SegmentoDeAcorde } from './medir-por-tiempo';
import type { Conjunto } from './medir-tomas';

/** Con qué se nombra, en las columnas del banco, lo que no es una guitarra sola. */
export const GUITARRA_DE_UNA_CANCION = 'cancion';
export const MICRO_DE_UNA_CANCION = 'mezcla';

function segundos(valor: number): string {
  return String(Math.round(valor * 1000) / 1000);
}

interface Tramo {
  cifrado: string;
  desde: number;
  hasta: number;
}

/**
 * Los tramos de un `.lab`, ya traducidos.
 *
 * Una línea que no es `inicio fin etiqueta` es un error con su número: un fichero
 * a medio leer daría una cifra que parece una medida. Los tramos sin acorde
 * traducible (`N`, `X`, lo que la aplicación no escribe) no se escriben, y dos
 * seguidos del mismo acorde se juntan en uno.
 */
function tramosDelLab(texto: string): Tramo[] {
  const tramos: Tramo[] = [];
  texto.split(/\r?\n/).forEach((cruda, i) => {
    const linea = cruda.trim();
    if (linea === '' || linea.startsWith('#')) {
      return;
    }
    const [inicio, fin, etiqueta, ...sobra] = linea.split(/\s+/);
    const desde = Number(inicio);
    const hasta = Number(fin);
    if (
      etiqueta === undefined ||
      sobra.length > 0 ||
      !Number.isFinite(desde) ||
      !Number.isFinite(hasta) ||
      desde < 0 ||
      hasta < desde
    ) {
      throw new SyntaxError(`línea ${i + 1}: se esperaba «inicio fin etiqueta», no «${linea}».`);
    }
    const cifrado = cifradoDeHarte(etiqueta);
    if (cifrado === null || hasta === desde) {
      return;
    }
    const anterior = tramos.at(-1);
    if (anterior?.cifrado === cifrado && Math.abs(anterior.hasta - desde) < 1e-6) {
      anterior.hasta = hasta;
    } else {
      tramos.push({ cifrado, desde, hasta });
    }
  });
  return tramos;
}

/**
 * Los acordes de un `.lab` en el formato de la columna `acordes`:
 * `C@0.5-2.61 G@2.61-5`.
 */
export function acordesDelLab(texto: string): string {
  return tramosDelLab(texto)
    .map((t) => `${t.cifrado}@${segundos(t.desde)}-${segundos(t.hasta)}`)
    .join(' ');
}

/**
 * Un `.lab` leído como **lo que escribió un motor**: los acordes de otro programa
 * para esa canción, exportados o copiados a ese formato, medidos con la misma
 * regla que el de aquí (`scripts/motores/de-fichero.ts`).
 *
 * Cada tramo lleva su final, así que los silencios no se rellenan con el acorde
 * de antes; y sin `score` cuentan como seguros, que es lo que afirma un programa
 * que no marca sus dudas.
 */
export function segmentosDelLab(texto: string): SegmentoDeAcorde[] {
  return tramosDelLab(texto).map((tramo) => {
    // `cifradoDeHarte` solo devuelve lo que `parseChordSymbol` lee.
    const acorde = parseChordSymbol(tramo.cifrado)!;
    return {
      root: acorde.root,
      notes: acorde.notes,
      at: Math.round(tramo.desde * 1000),
      hasta: Math.round(tramo.hasta * 1000),
    };
  });
}

/**
 * A qué conjunto va una canción: **una de cada tres, al ciego, y lo decide su
 * nombre**, no quien mide.
 *
 * Repartir a mano es elegir, aunque sea sin querer, las que salen bien. Con la
 * suma de las letras del nombre el reparto es el mismo en cualquier equipo y no
 * depende de lo que el motor haya escrito. El ciego no se mira hasta congelar lo
 * que se ajuste con las otras dos (`docs/MEDIR.md`).
 */
export function conjuntoDeUnaCancion(nombre: string): Conjunto {
  const suma = [...nombre.toLowerCase()].reduce((total, letra) => total + letra.codePointAt(0)!, 0);
  return suma % 3 === 0 ? 'ciego' : 'ajuste';
}

/**
 * La fila de `etiquetas.csv` de una canción: el nombre de su fichero de audio, sin
 * extensión, y los acordes de su `.lab`. Sin ningún acorde traducible no hay fila,
 * y se dice por qué.
 */
export function filaDeUnaCancion(nombre: string, lab: string): string {
  const acordes = acordesDelLab(lab);
  if (acordes === '') {
    throw new SyntaxError(`${nombre}: ningún acorde se puede escribir con la aplicación.`);
  }
  return [
    nombre,
    GUITARRA_DE_UNA_CANCION,
    MICRO_DE_UNA_CANCION,
    acordes,
    'acompañamiento',
    '',
    conjuntoDeUnaCancion(nombre),
  ].join(';');
}
