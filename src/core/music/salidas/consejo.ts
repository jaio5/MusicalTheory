/**
 * El título y el consejo de una idea, **escritos por el dominio** y en llano.
 *
 * Hasta aquí una salida se contaba con su nombre de oficio —«Su dominante delante, en
 * el 2»— y el porqué del juez —«G C en el 8: cadencia perfecta»—: verdad, pero no se
 * entiende sin saber armonía, y hablaba de la salida, no de **tu** canción. Lo que
 * escribe el modelo no llega a la pantalla (adr/0127), así que lo llano también lo
 * escribe la aplicación (adr/0151):
 *
 * - **un título** corto que dice qué cambia y dónde, sin jerga y distinto de las otras
 *   ideas de la respuesta (`titulosEnLlano`), en grados que la pantalla lee en acordes;
 * - **un consejo** de tres frases (`consejoDe`): lo que tiene tu parte, qué probar y
 *   qué cambia en cómo suena, y la unidad que lo explica.
 *
 * **El diagnóstico sale de un catálogo cerrado de hechos** que ya calcula `idiomaDe`,
 * y solo se dice el que la salida contesta: el cierre contesta a «no llega a casa»,
 * el préstamo a «todo dentro de la escala». Elegir la salida ya elige el consejo, así
 * que el modelo no añade ni un token.
 *
 * Las frases se escriben **en grados**, que es lo que sabe leer `loQueNoEsVerdad`, y
 * un test de propiedad recorre los cinco corpus exigiendo que el consejo entero sea
 * verdad: dos verdades juntas pueden dar una mentira (adr/0127, punto 5). La
 * pantalla los lee con los acordes de tu tonalidad (`conAcordes`).
 */
import type { KeyMode } from '../keys';
import { unidadesQueLaExplican, type UnidadQueLoExplica } from '../la-unidad-que-lo-explica';
import type { PitchClass } from '../notes';
import { degreesFor, resolveProgression, type DegreeSymbol } from '../progressions';
import { DEFAULT_ROLE, type SectionRole } from '../song';
import { compasDelAcorde } from './borrador';
import type { ContextoDeSalidas } from './contexto';
import { idiomaDe, type Idioma } from './idioma';
import { INSPIRACIONES, loQueSeMira } from './inspiracion';
import type { Color, PathKind, PathStep, SalidaPosible } from './tipos';

/** El consejo de una idea: tres frases del dominio y la unidad que lo explica. */
export interface Consejo {
  /** Lo que tiene tu parte y esta idea contesta: «Tu estrofa se queda sin llegar a casa». Nulo si no hay hecho que contar. */
  readonly diagnostico: string | null;
  /** Lo que propone, concreto: «Prueba V por vi en el 3». */
  readonly prueba: string;
  /** Qué cambia en cómo suena, sin teoría: «Así termina en casa y se oye que acaba». */
  readonly porque: string;
  /** La unidad del temario que lo explica, si la hay (adr/0136). */
  readonly unidad: UnidadQueLoExplica | null;
}

