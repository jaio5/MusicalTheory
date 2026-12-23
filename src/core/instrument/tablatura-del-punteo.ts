/**
 * La tablatura del punteo: en qué cuerda y en qué traste va cada nota suelta.
 *
 * Es la hermana de `tablatura.ts`, que decide la mano izquierda de los acordes;
 * aquí se decide la de una melodía. Una misma nota sale en varios sitios del
 * mástil —el Mi de la primera al aire es también el 5 de la segunda, el 9 de la
 * tercera y el 14 de la cuarta—, y escribirla en el que toca es lo que separa una
 * tablatura que se lee con la guitarra en las manos de una lista de números.
 *
 * ## La mano, no la nota
 *
 * Igual que con los acordes, no se coge el mejor sitio de cada nota por separado:
 * se busca la fila entera que menos cuesta, por programación dinámica. Lo que se
 * modela es **dónde está la mano**: el índice en un traste y los cuatro dedos
 * abarcando cuatro, los mismos que da por hechos `chordVoicings` (`maxSpan`). Una
 * nota pisada obliga a que la mano la cubra; una al aire no la obliga a nada, y
 * la mano se queda donde estaba. Cada nota suma:
 *
 * - el **cambio de posición**, si la mano se mueve: un precio fijo por moverse y
 *   un poco más por cada traste que recorre,
 * - lo que cuesta **pisar**, que una cuerda al aire no cuesta,
 * - casi nada por cada traste que sube, y algo más pasado el doce, donde estorba
 *   el cuerpo,
 * - el **salto de cuerda**: saltarse una cuerda con la púa cuesta,
 * - y la **cuerda al aire con la mano arriba**: suena distinta de las pisadas a su
 *   alrededor y no se puede apagar con la mano. Abajo, en cambio, es lo más
 *   cómodo que hay.
 *
 * ## Una posición, no un reptar
 *
 * Lo que manda es el precio fijo del cambio de posición
 * (adr/0171). Con el salto
 * cobrado solo por trastes, tres desplazamientos de dos salían más baratos que
 * uno de seis, y la búsqueda subía una caja de pentatónica reptando por la
 * primera cuerda (`1:2 1:5 1:7 1:10`) en vez de tocarla entera en la séptima,
 * que es lo que hace cualquier guitarrista que ve adónde va la frase. Y con un
 * coste por traste alto en cada nota, una frase larga arriba pagaba más que
 * cambiar de posición a medias: por eso lo de subir es casi gratis y lo de
 * moverse no. La primera posición se sigue prefiriendo cuando la melodía cabe en
 * ella, porque allí están las cuerdas al aire, que no se pagan.
 *
 * Como la ventana de cuatro trastes ya va en el modelo, la mano no paga nada
 * mientras las notas caigan dentro de ella; en `tablatura.ts` hacía falta
 * `SALTO_LIBRE` porque allí la mano de una forma es un solo número. Por eso las
 * constantes son propias y no se toman de allí: aquellas están en las unidades
 * del `score` de una forma, y aquí no hay `score`. Una ventana de cinco, con la
 * extensión del meñique o del índice cobrada aparte, se probó y salió peor: la
 * mano dejaba de cambiar de posición donde un guitarrista cambia.
 *
 * ## El capo
 *
 * Con el capo en el `k`, la cuerda al aire suena `k` semitonos más aguda, y es lo
 * más grave que da. Los trastes se cuentan **desde el capo**, que es como se
 * escriben las tablaturas con capo: el 0 es la cuerda que suena sobre él. Lo que
 * no cabe se devuelve aparte en `fuera`, sin colocarlo en ningún sitio inventado.
 *
 * Aquí «cejilla» no aparece: en el resto del código es la del índice, el barré
 * (`voicings.ts`). El capo es la pieza que se pone en el mástil, y se llama así.
 */

import { esDeTresillo, midiOf } from '../music/melody';
import { capoEnSuSitio } from '../music/song';
import { midiToPitchClass, noteName, type PitchClass } from '../music/notes';
import { STANDARD_TUNING, type GuitarString } from './guitar';

