/**
 * La banda: batería, bajo y acompañamiento que tocan debajo de tu canción.
 *
 * Compones con los acordes y el punteo, y lo que se oía era eso solo, con un
 * timbre de órgano. Para saber si una idea funciona hay que oírla **con una base
 * debajo**: es lo que hace un estudio de bolsillo cuando le das un riff y le
 * dices el estilo. Aquí se hace igual, con lo que ya está escrito y con el estilo
 * que ya tienes puesto (adr/0170).
 *
 * **Lo decide el dominio, por reglas, y no un modelo.** Cada estilo tiene un
 * patrón de un compás para cada instrumento, y el bajo y los acordes se calculan
 * con el acorde que suena en cada golpe. No sale audio del equipo, no gasta cupo,
 * funciona sin red y se puede probar golpe a golpe; lo que pierde es que suena a
 * caja de ritmos buena, y no a una banda que escucha.
 *
 * TypeScript puro: salen `TimedEvent` con su instrumento, y quien los convierte
 * en sonido es `audio/progression-player.ts`, el mismo de siempre, para que todo
 * vaya contra un solo reloj.
 */

import {
  soundOf,
  tramosDe,
  type AcordeEnElTiempo,
  type Arrangement,
  type ArrangementSound,
  type TramoEnElTiempo,
} from './arrangement';
import type { KeyMode } from './keys';
import { normalizePitchClass, type PitchClass } from './notes';
import { voiceForPlayback, type TimedEvent } from './playback';
import type { StyleId } from './styles';

/**
 * Los golpes de la batería, con su número de la percusión general MIDI.
 *
 * El número no es un capricho: es el que espera cualquier secuenciador en el
 * canal diez, así que lo que se descarga suena a batería al abrirlo sin tocar
 * nada (`midi.ts`).
 */
export const GOLPES = {
  bombo: 36,
  aro: 37,
  caja: 38,
  charles: 42,
  tom: 45,
  abierto: 46,
  platillo: 49,
  ride: 51,
} as const;

export type GolpeDeBateria = keyof typeof GOLPES;

/** Las tres pistas que añade la banda, que se encienden y se apagan sueltas. */
export interface PistasDeLaBanda {
  readonly bateria: boolean;
  readonly bajo: boolean;
  /**
   * El acompañamiento con el ritmo del estilo, en vez del acorde entero que dura
   * lo que el bloque. Apagado, **no suena ningún acorde**: es lo que se quiere
   * para tocar la guitarra uno mismo encima de la batería y el bajo.
   */
  readonly acompanamiento: boolean;
}

export const TODAS_LAS_PISTAS: PistasDeLaBanda = {
  bateria: true,
  bajo: true,
  acompanamiento: true,
};

/** Qué nota del acorde toca el bajo en un golpe. */
type Funcion = 'raiz' | 'tercera' | 'quinta' | 'sexta' | 'septima' | 'octava' | 'llegada';

/** Un golpe de un patrón: dónde entra, en semicorcheas, y cuánto dura. */
interface Toque {
  readonly paso: number;
  readonly dura: number;
}

interface NotaDeBajo extends Toque {
  readonly que: Funcion;
}

/**
 * El patrón de un estilo, para un compás de cuatro.
 *
 * La batería se escribe como se escribe en una hoja de ensayo: dieciséis
 * casillas, una por semicorchea, con `X` para el golpe acentuado, `x` para el
 * normal y `o` para el que casi no se oye. Así se lee el patrón de un vistazo y
 * se compara con el de otro estilo, que es como se decide si está bien.
 */
interface Patron {
  /**
   * Swing: la corchea de detrás llega tarde, a dos tercios del pulso. Es lo que
   * separa un blues o un jazz de un rock tocado con las mismas notas.
   */
  readonly swing: boolean;
  readonly bateria: Partial<Record<GolpeDeBateria, string>>;
  readonly bajo: readonly NotaDeBajo[];
  readonly acordes: readonly Toque[];
  /** Con qué se hace el redoble del final de cada parte. */
  readonly redoble: GolpeDeBateria;
}

const PASOS_POR_PULSO = 4;
const PASOS_POR_COMPAS = 16;

