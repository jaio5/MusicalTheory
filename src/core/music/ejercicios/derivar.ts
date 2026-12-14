/**
 * Las otras caras de lo que ya existe: cada pregunta, cada ejercicio de oído y
 * cada escala del temario, convertidos en pasos de una lección.
 *
 * **El contenido no se reescribe**: aquí no hay ni una pregunta nueva escrita a
 * mano salvo dos tablas de emparejar que salen de la teoría de siempre. Una
 * pregunta de elegir se puede hacer de verdadero o falso; un dictado rítmico que
 * se elegía entre cuatro se puede escribir con fichas; un intervalo que se
 * reconocía se puede cantar; una escala que se tocaba entera se puede ordenar,
 * marcar en el mástil y tocar a tramos. Y lo que sale de una pregunta guardada
 * conserva su `Origen`, que es lo que lee la cola de repaso.
 */

import { accidentalForKey } from '../circle-of-fifths';
import { ARPEGIOS, arpegioEnLaTonalidad, type ArpegioId } from '../arpegios';
import { diatonicTriads } from '../chords';
import type { Celda, EarExercise, EarRitmo, EarStep } from '../ear';
import type { KeyMode } from '../keys';
import type { Exercise, LessonId } from '../lessons';
import type { PitchClass } from '../notes';
import { SCALES, type ScaleId } from '../scales';
import { keyScale, scaleTonic, spellScaleOf, spelledName } from '../spelling';
import { barajada, semillaDe } from '../baraja';

import type {
  Cantar,
  DictadoRitmico,
  Ejercicio,
  Emparejar,
  Ordenar,
  Origen,
  PasoDeEjercicio,
  Tocar,
  VerdaderoOFalso,
} from './tipos';

/**
 * Cuántas notas tiene un tramo de tocar: lo que se lee de una vez en el mástil.
 *
 * Vive aquí y no en `generar.ts` porque la práctica del día también parte en
 * tramos, y pedirlo de allí le llevaba al repaso y a la práctica las
 * presentaciones de todas las unidades, que solo usa `generar.ts`.
 */
export const NOTAS_POR_TRAMO = 4;

/** Un paso con su id, que es único en la lección porque lleva tipo y origen. */
function paso(origen: Origen | null, ejercicio: Ejercicio, clave: string): PasoDeEjercicio {
  const de = origen === null ? clave : `${origen.unitId}-${origen.index}`;
  return { clase: 'ejercicio', id: `${ejercicio.tipo}:${de}`, origen, ejercicio };
}

/**
 * Una pregunta de teoría tal cual: de elegir, o de leer si trae pentagrama.
 */
export function deLaPregunta(origen: Origen, pregunta: Exercise): PasoDeEjercicio {
  const ejercicio: Ejercicio =
    pregunta.pentagrama === undefined
      ? {
          tipo: 'elegir',
          enunciado: pregunta.prompt,
          opciones: pregunta.choices,
          porque: pregunta.why,
        }
      : {
          tipo: 'leer-pentagrama',
          enunciado: pregunta.prompt,
          pentagrama: pregunta.pentagrama,
          opciones: pregunta.choices,
          porque: pregunta.why,
        };
  return paso(origen, ejercicio, '');
}

/**
 * La misma pregunta con una respuesta propuesta, para decir si es la buena.
 *
 * **Cuál se propone sale de una semilla de su origen**: la buena unas veces y una
 * mala otras, pero siempre la misma para la misma pregunta, como las opciones
 * repartidas (`baraja.ts`). Si sonara —una de oído—, sigue sonando.
 */
export function verdaderoOFalso(
  origen: Origen,
  pregunta: Pick<Exercise, 'prompt' | 'choices' | 'why'>,
  oido?: EarExercise,
): PasoDeEjercicio {
  const semilla = semillaDe(`${origen.unitId}|${origen.index}|vf`);
  const malas = pregunta.choices.filter((choice) => !choice.correct);
  const buena = pregunta.choices.find((choice) => choice.correct)!;
  const verdadera = malas.length === 0 || semilla % 2 === 0;
  const propuesta = verdadera ? buena : malas[semilla % malas.length]!;
  const ejercicio: VerdaderoOFalso = {
    tipo: 'verdadero-o-falso',
    enunciado: pregunta.prompt,
    propuesta: propuesta.text,
    verdadera,
    porque: verdadera ? pregunta.why : `La buena es «${buena.text}». ${pregunta.why}`,
    ...(oido === undefined ? {} : { oido }),
  };
  return paso(origen, ejercicio, '');
}