/** Una nota del punteo, ya con la altura en MIDI. */
export interface NotaParaTab {
  readonly id: string;
  readonly midi: number;
  /** En pulsos desde el principio de la parte. */
  readonly start: number;
  readonly length: number;
  /** La cuerda que pidió quien toca, con la numeración de guitarrista (1 la aguda). */
  readonly cuerda?: number;
}

/** Una nota escrita en la tablatura. */
export interface NotaEnLaTab {
  readonly id: string;
  readonly start: number;
  readonly length: number;
  /** Numeración de guitarrista, como `GuitarString.number`: la 1 es la más aguda. */
  readonly cuerda: number;
  /** Traste contado desde el capo: 0 = al aire o sobre el capo. */
  readonly traste: number;
  /** Si va en la cuerda que pidió quien toca. Falso también cuando no pidió ninguna. */
  readonly pedida: boolean;
}

export interface OpcionesDeLaTab {
  readonly afinacion?: readonly GuitarString[];
  /** El traste del capo, de 0 a `MAX_CAPO` (`song.ts`). Por defecto, sin capo. */
  readonly capo?: number;
  /** Trastes del mástil, contados desde la cejuela. Por defecto, `TRASTES_DE_LA_GUITARRA`. */
  readonly trastes?: number;
}

export interface TabDelPunteo {
  readonly afinacion: readonly GuitarString[];
  readonly capo: number;
  /** Ordenadas por `start`. */
  readonly notas: NotaEnLaTab[];
  /** Ids que no caben en la guitarra con este capo. */
  readonly fuera: string[];
  /**
   * De `fuera`, las que no llegan por graves: más bajas que la cuerda más grave
   * sobre el capo. Las demás se salen por arriba, pasado el último traste. Lo
   * dice la tab, que sabe su afinación y su capo, para que la pantalla no
   * vuelva a contar la sexta por su cuenta y no le pueda salir otra.
   */
  readonly graves: string[];
}

/**
 * Trastes de una guitarra de verdad, y no los doce que se dibujan
 * (`DEFAULT_FRET_COUNT`): el mástil se recorta para que se vea bien, pero una
 * nota en el 15 sigue existiendo, y decir que no cabe sería mentir. Veintidós
 * es lo de casi cualquier eléctrica y cubre de sobra una acústica, que trae
 * diecinueve o veinte: lo decidió quien la usa, que prefiere no dejar fuera
 * un solo agudo a avisar de que en su acústica no llega.
 */
export const TRASTES_DE_LA_GUITARRA = 22;

/** Los trastes que abarca la mano sin moverse, los mismos que `maxSpan` en `voicings.ts`. */
const MANO = 4;

/**
 * Lo que cuesta cambiar de posición, se mueva la mano uno o siete trastes. Es la
 * unidad de lo demás: el gesto de soltar la mano y volver a colocarla es lo que
 * corta una frase, más que la distancia. Por eso un cambio limpio de seis
 * trastes sale más barato que tres de dos.
 */
const CAMBIO_DE_POSICION = 3;

/**
 * Lo que cuesta, además, cada traste que recorre la mano al cambiar. Un sexto
 * del cambio: un viaje largo cansa algo más que uno corto, pero sin que mover la
 * mano seis trastes cueste el doble que moverla uno.
 */
const SALTO = 0.5;

/**
 * Lo mismo cuando la melodía no cabe abajo (`DE_SOLO`): el triple. Medido con lo
 * que tocaron guitarristas de verdad (adr/0247), que cambian de posición a la de
 * al lado y no cruzan medio mástil por una nota.
 */
const SALTO_DE_SOLO = 1.5;

/**
 * Lo que cuesta pisar una nota, que al aire no cuesta. Es lo que hace que en la
 * primera posición el Sol de la tercera vaya al aire y no en el 5 de la cuarta,
 * como lo escribe cualquier método.
 */