/** Ocho corcheas de bajo con la misma nota: el bajo de rock de toda la vida. */
function corcheas(que: Funcion): NotaDeBajo[] {
  return Array.from({ length: 8 }, (_, i) => ({ paso: i * 2, dura: 2, que }));
}

/**
 * Los patrones de los doce estilos.
 *
 * Son los de manual de cada uno, lo bastante reconocibles para que un músico
 * diga «esto es un reggae» sin mirar el nombre. **No son los únicos ni los
 * mejores**: son un punto de partida que se oye bien debajo de casi cualquier
 * cosa, que es lo que hace falta para componer encima.
 */
export const PATRONES: Readonly<Record<StyleId, Patron>> = {
  rock: {
    swing: false,
    bateria: {
      bombo: 'X.......X.x.....',
      caja: '....X.......X...',
      charles: 'x.x.x.x.x.x.x.x.',
    },
    bajo: corcheas('raiz'),
    // El empujón de la corchea antes del tres: el acorde se adelanta y se queda.
    acordes: [
      { paso: 0, dura: 6 },
      { paso: 6, dura: 2 },
      { paso: 8, dura: 8 },
    ],
    redoble: 'caja',
  },
  metal: {
    swing: false,
    bateria: {
      bombo: 'X.x.X.x.X.x.X.x.',
      caja: '....X.......X...',
      ride: 'x...x...x...x...',
    },
    bajo: corcheas('raiz'),
    // Corcheas cortas: la guitarra apagada con la palma.
    acordes: Array.from({ length: 8 }, (_, i) => ({ paso: i * 2, dura: 1 })),
    redoble: 'tom',
  },
  blues: {
    swing: true,
    bateria: {
      bombo: 'X.......X.......',
      caja: '....X.......X...',
      charles: 'x.x.x.x.x.x.x.x.',
    },
    // El boogie: fundamental, quinta y sexta, y vuelta a la quinta.
    bajo: [
      { paso: 0, dura: 2, que: 'raiz' },
      { paso: 2, dura: 2, que: 'raiz' },
      { paso: 4, dura: 2, que: 'quinta' },
      { paso: 6, dura: 2, que: 'quinta' },
      { paso: 8, dura: 2, que: 'sexta' },
      { paso: 10, dura: 2, que: 'sexta' },
      { paso: 12, dura: 2, que: 'quinta' },
      { paso: 14, dura: 2, que: 'quinta' },
    ],
    acordes: [
      { paso: 0, dura: 3 },
      { paso: 4, dura: 3 },
      { paso: 8, dura: 3 },
      { paso: 12, dura: 3 },
    ],
    redoble: 'caja',
  },
  funk: {
    swing: false,
    bateria: {
      bombo: 'X.....x...X..x..',
      caja: '....X..o.o..X..o',
      charles: 'xoxoxoxoxoxoxoxo',
    },
    bajo: [
      { paso: 0, dura: 2, que: 'raiz' },
      { paso: 3, dura: 1, que: 'octava' },
      { paso: 6, dura: 2, que: 'raiz' },
      { paso: 10, dura: 1, que: 'raiz' },
      { paso: 11, dura: 1, que: 'septima' },
      { paso: 14, dura: 2, que: 'quinta' },
    ],
    // Golpes secos a semicorcheas, entre los del bombo.
    acordes: [2, 5, 7, 10, 13, 15].map((paso) => ({ paso, dura: 1 })),
    redoble: 'caja',
  },
  pop: {
    swing: false,
    bateria: {
      bombo: 'X.....x.X.......',
      caja: '....X.......X...',
      charles: 'x.x.x.x.x.x.x.x.',
    },
    bajo: [
      { paso: 0, dura: 4, que: 'raiz' },
      { paso: 6, dura: 2, que: 'raiz' },
      { paso: 8, dura: 4, que: 'raiz' },
      { paso: 12, dura: 2, que: 'quinta' },
      { paso: 14, dura: 2, que: 'octava' },
    ],
    acordes: [0, 4, 8, 12].map((paso) => ({ paso, dura: 3 })),
    redoble: 'caja',
  },
  folk: {
    swing: false,
    bateria: {
      bombo: 'X.......X.......',
      aro: '....x.......x...',
      charles: 'o...o...o...o...',
    },
    bajo: [
      { paso: 0, dura: 8, que: 'raiz' },
      { paso: 8, dura: 8, que: 'quinta' },
    ],
    // Abajo, abajo-arriba, arriba-abajo-arriba: el rasgueo de campamento.
    acordes: [0, 4, 6, 10, 12, 14].map((paso) => ({ paso, dura: 2 })),
    redoble: 'aro',
  },
  country: {
    swing: false,
    bateria: {
      bombo: 'X.......X.......',
      caja: '....X.......X...',
      charles: 'x.x.x.x.x.x.x.x.',
    },
    // El bum-chic: fundamental en el uno, quinta en el tres.
    bajo: [
      { paso: 0, dura: 4, que: 'raiz' },
      { paso: 8, dura: 4, que: 'quinta' },
    ],
    acordes: [
      { paso: 4, dura: 2 },
      { paso: 12, dura: 2 },
    ],
    redoble: 'caja',
  },
  reggae: {
    swing: false,
    // El «one drop»: el bombo y el aro juntos en el tres, y nada en el uno.
    bateria: {
      bombo: '........X.......',
      aro: '........X.......',
      charles: 'o.x.o.x.o.x.o.x.',
    },
    bajo: [
      { paso: 0, dura: 3, que: 'raiz' },
      { paso: 4, dura: 2, que: 'raiz' },
      { paso: 6, dura: 2, que: 'tercera' },
      { paso: 10, dura: 2, que: 'quinta' },
      { paso: 12, dura: 4, que: 'raiz' },
    ],
    // El acorde en el contratiempo: la guitarra calla en el pulso.
    acordes: [2, 6, 10, 14].map((paso) => ({ paso, dura: 1 })),
    redoble: 'aro',
  },
  jazz: {
    swing: true,
    bateria: {
      ride: 'x...x.x.x...x.x.',
      charles: '....x.......x...',
      bombo: 'o...o...o...o...',
    },
    // El bajo que camina: una nota por pulso y la última, medio tono por debajo
    // de la que viene.
    bajo: [
      { paso: 0, dura: 4, que: 'raiz' },
      { paso: 4, dura: 4, que: 'tercera' },
      { paso: 8, dura: 4, que: 'quinta' },
      { paso: 12, dura: 4, que: 'llegada' },
    ],
    // El charlestón: en el uno y en la corchea del dos.
    acordes: [
      { paso: 0, dura: 3 },
      { paso: 6, dura: 2 },
    ],
    redoble: 'caja',
  },
  bolero: {
    swing: false,
    bateria: {
      bombo: 'X.......X.....x.',
      aro: '......x.....x...',
      charles: 'o.o.o.o.o.o.o.o.',
    },
    bajo: [
      { paso: 0, dura: 6, que: 'raiz' },
      { paso: 6, dura: 2, que: 'quinta' },
      { paso: 8, dura: 8, que: 'quinta' },
    ],
    acordes: [
      { paso: 0, dura: 3 },
      { paso: 4, dura: 2 },
      { paso: 6, dura: 2 },
      { paso: 8, dura: 3 },
      { paso: 12, dura: 2 },
      { paso: 14, dura: 2 },
    ],
    redoble: 'aro',
  },
  flamenco: {
    swing: false,
    // El cajón: el grave con el bombo y el golpe seco con la caja. Sin platos.
    bateria: {
      bombo: 'X.....X.X.....X.',
      caja: '....X.......X...',
      aro: '..x.....x.x.....',
    },
    bajo: [
      { paso: 0, dura: 3, que: 'raiz' },
      { paso: 6, dura: 2, que: 'quinta' },
      { paso: 8, dura: 3, que: 'raiz' },
      { paso: 14, dura: 2, que: 'quinta' },
    ],
    // La rumba: tres, tres, dos.
    acordes: [0, 3, 6, 8, 11, 14].map((paso) => ({ paso, dura: 2 })),
    redoble: 'caja',
  },
  cine: {
    swing: false,
    bateria: {
      bombo: 'X...............',
      tom: '........x...x.x.',
    },
    // Un pedal: la fundamental entera, y encima el acorde que se sostiene.
    bajo: [{ paso: 0, dura: 16, que: 'raiz' }],
    acordes: [{ paso: 0, dura: 16 }],
    redoble: 'tom',
  },
};