/** Un ejercicio de oído de los de siempre. */
export function escuchar(origen: Origen, oido: EarExercise): PasoDeEjercicio {
  return paso(origen, { tipo: 'escuchar-y-elegir', oido }, '');
}

function esRitmo(step: EarStep): step is EarRitmo {
  return typeof step !== 'string' && 'ritmo' in step;
}

/** Las fichas de partida de cada compás: lo que se usa para escribir en él. */
const FICHAS_SIMPLES: readonly Celda[] = ['negra', 'dosCorcheas', 'blanca', 'silencio', 'puntillo'];
const FICHAS_COMPUESTAS: readonly Celda[] = ['tresCorcheas', 'negraYCorchea', 'negraConPuntillo'];

/**
 * El dictado rítmico construido, si el ejercicio de oído es un dictado: suena
 * igual, y en vez de elegir el ritmo escrito se escribe con fichas.
 *
 * Las fichas son las del compás —simple o compuesto— más las que lleve el ritmo
 * que sonó, sin repetir: así hay siempre alguna que sobra, y la síncopa o el
 * tresillo aparecen solo donde se preguntan.
 */
export function dictadoConstruido(origen: Origen, oido: EarExercise): PasoDeEjercicio | null {
  const compas = oido.degrees.find(esRitmo);
  if (compas === undefined) {
    return null;
  }
  const compuesto = compas.compuesto === true;
  const fichas = [
    ...new Set([...(compuesto ? FICHAS_COMPUESTAS : FICHAS_SIMPLES), ...compas.ritmo]),
  ];
  const ejercicio: DictadoRitmico = {
    tipo: 'dictado-ritmico',
    enunciado: 'Escucha el compás y escríbelo con las fichas, parte a parte.',
    oido,
    ritmo: compas.ritmo,
    fichas,
    compuesto,
    porque: oido.why,
  };
  return paso(origen, ejercicio, '');
}

/** La altura MIDI de un grado de la escala de la tonalidad, con 8 en la octava. */
function midiDelGrado(tonic: PitchClass, mode: KeyMode, grado: number): number {
  const intervalos = SCALES[mode === 'major' ? 'major' : 'naturalMinor'].intervals;
  const octava = Math.floor((grado - 1) / 7);
  // La tónica entre Fa#3 y Fa4: la mitad de la tesitura de casi cualquier voz,
  // para que la octava de arriba siga siendo cantable.
  const tonica = 60 + tonic > 66 ? 48 + tonic : 60 + tonic;
  return tonica + intervalos[(grado - 1) % 7]! + 12 * octava;
}

/**
 * Cantar el intervalo de un ejercicio de oído melódico: suena la primera nota y
 * se canta la segunda. Un intervalo armónico —dos notas a la vez— no se canta, y
 * da nulo.
 *
 * **Sin origen**: la cola guarda «reconocer este intervalo», y cantarlo es otra
 * destreza; fallarlo lo repite al final de la lección y no ensucia el repaso.
 */
export function cantarElIntervalo(
  oido: EarExercise,
  tonic: PitchClass,
  mode: KeyMode,
  clave: string,
): PasoDeEjercicio | null {
  const notas = oido.degrees.map((step) =>
    typeof step !== 'string' && 'notes' in step && step.notes.length === 1 ? step.notes[0]! : null,
  );
  if (notas.length !== 2 || notas.includes(null)) {
    return null;
  }
  const [desde, hasta] = notas as [number, number];
  const nombre = spelledName(keyScale(tonic, mode)[(hasta - 1) % 7]!);
  const buena = oido.choices.find((choice) => choice.correct)!.text;
  const ejercicio: Cantar = {
    tipo: 'cantar',
    enunciado: `Suena una nota. Canta la que está a una ${buena.toLowerCase()} de ella.`,
    referencia: midiDelGrado(tonic, mode, desde),
    objetivo: midiDelGrado(tonic, mode, hasta),
    nombre,
    toleranciaCents: TOLERANCIA_AL_CANTAR,
    porque: oido.why,
  };
  return paso(null, ejercicio, `cantar-${clave}`);
}

