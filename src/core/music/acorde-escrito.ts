/**
 * Los acordes en partitura: qué notas se escriben, con qué letra y dónde.
 *
 * Es la otra vista de la tablatura. La tablatura dice dónde poner los dedos; la
 * partitura dice qué notas suenan, y para eso hace falta **la letra**, no el
 * número: un G#dim lleva Si y Re y no Do bemol, y en el pentagrama la letra es la
 * línea. Por eso se deletrea con `spelling.ts`, como el resto de la teoría, y
 * nunca se escribe una nota desde su MIDI a secas.
 *
 * ## Dos maneras de escribir el acorde
 *
 * - **Con la digitación**: las notas que suenan en la guitarra, cuerda a cuerda,
 *   **una octava por encima**. La guitarra se escribe así en clave de sol desde
 *   siempre —la clave de sol con el ocho debajo—, porque si no media guitarra
 *   viviría en líneas adicionales por debajo. Es la partitura que va con la
 *   tablatura: las mismas notas, contadas de otra manera.
 * - **Sin ella**: en posición cerrada, la fundamental en la octava del Do central
 *   y las demás encima. Es como lo escribe un libro de armonía.
 *
 * ## Y con el ritmo
 *
 * `compasesEscritos` reparte los acordes en compases y figuras. Sin patrón, cada
 * acorde es un bloque que dura lo que dura (ligado por encima de la barra si
 * pasa de una). Con patrón, cada golpe de la mano derecha es una figura con las
 * notas **que ese golpe toca**: el bajo de un bolero se escribe como una nota
 * sola, que es lo que suena, y entre golpes van los silencios.
 */

import type { GuitarString } from '../instrument/guitar';
import type { GolpeEnLaTab, Mano } from '../instrument/rasgueo';
import type { Tablatura } from '../instrument/tablatura';
import { parseChordSymbol } from './chord-symbols';
import { figuraDe, NOTE_LENGTHS } from './melody';
import { noteName, octavaEscrita, type PitchClass } from './notes';
import { conOctava, type Numeracion } from './numeracion';
import { notaEscritaArriba, pasoEnElPentagrama, type NotaEscrita } from './pentagrama';
import {
  LETTERS,
  spellAbove,
  spelledName,
  spelledNote,
  type Letter,
  type SpelledNote,
} from './spelling';

/**
 * Cuántas letras sube cada intervalo del acorde: la tercera es dos letras, la
 * quinta cuatro. Los que pueden ser dos cosas se resuelven en `letrasDe`.
 */
const LETRAS_DEL_INTERVALO: Readonly<Record<number, number>> = {
  0: 0,
  1: 1,
  2: 1,
  3: 2,
  4: 2,
  5: 3,
  6: 4,
  7: 4,
  8: 4,
  9: 5,
  10: 6,
  11: 6,
};

/**
 * Las letras de un intervalo **dentro de su acorde**, que es lo que lo decide.
 *
 * - El 3 junto al 4 es la novena aumentada del 7#9, una segunda (E7#9 lleva
 *   F doble sostenido, no G): la tercera ya es el 4.
 * - El 9 con la quinta disminuida y sin séptima menor es la séptima disminuida
 *   (Cdim7 lleva B doble bemol), y si no, la sexta (C6 lleva A).
 */
function letrasDe(intervalo: number, intervalos: readonly number[]): number {
  if (intervalo === 3 && intervalos.includes(4)) {
    return 1;
  }
  if (intervalo === 9 && intervalos.includes(6) && !intervalos.includes(10)) {
    return 6;
  }
  return LETRAS_DEL_INTERVALO[intervalo]!;
}

/** Lo que hace falta de un acorde para escribirlo: su cifrado, su fundamental y sus notas. */
export interface AcordeParaEscribir {
  readonly cifrado: string;
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
}

/**
 * La fundamental por su letra: la del cifrado, que ya viene escrita como toca
 * (Bb y no A#). Si el cifrado no empieza por una letra, con sostenido.
 */