/**
 * Qué pulso del patrón de cuatro se toca en cada pulso de un compás de otro
 * largo.
 *
 * Los patrones se escriben para cuatro porque es como se escribe casi todo, y
 * escribir cinco compases distintos de cada estilo era sesenta patrones que nadie
 * iba a revisar. En tres, el uno, el dos y el cuatro: un bombo y dos golpes de
 * caja, que es un vals. En seis, dos de esos, con el bombo del tres en medio.
 */
const PULSOS_DEL_PATRON: Readonly<Record<number, readonly number[]>> = {
  1: [0],
  2: [0, 1],
  3: [0, 1, 3],
  4: [0, 1, 2, 3],
  6: [0, 1, 3, 2, 1, 3],
};

function pulsosDelPatron(beatsPerBar: number): readonly number[] {
  return PULSOS_DEL_PATRON[beatsPerBar] ?? PULSOS_DEL_PATRON[4]!;
}

/** Los toques de un patrón ya colocados en un compás de este largo, en pulsos. */
function colocar<T extends Toque>(
  toques: readonly T[],
  beatsPerBar: number,
): { toque: T; enElCompas: number }[] {
  return pulsosDelPatron(beatsPerBar).flatMap((delPatron, pulso) =>
    toques
      .filter((toque) => Math.floor(toque.paso / PASOS_POR_PULSO) === delPatron)
      .map((toque) => ({
        toque,
        enElCompas: pulso + (toque.paso % PASOS_POR_PULSO) / PASOS_POR_PULSO,
      })),
  );
}