/**
 * Lo que puede desviarse una nota cantada: un cuarto de tono. Más estrecho
 * suspende a quien empieza a entonar; más ancho da por buena la nota de al lado.
 */
export const TOLERANCIA_AL_CANTAR = 50;

/** Las notas de lo que se toca, una vez y de grave a agudo, con su letra. */
function notasDeLoQueSeToca(
  que: Tocar['que'],
  tonic: PitchClass,
  mode: KeyMode,
): { readonly nombres: readonly string[]; readonly alturas: readonly PitchClass[] } {
  if (que.escala !== undefined) {
    const notas = spellScaleOf(scaleTonic(tonic, que.escala, mode), que.escala);
    return { nombres: notas.map(spelledName), alturas: notas.map((nota) => nota.pitch) };
  }
  const notas = arpegioEnLaTonalidad(que.arpegio, tonic, mode).flatMap((acorde) => acorde.notas);
  const unicas = notas.filter(
    (nota, indice) => notas.findIndex((otra) => otra.nota.pitch === nota.nota.pitch) === indice,
  );
  return {
    nombres: unicas.map((nota) => spelledName(nota.nota)),
    alturas: unicas.map((nota) => nota.nota.pitch),
  };
}

/** Cómo se dice lo que se toca, con su artículo y su género, para los enunciados. */
function queSeToca(que: Tocar['que']): {
  readonly lo: string;
  readonly del: string;
  readonly entero: string;
} {
  if (que.escala !== undefined) {
    return { lo: 'la escala', del: 'de la escala', entero: 'entera' };
  }
  const nombre = `«${ARPEGIOS[que.arpegio].nombre}»`;
  return { lo: `el arpegio ${nombre}`, del: `del arpegio ${nombre}`, entero: 'entero' };
}

/** Ordenar las notas de la escala de la unidad, de la tónica hacia arriba. */
export function ordenarLaEscala(
  escala: ScaleId,
  tonic: PitchClass,
  mode: KeyMode,
): PasoDeEjercicio {
  const { nombres } = notasDeLoQueSeToca({ escala }, tonic, mode);
  const ejercicio: Ordenar = {
    tipo: 'ordenar',
    enunciado: `Pon en orden las notas de la escala, desde ${nombres[0]} hacia arriba.`,
    fichas: nombres,
    porque: `Subiendo: ${nombres.join(', ')}.`,
  };
  return paso(null, ejercicio, `escala-${escala}`);
}

/** Marcar en el mástil las notas de lo que se va a tocar. */
export function marcarEnElMastil(
  que: Tocar['que'],
  tonic: PitchClass,
  mode: KeyMode,
): PasoDeEjercicio {
  const { nombres, alturas } = notasDeLoQueSeToca(que, tonic, mode);
  return paso(
    null,
    {
      tipo: 'marcar-mastil',
      enunciado: `Marca en el mástil las notas ${queSeToca(que).del}.`,
      notas: alturas,
      nombres,
      porque: `Son ${nombres.join(', ')}. Cualquier sitio del mástil donde suenen vale.`,
    },
    `mastil-${que.escala ?? que.arpegio}`,
  );
}

/**
 * Un tramo de lo que se toca, de la nota `desde` a la anterior a `hasta`, en el
 * orden del ejercicio de tocar. Su origen es la primera nota del tramo; fallar
 * otra apunta la suya (`Tocar`).
 */
export function tocarUnTramo(
  unitId: string,
  que: Tocar['que'],
  desde: number,
  hasta: number,
  entera: boolean,
): PasoDeEjercicio {
  const ejercicio: Tocar = {
    tipo: 'tocar',
    enunciado: entera
      ? `Ahora ${queSeToca(que).lo} ${queSeToca(que).entero}, con la guitarra.`
      : `Toca estas ${hasta - desde} notas con la guitarra.`,
    que,
    desde,
    hasta,
  };
  return paso({ unitId, index: desde }, ejercicio, '');
}

