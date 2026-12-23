'use client';

import { cifraCorta, enPulsos } from '@core/cifras';
import { Fragment, memo, useCallback, useMemo, useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

import {
  conElCapo,
  digitarLosBloques,
  masGraveDe,
  notasDelPunteo,
  tabDelPunteo,
} from '@core/instrument';
import {
  clampOffset,
  figuraDe,
  gruposDeTresillo,
  isDoubtful,
  isDoubtfulNote,
  keySignature,
  offsetMasGrave,
  offsetOfStep,
  trozosLigados,
  blockChord,
  conOctava,
  writeNote,
  type Block,
  type KeyMode,
  type LeadNote,
  type PitchClass,
} from '@core/music';

import { duracionDicha } from './Figura';
import { useCuerdas } from '@state/nota-elegida';
import { useNumeracion } from '@state/numeracion';
import { BOLITA, CLAVE_DE_SOL } from '@ui/clef';
import {
  CABEZA_MEDIO_ANCHO,
  CABEZA_RX,
  CABEZA_RY,
  CIFRADO_PX,
  CLAVE_HASTA,
  ESCALA_CLAVE,
  INCLINACION,
  LARGO_ADICIONAL,
  MARGEN_CLAVE,
  PASO,
  PLICA_LARGO,
  PROPORCION_CIFRA,
  SEPARACION_CORCHETES,
} from '@ui/grabado';
import { useAncho } from '@ui/use-medida';

import { useArrastre } from './arrastrar';
import type { Reloj } from './cabezal';
import { RayaQueSuena } from './RayaQueSuena';
import { offsetMasAgudo } from './techo-del-punteo';
import {
  ALTO_DE_LA_TAB,
  acordesEnSuSitio,
  BandaDeTab,
  CON_PROPUESTA,
  SIN_PROPUESTAS,
  loQueNoTieneForma,
  yDeCuerda,
  type NotaDibujadaEnLaTab,
  type NotaFueraDeLaTab,
} from './TabDelPunteo';

/**
 * La partitura: el mismo punteo, escrito.
 *
 * No es otra cosa que el carril de bloques: son las mismas notas, el mismo píxel
 * por pulso y las mismas acciones. Lo que cambia es que aquí la altura se lee en
 * un pentagrama y la duración en una figura, que es como lo lee quien sabe.
 *
 * ## Lo que se dibuja y lo que no
 *
 * Se dibuja lo que el modelo tiene: cinco líneas, la armadura de la tonalidad, la
 * indicación de compás, barras de compás con su barra final, los cifrados encima y
 * una figura por nota, de la semicorchea a la redonda con sus puntillos.
 *
 * Las medidas del grabado —cabeza, plica, líneas adicionales— **salen del espacio
 * del pentagrama y no de píxeles probados a ojo**, y están juntas más abajo con el
 * porqué de cada una: la cabeza llena el espacio, la plica mide tres espacios y
 * medio y la adicional sobresale de la cabeza. Puestas a ojo, la partitura se leía
 * como cinco rayas con puntitos. **No hay dos voces ni silencios escritos.** No es una
 * renuncia de dibujo: es que el modelo no tiene ninguna de esas cosas, y
 * `melody.ts` limita las duraciones justo a las que tienen figura para que nunca
 * haya una nota que no se pueda escribir.
 *
 * **El tresillo de corcheas sí** (adr/0291): sus notas van unidas por una barra
 * con un «3», y una suelta lleva su corchete y su «3».
 *
 * **Una nota que dura más de lo que le queda al compás se liga** (adr/0286): se
 * escribe hasta la barra con la figura que cabe y sigue al otro lado con otra
 * cabeza, unidas por un arco. Dibujada entera donde empieza, una blanca en el
 * cuarto pulso enseñaba un compás de cinco. Lo parte `trozosLigados`; la nota
 * sigue siendo una: lo que se coge, se mueve y se nombra es la primera cabeza.
 *
 * ## Arrastrar por escalones, no por semitonos
 *
 * Subir una nota en la partitura la lleva a la línea de encima, y qué nota es esa
 * lo decide la armadura: en Sol mayor, subir del Mi da un Fa **sostenido**. Los
 * cromatismos no se escriben moviendo la nota, sino alterándola, y para eso están
 * las teclas de más y menos.
 *
 * ## Clave de sol octavada
 *
 * Es la clave de la guitarra: la de sol con un ocho debajo, que dice que **se
 * escribe una octava por encima de lo que suena**. La guitarra suena una octava
 * más grave de lo que se lee, y escrita en la clave de sol de un violín su Mi
 * más grave —el Mi2, la sexta al aire— caería siete escalones por debajo del
 * pentagrama, con cuatro líneas adicionales. Octavada cae a tres, que es lo que
 * lee cualquier guitarrista. Lo que suena no cambia: solo el papel.
 *
 * Por eso una melodía escrita antes se ve ahora una octava más arriba en el
 * pentagrama: es la misma nota, escrita como se escribe para guitarra.
 */

/**
 * Lo que mide un pulso en la partitura, y por qué no es fijo.
 *
 * En la tira de bloques el píxel por pulso es constante, porque ahí la anchura de
 * una caja **es** su duración y hay que poder compararlas de un vistazo. Una
 * partitura no funciona así: un sistema se justifica al ancho del papel, y cuatro
 * compases ocupan la línea entera igual que ocho. Con la medida fija, una parte
 * corta salía como un sello en la esquina de una pantalla vacía.
 *
 * Entre los dos topes: por debajo del mínimo las notas se pisan, y por encima del
 * máximo cuatro compases se estiran hasta parecer una pancarta.
 *
 * **El mínimo sale de una división.** Las notas caen en una rejilla de medio
 * pulso, así que dos vecinas distan medio pulso de papel; para que no se toquen,
 * ese medio pulso tiene que medir al menos una cabeza entera. De ahí el 28: con
 * el 20 de antes, dos corcheas seguidas se solapaban en cuanto la cabeza pasó a
 * medir lo que mide una cabeza.
 */
const PULSO_MINIMO = 28;
const PULSO_MAXIMO = 46;

/**
 * Lo que la hoja se come de su caja: el `px-2` de cada lado y el borde de
 * `.superficie`.
 *
 * Se repartía el ancho de la caja de fuera como si fuera todo papel, y la hoja
 * le sumaba luego su relleno y su borde: dieciocho píxeles de más, de los que
 * catorce salían por la derecha —727 de hoja en 713 de hueco, medido a 1440—.
 */
const PAPEL = 18;

/**
 * Lo más que se agranda la partitura cuando le sobra papel.
 *
 * Con el pulso en su tope, cuatro compases medían 824 píxeles en un hueco de
 * 1.520 a 1920 de pantalla, y el pentagrama —un espacio de doce píxeles— se
 * quedaba en una franja de 154 de alto con 450 vacíos debajo: un diagrama
 * pequeño en una pantalla que se lee a un metro. **Lo que sobra a lo ancho se
 * gasta en escala**, no en estirar el pulso: escalado, todo crece a la vez y en
 * la misma proporción —cabeza, plica, clave, espacio—, que es lo que mantiene
 * el grabado en espacios de pentagrama
 * ([adr/0029](../../../docs/adr/0029-la-partitura-se-dibuja-aqui.md)); estirado,
 * cuatro compases eran una pancarta de notas pequeñas.
 *
 * El tope está en el doble: un espacio de veinticuatro píxeles, que se lee a
 * dos metros, y por encima una parte de un compás sería un cartel
 * ([adr/0119](../../../docs/adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
 */
const ESCALA_MAXIMA = 2;

/** Dónde cae la línea de abajo del pentagrama, contando desde arriba del dibujo. */
const BASE = 82;

/**
 * Lo que mide de alto la zona de agarre de un cifrado: **los 44 px de todo lo
 * que se pulsa**, también dentro de un SVG.
 *
 * Empieza en 4 y la primera línea del pentagrama está en 34 unidades de la
 * banda, pero la banda va encima del aire que se reserva para las notas agudas
 * —`respiro`, que con el techo del modelo son 36 o más—, así que la primera
 * línea cae en pantalla a 70 o más y los 44 no la tocan. Lo que sí pisan son las
 * 22 unidades de aire más altas, donde solo caen las notas de dos y tres líneas
 * adicionales: una nota ya escrita ahí se dibuja después y se coge antes que el
 * cifrado; lo que se pierde es escribir una nueva pulsando en ese aire bajo un
 * cifrado. Con 28 medía 29 px en pantalla y era el mando principal de la vista
 * por defecto.
 */
const ALTO_DEL_AGARRE = 44;

/** Lo que ocupa cada alteración de la armadura a lo ancho. */
const PASO_ARMADURA = 8;

const ALTO = 130;

/** El `step` de la línea de abajo del pentagrama en clave de sol: el Mi de la 4.ª. */
const STEP_BASE = 2;

/** Lo que ocupa la indicación de compás, con su respiro antes de la música. */
const ANCHO_COMPAS = 24;

/**
 * Dónde se asienta y cuánto mide cada cifra de la indicación de compás.
 *
 * **Cada una llena su mitad del pentagrama**: la de arriba de la quinta línea a
 * la tercera, la de abajo de la tercera a la primera. Es lo que hace cualquier
 * partitura impresa, y por eso se escribe aquí como cuenta y no como número.
 *
 * Estaban a ojo —la base ocho píxeles por debajo de la tercera línea y de la
 * primera, a 22 de cuerpo—, y salían una mitad corridas hacia abajo: el número
 * de arriba caía en la mitad de abajo y el de abajo colgaba por debajo de la
 * última línea, que es la manera más rápida de que una partitura parezca hecha
 * por quien no ha visto ninguna.
 */
export const CIFRAS_DEL_COMPAS = {
  /** La base de la de arriba va sobre la tercera línea; la de abajo, sobre la primera. */
  baseArriba: BASE - 4 * PASO,
  baseAbajo: BASE,
  /** Dos espacios de alto: media pauta. */
  alto: 4 * PASO,
  cuerpo: (4 * PASO) / PROPORCION_CIFRA,
  /** Las cinco líneas, para que quien lo compruebe no copie los números. */
  lineaDeArriba: BASE - 8 * PASO,
  lineaDelMedio: BASE - 4 * PASO,
  lineaDeAbajo: BASE,
} as const;

/**
 * En qué escalón va cada alteración de la armadura, y **son dos tablas**.
 *
 * Los sostenidos y los bemoles no se escriben en las mismas alturas: es una
 * convención de cuatro siglos, no una consecuencia de nada. El primer sostenido
 * —el Fa— va en la **línea de arriba** del pentagrama, y el primer bemol —el
 * Si— en la tercera línea. De ahí sale el dibujo de sierra que tienen todas las
 * armaduras.
 *
 * Estaba con una sola tabla, y además desplazada un escalón: el sostenido del Fa
 * caía en el espacio de debajo de su línea. Se ve en cuanto se pone una
 * tonalidad con alteraciones al lado de cualquier partitura impresa.
 *
 * Los `step` cuentan desde el Do de la cuarta octava, así que la línea inferior
 * del pentagrama —el Mi— es 2 y la superior —el Fa— es 10.
 */
const ALTURA_SOSTENIDOS: Readonly<Record<string, number>> = {
  F: 10,
  C: 7,
  G: 11,
  D: 8,
  A: 5,
  E: 9,
  B: 6,
};

const ALTURA_BEMOLES: Readonly<Record<string, number>> = {
  B: 6,
  E: 9,
  A: 5,
  D: 8,
  G: 4,
  C: 7,
  F: 3,
};

/**
 * Lo que sube el papel sobre lo que suena: una octava, la de la clave de sol
 * octavada. Se suma a la altura antes de escribirla y se resta al leer el
 * escalón pulsado, así que lo que llega al modelo sigue siendo lo que suena.
 */
const OCTAVA = 12;

/**
 * Lo que queda por debajo de la cabeza más grave antes de que acabe el sistema:
 * lo justo para que el interrogante de una nota dudosa, que va debajo cuando la
 * plica sube, no se salga.
 */
const BAJO_LA_MAS_GRAVE = 12;

/**
 * Dónde cuelga el ocho de la clave octavada, desde el centro de la espiral y
 * la línea de abajo: bajo la cola, que es donde lo lleva impreso.
 */
const OCHO = { x: -1, y: 30 } as const;

/** La caja de un pentagrama que no está montado. No pasa; TypeScript no lo sabe. */
const SIN_PENTAGRAMA = { left: 0, top: 0 } as DOMRect;

/**
 * Lo que ocupa a lo ancho la pista del pentagrama vacío, en su línea más larga.
 *
 * Es una estimación —un SVG no parte el texto ni dice cuánto mide sin montarlo—:
 * veintiocho letras de doce píxeles en la sans. Sirve para que la pista,
 * centrada bajo el primer sistema, no se salga por ningún lado cuando la hoja
 * es más estrecha que ella, que es lo que pasa en un teléfono con un compás.
 */
const ANCHO_PISTA = 176;

/**
 * El cuerpo de la pista: los doce de la casa, que es el mínimo de todo lo que se
 * lee (`docs/ESTILO.md`). Iba a once, pegada a la clave.
 */
const CUERPO_PISTA = 12;

/** Lo que hay entre la línea de abajo del pentagrama y la primera de la pista. */
const BAJO_LA_PAUTA = 26;

/**
 * Cuántos compases van en cada sistema, cuántos sistemas salen y a cuánto toca
 * el pulso.
 *
 * **Una partitura que no cabe en una línea se parte en varias**, como cualquier
 * partitura de verdad, y no se desplaza de lado
 * ([adr/0064](../../../docs/adr/0064-la-partitura-se-parte-en-sistemas.md)). En
 * un teléfono, cuatro compases a su ancho mínimo medían 552 píxeles en una caja
 * de 364: se veían tres y el cuarto quedaba detrás de un desplazamiento que nada
 * anunciaba.
 *
 * - Caben los compases que quepan **a su pulso mínimo**, y al menos uno.
 * - Los compases se reparten a partes iguales entre los sistemas que hagan
 *   falta: cinco que caben de cuatro en cuatro salen tres y dos, no cuatro y uno
 *   colgando.
 * - **Todos los sistemas llevan el mismo pulso**, así que el mismo pulso de cada
 *   compás cae en la misma columna en todos: las barras quedan alineadas, como
 *   en una hoja guía, y un sistema corto es más corto en vez de más estirado.
 *
 * Sin medida —el primer pintado, o jsdom— no se parte: no hay ancho con el que
 * decidirlo, y partir en uno por compás sería lo peor de los dos mundos.
 */
export function repartoEnSistemas(
  disponible: number,
  margen: number,
  compases: number,
  beatsPerBar: number,
): { sistemas: number; porSistema: number; porPulso: number; escala: number } {
  const util = disponible - PAPEL - margen - 12;
  const caben = Math.max(1, Math.floor(util / (beatsPerBar * PULSO_MINIMO)));
  const sistemas = disponible === 0 ? 1 : Math.ceil(compases / caben);
  const porSistema = Math.ceil(compases / sistemas);
  const porPulso = Math.min(
    PULSO_MAXIMO,
    Math.max(PULSO_MINIMO, util / (porSistema * beatsPerBar)),
  );
  // Lo que mide la hoja a escala uno, y cuánto se puede agrandar hasta llenar
  // su caja. Con el pulso justificado ya la llena y sale uno; con el pulso en
  // su tope sobra papel y la escala se lo come.
  const anchoNatural = margen + porSistema * beatsPerBar * porPulso + 8;
  const escala =
    disponible === 0
      ? 1
      : Math.min(ESCALA_MAXIMA, Math.max(1, (disponible - PAPEL) / anchoNatural));
  return { sistemas, porSistema, porPulso, escala };
}

/**
 * Si una tecla activa lo que tiene el foco, como lo haría en un botón.
 *
 * Los acordes y las notas son `<g>` y no `<button>` —dentro de un SVG no hay
 * otra cosa—, así que `Intro` y `Espacio` no disparan el `click` por su cuenta.
 * Sin esto, con el teclado se llegaba a un acorde y no había forma de elegirlo.
 */
function activa(event: ReactKeyboardEvent): boolean {
  if (event.key !== 'Enter' && event.key !== ' ') {
    return false;
  }
  // `Espacio` desplazaría la página además de elegir.
  event.preventDefault();
  event.stopPropagation();
  return true;
}

/**
 * Lo que se dice debajo de la tab cuando alguna nota no cabe en la guitarra:
 * cuántas, hacia dónde se salen y qué hacer con ellas. La flecha del dibujo es
 * la misma que se nombra aquí, para que se encuentren.
 */
export function loQueNoCabe(fuera: readonly { readonly grave: boolean }[], capo: number): string {
  const una = fuera.length === 1;
  const conCapo = conElCapo(capo);
  const cuantas = una
    ? `Hay 1 nota que no cabe en la guitarra${conCapo}: va`
    : `Hay ${fuera.length} notas que no caben en la guitarra${conCapo}: van`;
  if (fuera.every((nota) => nota.grave)) {
    const sexta = capo > 0 ? 'la sexta sobre el capo' : 'la sexta al aire';
    const remedio = capo > 0 ? ' o baja el capo' : '';
    return `${cuantas} con ↓ en la tab, ${una ? 'más grave' : 'más graves'} que ${sexta}. ${una ? 'Súbela' : 'Súbelas'}${remedio}.`;
  }
  if (fuera.every((nota) => !nota.grave)) {
    return `${cuantas} con ↑ en la tab, ${una ? 'más aguda' : 'más agudas'} que el último traste. ${una ? 'Bájala' : 'Bájalas'}.`;
  }
  return `${cuantas} con ↓ las graves y ↑ las agudas. Llévalas dentro del mástil.`;
}

function yDeStep(step: number): number {
  return BASE - (step - STEP_BASE) * PASO;
}

export interface StaffProps {
  readonly notes: readonly LeadNote[];
  readonly blocks: readonly Block[];
  /** Compases que se dibujan, estén llenos o no. */
  readonly bars: number;
  readonly beatsPerBar: number;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly selectedNoteId: string | null;
  readonly selectedBlockId: string | null;
  /**
   * El acorde por el que se está preguntando en «No lo oí claro», si es de esta
   * parte: se recuadra para que se sepa de cuál de los cuatro `Em` se habla.
   */
  readonly corrigiendoBlockId: string | null;
  readonly partName: string;
  readonly partId: string;
  /** Entre qué dos compases caería lo que se está arrastrando, si es aquí. */
  readonly dropAt: number | null;
  /** Con la tablatura debajo, alineada nota con nota. */
  readonly conTab?: boolean;
  /** El traste del capo, que cambia los números de la tab y no lo que suena. */
  readonly capo?: number;
  /** Por qué pulso va la reproducción, para la raya que la sigue (adr/0193). */
  readonly reloj?: Reloj;
  /** Lo que la teoría propone cambiar: va en verde (adr/0194). */
  readonly conPropuesta?: ReadonlySet<string>;
  readonly onSelectBlock: (blockId: string) => void;
  /**
   * Las teclas sobre un cifrado —flechas, `Shift` y flechas, `Supr`—, que son
   * **las mismas que sobre un bloque** y las decide el lienzo.
   *
   * Aquí solo se borraba: el panel de lo elegido prometía que las flechas
   * movían el acorde, y en esta vista, que es la que se ve al entrar, no movían
   * nada. Con una sola función para las dos vistas no pueden volver a decir
   * cosas distintas.
   */
  readonly onBlockKeyDown: (event: ReactKeyboardEvent<Element>, blockId: string) => void;
  readonly onResizeBlock: (blockId: string, beats: number) => void;
  /** Lleva un acorde a otro sitio de la parte. */
  readonly onMoveBlock: (blockId: string, to: number) => void;
  /**
   * Escribe una nota a esa altura y en ese pulso.
   *
   * La altura llega ya en semitonos sobre la tónica, y no en escalones del
   * pentagrama: el escalón es cosa del dibujo, y traducirlo aquí es lo que
   * permite que las dos vistas del punteo hablen con el mismo modelo.
   *
   * `start` va a la corchea, que es donde se quiere caer al pulsar; `exacto` es
   * el pulso sin redondear, para lo que no vive en esa rejilla: el tresillo
   * (adr/0291).
   */
  readonly onAdd: (offset: number, start: number, exacto: number) => void;
  readonly onSelect: (noteId: string) => void;
  readonly onMove: (noteId: string, start: number, offset: number) => void;
  readonly onGestureStart: () => void;
  readonly onGestureEnd: () => void;
}

/** La barra que une las corcheas de un tresillo: hacia dónde van las plicas y a qué altura. */
interface BarraDeTresillo {
  readonly arriba: boolean;
  readonly y: number;
}

/** Dónde va la plica de una cabeza, a un lado u otro según suba o baje. */
function xDeLaPlica(x: number, arriba: boolean): number {
  return arriba ? x + CABEZA_MEDIO_ANCHO : x - CABEZA_MEDIO_ANCHO;
}

/**
 * Una figura puesta en el pentagrama: las líneas adicionales que le hagan falta,
 * la cabeza, el puntillo, la plica y los corchetes.
 *
 * Aparte porque una nota ligada son varias figuras de la misma altura
 * (adr/0286), y dibujadas con dos copias del mismo código acabarían diciendo
 * cosas distintas, como les pasó al pentagrama y al selector de figuras con la
 * semicorchea.
 */
function Grabada({
  x,
  step,
  length,
  clase,
  barra,
}: {
  readonly x: number;
  readonly step: number;
  readonly length: number;
  /** El color de la cabeza cuando no es el de la tinta: elegida o con propuesta. */
  readonly clase: string;
  /**
   * Si va barrada con sus vecinas de tresillo (adr/0291): hacia dónde va la
   * plica y hasta dónde llega. Entonces no lleva corchete: lo hace la barra.
   */
  readonly barra?: BarraDeTresillo | undefined;
}) {
  const y = yDeStep(step);
  const figura = figuraDe(length);
  const { hueca, plica, punto } = figura;
  const corchetes = barra === undefined ? figura.corchetes : 0;
  const arriba = barra?.arriba ?? step < 6;
  return (
    <>
      {/* Las líneas adicionales, para lo que se sale del pentagrama. */}
      {step > 10 &&
        Array.from({ length: Math.floor((step - 10) / 2) }, (_, i) => (
          <line
            key={`a${i}`}
            x1={x - LARGO_ADICIONAL}
            x2={x + LARGO_ADICIONAL}
            y1={yDeStep(12 + i * 2)}
            y2={yDeStep(12 + i * 2)}
            stroke="currentColor"
            strokeOpacity={0.7}
          />
        ))}
      {step < 2 &&
        Array.from({ length: Math.floor((2 - step) / 2) }, (_, i) => (
          <line
            key={`b${i}`}
            x1={x - LARGO_ADICIONAL}
            x2={x + LARGO_ADICIONAL}
            y1={yDeStep(0 - i * 2)}
            y2={yDeStep(0 - i * 2)}
            stroke="currentColor"
            strokeOpacity={0.7}
          />
        ))}
      {/* La cabeza va inclinada, como en cualquier partitura: es lo que la
          distingue de un punto y lo que la hace caber entre dos líneas que
          están a cinco píxeles. */}
      <ellipse
        cx={x}
        cy={y}
        rx={CABEZA_RX}
        ry={CABEZA_RY}
        transform={`rotate(-${INCLINACION} ${x} ${y})`}
        fill={hueca ? 'none' : 'currentColor'}
        stroke="currentColor"
        strokeWidth={hueca ? 1.6 : 1}
        className={clase}
      />
      {/* El puntillo va detrás de la cabeza y **siempre en un espacio**: puesto
          sobre una línea se confunde con ella. Si la nota está en línea —los
          `step` pares—, sube al espacio de encima. */}
      {punto && (
        <circle
          cx={x + CABEZA_MEDIO_ANCHO + 4}
          cy={step % 2 === 0 ? y - PASO : y}
          r={1.6}
          fill="currentColor"
        />
      )}
      {plica && (
        <line
          x1={arriba ? x + CABEZA_MEDIO_ANCHO : x - CABEZA_MEDIO_ANCHO}
          x2={arriba ? x + CABEZA_MEDIO_ANCHO : x - CABEZA_MEDIO_ANCHO}
          y1={y}
          y2={barra?.y ?? (arriba ? y - PLICA_LARGO : y + PLICA_LARGO)}
          stroke="currentColor"
          strokeWidth={1.3}
        />
      )}
      {/* Uno por corchete, separados por su hueco: es como se lee «esto dura la
          mitad otra vez». El segundo baja por la plica, que es donde va en una
          partitura de verdad. */}
      {Array.from({ length: corchetes }, (_, cual) => (
        <path
          key={cual}
          d={
            arriba
              ? `M ${x + CABEZA_MEDIO_ANCHO} ${y - PLICA_LARGO + cual * SEPARACION_CORCHETES} q 9 5 8 14`
              : `M ${x - CABEZA_MEDIO_ANCHO} ${y + PLICA_LARGO - cual * SEPARACION_CORCHETES} q 9 -5 8 -14`
          }
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
        />
      ))}
    </>
  );
}

/** Lo que se aparta el arco de una ligadura de la cabeza, y lo que se comba. */
const LIGADURA = { aire: CABEZA_RY + 2.5, comba: 4.5 } as const;

export const Staff = memo(function Staff({
  notes,
  blocks,
  bars,
  beatsPerBar,
  tonic,
  mode,
  selectedNoteId,
  selectedBlockId,
  corrigiendoBlockId,
  partName,
  partId,
  dropAt,
  conTab = false,
  capo = 0,
  reloj,
  conPropuesta = SIN_PROPUESTAS,
  onSelectBlock,
  onBlockKeyDown,
  onResizeBlock,
  onMoveBlock,
  onAdd,
  onSelect,
  onMove,
  onGestureStart,
  onGestureEnd,
}: StaffProps) {
  // La octava de cada nota, al decirla, como la cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  /**
   * Si el último gesto fue un arrastre.
   *
   * El `click` se dispara igual después de soltar, y si se sueltan doce píxeles
   * más arriba llega al pentagrama en vez de a la nota: **escribía una nota
   * nueva justo donde se acababa de soltar la que se movía**. Se apunta que hubo
   * arrastre y el pentagrama deja pasar ese `click`.
   */
  const arrastradaRef = useRef(false);
  const empezarArrastre = useArrastre();
  const armadura = keySignature(tonic, mode);

  /**
   * Cuánto se reserva antes de que empiece el tiempo, y **depende de la
   * tonalidad**.
   *
   * Era un número fijo —cincuenta y dos— calculado para Do mayor, que no tiene
   * armadura. En Fa sostenido hay seis sostenidos, y con el hueco fijo se
   * escribían encima de la clave y se metían en el primer compás: la partitura
   * de las tonalidades con más alteraciones salía ilegible justo por el lado que
   * más hay que leer. Ahora el hueco crece con lo que hay que meter en él.
   */
  const margen = CLAVE_HASTA + armadura.letters.length * PASO_ARMADURA + ANCHO_COMPAS + 12;

  /**
   * El aire que se abre por arriba cuando la música sube por encima del pentagrama.
   *
   * Los cifrados viven en una banda fija sobre las cinco líneas, y una nota con
   * dos líneas adicionales llega justo ahí: la cabeza salía atravesada por la
   * línea del cifrado. Se vio en cuanto la cabeza pasó a medir un espacio entero.
   *
   * En vez de mover el pentagrama —que obligaría a recalcular todo lo que cuelga
   * de `BASE`—, **el cuadro crece hacia arriba**: el `viewBox` empieza en negativo
   * y la banda de cifrados sube con él. Todo lo demás sigue en las coordenadas de
   * siempre, y lo único que hay que corregir es el clic, que llega en píxeles de
   * pantalla.
   *
   * **El aire está siempre puesto, y lo que mide sale de la guitarra**: se
   * reserva hasta el Re6, el traste 22 de la primera, que es lo más agudo que da
   * (`offsetMasAgudo`), o hasta donde deja escribir el modelo si llega antes.
   * Reservaba siempre el techo del modelo, dos octavas sobre la tónica, y con la
   * clave octavada eso eran cuarenta píxeles más de papel vacío en cada sistema
   * para notas que la guitarra no da. Lo que se escriba más agudo —con la tecla
   * de más, o de otra tonalidad— abre el aire hasta ella, como abajo.
   *
   * Medido con lo que hay escrito en cada momento, la partitura pegaba un salto
   * hacia abajo justo al escribir una nota aguda —dieciséis píxeles entre donde se
   * pulsaba y donde aparecía la cabeza—, porque el hueco se abría después del
   * clic. Con un número fijo a ojo el salto volvía en las tonalidades altas, donde
   * la misma nota cae más arriba en el pentagrama. Reservando el techo del modelo
   * no puede pasar en ninguna tonalidad.
   *
   * Y además es lo que hace un cancionero: el cifrado va siempre a la misma altura
   * sobre el pentagrama, no bailando con la melodía.
   */
  /**
   * Cómo se escribe una nota en esta clave: una octava por encima de lo que
   * suena. Y al revés, qué suena en un escalón del papel.
   */
  const enElPapel = useCallback(
    (note: LeadNote) => writeNote({ ...note, offset: note.offset + OCTAVA }, tonic, mode),
    [mode, tonic],
  );
  /**
   * Lo más agudo que se escribe pulsando: el Re6 de la guitarra, o el techo del
   * modelo si queda por debajo. Más arriba no hay traste.
   */
  const techo = offsetMasAgudo(tonic);
  // En las cuerdas de la canción: en Drop D la sexta al aire es un Re (adr/0256),
  // y hasta ella se puede escribir (adr/0257).
  const afinacion = useCuerdas();
  const cuerdaGrave = masGraveDe(afinacion);
  const alturaDelEscalon = useCallback(
    // Sin bajar del Mi2 ni subir del Re6: fuera de ahí no hay guitarra, y el
    // pentagrama guarda aire hasta ahí y no más.
    (step: number) =>
      Math.min(techo, clampOffset(offsetOfStep(step, tonic, mode) - OCTAVA, tonic, cuerdaGrave)),
    [cuerdaGrave, mode, techo, tonic],
  );

  const escalonMasAlto = Math.max(
    enElPapel({ id: 'techo', offset: techo, start: 0, length: 1 }).step,
    ...notes.map((note) => enElPapel(note).step),
  );
  const respiro = Math.max(0, 26 - (yDeStep(escalonMasAlto) - CABEZA_RY - 2));

  /**
   * Y el aire de abajo, **hasta el Mi2**: la sexta al aire, lo más grave que se
   * puede escribir pulsando. Por lo mismo que el de arriba está siempre puesto:
   * abierto al escribir la nota, la partitura saltaría bajo el dedo.
   *
   * Lo que pueda haber más abajo —una nota escrita en otra tonalidad que ahora
   * cae por debajo del Mi2— lo baja hasta ella: no se puede escribir pulsando, y
   * cortada por la tab no se leería.
   */
  const escalonMasBajo = Math.min(
    enElPapel({ id: 'suelo', offset: offsetMasGrave(tonic, cuerdaGrave), start: 0, length: 1 })
      .step,
    ...notes.map((note) => enElPapel(note).step),
  );
  const fondo = Math.max(ALTO, yDeStep(escalonMasBajo) + CABEZA_RY + BAJO_LA_MAS_GRAVE);

  /**
   * La tablatura, si se pide: dónde va cada nota en el mástil, con el capo. Se
   * calcula aquí y no en la tab porque la tab se pinta un trozo por sistema, y
   * la mano se decide con la frase entera.
   */
  const tab = useMemo(
    () => (conTab ? tabDelPunteo(notasDelPunteo(notes, tonic), { capo, afinacion }) : null),
    [afinacion, capo, conTab, notes, tonic],
  );
  const dondeEnLaTab = useMemo(
    () => new Map((tab?.notas ?? []).map((nota) => [nota.id, nota])),
    [tab],
  );

  const compases = Math.max(1, bars);

  /**
   * El ancho de la caja, medido.
   *
   * Un `ResizeObserver` y no un porcentaje de CSS: hace falta el número para
   * repartir los pulsos y para decidir la escala, y un SVG con `width: 100%`
   * cambiaría de proporción con la caja y deformaría las notas y la clave. La
   * escala es la misma a lo ancho y a lo alto, y el dibujo no lo nota.
   *
   * **Solo el ancho**: el alto de la caja sale de la escala, así que cada cambio
   * de ancho traía otro aviso por el alto y el pentagrama se pintaba dos veces.
   */
  const { ref: cajaRef, ancho: anchoDeLaCaja } = useAncho<HTMLDivElement>();
  const { sistemas, porSistema, porPulso, escala } = repartoEnSistemas(
    anchoDeLaCaja,
    margen,
    compases,
    beatsPerBar,
  );
  /** Los pulsos de un sistema entero; el último puede llevar menos. */
  const pulsosPorSistema = porSistema * beatsPerBar;
  const ancho = margen + pulsosPorSistema * porPulso + 8;
  /** Lo que mide de alto cada sistema, con su aire para los cifrados y las agudas. */
  const altoSistema = respiro + fondo + (conTab ? ALTO_DE_LA_TAB : 0);

  /**
   * En qué sistema y a qué altura de él cae un pulso.
   *
   * `fin` es para lo que **acaba** en ese pulso: un acorde que termina justo en
   * la barra del final de un sistema acaba en ese sistema, no al principio del
   * siguiente.
   */
  /**
   * Los tresillos, con su barra si llevan más de una nota: las plicas van todas
   * hacia el lado de la mayoría y llegan a la misma altura, la de la que más
   * se aleja.
   */
  const tresillos = gruposDeTresillo(notes).map((grupo) => {
    if (grupo.notas.length < 2) {
      return { ...grupo, barra: undefined };
    }
    const steps = grupo.notas.map((note) => enElPapel(note).step);
    const arriba = steps.reduce((suma, step) => suma + step, 0) / steps.length < 6;
    const y = arriba
      ? yDeStep(Math.max(...steps)) - PLICA_LARGO
      : yDeStep(Math.min(...steps)) + PLICA_LARGO;
    return { ...grupo, barra: { arriba, y } };
  });
  const barras = new Map<string, BarraDeTresillo>(
    tresillos.flatMap(({ notas, barra }) =>
      barra === undefined ? [] : notas.map((note) => [note.id, barra] as const),
    ),
  );

  function lugar(pulso: number, fin = false): { s: number; x: number } {
    const cuenta = fin
      ? Math.ceil(pulso / pulsosPorSistema) - 1
      : Math.floor(pulso / pulsosPorSistema);
    const s = Math.min(sistemas - 1, Math.max(0, cuenta));
    return { s, x: margen + (pulso - s * pulsosPorSistema) * porPulso };
  }
  /** Dónde acaba la música de un sistema: el último suele ir más corto. */
  const finDe = (s: number) =>
    margen + Math.min(porSistema, compases - s * porSistema) * beatsPerBar * porPulso;
  /** Lo que baja un sistema desde el primero. */
  const bajada = (s: number) => (s === 0 ? undefined : `translate(0 ${s * altoSistema})`);
  /**
   * Donde va la pista del pentagrama vacío: **centrada bajo la música del primer
   * sistema**, y apartada de los bordes si la hoja es más estrecha que ella. Iba
   * pegada a la clave.
   */
  const xPista = Math.min(
    Math.max((margen + finDe(0)) / 2, ANCHO_PISTA / 2 + 4),
    Math.max(ANCHO_PISTA / 2 + 4, ancho - 4 - ANCHO_PISTA / 2),
  );

  /**
   * Lo que va en la tab de cada sistema, con la `x` de la cabeza de su nota:
   * es lo que la deja alineada con el pentagrama.
   */
  const enLaTab: (NotaDibujadaEnLaTab & { s: number })[] = (tab?.notas ?? []).map((nota) => {
    const sitio = lugar(nota.start);
    return { ...nota, s: sitio.s, x: sitio.x + 6, ancho: nota.length * porPulso };
  });
  /**
   * **Sin punteo, la tab enseña los acordes** (adr/0193): una parte de rítmica se
   * escribe en tablatura como sus formas, una columna por acorde. Con punteo, la
   * tab es la del punteo, como la pista de la melodía en un editor de tablaturas.
   */
  const acordesDeLaTab = useMemo(
    () =>
      conTab && notes.length === 0 && blocks.length > 0
        ? digitarLosBloques(blocks, tonic, mode, {
            capo,
            afinacion,
            pulsosPorCompas: beatsPerBar,
          })
        : [],
    [afinacion, beatsPerBar, blocks, capo, conTab, mode, notes.length, tonic],
  );
  const acordesEnLaTab = acordesEnSuSitio(acordesDeLaTab, blocks, lugar);
  const sinForma = acordesDeLaTab
    .filter((acorde) => acorde.trastes === null)
    .map((acorde) => acorde.cifrado);
  /** El capo que de verdad dibuja la tab: `tabDelPunteo` lo lleva a su rango. */
  const capoDeLaTab = tab?.capo ?? 0;
  const fueraDeLaTab: (NotaFueraDeLaTab & { s: number })[] =
    tab === null
      ? []
      : notes
          .filter((note) => tab.fuera.includes(note.id))
          .map((note) => {
            const sitio = lugar(note.start);
            return {
              id: note.id,
              s: sitio.s,
              x: sitio.x + 6,
              // Por debajo de la cuerda más grave sobre el capo: no llega. Si no,
              // es que pasa del último traste. Lo dice la tab, que es la que la
              // ha dejado fuera y sabe su afinación.
              grave: tab.graves.includes(note.id),
            };
          });

  /** Qué escalón y qué pulso hay bajo un punto de la pantalla. */
  const sitioEn = useCallback(
    (
      clientX: number,
      clientY: number,
    ): { step: number; start: number; exacto: number; enLaPauta: boolean } => {
      /* v8 ignore next -- el pentagrama está montado: sin él no hay dónde pulsar. */
      const caja = svgRef.current?.getBoundingClientRect() ?? SIN_PENTAGRAMA;
      // La hoja se dibuja a `escala`, así que un píxel de pantalla es un
      // `1 / escala` del dibujo: sin dividir, en una pantalla ancha cada nota caía
      // lejos de donde se pulsaba.
      const x = (clientX - caja.left) / escala;
      const alto = (clientY - caja.top) / escala;
      // Primero qué sistema, por la altura: cada uno mide lo mismo.
      const s = Math.min(sistemas - 1, Math.max(0, Math.floor(alto / altoSistema)));
      // El `viewBox` empieza en `-respiro`, así que el cero de pantalla no es el
      // cero del dibujo. Sin esta resta, escribir sobre una partitura con notas
      // agudas pone la nota tantos escalones más abajo como aire se haya abierto.
      const y = alto - respiro - s * altoSistema;
      return {
        step: Math.round((BASE - y) / PASO) + STEP_BASE,
        start: s * pulsosPorSistema + Math.max(0, Math.round((x - margen) / porPulso / 0.5) * 0.5),
        exacto: s * pulsosPorSistema + Math.max(0, (x - margen) / porPulso),
        // Debajo del pentagrama está la tab, y pulsar ahí no escribe: lo que se
        // pulsa en la tab es una nota que ya está.
        enLaPauta: y <= fondo,
      };
    },
    // El margen entra aquí desde que depende de la tonalidad: en Fa sostenido
    // hay seis sostenidos delante, y con el número de Do mayor cada nota que se
    // escribe caería medio compás a la izquierda de donde se pulsó.
    [porPulso, margen, respiro, sistemas, altoSistema, pulsosPorSistema, escala, fondo],
  );

  /**
   * Arrastrar un cifrado para cambiarlo de sitio.
   *
   * Era lo único que había que ir a hacer a la otra vista, y no tenía sentido:
   * en una partitura los acordes están ahí escritos y moverlos es el gesto
   * evidente. Se mueve **por compases**, contando cuántos acordes caben antes de
   * donde se suelta, que es lo que en esta vista significa «antes».
   */
  const moverAcorde = useCallback(
    (event: ReactPointerEvent<SVGGElement>, blockId: string) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      onGestureStart();

      empezarArrastre({
        mover: (x, y) => {
          arrastradaRef.current = true;
          const sitio = sitioEn(x, y);
          // Cuántos acordes empiezan antes del pulso donde está el puntero.
          let desde = 0;
          let destino = 0;
          for (const block of blocks) {
            if (sitio.start < desde + block.beats / 2) {
              break;
            }
            desde += block.beats;
            destino += 1;
          }
          onMoveBlock(blockId, destino);
        },
        soltar: onGestureEnd,
      });
    },
    [blocks, empezarArrastre, onGestureEnd, onGestureStart, onMoveBlock, sitioEn],
  );

  /**
   * Estirar un acorde tirando del final de su línea.
   *
   * En esta vista no hay bloques que agarrar por el borde, y sin esto el único
   * sitio donde se puede cambiar lo que dura un acorde sería la otra vista. La
   * línea que va bajo el cifrado ya dice hasta dónde llega; tirar de su punta es
   * el gesto que le corresponde.
   */
  const estirarAcorde = useCallback(
    (event: ReactPointerEvent<SVGGElement>, blockId: string, beats: number) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      const inicioX = event.clientX;
      onGestureStart();
      empezarArrastre({
        mover: (x) => {
          arrastradaRef.current = true;
          onResizeBlock(blockId, beats + (x - inicioX) / (porPulso * escala));
        },
        soltar: onGestureEnd,
      });
    },
    [empezarArrastre, escala, onGestureEnd, onGestureStart, onResizeBlock, porPulso],
  );

  /**
   * Arrastrar una nota por el pentagrama.
   *
   * Se mueve por **escalones**, no por semitonos: subir una línea da la nota que
   * la armadura dice que va ahí. Para las alteradas están las teclas de más y
   * menos, que suman y restan un semitono sin cambiarla de sitio.
   */
  const cogerNota = useCallback(
    (event: ReactPointerEvent<SVGGElement>, note: LeadNote) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      onSelect(note.id);
      onGestureStart();

      // **La nota se mueve con el puntero, no salta a él.** Se guarda la
      // distancia entre donde se cogió y donde está, y se conserva durante todo
      // el gesto. Sin esto, cogerla por el final de la plica la mandaba de golpe
      // tres líneas más abajo antes de empezar a moverla.
      const agarre = sitioEn(event.clientX, event.clientY);
      const escrita = enElPapel(note);
      const dStep = escrita.step - agarre.step;
      const dStart = note.start - agarre.start;

      empezarArrastre({
        mover: (x, y) => {
          arrastradaRef.current = true;
          const sitio = sitioEn(x, y);
          onMove(note.id, sitio.start + dStart, alturaDelEscalon(sitio.step + dStep));
        },
        soltar: onGestureEnd,
      });
    },
    [
      alturaDelEscalon,
      empezarArrastre,
      enElPapel,
      onGestureEnd,
      onGestureStart,
      onMove,
      onSelect,
      sitioEn,
    ],
  );

  return (
    // **La partitura es una hoja**, no un dibujo flotando en la pantalla.
    //
    // Estaba sobre el mismo negro que todo lo demás, y una partitura sin papel
    // debajo no se lee como una partitura: se lee como cinco rayas sueltas. Con
    // la superficie de siempre —fondo un punto más claro, filo de luz arriba y
    // sombra debajo— pasa a ser algo apoyado sobre la mesa, que es lo que el
    // proyecto ya hace con todo lo que se mira.
    /*
      Dos cajas y no una, y la de fuera **no puede ser el papel**.

      La de fuera es la que se mide para repartir los pulsos, así que tiene que
      ocupar todo el ancho disponible. La de dentro es la hoja, y esa mide lo que
      la música: a todo lo ancho quedaba media hoja en blanco a la derecha del
      último acorde, que se lee como que falta algo.

      Juntarlas en una sola con `w-fit` se muerde la cola: el observador mediría
      el contenido en vez del hueco, el reparto saldría más estrecho, el contenido
      encogería, y así hasta el pulso mínimo. Se vio: la partitura se quedó a la
      mitad de ancho.
    */
    // El desplazamiento de lado se queda solo para lo que no se puede partir: un
    // compás de seis a su pulso mínimo no cabe en un teléfono de 320, y un
    // compás no se parte en dos renglones.
    <div ref={cajaRef} className="mt-1">
      <div className="superficie w-fit max-w-full overflow-x-auto px-2 py-1">
        <svg
          ref={svgRef}
          width={ancho * escala}
          height={sistemas * altoSistema * escala}
          viewBox={`0 ${-respiro} ${ancho} ${sistemas * altoSistema}`}
          // Un grupo y no una imagen: los hijos de una imagen son decoración por
          // definición, y aquí dentro están los acordes y las notas, que se
          // eligen. Con `img` el lector no los anunciaba y axe lo marca como
          // interactivos anidados (`docs/ESTILO.md`, lo mismo que la rueda).
          role="group"
          aria-label={`${tab === null ? 'Partitura' : 'Partitura y tablatura'} de ${partName}: ${notes.length} ${notes.length === 1 ? 'nota' : 'notas'}${capoDeLaTab > 0 ? `, capo ${capoDeLaTab}` : ''}`}
          className="text-text block"
          onClick={(event) => {
            if (arrastradaRef.current) {
              arrastradaRef.current = false;
              return;
            }
            const sitio = sitioEn(event.clientX, event.clientY);
            if (sitio.enLaPauta) {
              onAdd(alturaDelEscalon(sitio.step), sitio.start, sitio.exacto);
            }
          }}
        >
          {/*
            Un sistema por línea, y **cada uno empieza con su clave y su
            armadura**, que es como se lee una partitura de varias líneas: quien
            salta al segundo renglón no tiene que volver al primero para saber en
            qué tonalidad está. La indicación de compás va solo en el primero,
            como en cualquier partitura impresa.
          */}
          {Array.from({ length: sistemas }, (_, s) => {
            const fin = finDe(s);
            const ultimo = s === sistemas - 1;
            const compasesAqui = Math.min(porSistema, compases - s * porSistema);
            return (
              <g key={s} transform={bajada(s)} data-sistema={s}>
                {/* Las cinco líneas, hasta la barra que cierra el sistema. */}
                {[0, 1, 2, 3, 4].map((linea) => (
                  <line
                    key={linea}
                    x1={4}
                    x2={fin}
                    y1={BASE - linea * 2 * PASO}
                    y2={BASE - linea * 2 * PASO}
                    stroke="currentColor"
                    // Las cinco líneas son la referencia contra la que se lee todo lo
                    // demás: apagadas al 45 % se veían como una sugerencia de
                    // pentagrama. Se probó a ponerle fondo claro al dibujo, como hace
                    // Soundslice con su papel, y en una aplicación oscura con identidad
                    // propia el rectángulo blanco canta más de lo que ayuda: lo que le
                    // faltaba a la partitura era contraste, no papel.
                    strokeOpacity={0.7}
                    strokeWidth={1}
                  />
                ))}

                {/*
                  La clave de sol.

                  El dibujo vive en `clef.ts`, y allí está el porqué: se genera a partir
                  de la línea que recorre la pluma en vez de escribirse curva a curva,
                  que es como salió la primera —una espiral con un palo, sin los dos
                  cruces que hacen la clave—.

                  Aquí solo se coloca, y colocarla es **una traslación y nada más**: las
                  coordenadas de la clave tienen el centro de la espiral en el origen, y
                  ese centro va sobre la línea del Sol, que es lo único que la clave
                  significa. Antes había que restarle a la línea el 101 de la caja de
                  dibujo multiplicado por la escala, y ese 101 no lo sabía nadie.
                */}
                <g
                  aria-hidden
                  transform={`translate(${MARGEN_CLAVE} ${BASE - 2 * PASO}) scale(${ESCALA_CLAVE})`}
                  fill="currentColor"
                  fillOpacity={0.85}
                >
                  <path d={CLAVE_DE_SOL} />
                  <circle cx={BOLITA.x} cy={BOLITA.y} r={BOLITA.r} />
                </g>
                {/* El ocho de la clave octavada, colgando de la cola: es lo
                    que dice que esto suena una octava más grave de lo escrito. */}
                <text
                  aria-hidden
                  data-octavada
                  x={MARGEN_CLAVE + OCHO.x}
                  y={BASE + OCHO.y}
                  fontSize={12}
                  fontWeight={700}
                  textAnchor="middle"
                  fill="currentColor"
                  fillOpacity={0.85}
                >
                  8
                </text>

                {/* La armadura, en el orden en que se escribe. */}
                {armadura.letters.map((letra, indice) => (
                  <text
                    key={letra}
                    x={CLAVE_HASTA + indice * PASO_ARMADURA}
                    y={
                      // Toda letra de una armadura tiene altura: las dos tablas llevan
                      // las siete. El seis es para que TypeScript se quede tranquilo.
                      yDeStep(
                        /* v8 ignore next -- las dos tablas llevan las siete letras */
                        (armadura.accidental === 'sharp' ? ALTURA_SOSTENIDOS : ALTURA_BEMOLES)[
                          letra
                        ] ?? 6,
                      ) + 4
                    }
                    fontSize={14}
                    fill="currentColor"
                    fillOpacity={0.75}
                    aria-hidden
                  >
                    {armadura.accidental === 'sharp' ? '♯' : '♭'}
                  </text>
                ))}

                {/*
                  La indicación de compás, solo en el primer sistema.

                  Faltaba, y sin ella el pentagrama no dice en cuánto se cuenta: los
                  pulsos por compás se eligen arriba en la barra y la partitura era el
                  único sitio donde ese número no aparecía.

                  El de abajo es siempre un cuatro porque el modelo cuenta en negras: un
                  pulso es una negra en `melody.ts`, y mientras eso sea así escribir otra
                  cosa sería mentir. Cada cifra llena su mitad del pentagrama
                  (`CIFRAS_DEL_COMPAS`).
                */}
                {s === 0 && (
                  <g
                    aria-hidden
                    fill="currentColor"
                    fillOpacity={0.9}
                    fontSize={CIFRAS_DEL_COMPAS.cuerpo}
                    fontWeight={700}
                    textAnchor="middle"
                  >
                    <text x={margen - ANCHO_COMPAS / 2 - 6} y={CIFRAS_DEL_COMPAS.baseArriba}>
                      {beatsPerBar}
                    </text>
                    <text x={margen - ANCHO_COMPAS / 2 - 6} y={CIFRAS_DEL_COMPAS.baseAbajo}>
                      4
                    </text>
                  </g>
                )}

                {/*
                  Las barras de compás.

                  Estaban al 0,5 de opacidad, más apagadas que las propias líneas del
                  pentagrama, que van al 0,7. Una divisoria más tenue que aquello que
                  divide no se lee como divisoria: se lee como una raya que sobra.

                  Y solo van **entre** compases. Había una pegada al principio, antes de
                  la primera nota, que ninguna partitura impresa lleva: un sistema empieza
                  con la clave y ya está. Con la indicación de compás delante, aquella
                  raya dejaba la música dentro de una caja.

                  Un sistema que no es el último acaba en una divisoria sencilla: la
                  música sigue en el renglón de abajo.
                */}
                {Array.from({ length: ultimo ? compasesAqui - 1 : compasesAqui }, (_, i) => (
                  <line
                    key={i}
                    x1={margen + (i + 1) * beatsPerBar * porPulso}
                    x2={margen + (i + 1) * beatsPerBar * porPulso}
                    y1={BASE - 8 * PASO}
                    y2={BASE}
                    stroke="currentColor"
                    strokeOpacity={0.7}
                  />
                ))}

                {/*
                  La barra final: fina y luego gruesa, que es como acaba una partitura.

                  Antes el final era una divisoria más, así que la última parte parecía
                  cortada en vez de terminada.
                */}
                {ultimo && (
                  <g aria-hidden stroke="currentColor" strokeOpacity={0.85}>
                    <line x1={fin - 5} x2={fin - 5} y1={BASE - 8 * PASO} y2={BASE} />
                    <line
                      x1={fin - 1.5}
                      x2={fin - 1.5}
                      y1={BASE - 8 * PASO}
                      y2={BASE}
                      strokeWidth={3}
                    />
                  </g>
                )}

                {tab !== null && (
                  <BandaDeTab
                    y={fondo}
                    desde={4}
                    hasta={fin}
                    barras={Array.from(
                      { length: ultimo ? compasesAqui - 1 : compasesAqui },
                      (_, i) => margen + (i + 1) * beatsPerBar * porPulso,
                    )}
                    ultimo={ultimo}
                    capo={s === 0 && capoDeLaTab > 0 ? capoDeLaTab : null}
                    notas={enLaTab.filter((nota) => nota.s === s)}
                    fuera={fueraDeLaTab.filter((nota) => nota.s === s)}
                    elegida={selectedNoteId}
                    onElegir={onSelect}
                    acordes={acordesEnLaTab.filter((acorde) => acorde.s === s)}
                    acordeElegido={selectedBlockId}
                    onElegirAcorde={onSelectBlock}
                    conPropuesta={conPropuesta}
                  />
                )}
              </g>
            );
          })}

          {/*
          Los cifrados, que aquí **son** los acordes y no su etiqueta.

          En esta vista no hay tira de bloques, así que el cifrado es lo único que
          queda del acorde: se pulsa para elegirlo, las flechas lo mueven y lo
          estiran y se quita con `Supr`, igual que un bloque. Debajo lleva una
          línea que dice hasta dónde llega, que es lo que un cifrado suelto no
          dice y un bloque decía con su ancho.
        */}
          <g transform={`translate(0 ${-respiro})`}>
            {
              blocks.reduce<{ x: number; nodos: React.ReactElement[]; i: number }>(
                (acumulado, block) => {
                  const indice = acumulado.i;
                  const chord = blockChord(tonic, mode, block);
                  const inicio = lugar(acumulado.x);
                  const final = lugar(acumulado.x + block.beats, true);
                  const x = inicio.x;
                  const elegido = selectedBlockId === block.id;
                  const dudoso = isDoubtful(block);
                  /*
                    La línea de lo que dura, **un tramo por sistema que pisa**.
                    Un acorde que cruza el final de un renglón sigue en el de
                    abajo, como una ligadura que salta de línea: tirada entera en
                    el primero se saldría de la hoja por la derecha.
                  */
                  const tramos = Array.from({ length: final.s - inicio.s + 1 }, (_, i) => {
                    const s = inicio.s + i;
                    return {
                      s,
                      desde: s === inicio.s ? inicio.x : margen,
                      hasta: s === final.s ? final.x - 4 : finDe(s),
                    };
                  });
                  /* v8 ignore next -- siempre hay al menos un tramo: el del sistema donde empieza */
                  const primero = tramos[0] ?? { s: 0, desde: x, hasta: x };

                  acumulado.nodos.push(
                    <g
                      key={block.id}
                      role="button"
                      tabIndex={0}
                      // El compás es zona de destino: al arrastrar un acorde por
                      // encima, el hueco que se abre es el de aquí.
                      data-parte={partId}
                      data-indice={acumulado.x === 0 ? 0 : indice}
                      data-bloque={block.id}
                      aria-label={`${chord.symbol}, grado ${block.degree}, ${enPulsos(block.beats)}${
                        dudoso ? ', dudoso' : ''
                      }${conPropuesta.has(block.id) ? CON_PROPUESTA : ''}`}
                      aria-pressed={elegido}
                      // `pan-y` y no `none`: el cifrado se mueve de lado —por
                      // compases— y eso lo deja hacer; un barrido de arriba abajo
                      // que nazca en él sigue siendo desplazar la columna, que es
                      // lo que un dedo quiere decir casi siempre sobre una hoja.
                      // Si el navegador se lo queda, llega `pointercancel` y el
                      // gesto se suelta.
                      style={{ touchAction: 'pan-y' }}
                      className={`focus-visible:outline-brass-bright cursor-grab select-none focus-visible:outline-2 ${
                        elegido
                          ? 'text-brass-bright'
                          : conPropuesta.has(block.id)
                            ? 'text-tube-bright'
                            : ''
                      }`}
                      onPointerDown={(event) => moverAcorde(event, block.id)}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectBlock(block.id);
                      }}
                      onKeyDown={(event) => {
                        if (activa(event)) {
                          onSelectBlock(block.id);
                        } else {
                          onBlockKeyDown(event, block.id);
                        }
                      }}
                    >
                      {/* Lo que se está corrigiendo, recuadrado: la tarjeta de
                          «No lo oí claro» dice «Apunté Em», y con cuatro `Em` en
                          la canción eso no decía de cuál. El recuadro va
                          punteado, que es la marca de la duda en las dos vistas. */}
                      {corrigiendoBlockId === block.id && (
                        <rect
                          aria-hidden
                          data-corrigiendo
                          x={x - 4}
                          y={1}
                          transform={bajada(inicio.s)}
                          width={Math.max(28, primero.hasta - primero.desde + 6)}
                          height={26}
                          rx={4}
                          className="fill-brass/15 stroke-brass-bright"
                          strokeDasharray="4 3"
                        />
                      )}
                      {/* El cifrado, con peso y en la letra de los títulos: en
                          esta vista **es** el acorde, no su etiqueta, y se lee a
                          un metro (`CIFRADO_PX`). */}
                      <text
                        x={x}
                        y={19}
                        transform={bajada(inicio.s)}
                        fontSize={CIFRADO_PX / escala}
                        fontWeight={650}
                        className="font-display"
                        fill="currentColor"
                        fillOpacity={elegido ? 1 : 0.95}
                      >
                        {chord.symbol}
                        {/* La duda, como en la tira de bloques: un interrogante
                            al lado del cifrado. El aviso de lo traído promete
                            que los dudosos salen marcados con «?», y en esta
                            vista, que es la de entrada, no salía ninguno. */}
                        {dudoso && (
                          <tspan dx={2} className="fill-text-muted">
                            ?
                          </tspan>
                        )}
                      </text>
                      {tramos.map((tramo) => (
                        <line
                          key={tramo.s}
                          x1={tramo.desde}
                          x2={tramo.hasta}
                          y1={24}
                          y2={24}
                          transform={bajada(tramo.s)}
                          stroke="currentColor"
                          strokeOpacity={elegido ? 0.9 : 0.3}
                          strokeWidth={elegido ? 2 : 1}
                          // Punteada si está en duda, como el filo del bloque.
                          strokeDasharray={dudoso ? '3 3' : undefined}
                        />
                      ))}
                      {/* La zona de agarre del cifrado: `ALTO_DEL_AGARRE`, los
                        44 px de la casa. Es lo que se pulsa para elegir un acorde
                        y lo que se arrastra para moverlo, y medía 29 en pantalla.

                        Crece hacia abajo y no hacia arriba porque arriba no hay
                        nada: la banda de cifrados es el borde del cuadro. Hacia
                        abajo está el aire de las notas agudas, y lo que se cede
                        está contado en `ALTO_DEL_AGARRE`. A los lados sigue
                        acorralado por el cifrado siguiente. */}
                      <rect
                        x={x - 2}
                        y={4}
                        transform={bajada(inicio.s)}
                        width={Math.max(24, primero.hasta - primero.desde - 10)}
                        height={ALTO_DEL_AGARRE}
                        fill="transparent"
                      />
                      {/* La punta de la línea: de aquí se tira para estirar. Va
                          donde acaba, que puede ser otro sistema. */}
                      <rect
                        x={final.x - 16}
                        y={4}
                        transform={bajada(final.s)}
                        width={16}
                        height={ALTO_DEL_AGARRE}
                        fill="transparent"
                        className="cursor-ew-resize"
                        onPointerDown={(event) => estirarAcorde(event, block.id, block.beats)}
                      />
                    </g>,
                  );
                  return {
                    x: acumulado.x + block.beats,
                    nodos: acumulado.nodos,
                    i: acumulado.i + 1,
                  };
                },
                { x: 0, nodos: [], i: 0 },
              ).nodos
            }
          </g>

          {/* La marca de dónde caería el acorde que se arrastra. Va donde empieza
            el compás ante el que se soltaría, que es donde va a aparecer. */}
          {dropAt !== null &&
            (() => {
              const caeria = lugar(blocks.slice(0, dropAt).reduce((suma, b) => suma + b.beats, 0));
              return (
                <line
                  aria-hidden
                  x1={caeria.x - 3}
                  x2={caeria.x - 3}
                  transform={bajada(caeria.s)}
                  y1={2}
                  y2={BASE + 4}
                  className="stroke-brass-bright"
                  strokeWidth={2}
                />
              );
            })()}

          {/* **Un pentagrama vacío no dice qué espera.** Con la canción escrita
              solo con acordes —que es el caso normal al empezar— aquí salen los
              cifrados arriba y cinco líneas en blanco debajo, y la vista por
              defecto es esta a propósito: la partitura no es un extra. Quien lee
              partituras entiende una hoja guía sin melodía; quien no, ve una
              pantalla rota. Se dice en el hueco y no en un cartel aparte, porque
              el sitio donde se escribe es justo este.

              `pointer-events-none` porque pulsar el pentagrama **es** como se
              escribe una nota: un rótulo que se comiera el clic convertiría la
              ayuda en un estorbo. */}
          {/* **En dos líneas, a doce y centrada bajo la música.** En una sola
              medía unos doscientos ochenta píxeles, y en un teléfono con un
              compás o dos la hoja mide menos: la frase se cortaba contra el
              borde. Un SVG no parte el texto solo, así que se parte a mano.
              Iba a once píxeles y arrancando pegada a la clave, donde se leía
              como un pie de la clave y no como algo del hueco donde se escribe;
              centrada debajo del primer sistema dice «aquí», y si la hoja es
              más estrecha que la frase se aparta de los dos bordes. */}
          {notes.length === 0 && (
            <text
              x={xPista}
              y={BASE + BAJO_LA_PAUTA}
              textAnchor="middle"
              fontSize={CUERPO_PISTA}
              className="fill-text-muted pointer-events-none"
            >
              {/* El espacio entre las dos, suelto: un lector junta el texto de
                  los `tspan` sin separarlos, y oía «pentagramay aquí». Partir el
                  renglón es cosa del dibujo, no de la frase. */}
              <tspan>Pulsa en el pentagrama</tspan>{' '}
              <tspan x={xPista} dy={CUERPO_PISTA + 3}>
                y aquí se escribe el punteo.
              </tspan>
            </text>
          )}

          {notes.map((note) => {
            const escrita = enElPapel(note);
            // El nombre, el de lo que suena: el papel va una octava arriba, pero
            // quien oye la etiqueta quiere saber qué nota es.
            const suena = writeNote(note, tonic, mode);
            const enElMastil = dondeEnLaTab.get(note.id);
            const donde =
              tab === null
                ? ''
                : enElMastil === undefined
                  ? ', no cabe en la guitarra'
                  : `, cuerda ${enElMastil.cuerda}, traste ${enElMastil.traste}`;
            // Cada nota en el sistema donde empieza; una que cruza el final del
            // renglón se dibuja ahí y lo cruza, igual que cruza una barra.
            const sitio = lugar(note.start);
            const x = sitio.x + 6;
            const y = yDeStep(escrita.step);
            // Una figura por trozo: la primera es la nota que se coge, y las
            // demás, lo que sigue al otro lado de cada barra (adr/0286).
            const trozos = trozosLigados(note.start, note.length, beatsPerBar);
            const primero = trozos[0]!;
            const { plica } = figuraDe(primero.length);
            const arriba = escrita.step < 6;

            /*
              Qué alteración se escribe delante de la nota, que **no es la que
              trae el nombre**.

              La armadura ya altera todas las notas de esas letras, así que un Si
              bemol en Mi bemol mayor no lleva bemol propio: lo lleva la armadura,
              y repetirlo delante de cada nota llena el pentagrama de bemoles que
              un músico no espera. Estaba escribiéndolos todos.

              Y al revés: una letra que la armadura altera, tocada al natural,
              necesita un becuadro o se lee alterada. No se dibujaba ninguno.
            */
            const laArmaduraLaAltera = armadura.letters.includes(escrita.letter);
            const alteracionDeArmadura = armadura.accidental === 'sharp' ? '#' : 'b';
            const alteracion = laArmaduraLaAltera
              ? escrita.accidental === alteracionDeArmadura
                ? ''
                : escrita.accidental === ''
                  ? '♮'
                  : // Una letra que la armadura altera no se escribe nunca con la
                    // alteración contraria: en Sol mayor un «Fa bemol» sale
                    // escrito Mi, y en Fa un «Si sostenido» sale Do. Lo decide
                    // `writeNote`, y esto es el por si acaso.
                    /* v8 ignore next 3 -- `writeNote` no devuelve la alteracion contraria a la armadura */
                    escrita.accidental === '#'
                    ? '♯'
                    : '♭'
              : escrita.accidental === '#'
                ? '♯'
                : escrita.accidental === 'b'
                  ? '♭'
                  : '';
            const seleccionada = selectedNoteId === note.id;
            const dudosa = isDoubtfulNote(note);
            const claseDeLaCabeza = seleccionada
              ? 'text-brass-bright'
              : conPropuesta.has(note.id)
                ? 'text-tube-bright'
                : '';
            // El arco va del lado contrario a la plica, pegado a las cabezas.
            const yDelArco = arriba ? y + LIGADURA.aire : y - LIGADURA.aire;
            const comba = arriba ? LIGADURA.comba : -LIGADURA.comba;
            const arco = (desde: number, hasta: number) =>
              `M ${desde} ${yDelArco} Q ${(desde + hasta) / 2} ${yDelArco + comba} ${hasta} ${yDelArco}`;

            return (
              <Fragment key={note.id}>
                <g
                  transform={bajada(sitio.s)}
                  role="button"
                  tabIndex={0}
                  data-nota={note.id}
                  aria-label={`${conOctava(`${suena.letter}${suena.accidental}`, suena.octave, numeracion)}, ${duracionDicha(note.length)}, en el pulso ${cifraCorta(note.start)}${donde}${dudosa ? ', dudosa' : ''}${conPropuesta.has(note.id) ? CON_PROPUESTA : ''}`}
                  className="focus-visible:outline-brass-bright cursor-grab rounded-sm focus-visible:outline-2"
                  // Aquí sí `none`: una nota se mueve en las dos direcciones
                  // —de pulso y de altura— y no hay eje que cederle al
                  // navegador. Es una cabeza con su plica en una hoja que por
                  // lo demás se desplaza, no una tira tapada de notas.
                  style={{ touchAction: 'none' }}
                  onPointerDown={(event) => cogerNota(event, note)}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(note.id);
                  }}
                  onKeyDown={(event) => {
                    if (activa(event)) {
                      onSelect(note.id);
                    }
                  }}
                >
                  {alteracion !== '' && (
                    <text
                      x={x - CABEZA_MEDIO_ANCHO - 9}
                      y={y + 5}
                      fontSize={14}
                      fill="currentColor"
                    >
                      {alteracion}
                    </text>
                  )}

                  {seleccionada && (
                    <circle
                      cx={x}
                      cy={y}
                      r={9}
                      className="fill-brass-dim"
                      fillOpacity={0.35}
                      aria-hidden
                    />
                  )}
                  <Grabada
                    x={x}
                    step={escrita.step}
                    length={primero.length}
                    clase={claseDeLaCabeza}
                    barra={barras.get(note.id)}
                  />

                  {/* Una nota que llegó sucia se marca con un interrogante pequeño
                  encima, igual que un acorde dudoso lo lleva al lado. No con
                  color: los colores de esta pantalla ya dicen otra cosa. */}
                  {dudosa && (
                    <text
                      x={x - 3}
                      y={arriba ? y + 16 : y - 12}
                      fontSize={11}
                      fill="currentColor"
                      fillOpacity={0.6}
                      aria-hidden
                    >
                      ?
                    </text>
                  )}

                  {/*
                La zona de agarre, en dos piezas: una sobre la cabeza y otra a lo
                largo de la plica.

                Invisible y mucho mayor que lo que se ve, porque una cabeza de
                cinco píxeles no se coge con el dedo. Y la plica cuenta: es la
                mitad de la altura de la nota, y quien va a cogerla apunta a la
                figura entera, no a la elipse de abajo.
              */}
                  <rect
                    x={x - CABEZA_MEDIO_ANCHO - 3}
                    y={y - CABEZA_RY - 3}
                    width={Math.max(CABEZA_MEDIO_ANCHO * 2 + 6, note.length * porPulso)}
                    height={CABEZA_RY * 2 + 6}
                    fill="transparent"
                  />
                  {plica && (
                    <rect
                      x={arriba ? x : x - CABEZA_MEDIO_ANCHO - 3}
                      y={arriba ? y - PLICA_LARGO : y}
                      width={CABEZA_MEDIO_ANCHO + 3}
                      height={PLICA_LARGO}
                      fill="transparent"
                    />
                  )}
                </g>
                {/* Lo que sigue al otro lado de cada barra: otra cabeza de la misma
                  altura y el arco que las une. **Es dibujo y no otra nota**: no
                  se nombra ni se coge, y lo que se pulse encima cae en lo de
                  debajo, como antes de dibujarlo. Si el trozo cae en otro
                  renglón, el arco se parte: sale hasta el final del suyo y
                  entra por el principio del siguiente. */}
                {trozos.slice(1).map((trozo, i) => {
                  // `trozos[i]` es el anterior a este, que es el `i + 1`.
                  const antes = lugar(trozos[i]!.start);
                  const aqui = lugar(trozo.start);
                  const xAntes = antes.x + 6 + CABEZA_MEDIO_ANCHO + 1.5;
                  const xAqui = aqui.x + 6;
                  const llega = xAqui - CABEZA_MEDIO_ANCHO - 1.5;
                  return (
                    <Fragment key={trozo.start}>
                      {antes.s !== aqui.s && (
                        <g transform={bajada(antes.s)} aria-hidden className="pointer-events-none">
                          <path
                            d={arco(xAntes, finDe(antes.s) - 2)}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.2}
                          />
                        </g>
                      )}
                      <g
                        transform={bajada(aqui.s)}
                        aria-hidden
                        data-ligada={note.id}
                        className="pointer-events-none"
                      >
                        <path
                          d={arco(antes.s === aqui.s ? xAntes : margen - 4, llega)}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.2}
                        />
                        <Grabada
                          x={xAqui}
                          step={escrita.step}
                          length={trozo.length}
                          clase={claseDeLaCabeza}
                        />
                      </g>
                    </Fragment>
                  );
                })}
              </Fragment>
            );
          })}

          {/* Cada tresillo: la barra que une sus corcheas, si hay más de una, y
              su «3» (adr/0291). Es dibujo: cada nota ya dice «corchea de
              tresillo» en su etiqueta. */}
          {tresillos.map(({ pulso, notas, barra }) => {
            const primera = lugar(notas[0]!.start);
            const ultima = lugar(notas.at(-1)!.start);
            const arriba = barra?.arriba ?? enElPapel(notas[0]!).step < 6;
            const borde =
              barra?.y ??
              yDeStep(enElPapel(notas[0]!).step) + (arriba ? -PLICA_LARGO : PLICA_LARGO);
            const x1 = xDeLaPlica(primera.x + 6, arriba);
            const x2 = xDeLaPlica(ultima.x + 6, arriba);
            return (
              <g
                key={pulso}
                data-tresillo={pulso}
                aria-hidden
                transform={bajada(primera.s)}
                className="pointer-events-none"
              >
                {barra !== undefined && (
                  <line
                    x1={x1}
                    x2={x2}
                    y1={borde}
                    y2={borde}
                    stroke="currentColor"
                    strokeWidth={3.2}
                  />
                )}
                <text
                  x={(x1 + x2) / 2}
                  y={arriba ? borde - 5 : borde + 13}
                  textAnchor="middle"
                  fontSize={11}
                  fontStyle="italic"
                  className="fill-current"
                >
                  3
                </text>
              </g>
            );
          })}

          {reloj !== undefined && (
            <RayaQueSuena
              reloj={reloj}
              partId={partId}
              colocar={(pulso) => {
                const sitio = lugar(pulso);
                const arriba = sitio.s * altoSistema;
                return {
                  x: sitio.x + 6,
                  y1: arriba + BASE - 8 * PASO - 6,
                  y2: arriba + (tab === null ? BASE : yDeCuerda(fondo, 6)) + 6,
                };
              }}
            />
          )}
        </svg>
      </div>
      {/* Lo que la tab no puede escribir, dicho con palabras: la flecha del
          dibujo dice hacia dónde se sale y esto dice qué hacer. */}
      {fueraDeLaTab.length > 0 && (
        <p data-fuera-de-la-tab className="text-text-muted mt-1">
          {loQueNoCabe(fueraDeLaTab, capoDeLaTab)}
        </p>
      )}
      {sinForma.length > 0 && (
        <p data-sin-forma className="text-text-muted mt-1">
          {loQueNoTieneForma(sinForma, capoDeLaTab)}
        </p>
      )}
    </div>
  );
});