/** Las casillas de una línea de batería, como toques con su fuerza. */
function golpesDe(linea: string): { paso: number; dura: number; fuerza: number }[] {
  const golpes: { paso: number; dura: number; fuerza: number }[] = [];
  for (let paso = 0; paso < Math.min(linea.length, PASOS_POR_COMPAS); paso += 1) {
    const casilla = linea[paso];
    if (casilla === 'X' || casilla === 'x' || casilla === 'o') {
      golpes.push({ paso, dura: 1, fuerza: FUERZA[casilla] });
    }
  }
  return golpes;
}

const FUERZA = { X: 1, x: 0.75, o: 0.4 } as const;

/**
 * Un instante con swing: la corchea de detrás de cada pulso se retrasa a dos
 * tercios. Lo demás se queda donde estaba.
 */
function conSwing(pulsos: number, swing: boolean): number {
  if (!swing) {
    return pulsos;
  }
  const entero = Math.floor(pulsos);
  return Math.abs(pulsos - entero - 0.5) < 1e-9 ? entero + 2 / 3 : pulsos;
}

/** El acorde que suena en ese pulso, o nulo si no hay ninguno. */
function acordeEn(acordes: readonly AcordeEnElTiempo[], pulso: number): AcordeEnElTiempo | null {
  return (
    acordes.find(
      (acorde) => pulso >= acorde.startBeat - 1e-9 && pulso < acorde.startBeat + acorde.beats,
    ) ?? null
  );
}

/**
 * La octava del bajo: de Mi a Re#, la que da la cuerda grave de un bajo de
 * cuatro. Más arriba se confunde con la guitarra; más abajo, en un altavoz de
 * portátil, no se oye.
 */
const BAJO_MAS_GRAVE = 28;

function raizDelBajo(root: PitchClass): number {
  return BAJO_MAS_GRAVE + normalizePitchClass(root - (BAJO_MAS_GRAVE % 12));
}

/** El intervalo del acorde que hace de eso, o el que se le supone si no lo lleva. */
function intervalo(acorde: AcordeEnElTiempo, buscados: readonly number[], siNo: number): number {
  const del: readonly number[] = acorde.notes.map((nota) =>
    normalizePitchClass(nota - acorde.root),
  );
  return buscados.find((uno) => del.includes(uno)) ?? siNo;
}