/** Las parejas que salen de la teoría de una lección, si las tiene. */
export function emparejarDeLaLeccion(
  lesson: LessonId,
  tonic: PitchClass,
  mode: KeyMode,
): PasoDeEjercicio | null {
  const ejercicio = PAREJAS[lesson]?.(tonic, mode);
  return ejercicio === undefined ? null : paso(null, ejercicio, `parejas-${lesson}`);
}

const PAREJAS: Partial<Record<LessonId, (tonic: PitchClass, mode: KeyMode) => Emparejar>> = {
  ritmo: () => ({
    tipo: 'emparejar',
    enunciado: 'Une cada figura con lo que dura, contando en negras.',
    parejas: [
      { izquierda: 'Redonda', derecha: 'Cuatro negras' },
      { izquierda: 'Blanca', derecha: 'Dos negras' },
      { izquierda: 'Negra', derecha: 'Una negra' },
      { izquierda: 'Corchea', derecha: 'Media negra' },
      { izquierda: 'Semicorchea', derecha: 'Un cuarto de negra' },
    ],
    porque:
      'Cada figura vale la mitad de la anterior: redonda, blanca, negra, corchea y semicorchea.',
  }),
  modes: () => ({
    tipo: 'emparejar',
    enunciado: 'Une cada modo con la nota que lo distingue.',
    parejas: [
      { izquierda: 'Dórico', derecha: 'La sexta mayor' },
      { izquierda: 'Frigio', derecha: 'La segunda menor' },
      { izquierda: 'Lidio', derecha: 'La cuarta aumentada' },
      { izquierda: 'Mixolidio', derecha: 'La séptima menor' },
      { izquierda: 'Locrio', derecha: 'La quinta disminuida' },
    ],
    porque:
      'Los mayores se comparan con la escala mayor y los menores con la menor natural: cada modo cambia una nota, y esa es su color.',
  }),
  degrees: (tonic, mode) => {
    const raices = keyScale(tonic, mode).map(spelledName);
    const triadas = diatonicTriads(
      tonic,
      mode === 'major' ? 'major' : 'naturalMinor',
      accidentalForKey(tonic, mode),
    );
    // Con la fundamental de cada grado escrita por su letra, como en la lección.
    const parejas = [0, 1, 3, 4, 5].map((grado) => ({
      izquierda: triadas[grado]!.roman,
      derecha: `${raices[grado]}${triadas[grado]!.symbol.replace(/^[A-G][#b]?/, '')}`,
    }));
    return {
      tipo: 'emparejar',
      enunciado: 'Une cada grado con su acorde en tu tonalidad.',
      parejas,
      porque: parejas.map((pareja) => `${pareja.izquierda} es ${pareja.derecha}`).join('; ') + '.',
    };
  },
};

/** El número de notas de lo que se toca en el ejercicio de tocar entero. */
export function notasDelEjercicio(que: Tocar['que'], tonic: PitchClass, mode: KeyMode): number {
  if (que.escala !== undefined) {
    // Subiendo hasta la octava y bajando sin repetir el pico, como `createExercise`.
    return SCALES[que.escala].intervals.length * 2 + 1;
  }
  return arpegioEnLaTonalidad(que.arpegio, tonic, mode).reduce(
    (total, acorde) => total + acorde.notas.length,
    0,
  );
}

/** Lo que se toca en una unidad de tocar. */
export function queDeLaUnidad(unit: {
  readonly scaleId?: ScaleId | undefined;
  readonly arpegio?: ArpegioId | undefined;
}): Tocar['que'] {
  return unit.arpegio !== undefined ? { arpegio: unit.arpegio } : { escala: unit.scaleId! };
}

/**
 * Las fichas de ordenar como se enseñan: barajadas, siempre igual para la misma
 * lección, y **nunca ya en orden**, que sería un ejercicio contestado.
 */
export function fichasBarajadas(ordenar: Ordenar, sal = ''): readonly string[] {
  const barajadas = barajada(ordenar.fichas, semillaDe(`${sal}|${ordenar.fichas.join('|')}`));
  const enOrden = barajadas.every((ficha, indice) => ficha === ordenar.fichas[indice]);
  return enOrden && barajadas.length > 1 ? [...barajadas.slice(1), barajadas[0]!] : barajadas;
}