const PISAR = 0.25;

/**
 * Lo que cuesta cada traste que sube la nota. Casi nada, un desempate: una frase
 * de quince notas cinco trastes más arriba paga 1,5, la mitad de un cambio de
 * posición. Así una frase que no cabe abajo se toca entera en su caja, y una
 * que sí cabe sigue abajo, que es donde no hay que mover nada.
 */
const POR_TRASTE = 0.02;

/** Pasado este traste el cuerpo de la guitarra estorba a la mano. */
const TRASTE_ALTO = 12;

/** Lo que cuesta, además, cada traste por encima de `TRASTE_ALTO`. */
const POR_TRASTE_ALTO = 0.5;

/**
 * Lo que cuesta cada cuerda que se salta la púa. Ir a la de al lado es gratis:
 * es lo que pasa en cualquier escala.
 */
const SALTO_DE_CUERDA = 0.3;

/**
 * Hasta qué traste la mano está «abajo»: con el índice en el 1 o el 2 una cuerda
 * al aire es parte de la posición; más arriba es un hueco.
 */
const MANO_ABAJO = 2;

/**
 * Lo que cuesta una cuerda al aire con la mano arriba: lo mismo que un cambio de
 * posición. En la séptima el Si se coge en el 9 de la cuarta y no al aire, y en
 * la duodécima el Mi en el 14 de la cuarta; solo se deja sonar la cuerda si
 * evitarla obliga a soltar la mano y volver.
 */
const AIRE_CON_LA_MANO_ARRIBA = CAMBIO_DE_POSICION;

/**
 * Los costes que dependen de qué melodía es (adr/0247).
 *
 * **Una melodía que cabe entera en la primera posición se queda en ella**, con
 * sus cuerdas al aire gratis: es como la escribe un método y como la toca quien
 * empieza. **Una que no cabe se toca como un solo**: la mano va por cajas, una
 * cuerda al aire se cobra siempre —quien toca arriba no baja a por ella, y al
 * aire no se puede apagar ni vibrar— y moverse lejos cuesta más. Medido contra
 * la cuerda que eligieron los guitarristas de GuitarSet, lo segundo acierta
 * bastante más que tratar un solo como una melodía de método.
 */
interface Costes {
  /** Lo que cuesta cada traste que recorre la mano al cambiar de posición. */
  readonly salto: number;
  /** Hasta qué traste del índice una cuerda al aire es parte de la posición. */
  readonly manoAbajo: number;
}

const DE_METODO: Costes = { salto: SALTO, manoAbajo: MANO_ABAJO };
const DE_SOLO: Costes = { salto: SALTO_DE_SOLO, manoAbajo: 0 };

/** El traste más alto de la primera posición: el índice en el 1 y el meñique en el 4. */
const FIN_DE_LA_PRIMERA_POSICION = MANO;

/**
 * Dos notas que suenan a la vez en la misma cuerda no se pueden tocar. No es
 * infinito para que, si no queda otra —dos notas en la única cuerda que las
 * da—, la tablatura salga igual en vez de romperse.
 */
const A_LA_VEZ_EN_LA_MISMA_CUERDA = 100;

/** Un sitio del mástil para una nota. */
interface Sitio {
  readonly cuerda: number;
  readonly traste: number;
  /** Índice de la cuerda en la afinación, para medir saltos de cuerda. */
  readonly orden: number;
}

interface Mastil {
  readonly afinacion: readonly GuitarString[];
  readonly capo: number;
  /** El traste más alto contado desde el capo. */
  readonly ultimo: number;
}

/**
 * Las opciones con sus valores por defecto. El capo se redondea y se lleva a
 * su rango con `capoEnSuSitio`, la misma cuenta que usa la canción, para que la
 * tab no dibuje un capo que la canción no puede tener.
 */