/**
 * La altura que toca el bajo con esa función sobre ese acorde.
 *
 * Las notas salen **del acorde que suena**, no de la escala: la tercera de un Am
 * es Do y la de un A es Do#, y un bajo que toca la tercera de la tonalidad debajo
 * de un acorde prestado suena a error. Lo que el acorde no lleva —la sexta de un
 * boogie, la séptima de un funk sobre una tríada— se toma de la escala del
 * estilo: la sexta mayor y la séptima menor.
 */
function alturaDelBajo(
  que: Funcion,
  acorde: AcordeEnElTiempo,
  siguiente: AcordeEnElTiempo | null,
): number {
  const raiz = raizDelBajo(acorde.root);
  // En un acorde invertido el bajo de la banda toca **su bajo** donde tocaría la
  // fundamental: es lo que hace que `C/E` suene a `C/E` y no a `C` (adr/0281).
  // Lo demás —la tercera, la quinta, la sexta— se sigue contando desde la
  // fundamental, que es de donde salen los patrones.
  const abajo = raizDelBajo(acorde.bass ?? acorde.root);
  switch (que) {
    case 'raiz':
      return abajo;
    case 'tercera':
      return raiz + intervalo(acorde, [3, 4], 7);
    case 'quinta':
      return raiz + intervalo(acorde, [7, 6, 8], 7);
    case 'sexta':
      return raiz + 9;
    case 'septima':
      return raiz + intervalo(acorde, [10, 11, 9], 10);
    case 'octava':
      return abajo + 12;
    case 'llegada':
      // Medio tono por debajo de la fundamental que viene. Si no viene ninguna,
      // la quinta: el final de la canción no tiene adónde llegar.
      return siguiente === null ? raiz + 7 : raizDelBajo(siguiente.bass ?? siguiente.root) - 1;
  }
}

export interface OpcionesDeLaBanda {
  readonly estilo: StyleId;
  readonly beatsPerBar: number;
  readonly pistas: PistasDeLaBanda;
  /** Solo esa parte, o nulo para la canción entera. */
  readonly partId?: string | null;
  /** Si suena también el punteo. */
  readonly withMelody?: boolean;
}

/**
 * Lo que toca la batería en un tramo: el patrón compás a compás, el platillo al
 * entrar y el redoble que lleva a la parte siguiente.
 */
function bateriaDelTramo(
  tramo: TramoEnElTiempo,
  patron: Patron,
  beatsPerBar: number,
  hayOtroDetras: boolean,
): TimedEvent[] {
  const eventos: TimedEvent[] = [];
  const compases = Math.ceil(tramo.beats / beatsPerBar);
  // El redoble ocupa el último pulso del tramo, y solo si detrás viene otro: al
  // final de la canción no lleva a ningún sitio.
  const empiezaElRedoble = hayOtroDetras ? tramo.beats - 1 : Number.POSITIVE_INFINITY;

  const lineas = Object.entries(patron.bateria) as [GolpeDeBateria, string][];
  for (let compas = 0; compas < compases; compas += 1) {
    for (const [golpe, linea] of lineas) {
      for (const { toque, enElCompas } of colocar(golpesDe(linea), beatsPerBar)) {
        const pulso = compas * beatsPerBar + enElCompas;
        if (pulso >= tramo.beats || pulso >= empiezaElRedoble) {
          continue;
        }
        // El platillo del uno se lleva el charles de ese golpe: los dos a la vez
        // no los toca nadie, que solo hay dos manos.
        if (pulso === 0 && (golpe === 'charles' || golpe === 'ride')) {
          continue;
        }
        eventos.push({
          startBeat: tramo.startBeat + conSwing(pulso, patron.swing),
          beats: toque.dura / PASOS_POR_PULSO,
          midis: [GOLPES[golpe]],
          instrumento: 'bateria',
          fuerza: toque.fuerza,
        });
      }
    }
  }

  // El platillo al empezar cada parte: es lo que dice «esto es otra cosa».
  eventos.push({
    startBeat: tramo.startBeat,
    beats: 1,
    midis: [GOLPES.platillo],
    instrumento: 'bateria',
    fuerza: 1,
  });

  if (hayOtroDetras) {
    // Cuatro semicorcheas que crecen; con swing, dos corcheas, que el swing no
    // se toca a semicorcheas.
    const golpes = patron.swing ? [0, 0.5] : [0, 0.25, 0.5, 0.75];
    golpes.forEach((desplazamiento, i) => {
      eventos.push({
        startBeat: tramo.startBeat + conSwing(empiezaElRedoble + desplazamiento, patron.swing),
        beats: 0.25,
        midis: [GOLPES[patron.redoble]],
        instrumento: 'bateria',
        fuerza: 0.55 + (0.45 * (i + 1)) / golpes.length,
      });
    });
  }

  return eventos;
}