const DIATONICOS: Readonly<Record<KeyMode, ReadonlySet<string>>> = {
  major: new Set(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']),
  minor: new Set(['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII']),
};

/** Cómo se dice tu parte: «tu estrofa», «tu idea». */
const TU_PARTE: Readonly<Record<SectionRole, string>> = {
  idea: 'idea',
  intro: 'intro',
  estrofa: 'estrofa',
  pre: 'pre-estribillo',
  estribillo: 'estribillo',
  puente: 'puente',
  solo: 'solo',
  final: 'final',
};

/** Lo que cada color cambia en cómo suena, dicho sin teoría. Verdad porque el color lo es. */
const LO_QUE_CAMBIA: Readonly<Record<Color, string>> = {
  cierra: 'Así termina en casa y se oye que acaba.',
  abierto: 'Así se queda en el aire y pide seguir.',
  oscurece: 'Entra un acorde más oscuro que no estaba, y la cambia de color.',
  aclara: 'Entra un acorde más claro que no estaba, y la ilumina.',
  tension: 'Entra un acorde que tensa y pide llegar a lo siguiente.',
  prestado: 'Trae un acorde de la otra cara de la tonalidad.',
  'mas-lento': 'Los acordes duran más y la canción respira.',
  'mas-rapido': 'Los acordes cambian antes y la canción se mueve más.',
  'mas-corto': 'Se queda más corta y va al grano.',
  cuadra: 'Cada compás queda con los mismos pulsos.',
};

/** Qué color se cuenta primero según lo que hace la salida: un final, por cómo acaba. */
const PRIMERO: Readonly<Record<SalidaPosible['path'], readonly Color[]>> = {
  seguir: ['cierra', 'abierto', 'tension', 'aclara', 'oscurece'],
  contraste: ['aclara', 'oscurece', 'tension', 'abierto', 'cierra'],
  'otro-final': ['cierra', 'abierto', 'tension', 'oscurece', 'aclara'],
  estirar: ['cuadra', 'mas-lento', 'mas-rapido', 'mas-corto'],
  rearmonizar: ['oscurece', 'aclara', 'tension', 'prestado', 'mas-lento', 'mas-rapido'],
};

/** Cómo empieza el título según lo que hace la salida y hacia dónde tira. */
function cabezaDelTitulo(salida: Pick<SalidaPosible, 'path' | 'colores'>): string {
  const tiene = (color: Color) => salida.colores.includes(color);
  switch (salida.path) {
    case 'seguir':
      return tiene('cierra') ? 'Sigue y cierra en casa' : 'Sigue y se queda abierta';
    case 'contraste':
      return tiene('cierra') ? 'Una parte distinta que vuelve' : 'Una parte distinta';
    case 'otro-final':
      return tiene('cierra') ? 'Otro final que cierra' : 'Otro final, más abierto';
    case 'estirar':
      return tiene('cuadra')
        ? 'Los mismos acordes, cuadrados'
        : tiene('mas-lento')
          ? 'Los mismos acordes, más despacio'
          : tiene('mas-rapido')
            ? 'Los mismos acordes, más deprisa'
            : 'Los mismos acordes, otro reparto';
    case 'rearmonizar':
      return tiene('oscurece')
        ? 'Más oscura'
        : tiene('aclara')
          ? 'Más luminosa'
          : tiene('tension')
            ? 'Con más tensión'
            : 'Otros acordes';
  }
}

/** Un acorde que pone la idea y el compás de la canción donde suena. */
interface Cambio {
  readonly grado: string;
  readonly compas: number;
}

/**
 * Lo que pone la idea, acorde a acorde y con su compás: **lo nuevo** al continuar
 * —todas las partes que no son tuyas— y **lo que cambia** al retocar. Los compases
 * se cuentan en la canción entera y por sus pulsos: con un acorde partido en dos, el
 * compás de cada uno no es su número de orden.
 */
function cambiosDe(
  id: Idioma,
  kind: PathKind,
  original: readonly PathStep[],
  salida: SalidaPosible,
): Cambio[] {
  const cancion = salida.secciones.flatMap((seccion) => seccion.steps);
  const pone = (i: number) => {
    if (kind === 'continuar') {
      return i >= original.length;
    }
    const antes = original[i];
    return antes?.degree !== cancion[i]!.degree || antes.beats !== cancion[i]!.beats;
  };
  return cancion.flatMap((paso, i) =>
    pone(i) ? [{ grado: paso.degree, compas: compasDelAcorde(id, cancion, i) }] : [],
  );
}

const enSuCompas = (cambio: Cambio) => `${cambio.grado} en el compás ${cambio.compas}`;

/**
 * El título corto de una idea: lo que hace, hacia dónde tira y lo primero que pone.
 * Al continuar, el primer acorde que no estaba en lo tuyo —la casa no cuenta, que ya
 * la dice «cierra en casa»—, o los primeros que suenan; al retocar, el primer cambio
 * con su compás, y si hay más, se dice.
 */
function tituloCorto(
  cabeza: string,
  kind: PathKind,
  original: readonly PathStep[],
  salida: SalidaPosible,
  cambios: readonly Cambio[],
): string {
  if (kind === 'continuar') {
    const tuyos = new Set<string>(original.map((paso) => paso.degree));
    const grados = cambios
      .map((cambio) => cambio.grado)
      .filter((grado, i, todos) => i === 0 || grado !== todos[i - 1]);
    const deFuera = grados.find((grado) => !tuyos.has(grado) && grado !== 'I' && grado !== 'i');
    return deFuera === undefined
      ? `${cabeza}: ${grados.slice(0, 4).join(' ')}`
      : `${cabeza}, pasando por ${deFuera}`;
  }
  // Estirar no cambia de acorde: lo que cambia lo dice su cabeza.
  if (salida.path === 'estirar' || cambios.length === 0) {
    return cabeza;
  }
  return `${cabeza}: ${enSuCompas(cambios[0]!)}${cambios.length > 1 ? ' y algo más' : ''}`;
}

/**
 * El título en llano de una idea sola, de cuatro a ocho palabras: lo que hace,
 * hacia dónde tira y qué cambia —«Más oscura: vi en el compás 2»—, **sin nombres de
 * movimiento**. Va en grados, como el consejo, y la pantalla lo lee con los acordes
 * de tu tonalidad (`conAcordes`): así nunca llega un grado a quien no sabe teoría.
 * Los nombres de oficio siguen en `nombre`, para «Por qué funciona».
 */
export function tituloEnLlano(
  mode: KeyMode,
  kind: PathKind,
  original: readonly PathStep[],
  contexto: ContextoDeSalidas,
  salida: SalidaPosible,
): string {
  return titulosEnLlano(mode, kind, original, contexto, [salida])[0]!;
}

/**
 * Los títulos de las ideas de **una misma respuesta**, todos distintos.
 *
 * Con el título dicho solo por el color, «más triste» daba tres «Otro color, más
 * oscuro» seguidos: verdad las tres veces, y no servían para elegir. Cada idea lleva
 * su título corto y, si se repite, **lo que solo pone ella**: el primer acorde, con
 * su compás, que ninguna de las que se llaman igual pone en ese compás. Si no pone
 * nada que las otras no pongan —es el principio de otra más larga—, su largo.
 */
export function titulosEnLlano(
  mode: KeyMode,
  kind: PathKind,
  original: readonly PathStep[],
  contexto: ContextoDeSalidas,
  salidas: readonly SalidaPosible[],
): string[] {
  const id = idiomaDe(mode, original, { ...contexto, papel: contexto.papel ?? DEFAULT_ROLE });
  const ideas = salidas.map((salida) => {
    const cabeza = cabezaDelTitulo(salida);
    const cambios = cambiosDe(id, kind, original, salida);
    return { salida, cabeza, cambios, corto: tituloCorto(cabeza, kind, original, salida, cambios) };
  });
  return ideas.map((idea, i) => {
    const iguales = ideas.filter((otra, j) => j !== i && otra.corto === idea.corto);
    if (iguales.length === 0) {
      return idea.corto;
    }
    const mismo = (a: Cambio, b: Cambio) => a.grado === b.grado && a.compas === b.compas;
    const suyo = idea.cambios.find((cambio) =>
      iguales.every((otra) => !otra.cambios.some((suya) => mismo(suya, cambio))),
    );
    if (suyo !== undefined) {
      return `${idea.cabeza}: ${enSuCompas(suyo)}`;
    }
    const cancion = idea.salida.secciones.flatMap((seccion) => seccion.steps);
    return `${idea.cabeza}, en ${compasDelAcorde(id, cancion, cancion.length - 1)} compases`;
  });
}

/**
 * El hecho de tu parte que esta salida contesta, o nulo. **Solo hechos que calcula
 * `idiomaDe`**, y solo el que va con lo que hace la salida: decir «no llega a casa» de
 * una idea que tampoco llega sería un diagnóstico sin consejo.
 */
function diagnosticoDe(
  id: Idioma,
  original: readonly PathStep[],
  salida: SalidaPosible,
): string | null {
  const tu = `Tu ${TU_PARTE[id.papel]}`;
  if (id.suLlegada === null && salida.colores.includes('cierra')) {
    return `${tu} se queda sin llegar a casa.`;
  }
  if (id.vaiven !== null && salida.path !== 'estirar') {
    return `${tu} va y viene entre ${id.vaiven[0]!} y ${id.vaiven[1]!}.`;
  }
  const mismos = original.every((paso) => paso.beats === original[0]!.beats);
  if (salida.path === 'estirar' && mismos && original.length >= 3) {
    return 'Todos tus acordes duran lo mismo.';
  }
  const todoDeLaEscala = original.every((paso) => DIATONICOS[id.mode].has(paso.degree));
  const traeDeFuera = salida.secciones
    .flatMap((seccion) => seccion.steps)
    .some((paso) => !DIATONICOS[id.mode].has(paso.degree));
  if (todoDeLaEscala && traeDeFuera) {
    return 'Todos tus acordes son de la escala.';
  }
  if (salida.path === 'otro-final' && id.suLlegada !== null && id.suLlegada.antes !== null) {
    return `Llegabas a casa desde ${id.suLlegada.antes}.`;
  }
  return null;
}

/**
 * Qué probar, concreto: el primer cambio con su compás al retocar —«Prueba IV por
 * ii en el 3»—, lo que sigue al continuar —«Prueba a seguir con IV V I»—, o lo que
 * hace la salida si no hay manera más corta de decirlo, que es verdad porque lo
 * escribió quien la construyó.
 */
function pruebaDe(
  id: Idioma,
  kind: PathKind,
  original: readonly PathStep[],
  salida: SalidaPosible,
): string {
  const cancion = salida.secciones.flatMap((seccion) => seccion.steps);
  if (kind === 'continuar') {
    const nueva = salida.secciones.find((seccion) => !seccion.yours)!;
    const grados = nueva.steps
      .map((paso) => paso.degree)
      .filter((grado, i, todos) => i === 0 || grado !== todos[i - 1]);
    const dichos = grados.slice(0, 4).join(' ');
    return `Prueba a seguir con ${dichos}${grados.length > 4 ? ' y lo demás' : ''}.`;
  }
  // Compás a compás solo si nada se ha movido de sitio: con un acorde partido en dos,
  // el compás de cada uno ya no es el de lo tuyo.
  const enSuSitio =
    cancion.length === original.length &&
    cancion.every((paso, i) => paso.beats === original[i]!.beats);
  const cambia = enSuSitio
    ? cancion.findIndex((paso, i) => paso.degree !== original[i]!.degree)
    : -1;
  if (cambia !== -1) {
    const n = compasDelAcorde(id, original, cambia);
    return `Prueba ${original[cambia]!.degree} por ${cancion[cambia]!.degree} en el ${n}.`;
  }
  if (salida.path === 'estirar') {
    return salida.colores.includes('mas-rapido')
      ? 'Prueba los mismos acordes, cambiando antes.'
      : 'Prueba los mismos acordes con otro reparto de los pulsos.';
  }
  return salida.que;
}

/** Lo que cambia en cómo suena: el primer color que cuenta para lo que hace la salida. */
function porqueDe(salida: SalidaPosible): string {
  const color = PRIMERO[salida.path].find((c) => salida.colores.includes(c));
  return color === undefined ? 'Cambia lo justo y sigue sonando a lo tuyo.' : LO_QUE_CAMBIA[color];
}

/**
 * El consejo de una salida para **tu** canción: el hecho que contesta, qué probar,
 * qué cambia y la unidad que lo explica. Si cumple la inspiración pedida, se dice.
 *
 * Todo en grados: lo comprueba `loQueNoEsVerdad` y la pantalla lo lee con acordes.
 */
export function consejoDe(
  mode: KeyMode,
  kind: PathKind,
  original: readonly PathStep[],
  contexto: ContextoDeSalidas,
  salida: SalidaPosible,
): Consejo {
  const id = idiomaDe(mode, original, { ...contexto, papel: contexto.papel ?? DEFAULT_ROLE });
  const inspiracion =
    contexto.inspiracion === undefined ? null : INSPIRACIONES[contexto.inspiracion];
  const cumple =
    inspiracion !== null && inspiracion.cumple(loQueSeMira(mode, original, salida))
      ? ` Va hacia lo que pediste: ${inspiracion.nombre.toLowerCase()}.`
      : '';
  const pasos = salida.secciones.flatMap((seccion) => seccion.steps);
  return {
    diagnostico: diagnosticoDe(id, original, salida),
    prueba: pruebaDe(id, kind, original, salida),
    porque: `${porqueDe(salida)}${cumple}`,
    unidad: unidadesQueLaExplican(mode, pasos)[0] ?? null,
  };
}

/** Un grado escrito: `IV`, `bVII`, `vii°`, `V/vi`. El mismo patrón que lee el validador. */
const GRADO =
  /(?<![\p{L}/#\d])(b?(?:VII|VI|IV|III|II|V|I|vii|vi|iv|iii|ii|v|i)°?(?:\/(?:ii|iii|iv|vi|V))?)(?![\p{L}\d°/])/gu;

/**
 * Un texto en grados con sus acordes en esta tonalidad: «V I» pasa a «G C». Los
 * grados que no son de este modo se quedan como están.
 */
export function conAcordes(texto: string, tonica: PitchClass, mode: KeyMode): string {
  const grados = degreesFor(mode) as readonly DegreeSymbol[];
  const acordes = resolveProgression(tonica, mode, grados);
  const acorde = new Map<string, string>(grados.map((grado, i) => [grado, acordes[i]!.symbol]));
  return texto.replace(GRADO, (grado: string) => acorde.get(grado) ?? grado);
}