function mastilDe(opciones: OpcionesDeLaTab): Mastil {
  const afinacion = opciones.afinacion ?? STANDARD_TUNING;
  const capo = capoEnSuSitio(opciones.capo);
  const trastes = opciones.trastes ?? TRASTES_DE_LA_GUITARRA;
  return { afinacion, capo, ultimo: Math.max(0, Math.floor(trastes) - capo) };
}

/** Lo que cuesta una nota en ese traste, sin mirar a sus vecinas. */
function costeDelTraste(traste: number): number {
  if (traste === 0) {
    return 0;
  }
  return PISAR + POR_TRASTE * traste + POR_TRASTE_ALTO * Math.max(0, traste - TRASTE_ALTO);
}

function sitiosDe(midi: number, mastil: Mastil): Sitio[] {
  const sitios: Sitio[] = [];
  mastil.afinacion.forEach((cuerda, orden) => {
    const traste = midi - (cuerda.midi + mastil.capo);
    if (Number.isInteger(traste) && traste >= 0 && traste <= mastil.ultimo) {
      sitios.push({ cuerda: cuerda.number, traste, orden });
    }
  });
  // De la más cómoda a la menos. El coste propio sube con el traste, así que es
  // ordenar por traste; en un empate —dos cuerdas afinadas igual— la más aguda,
  // que es la que queda más a mano de la púa en una melodía.
  return sitios.sort((a, b) => a.traste - b.traste || a.cuerda - b.cuerda);
}

/**
 * Todos los sitios donde se toca una nota, del más cómodo al menos, sin mirar a
 * sus vecinas. Vacía si no cabe en la guitarra con ese capo.
 */
export function posicionesDeUnaNota(
  midi: number,
  opciones: OpcionesDeLaTab = {},
): Array<{ cuerda: number; traste: number }> {
  return sitiosDe(midi, mastilDe(opciones)).map(({ cuerda, traste }) => ({ cuerda, traste }));
}

/**
 * Un estado de la búsqueda: la nota en un sitio, con la mano en un traste. Una
 * nota pisada deja la mano en pocos sitios —los cuatro desde los que se llega—;
 * una al aire, en cualquiera.
 */
interface Estado {
  readonly sitio: Sitio;
  readonly mano: number;
  readonly propio: number;
}

function estadosDe(sitios: readonly Sitio[], mastil: Mastil, costes: Costes): Estado[] {
  // La mano va del 1 al último traste. Con el mástil entero tapado por el capo
  // —ningún traste libre— solo queda la cuerda al aire, y la mano en el 1.
  const tope = Math.max(1, mastil.ultimo);
  const estados: Estado[] = [];
  for (const sitio of sitios) {
    const desde = sitio.traste === 0 ? 1 : Math.max(1, sitio.traste - MANO + 1);
    const hasta = sitio.traste === 0 ? tope : sitio.traste;
    for (let mano = desde; mano <= hasta; mano += 1) {
      const aireArriba =
        sitio.traste === 0 && mano > costes.manoAbajo ? AIRE_CON_LA_MANO_ARRIBA : 0;
      estados.push({ sitio, mano, propio: costeDelTraste(sitio.traste) + aireArriba });
    }
  }
  return estados;
}

function seSolapan(antes: NotaParaTab, despues: NotaParaTab): boolean {
  return antes.start + antes.length > despues.start;
}

function costeDelPaso(antes: Estado, despues: Estado, aLaVez: boolean, costes: Costes): number {
  const saltoDeCuerda = Math.max(0, Math.abs(antes.sitio.orden - despues.sitio.orden) - 1);
  const misma = aLaVez && antes.sitio.cuerda === despues.sitio.cuerda;
  const recorrido = Math.abs(antes.mano - despues.mano);
  return (
    (recorrido > 0 ? CAMBIO_DE_POSICION + costes.salto * recorrido : 0) +
    SALTO_DE_CUERDA * saltoDeCuerda +
    (misma ? A_LA_VEZ_EN_LA_MISMA_CUERDA : 0)
  );
}