/**
 * Lo que toca el bajo en un tramo.
 *
 * Cada nota del patrón se toca sobre el acorde que suena en ese golpe, y **se
 * corta donde empieza la siguiente o donde cambia el acorde**: el bajo es una
 * sola voz, y una nota que se queda sonando debajo del acorde nuevo es la nota
 * equivocada. Y si un acorde entra donde el patrón calla —un cambio a mitad de
 * compás—, el bajo toca su fundamental al entrar: sin ella, el cambio no se oye.
 */
function bajoDelTramo(
  tramo: TramoEnElTiempo,
  patron: Patron,
  beatsPerBar: number,
  /** Los de toda la canción: la nota de llegada mira el acorde que viene, aunque sea de otra parte. */
  todos: readonly AcordeEnElTiempo[],
): { evento: TimedEvent; dueño: string }[] {
  const compases = Math.ceil(tramo.beats / beatsPerBar);
  const golpes: { pulso: number; que: Funcion }[] = [];
  for (let compas = 0; compas < compases; compas += 1) {
    for (const { toque, enElCompas } of colocar(patron.bajo, beatsPerBar)) {
      golpes.push({ pulso: compas * beatsPerBar + enElCompas, que: toque.que });
    }
  }
  for (const acorde of tramo.acordes) {
    const enElTramo = acorde.startBeat - tramo.startBeat;
    if (!golpes.some((golpe) => Math.abs(golpe.pulso - enElTramo) < 1e-9)) {
      golpes.push({ pulso: enElTramo, que: 'raiz' });
    }
  }
  golpes.sort((a, b) => a.pulso - b.pulso);

  const eventos: { evento: TimedEvent; dueño: string }[] = [];
  golpes.forEach((golpe, i) => {
    const enLaCancion = tramo.startBeat + golpe.pulso;
    const acorde = acordeEn(tramo.acordes, enLaCancion);
    if (acorde === null) {
      return;
    }
    const finDelAcorde = acorde.startBeat + acorde.beats;
    // El siguiente golpe con su swing, o la nota acaba antes de que llegue.
    const siguienteGolpe =
      tramo.startBeat + conSwing(golpes[i + 1]?.pulso ?? tramo.beats, patron.swing);
    const acaba = Math.min(finDelAcorde, siguienteGolpe);
    const siguiente = acordeEn(todos, finDelAcorde);
    const empieza = tramo.startBeat + conSwing(golpe.pulso, patron.swing);
    eventos.push({
      evento: {
        startBeat: empieza,
        beats: acaba - empieza,
        midis: [alturaDelBajo(golpe.que, acorde, siguiente)],
        instrumento: 'bajo',
      },
      // El bajo también enciende su bloque: con el acompañamiento apagado, es lo
      // único que dice por dónde va la canción.
      dueño: acorde.blockId,
    });
  });
  return eventos;
}

/**
 * Lo que toca el acompañamiento en un tramo: el acorde que suena, con el ritmo
 * del estilo. Cada golpe lleva de dueño el bloque de su acorde, para que el
 * cabezal siga encendiendo el que suena.
 */