function fundamentalDe(acorde: AcordeParaEscribir): SpelledNote {
  const escrito = /^([A-G])([#b]?)/.exec(acorde.cifrado);
  const nombre = escrito === null ? noteName(acorde.root) : `${escrito[1]}${escrito[2]}`;
  const signo = nombre.charAt(1);
  return spelledNote(nombre.charAt(0) as Letter, signo === '#' ? 1 : signo === 'b' ? -1 : 0);
}

/** Las notas del acorde por letra, de la fundamental hacia arriba. */
export function notasDelAcorde(acorde: AcordeParaEscribir): SpelledNote[] {
  const fundamental = fundamentalDe(acorde);
  const intervalos = [...new Set(acorde.notes.map((nota) => (nota - acorde.root + 12) % 12))].sort(
    (a, b) => a - b,
  );
  return intervalos.map((intervalo) =>
    spellAbove(fundamental, intervalo, letrasDe(intervalo, intervalos)),
  );
}

/** Un cifrado leído, listo para escribir, o nulo si no se reconoce. */
export function acordeParaEscribir(cifrado: string): AcordeParaEscribir | null {
  const leido = parseChordSymbol(cifrado);
  return leido === null ? null : { cifrado: leido.symbol, root: leido.root, notes: leido.notes };
}

export interface AcordeEscrito {
  readonly cifrado: string;
  /** De la más grave a la más aguda, sin repetir ninguna. */
  readonly notas: readonly NotaEscrita[];
  /** Si va escrito una octava por encima de lo que suena: la clave de sol con el ocho. */
  readonly octavado: boolean;
}

function mismaNota(a: NotaEscrita, b: NotaEscrita): boolean {
  return a.letter === b.letter && a.alter === b.alter && a.octave === b.octave;
}

/**
 * Un acorde escrito en clave de sol.
 *
 * Con `trastes`, las notas de esas cuerdas (las que no son `null`), una octava
 * por encima. Sin ellos, en posición cerrada desde la octava del Do central.
 */
export function acordeEscrito(
  acorde: AcordeParaEscribir,
  digitacion?: {
    readonly trastes: readonly (number | null)[];
    readonly afinacion: readonly Pick<GuitarString, 'midi'>[];
  },
): AcordeEscrito {
  const { cifrado } = acorde;
  const tonos = notasDelAcorde(acorde);

  if (digitacion === undefined) {
    const fundamental = tonos[0]!;
    const abajo: NotaEscrita = { letter: fundamental.letter, alter: fundamental.alter, octave: 4 };
    const notas = tonos.map((nota, i) =>
      i === 0
        ? abajo
        : notaEscritaArriba(
            abajo,
            nota,
            // Las letras entre la fundamental y esta nota, que no se leen del
            // intervalo sino de la letra: de C a E son dos aunque sean cuatro semitonos.
            (LETTERS.indexOf(nota.letter) - LETTERS.indexOf(fundamental.letter) + 7) % 7,
          ),
    );
    return { cifrado, notas, octavado: false };
  }

  const porAltura = new Map(tonos.map((nota) => [nota.pitch as number, nota]));
  const sonando = digitacion.trastes
    .flatMap((traste, cuerda) =>
      traste === null ? [] : [digitacion.afinacion[cuerda]!.midi + traste + 12],
    )
    .sort((a, b) => a - b);
  const notas: NotaEscrita[] = [];
  for (const midi of sonando) {
    const nota = porAltura.get(midi % 12);
    /* v8 ignore next 3 -- una forma de `chordVoicings` solo pisa notas del acorde */
    if (nota === undefined) {
      continue;
    }
    const escrita = {
      letter: nota.letter,
      alter: nota.alter,
      octave: octavaEscrita(spelledName(nota), midi),
    };
    if (!notas.some((otra) => mismaNota(otra, escrita))) {
      notas.push(escrita);
    }
  }
  return { cifrado, notas, octavado: true };
}

/** Una nota dentro de una figura, con la alteración que hay que dibujarle delante. */
export interface NotaDeLaFigura extends NotaEscrita {
  /** Dónde cae en clave de sol: 0 es la primera línea (`pasoEnElPentagrama`). */
  readonly paso: number;
  /**
   * La alteración que se escribe delante, o nula si no hace falta: la nota ya
   * lleva esa misma desde antes en el compás. `0` es el becuadro.
   */
  readonly signo: number | null;
}

/** Una figura del compás: un acorde, una parte de él, o un silencio. */
export interface FiguraEscrita {
  /** En pulsos desde la barra. */
  readonly inicio: number;
  /** Una de las duraciones con figura: de la semicorchea a la redonda, con puntillos. */
  readonly duracion: number;
  /** Vacía es un silencio. */
  readonly notas: readonly NotaDeLaFigura[];
  /** El cifrado que entra aquí, para escribirlo encima; nulo si sigue el mismo. */
  readonly cifrado: string | null;
  /** Va ligada a la siguiente: es el mismo acorde, que no cabía en una figura. */
  readonly ligada: boolean;
  /** La mano del golpe, si hay patrón. */
  readonly mano: Mano | null;
}

export interface CompasEscrito {
  readonly numero: number;
  readonly figuras: readonly FiguraEscrita[];
}

/**
 * Las duraciones que tienen figura, de la más larga a la más corta: las siete de
 * `NOTE_LENGTHS`, las mismas que escribe la partitura de componer, para que
 * ninguna figura salga aquí sin nombre ni dibujo. Lo que no cabe en una se parte.
 */
const FIGURAS = [...NOTE_LENGTHS].sort((a, b) => b - a);

/**
 * Parte una duración en figuras, de mayor a menor.
 *
 * Lo que quede por debajo de la semicorchea no se escribe: no hay figura para
 * ello y la rejilla de la casa no lo produce.
 */
export function partirEnFiguras(duracion: number): number[] {
  const partes: number[] = [];
  let queda = duracion;
  for (const figura of FIGURAS) {
    while (queda >= figura - 1e-9) {
      partes.push(figura);
      queda -= figura;
    }
  }
  return partes;
}

/**
 * Los silencios entre dos puntos del compás, **escritos por pulsos**.
 *
 * Un silencio no se parte como una nota. Partido de mayor a menor, el hueco del
 * reggae entre el «2 e» y el 4 salía como un silencio de negra con puntillo que
 * empezaba a destiempo, y así no se cuenta: se cuenta pulso a pulso. Primero se
 * llega al pulso con semicorcheas y corcheas, y desde ahí van negras, una blanca
 * en la mitad del compás o la redonda si está vacío entero.
 */
export function partirSilencio(desde: number, hasta: number): number[] {
  const partes: number[] = [];
  let cursor = desde;
  while (hasta - cursor >= 0.25 - 1e-9) {
    const queda = hasta - cursor;
    const duracion =
      cursor % 1 !== 0
        ? cursor % 0.5 !== 0 || queda < 0.5
          ? 0.25
          : 0.5
        : cursor % 4 === 0 && queda >= 4
          ? 4
          : cursor % 2 === 0 && queda >= 2
            ? 2
            : queda >= 1
              ? 1
              : queda >= 0.5
                ? 0.5
                : 0.25;
    partes.push(duracion);
    cursor += duracion;
  }
  return partes;
}

interface Trozo {
  readonly inicio: number;
  readonly duracion: number;
  readonly notas: readonly NotaEscrita[];
  readonly cifrado: string | null;
  readonly mano: Mano | null;
}

/**
 * Las alteraciones de un compás, como se escriben: una alteración vale hasta la
 * barra para esa nota en esa octava, así que se escribe la primera vez y cuando
 * cambia. Sin armadura, que esta vista no la lleva: cada acorde trae sus
 * alteraciones y el compás no tiene tonalidad propia.
 */
function conSignos(
  figuras: readonly Omit<FiguraEscrita, 'notas'>[],
  notas: readonly (readonly NotaEscrita[])[],
): FiguraEscrita[] {
  // La alteración que rige en el compás para cada letra en cada octava. Sin
  // apuntar, rige la natural.
  const vigente = new Map<string, number>();
  return figuras.map((figura, i) => ({
    ...figura,
    notas: notas[i]!.map((nota) => {
      const clave = `${nota.letter}${nota.octave}`;
      const rige = vigente.get(clave) ?? 0;
      vigente.set(clave, nota.alter);
      return {
        ...nota,
        paso: pasoEnElPentagrama(nota, 'sol'),
        signo: nota.alter === rige ? null : nota.alter,
      };
    }),
  }));
}

/**
 * Los compases de la tablatura escritos en figuras.
 *
 * Sin `golpes`, un bloque por acorde. Con ellos, una figura por golpe con las
 * notas de las cuerdas que toca, y silencios en lo que queda entre golpes. Todo
 * compás sale lleno: lo que falta al final del último es silencio.
 */
export function compasesEscritos(
  tablatura: Tablatura,
  golpes: readonly GolpeEnLaTab[] | null,
): CompasEscrito[] {
  const { pulsosPorCompas } = tablatura;
  // Los trastes se cuentan desde el capo: lo que suena, y lo que se escribe en el
  // pentagrama, es cada cuerda `capo` semitonos más aguda.
  const afinacion = tablatura.afinacion.map((cuerda) => ({ midi: cuerda.midi + tablatura.capo }));
  const escrito = (indice: number, trastes: readonly (number | null)[] | null) => {
    const acorde = tablatura.acordes[indice]!;
    return acordeEscrito(acorde, trastes === null ? undefined : { trastes, afinacion }).notas;
  };

  const trozos: Trozo[] = [];
  if (golpes === null) {
    tablatura.acordes.forEach((acorde, indice) => {
      trozos.push({
        inicio: acorde.inicio,
        duracion: acorde.pulsos,
        notas: escrito(indice, acorde.trastes),
        cifrado: acorde.cifrado,
        mano: null,
      });
    });
  } else {
    let anterior = -1;
    for (const golpe of golpes) {
      trozos.push({
        inicio: golpe.inicio,
        duracion: golpe.duracion,
        notas: escrito(golpe.acorde, golpe.trastes),
        cifrado: golpe.acorde === anterior ? null : tablatura.acordes[golpe.acorde]!.cifrado,
        mano: golpe.mano,
      });
      anterior = golpe.acorde;
    }
  }

  const compases: CompasEscrito[] = [];
  for (let numero = 0; numero < tablatura.compases; numero += 1) {
    const desde = numero * pulsosPorCompas;
    const hasta = desde + pulsosPorCompas;
    const figuras: Omit<FiguraEscrita, 'notas'>[] = [];
    const notas: (readonly NotaEscrita[])[] = [];
    let cursor = desde;

    const silencio = (fin: number) => {
      for (const duracion of partirSilencio(cursor - desde, fin - desde)) {
        figuras.push({
          inicio: cursor - desde,
          duracion,
          cifrado: null,
          ligada: false,
          mano: null,
        });
        notas.push([]);
        cursor += duracion;
      }
    };

    for (const trozo of trozos) {
      const empieza = Math.max(trozo.inicio, desde);
      const acaba = Math.min(trozo.inicio + trozo.duracion, hasta);
      if (acaba <= empieza) {
        continue;
      }
      silencio(empieza);
      const partes = partirEnFiguras(acaba - empieza);
      partes.forEach((duracion, i) => {
        figuras.push({
          inicio: cursor - desde,
          duracion,
          // El cifrado va donde entra el acorde, no en cada trozo de él.
          cifrado: i === 0 && trozo.inicio >= desde ? trozo.cifrado : null,
          // Ligada si quedan partes, o si el acorde sigue en el compás siguiente.
          ligada: i < partes.length - 1 || trozo.inicio + trozo.duracion > hasta,
          mano: i === 0 && trozo.inicio >= desde ? trozo.mano : null,
        });
        notas.push(trozo.notas);
        cursor += duracion;
      });
    }
    silencio(hasta);
    compases.push({ numero, figuras: conSignos(figuras, notas) });
  }
  return compases;
}

/** Una nota dicha por su nombre escrito y su octava, en la numeración pedida: «F#4». */
function notaDicha(nota: NotaEscrita, numeracion: Numeracion): string {
  return conOctava(
    spelledName({ letter: nota.letter, alter: nota.alter, pitch: 0 }),
    nota.octave,
    numeracion,
  );
}

/**
 * La partitura con palabras, para el `aria-label`: compás a compás, cada figura
 * con su nombre y sus notas, y los silencios. Aquí se dicen las notas, al revés
 * que en las preguntas de `describirPentagrama`: no se pregunta nada. Las
 * octavas, en la numeración que se pida (adr/0177).
 */
export function describirPartitura(
  compases: readonly CompasEscrito[],
  opciones: {
    readonly octavado: boolean;
    readonly swing: boolean;
    readonly numeracion: Numeracion;
  },
): string {
  const cabecera = [
    'Partitura en clave de sol',
    opciones.octavado ? ', una octava por encima de lo que suena, como se escribe la guitarra' : '',
    opciones.swing ? ', con swing' : '',
    '.',
  ].join('');
  const dichos = compases.map((compas) => {
    const figuras = compas.figuras.map((figura) => {
      const nombre = figuraDe(figura.duracion).nombre;
      if (figura.notas.length === 0) {
        return `silencio de ${nombre}`;
      }
      const cifrado = figura.cifrado === null ? '' : `${figura.cifrado}, `;
      const ligada = figura.ligada ? ', ligada' : '';
      return `${cifrado}${nombre}: ${figura.notas.map((nota) => notaDicha(nota, opciones.numeracion)).join(' ')}${ligada}`;
    });
    return `Compás ${compas.numero + 1}: ${figuras.join('; ')}.`;
  });
  return [cabecera, ...dichos].join(' ');
}

/** Si algún acorde de la tablatura se escribe con su digitación, y por tanto octavado. */
export function seEscribeOctavado(tablatura: Pick<Tablatura, 'acordes'>): boolean {
  return tablatura.acordes.some((acorde) => acorde.trastes !== null);
}