/**
 * Escribe el punteo en tablatura.
 *
 * - Las notas se ordenan por `start`; las que empiezan a la vez, en el orden en
 *   que llegaron.
 * - Una nota con `cuerda` va en esa cuerda si cabe en ella, y entonces es un
 *   **ancla**: la búsqueda no la mueve, y sus vecinas pagan el salto hasta ella,
 *   así que se acercan. Si no cabe —se ha transpuesto la canción, se ha puesto el
 *   capo—, se recoloca como las demás y sale con `pedida: false`, para que la
 *   pantalla pueda decir que no se respetó.
 * - Lo que no cabe en la guitarra va a `fuera` y no corta la cadena: el salto se
 *   mide entre sus vecinas.
 * - Dos notas solapadas no deberían llegar —el punteo es monofónico—, pero si
 *   llegan se evita ponerlas en la misma cuerda, y si no queda otra se escriben
 *   igual.
 */
export function tabDelPunteo(
  notas: readonly NotaParaTab[],
  opciones: OpcionesDeLaTab = {},
): TabDelPunteo {
  const mastil = mastilDe(opciones);
  const ordenadas = notas
    .map((nota, indice) => ({ nota, indice }))
    .sort((a, b) => a.nota.start - b.nota.start || a.indice - b.indice)
    .map(({ nota }) => nota);

  const fuera: string[] = [];
  const graves: string[] = [];
  const grave = Math.min(...mastil.afinacion.map((cuerda) => cuerda.midi)) + mastil.capo;
  const conSitio: { nota: NotaParaTab; sitios: Sitio[] }[] = [];
  for (const nota of ordenadas) {
    const sitios = sitiosDe(nota.midi, mastil);
    if (sitios.length === 0) {
      fuera.push(nota.id);
      if (nota.midi < grave) {
        graves.push(nota.id);
      }
      continue;
    }
    conSitio.push({ nota, sitios });
  }
  // Los sitios van del traste más bajo al más alto: basta mirar el primero.
  const cabeAbajo = conSitio.every(({ sitios }) => sitios[0]!.traste <= FIN_DE_LA_PRIMERA_POSICION);
  const costes = cabeAbajo ? DE_METODO : DE_SOLO;
  const colocables = conSitio.map(({ nota, sitios }) => {
    const enLaPedida = sitios.filter((sitio) => sitio.cuerda === nota.cuerda);
    const pedida = enLaPedida.length > 0;
    return { nota, estados: estadosDe(pedida ? enLaPedida : sitios, mastil, costes), pedida };
  });

  // coste[i][k]: lo menos que cuesta llegar a la nota i en su estado k.
  const coste: number[][] = [];
  const desde: number[][] = [];
  colocables.forEach(({ nota, estados }, paso) => {
    const anterior = colocables[paso - 1];
    coste.push([]);
    desde.push([]);
    estados.forEach((estado) => {
      if (anterior === undefined) {
        coste[paso]!.push(estado.propio);
        desde[paso]!.push(-1);
        return;
      }
      const aLaVez = seSolapan(anterior.nota, nota);
      let mejor = Infinity;
      let mejorDesde = 0;
      anterior.estados.forEach((previo, j) => {
        const total = coste[paso - 1]![j]! + costeDelPaso(previo, estado, aLaVez, costes);
        if (total < mejor) {
          mejor = total;
          mejorDesde = j;
        }
      });
      coste[paso]!.push(mejor + estado.propio);
      desde[paso]!.push(mejorDesde);
    });
  });

  const elegidos: Estado[] = [];
  const ultimo = coste.length - 1;
  if (ultimo >= 0) {
    let k = coste[ultimo]!.indexOf(Math.min(...coste[ultimo]!));
    for (let paso = ultimo; paso >= 0; paso -= 1) {
      elegidos[paso] = colocables[paso]!.estados[k]!;
      k = desde[paso]![k]!;
    }
  }

  return {
    afinacion: mastil.afinacion,
    capo: mastil.capo,
    notas: colocables.map(({ nota, pedida }, paso) => ({
      id: nota.id,
      start: nota.start,
      length: nota.length,
      cuerda: elegidos[paso]!.sitio.cuerda,
      traste: elegidos[paso]!.sitio.traste,
      pedida,
    })),
    fuera,
    graves,
  };
}