function acordesDelTramo(
  tramo: TramoEnElTiempo,
  patron: Patron,
  beatsPerBar: number,
): { evento: TimedEvent; dueño: string }[] {
  const compases = Math.ceil(tramo.beats / beatsPerBar);
  const golpes: { evento: TimedEvent; dueño: string }[] = [];
  for (let compas = 0; compas < compases; compas += 1) {
    for (const { toque, enElCompas } of colocar(patron.acordes, beatsPerBar)) {
      const pulso = compas * beatsPerBar + enElCompas;
      const enLaCancion = tramo.startBeat + pulso;
      const acorde = acordeEn(tramo.acordes, enLaCancion);
      if (acorde === null) {
        continue;
      }
      const empieza = tramo.startBeat + conSwing(pulso, patron.swing);
      // Como el bajo: el acorde se calla donde cambia, no suena encima del otro.
      const acaba = Math.min(
        empieza + toque.dura / PASOS_POR_PULSO,
        acorde.startBeat + acorde.beats,
      );
      golpes.push({
        evento: {
          startBeat: empieza,
          beats: acaba - empieza,
          midis: voiceForPlayback(acorde.root, acorde.notes, undefined, acorde.bass),
          instrumento: 'acordes',
        },
        dueño: acorde.blockId,
      });
    }
  }
  return golpes;
}

/**
 * Todo lo que suena con la banda: el punteo que escribiste, y debajo la
 * batería, el bajo y el acompañamiento del estilo.
 *
 * Devuelve lo mismo que `soundOf` —eventos y sus dueños— para que quien
 * reproduce y quien descarga no tengan que saber si hay banda o no. Los dueños
 * de la batería son nulos, como los del punteo: no encienden ningún bloque. Los
 * del bajo y el acompañamiento, el bloque de su acorde.
 */
export function sonidoConBanda(
  arrangement: Arrangement,
  tonic: PitchClass,
  mode: KeyMode,
  { estilo, beatsPerBar, pistas, partId = null, withMelody = true }: OpcionesDeLaBanda,
): ArrangementSound {
  const patron = PATRONES[estilo];
  const compas = Math.max(1, Math.round(beatsPerBar));
  // Una parte que no mide nada no se toca: su platillo caería encima del de la
  // siguiente.
  const tramos = tramosDe(arrangement, tonic, mode, partId).filter((tramo) => tramo.beats > 0);
  const todos = tramos.flatMap((tramo) => tramo.acordes);

  const conDueño: { evento: TimedEvent; dueño: string | null }[] = [];

  if (withMelody) {
    const { events } = soundOf(arrangement, tonic, mode, partId, true);
    for (const evento of events) {
      if (evento.instrumento === 'punteo') {
        conDueño.push({ evento, dueño: null });
      }
    }
  }

  tramos.forEach((tramo, i) => {
    if (pistas.bateria) {
      const hayOtroDetras = i < tramos.length - 1;
      for (const evento of bateriaDelTramo(tramo, patron, compas, hayOtroDetras)) {
        conDueño.push({ evento, dueño: null });
      }
    }
    if (pistas.bajo) {
      conDueño.push(...bajoDelTramo(tramo, patron, compas, todos));
    }
    if (pistas.acompanamiento) {
      conDueño.push(...acordesDelTramo(tramo, patron, compas));
    }
  });

  // Ordenados con sus dueños a la vez, por lo mismo que en `soundOf`.
  const orden = conDueño
    .map((uno, indice) => ({ ...uno, indice }))
    .sort((a, b) => a.evento.startBeat - b.evento.startBeat || a.indice - b.indice);

  return {
    events: orden.map(({ evento }) => evento),
    owners: orden.map(({ dueño }) => dueño),
  };
}

/** La banda tal y como la pide quien reproduce o descarga: el estilo, el compás y las pistas. */
export type BandaQueSuena = Omit<OpcionesDeLaBanda, 'partId' | 'withMelody'>;

/**
 * Lo que suena de la canción: con la banda si la hay, y como siempre si no.
 *
 * **Un solo sitio para elegir**, porque lo piden dos —el botón de escuchar y la
 * descarga en MIDI— y lo que se oye y lo que se baja tienen que ser lo mismo.
 */
export function loQueSuena(
  arrangement: Arrangement,
  tonic: PitchClass,
  mode: KeyMode,
  banda: BandaQueSuena | null,
  partId: string | null = null,
  withMelody = true,
): ArrangementSound {
  return banda === null
    ? soundOf(arrangement, tonic, mode, partId, withMelody)
    : sonidoConBanda(arrangement, tonic, mode, { ...banda, partId, withMelody });
}