/**
 * El puente desde las notas del punteo de la canción (`LeadNote`), que guardan
 * semitonos sobre la tónica, a las alturas que pide la tablatura. Pasa por
 * `midiOf`, el mismo que usa el reproductor, para que la tablatura no pueda
 * escribir una octava distinta de la que suena.
 */
export function notasDelPunteo(
  notas: readonly {
    readonly id: string;
    readonly offset: number;
    readonly start: number;
    readonly length: number;
    readonly cuerda?: number;
  }[],
  tonic: PitchClass,
): NotaParaTab[] {
  return notas.map((nota) => ({
    id: nota.id,
    midi: midiOf(nota, tonic),
    start: nota.start,
    length: nota.length,
    ...(nota.cuerda === undefined ? {} : { cuerda: nota.cuerda }),
  }));
}

export interface OpcionesDelTexto {
  readonly pulsosPorCompas: number;
  readonly titulo?: string;
  /** Columnas de guiones por pulso. Cuatro, las semicorcheas de la rejilla del punteo. */
  readonly columnasPorPulso?: number;
  readonly compasesPorLinea?: number;
}

/**
 * El nombre de cada cuerda al principio de su línea. La primera va en minúscula
 * si se llama igual que otra —la `e` aguda frente a la `E` grave—, como en
 * cualquier tablatura de texto; todos con el mismo ancho para que las barras
 * caigan en columna con una afinación de nombres largos (`C#`).
 */
function nombresDeLasCuerdas(cuerdas: readonly GuitarString[]): string[] {
  const nombres = cuerdas.map((cuerda) => noteName(midiToPitchClass(cuerda.midi)) as string);
  const ancho = Math.max(...nombres.map((nombre) => nombre.length));
  return nombres.map((nombre, indice) => {
    const repetido = nombres.some((otro, j) => j !== indice && otro === nombre);
    const escrito = indice === 0 && repetido ? nombre.toLowerCase() : nombre;
    return escrito.padEnd(ancho);
  });
}

/**
 * La tablatura en texto, para copiarla o descargarla: la de toda la vida, una
 * línea por cuerda de la primera a la sexta, con barras de compás.
 *
 * Cada pulso ocupa `columnasPorPulso` guiones y cada nota se escribe en la
 * columna de su `start`, así que el ritmo se ve en las distancias. **Un pulso con corcheas de tresillo
 * va en tres columnas, con un «3» debajo** (adr/0293). Un traste de
 * dos cifras ensancha su columna **en todas las cuerdas**, para que las barras y
 * las notas sigan en vertical. Cada compás empieza con un guion para que el
 * número no se pegue a la barra. Si dos notas caen en la misma columna de la
 * misma cuerda —solo pasa con notas solapadas o con menos columnas que la
 * rejilla—, queda la última.
 */
export function tabEnTexto(tab: TabDelPunteo, opciones: OpcionesDelTexto): string {
  const pulsosPorCompas = Math.max(1, Math.round(opciones.pulsosPorCompas));
  const columnasPorPulso = Math.max(1, Math.round(opciones.columnasPorPulso ?? 4));
  const compasesPorLinea = Math.max(1, Math.round(opciones.compasesPorLinea ?? 4));

  const cuerdas = [...tab.afinacion].sort((a, b) => a.number - b.number);
  const nombres = nombresDeLasCuerdas(cuerdas);
  const filaDe = new Map(cuerdas.map((cuerda, fila) => [cuerda.number, fila]));

  // Un pulso con corcheas de tresillo se escribe en tres columnas, no en las de
  // la rejilla: sus notas caen en tercios y en semicorcheas saldrían torcidas
  // (adr/0293). Lo que comparta pulso con ellas va al tercio más cercano.
  const deTresillo = new Set(
    tab.notas
      .filter((nota) => filaDe.has(nota.cuerda) && esDeTresillo(nota.length))
      .map((nota) => Math.floor(nota.start + 1e-6)),
  );
  // celdas[pulso][columna del pulso][fila]: lo que se escribe ahí en esa cuerda.
  const celdas = new Map<number, Map<number, Map<number, string>>>();
  let fin = 0;
  for (const nota of tab.notas) {
    const fila = filaDe.get(nota.cuerda);
    if (fila === undefined) {
      continue;
    }
    const enRejilla = Math.max(0, Math.round(nota.start * columnasPorPulso));
    const enTercios = Math.max(0, Math.round(nota.start * 3));
    const suPulso = Math.floor(enTercios / 3);
    const [pulso, columna, acaba] = deTresillo.has(suPulso)
      ? [suPulso, enTercios % 3, (enTercios + 1) / 3]
      : [
          Math.floor(enRejilla / columnasPorPulso),
          enRejilla % columnasPorPulso,
          (enRejilla + 1) / columnasPorPulso,
        ];
    const delPulso = celdas.get(pulso) ?? new Map<number, Map<number, string>>();
    const enLaColumna = delPulso.get(columna) ?? new Map<number, string>();
    enLaColumna.set(fila, String(nota.traste));
    delPulso.set(columna, enLaColumna);
    celdas.set(pulso, delPulso);
    fin = Math.max(fin, nota.start + nota.length, acaba);
  }
  const compases = Math.max(1, Math.ceil((fin - 1e-6) / pulsosPorCompas));

  const lineas: string[] = [];
  if (opciones.titulo) {
    lineas.push(opciones.titulo);
  }
  if (tab.capo > 0) {
    lineas.push(`Capo ${tab.capo}`);
  }
  if (lineas.length > 0) {
    lineas.push('');
  }

  for (let primero = 0; primero < compases; primero += compasesPorLinea) {
    const ultimo = Math.min(compases, primero + compasesPorLinea);
    const filas = nombres.map((nombre) => `${nombre}|`);
    // Debajo de las cuerdas, un «3» donde empieza cada pulso de tresillo.
    let marcas = ' '.repeat(filas[0]!.length);
    for (let compas = primero; compas < ultimo; compas += 1) {
      filas.forEach((_, fila) => (filas[fila] += '-'));
      marcas += ' ';
      for (let local = 0; local < pulsosPorCompas; local += 1) {
        const pulso = compas * pulsosPorCompas + local;
        const tresillo = deTresillo.has(pulso);
        const antes = filas[0]!.length;
        for (let columna = 0; columna < (tresillo ? 3 : columnasPorPulso); columna += 1) {
          const enLaColumna = celdas.get(pulso)?.get(columna);
          const ancho = Math.max(1, ...[...(enLaColumna?.values() ?? [])].map((t) => t.length));
          filas.forEach((_, fila) => {
            filas[fila] += (enLaColumna?.get(fila) ?? '').padEnd(ancho, '-');
          });
        }
        marcas += (tresillo ? '3' : '').padEnd(filas[0]!.length - antes);
      }
      filas.forEach((_, fila) => (filas[fila] += '|'));
      marcas += ' ';
    }
    if (marcas.trim() !== '') {
      filas.push(marcas.trimEnd());
    }
    if (primero > 0) {
      lineas.push('');
    }
    lineas.push(...filas);
  }
  return lineas.join('\n');
}

/**
 * El trozo de frase que dice con qué capo no cabe algo: « con el capo en el 3»,
 * o nada sin capo.
 *
 * Existe porque sin capo también puede no caber: el techo de lo guardado va de
 * tónica a tónica, y una nota escrita arriba del todo en Do se sale al pasar la
 * canción a Si. Decir «con el capo en el 0» culpaba a un capo que no está.
 */
export function conElCapo(capo: number): string {
  return capo > 0 ? ` con el capo en el ${capo}` : '';
}
