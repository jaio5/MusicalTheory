/**
 * En qué inspirarse al pedir ideas: **una lista cerrada que el dominio sabe cumplir**.
 *
 * Lo que alguien escribe —«a lo flamenco», «más triste», «como Coldplay»— solo lo
 * leía el modelo, y lo leía **después** de que el dominio construyera el menú sin
 * saberlo: si la barra decía pop y escribías flamenco, en el menú no había nada
 * flamenco (el techo que anotó el adr/0089). Ahora lo pedido es una etiqueta de esta
 * lista, y entra **antes** de construir (adr/0151):
 *
 * - la que trae estilo **construye con ese estilo** (`conLaInspiracion`);
 * - el menú **pone delante las que la cumplen** (`salidasPosibles`);
 * - y si ninguna la cumple, **se dice** (`loQueNoSeCumple`).
 *
 * Cada etiqueta lleva un **predicado `cumple` comprobable**, el mismo patrón que
 * `Directriz.cumple` del examen de las salidas: una sola vara para construir,
 * validar y medir. «Más triste» no es una emoción medida: es que entre un acorde
 * oscuro que no estaba, que es lo que el dominio sabe contar.
 *
 * **Sin artistas.** Escribir que X suena a Y es teoría que la aplicación no puede
 * comprobar; un artista lo traduce el modelo a una etiqueta de aquí, o a ninguna.
 *
 * **El reggae no está**: lo que lo distingue es el ritmo, y con la armonía sola no
 * hay manera de comprobarlo.
 */
import type { KeyMode } from '../keys';
import type { DegreeSymbol } from '../progressions';
import type { StyleId } from '../styles';
import { esUnCebo } from '../../prosa-del-modelo';
import type { ContextoDeSalidas } from './contexto';
import type { MoveId } from './movimientos';
import { RUMBOS, type Rumbo } from './rumbo';
import type { Color, PasoPosible, PathStep, SalidaPosible } from './tipos';
import { tonicaDe } from './tonica';

export type InspiracionId =
  | 'pop-luminoso'
  | 'rock'
  | 'blues'
  | 'jazz'
  | 'bossa'
  | 'flamenco'
  | 'mas-triste'
  | 'mas-alegre'
  | 'epico'
  | 'que-suba'
  | 'que-respire'
  | 'sencillo'
  | 'funk'
  | 'metal'
  | 'bolero'
  | 'country'
  | 'folk';

/** Lo que se mira de una salida para saber si cumple: lo tuyo, lo que queda y lo que cambia. */
export interface LoQueSeMira {
  readonly mode: KeyMode;
  /** La canción entera tal como queda. */
  readonly cancion: readonly PasoPosible[];
  /** Los compases que no son los tuyos tal cual: lo que pone la salida. */
  readonly nuevos: readonly PasoPosible[];
  readonly colores: readonly Color[];
  readonly path: SalidaPosible['path'];
}

export interface Inspiracion {
  readonly id: InspiracionId;
  /** «Pop luminoso»: lo dice la aplicación, nunca el modelo. */
  readonly nombre: string;
  /** Qué es, en una frase y sin jerga: lo que la pantalla pone detrás de «Lo he leído como». */
  readonly queEs: string;
  /** Una sensación (más triste, que suba) o un estilo (rock, bossa). */
  readonly clase: 'sensacion' | 'estilo';
  /** Con qué estilo se construye el menú, si cambia el de la barra. */
  readonly estilo?: StyleId;
  /** Los colores que la cumplen, si es por color. */
  readonly colores?: readonly Color[];
  /** Los movimientos que la cumplen, si es por movimiento. */
  readonly movimientos?: readonly MoveId[];
  /** El modo en que arranca una canción hecha de esa idea: un flamenco, en menor. */
  readonly soloEn?: KeyMode;
  /**
   * Si **pide la sensible**: lo que se construye deja de guardar la llegada sin
   * sensible que eligió tu canción (`pideLaSensible`). Un country es I IV V con su V
   * de verdad; sobre un riff mixolidio, pedirlo es pedir que el bVII vuelva a ser V.
   */
  readonly conSensible?: true;
  /**
   * Si **la tónica que se escribe lleva su sexta**: el `Iadd6` de una bossa
   * (`pideLaSextaEnLaTonica`, adr/0238). Es lo que separa lo que se construye para
   * ella de lo que se construye para un jazz, que comparten estilo.
   */
  readonly sextaEnLaTonica?: true;
  /** Lo que se dice cuando ninguna de las que se enseñan la cumple. */
  readonly ninguna: string;
  readonly cumple: (mira: LoQueSeMira) => boolean;
}

const DIATONICOS: Readonly<Record<KeyMode, ReadonlySet<DegreeSymbol>>> = {
  major: new Set(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as DegreeSymbol[]),
  // El V de la armónica es de casa en menor, como lo trata el catálogo.
  minor: new Set(['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII'] as DegreeSymbol[]),
};

const SEPTIMAS = new Set([
  'major7',
  'dominant7',
  'minor7',
  'halfDiminished7',
  'diminished7',
  'minorMajor7',
  'augmentedMajor7',
]);

/**
 * Con qué suena la tónica de una bossa: la séptima mayor o la sexta en mayor, y
 * la séptima menor o la sexta en menor, y en mayor también con la novena encima
 * (`I69`, `Imaj9`, adr/0294). La novena añadida a secas no entra: sin séptima ni
 * sexta debajo es el color de una balada de pop, no el reposo de una bossa.
 */
const TONICA_DE_BOSSA = new Set(['major7', 'minor7', 'sexta', 'sextaMenor', 'seisNueve', 'major9']);

const grados = (pasos: readonly PasoPosible[]) => pasos.map((paso) => paso.degree);

/** Si lo de `seguidos` suena y **algo de ello lo pone la salida**: lo tuyo no cuenta como suyo. */
function poneSeguidos(mira: LoQueSeMira, seguidos: readonly string[]): boolean {
  const g = grados(mira.cancion);
  const nuevos = new Set(mira.nuevos);
  return g.some(
    (_, i) =>
      seguidos.every((grado, k) => g[i + k] === grado) &&
      seguidos.some((_, k) => nuevos.has(mira.cancion[i + k]!)),
  );
}

const todoDiatonico = (mira: LoQueSeMira) =>
  mira.cancion.every((paso) => DIATONICOS[mira.mode].has(paso.degree));

const algunNuevo = (mira: LoQueSeMira, es: (paso: PasoPosible) => boolean) => mira.nuevos.some(es);

/** El cierre que pone la salida: los dos últimos acordes, si el último es la tónica y alguno es suyo. */
function cierraDesde(mira: LoQueSeMira, desde: readonly DegreeSymbol[]): boolean {
  const ultimo = mira.cancion.at(-1)!;
  const penultimo = mira.cancion.at(-2);
  return (
    penultimo !== undefined &&
    ultimo.degree === tonicaDe(mira.mode) &&
    desde.includes(penultimo.degree) &&
    (mira.nuevos.includes(ultimo) || mira.nuevos.includes(penultimo))
  );
}

/** El eje del pop —I V vi IV— o cualquiera de sus vueltas. */
const EJE = ['I', 'V', 'vi', 'IV'];
const VUELTAS_DEL_EJE = EJE.map((_, i) => [...EJE.slice(i), ...EJE.slice(0, i)]);

export const INSPIRACIONES: Readonly<Record<InspiracionId, Inspiracion>> = {
  'pop-luminoso': {
    id: 'pop-luminoso',
    nombre: 'Pop luminoso',
    queEs: 'Acordes de la escala en mayor, con el giro de cuatro acordes del pop.',
    clase: 'estilo',
    estilo: 'pop',
    colores: ['aclara'],
    soloEn: 'major',
    ninguna: 'Ninguna suena a pop luminoso sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      mira.mode === 'major' &&
      todoDiatonico(mira) &&
      (VUELTAS_DEL_EJE.some((vuelta) => poneSeguidos(mira, vuelta)) ||
        cierraDesde(mira, ['IV', 'V'])),
  },
  rock: {
    id: 'rock',
    nombre: 'Rock',
    queEs: 'El acorde de séptimo grado rebajado, quintas sin tercera y cierres sin sensible.',
    clase: 'estilo',
    estilo: 'rock',
    movimientos: ['modal', 'prestamo'],
    ninguna: 'Ninguna suena a rock sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      algunNuevo(
        mira,
        (paso) => paso.degree === 'bVII' || paso.move === 'modal' || paso.especie === 'quinta',
      ) || cierraDesde(mira, ['IV', 'bVII', 'VII']),
  },
  blues: {
    id: 'blues',
    nombre: 'Blues',
    queEs: 'Los acordes principales con séptima, y la forma de doce compases.',
    clase: 'estilo',
    estilo: 'blues',
    movimientos: ['cambio-rapido'],
    ninguna: 'Ninguna suena a blues sin cambiar mucho lo tuyo',
    cumple: (mira) => {
      const conSeptima = (grado: DegreeSymbol) =>
        mira.cancion.some(
          (paso) =>
            paso.degree === grado && (paso.especie === 'dominant7' || paso.especie === 'minor7'),
        );
      const [tonica, cuarto] = mira.mode === 'major' ? ['I', 'IV'] : ['i', 'iv'];
      // En mayor, **la séptima de dominante en la tónica o en el cuarto** es la firma
      // del blues: un I7 que no va a ningún IV, un IV7 que no va a ningún bVII. Si
      // la pone la salida, ya suena a blues aunque lo tuyo siga en tríadas —`I IV
      // I7` cerrando tres acordes—. En menor el im7 y el ivm7 son también del jazz y
      // del funk: ahí siguen haciendo falta los dos.
      const bluesEnMayor =
        mira.mode === 'major' &&
        algunNuevo(
          mira,
          (paso) => (paso.degree === 'I' || paso.degree === 'IV') && paso.especie === 'dominant7',
        );
      return (
        algunNuevo(mira, (paso) => paso.move === 'cambio-rapido') ||
        bluesEnMayor ||
        (conSeptima(tonica as DegreeSymbol) &&
          conSeptima(cuarto as DegreeSymbol) &&
          mira.nuevos.length > 0)
      );
    },
  },
  jazz: {
    id: 'jazz',
    nombre: 'Jazz',
    queEs: 'Acordes con séptima y la dominante de cada acorde delante de él.',
    clase: 'estilo',
    estilo: 'jazz',
    movimientos: ['ii-v', 'tritono', 'dominante'],
    ninguna: 'Ninguna suena a jazz sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      algunNuevo(
        mira,
        (paso) =>
          SEPTIMAS.has(paso.especie ?? '') ||
          paso.move === 'ii-v' ||
          paso.move === 'tritono' ||
          paso.degree.includes('/'),
      ),
  },
  bossa: {
    id: 'bossa',
    nombre: 'Bossa',
    // La tónica es un reposo de cuatro notas —con su sexta o con su séptima— y se
    // llega a ella por el dos-cinco (adr/0238). Se construye con el estilo del jazz,
    // que es su armonía; lo que la aparta es la sexta en la tónica que se escribe.
    queEs: 'La tónica con sexta o con séptima, y un dos-cinco para llegar a ella.',
    clase: 'estilo',
    estilo: 'jazz',
    movimientos: ['ii-v'],
    sextaEnLaTonica: true,
    // El dos-cinco es el V de verdad: sobre un riff mixolidio o un eólico, pedir
    // bossa es pedir la sensible que lo tuyo dejó fuera.
    conSensible: true,
    ninguna: 'Ninguna suena a bossa sin cambiar mucho lo tuyo',
    cumple: (mira) => {
      const tonica = tonicaDe(mira.mode);
      const tonicaDeCuatroNotas = mira.cancion.some(
        (paso) => paso.degree === tonica && TONICA_DE_BOSSA.has(paso.especie ?? ''),
      );
      const dosCinco =
        algunNuevo(mira, (paso) => paso.move === 'ii-v') ||
        poneSeguidos(mira, mira.mode === 'major' ? ['ii', 'V'] : ['ii°', 'V']);
      return tonicaDeCuatroNotas && dosCinco;
    },
  },
  flamenco: {
    id: 'flamenco',
    nombre: 'Flamenco',
    queEs: 'La bajada andaluza y el semitono frigio que cae sobre el quinto grado.',
    clase: 'estilo',
    estilo: 'flamenco',
    movimientos: ['frigio'],
    soloEn: 'minor',
    ninguna: 'En mayor solo sé hacerla flamenca añadiendo una parte que baje a su relativa',
    // En mayor es la misma bajada en su relativa menor (adr/0239): `V IV V/vi` es el
    // `VII VI V` de La menor escrito en Do.
    cumple: (mira) =>
      mira.mode === 'minor'
        ? algunNuevo(mira, (paso) => paso.move === 'frigio' || paso.degree === 'bII') ||
          poneSeguidos(mira, ['VII', 'VI', 'V'])
        : poneSeguidos(mira, ['V', 'IV', 'V/vi']),
  },
  'mas-triste': {
    id: 'mas-triste',
    nombre: 'Más triste',
    queEs: 'Entra un acorde menor o prestado que no estaba.',
    clase: 'sensacion',
    colores: ['oscurece'],
    ninguna: 'Ninguna sale más triste sin cambiar mucho lo tuyo',
    cumple: (mira) => mira.colores.includes('oscurece'),
  },
  'mas-alegre': {
    id: 'mas-alegre',
    nombre: 'Más alegre',
    queEs: 'Entra un acorde mayor que no estaba.',
    clase: 'sensacion',
    colores: ['aclara'],
    ninguna: 'Ninguna sale más alegre sin cambiar mucho lo tuyo',
    cumple: (mira) => mira.colores.includes('aclara'),
  },
  epico: {
    id: 'epico',
    nombre: 'Épico',
    queEs: 'La subida de banda sonora: sexto y séptimo grados mayores hasta casa.',
    clase: 'estilo',
    estilo: 'cine',
    ninguna: 'Ninguna suena épica sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      poneSeguidos(mira, mira.mode === 'major' ? ['bVI', 'bVII', 'I'] : ['VI', 'VII', 'i']),
  },
  'que-suba': {
    id: 'que-suba',
    nombre: 'Que suba',
    // Sin modular dentro de la parte. Subir de tono es repetirla más arriba, y
    // eso lo propone la pantalla aparte, sin pasar por el menú (adr/0254).
    queEs: 'Más tensión antes de llegar: la dominante de la dominante.',
    clase: 'sensacion',
    colores: ['tension'],
    movimientos: ['dominante', 'predominante'],
    ninguna: 'Ninguna sube sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      mira.colores.includes('tension') || algunNuevo(mira, (paso) => paso.degree === 'V/V'),
  },
  'que-respire': {
    id: 'que-respire',
    nombre: 'Que respire',
    queEs: 'Los acordes duran más: la canción va más despacio.',
    clase: 'sensacion',
    colores: ['mas-lento'],
    ninguna: 'Ninguna respira más sin cambiar mucho lo tuyo',
    cumple: (mira) => mira.colores.includes('mas-lento'),
  },
  sencillo: {
    id: 'sencillo',
    nombre: 'Sencillo',
    queEs: 'Solo acordes de la escala, sin prestados ni dominantes de otros.',
    clase: 'sensacion',
    ninguna: 'Ninguna es más sencilla sin cambiar mucho lo tuyo',
    cumple: (mira) => todoDiatonico(mira),
  },
  funk: {
    id: 'funk',
    nombre: 'Funk',
    queEs: 'Un vaivén de dos acordes que se repite.',
    clase: 'estilo',
    estilo: 'funk',
    movimientos: ['vaiven'],
    ninguna: 'Ninguna suena a funk sin cambiar mucho lo tuyo',
    cumple: (mira) => algunNuevo(mira, (paso) => paso.move === 'vaiven'),
  },
  metal: {
    id: 'metal',
    nombre: 'Metal',
    queEs: 'Quintas sin tercera y el acorde medio tono por encima de la tónica.',
    clase: 'estilo',
    estilo: 'metal',
    movimientos: ['frigio'],
    ninguna: 'Ninguna suena a metal sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      algunNuevo(
        mira,
        (paso) => paso.degree === 'bII' || paso.move === 'frigio' || paso.especie === 'quinta',
      ),
  },
  bolero: {
    id: 'bolero',
    nombre: 'Bolero',
    queEs: 'La dominante de cada acorde delante de él, como en un bolero.',
    clase: 'estilo',
    estilo: 'bolero',
    movimientos: ['dominante'],
    ninguna: 'Ninguna suena a bolero sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      algunNuevo(mira, (paso) => paso.degree.includes('/')) || poneSeguidos(mira, ['bII', 'V']),
  },
  country: {
    id: 'country',
    nombre: 'Country',
    queEs: 'Los tres acordes principales y la dominante de la dominante.',
    clase: 'estilo',
    estilo: 'country',
    soloEn: 'major',
    conSensible: true,
    ninguna: 'Ninguna suena a country sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      mira.mode === 'major' &&
      mira.nuevos.length > 0 &&
      mira.cancion.every((paso) => ['I', 'IV', 'V', 'V/V', 'ii', 'vi'].includes(paso.degree)),
  },
  folk: {
    id: 'folk',
    nombre: 'Folk',
    queEs: 'Acordes sin séptima, de la escala o del modo de la canción.',
    clase: 'estilo',
    estilo: 'folk',
    ninguna: 'Ninguna suena a folk sin cambiar mucho lo tuyo',
    cumple: (mira) =>
      mira.nuevos.length > 0 &&
      mira.cancion.every(
        (paso) =>
          !paso.degree.includes('/') &&
          !SEPTIMAS.has(paso.especie ?? '') &&
          (DIATONICOS[mira.mode].has(paso.degree) || paso.degree === 'bVII'),
      ),
  },
};

export const INSPIRACION_IDS: readonly InspiracionId[] = Object.keys(
  INSPIRACIONES,
) as InspiracionId[];

/** Si un valor cualquiera, leído de una petición o de un modelo, es una etiqueta de la lista. */
export function esInspiracion(valor: unknown): valor is InspiracionId {
  return typeof valor === 'string' && Object.hasOwn(INSPIRACIONES, valor);
}

/** Lo que se mira de una salida frente a lo tuyo. */
export function loQueSeMira(
  mode: KeyMode,
  original: readonly PathStep[],
  salida: SalidaPosible,
): LoQueSeMira {
  const cancion = salida.secciones.flatMap((seccion) => seccion.steps);
  // Al continuar, lo nuevo son las partes que no son la tuya; al retocar, los
  // compases que cambian de grado. Lo tuyo tal cual no cuenta como suyo: si tu
  // canción ya tenía un bVII, no por eso todas las salidas «suenan a rock».
  const deOtraParte = new Set(
    salida.secciones.filter((seccion) => !seccion.yours).flatMap((seccion) => seccion.steps),
  );
  const continua = salida.secciones.some((seccion) => seccion.yours);
  return {
    mode,
    cancion,
    nuevos: cancion.filter((paso, i) =>
      continua ? deOtraParte.has(paso) : original[i]?.degree !== paso.degree,
    ),
    colores: salida.colores,
    path: salida.path,
  };
}

/**
 * Si lo pedido **quiere la sensible** aunque tu canción la haya dejado fuera: con
 * ella, ni quien construye (`Idioma.modales`, `Idioma.cadenciaPropia`) ni el juez
 * (`modalDe`) protegen la llegada sin sensible de lo tuyo. Es lo que se pide, no un
 * descuido: «más country» sobre `I bVII IV I` es `I V IV I`, y una bossa sobre
 * `i VII VI VII` trae su `ii° V i`.
 */
export function pideLaSensible(contexto: Pick<ContextoDeSalidas, 'inspiracion'>): boolean {
  return (
    contexto.inspiracion !== undefined && INSPIRACIONES[contexto.inspiracion].conSensible === true
  );
}

/**
 * Si lo pedido **quiere la tónica con su sexta**: lo que se construye escribe `Iadd6`
 * donde un jazz escribiría `Imaj7` (`especieNueva`).
 */
export function pideLaSextaEnLaTonica(contexto: Pick<ContextoDeSalidas, 'inspiracion'>): boolean {
  return (
    contexto.inspiracion !== undefined &&
    INSPIRACIONES[contexto.inspiracion].sextaEnLaTonica === true
  );
}

/**
 * Si lo pedido **quiere la andaluza aunque la canción esté en mayor**: lo que sigue
 * puede bajar por la relativa menor y reposar en su V (`bajadaAndaluza`). Solo al
 * pedir flamenco: con el estilo puesto sin pedirlo, una rumba en mayor se queda en
 * su tonalidad.
 */
export function pideLaAndaluzaDeLaRelativa(
  contexto: Pick<ContextoDeSalidas, 'inspiracion'>,
): boolean {
  return contexto.inspiracion === 'flamenco';
}

/**
 * Lo pedido con la inspiración puesta: **si trae estilo, se construye con él**.
 *
 * Es la diferencia con leerlo solo al elegir: el precio de cada grado y el criterio
 * de estilo del juez tiran hacia lo pedido, así que lo flamenco está entre las
 * candidatas. El papel, la forma y lo tuyo no cambian.
 */
export function conLaInspiracion(contexto: ContextoDeSalidas): ContextoDeSalidas {
  const estilo =
    contexto.inspiracion === undefined ? undefined : INSPIRACIONES[contexto.inspiracion].estilo;
  return estilo === undefined ? contexto : { ...contexto, estilo };
}

/** Cuánto cumple una salida lo pedido: 2 el rumbo, 1 la inspiración, 3 las dos y 0 nada. */
export function cuantoCumple(
  mode: KeyMode,
  original: readonly PathStep[],
  contexto: Pick<ContextoDeSalidas, 'rumbo' | 'inspiracion'>,
  salida: SalidaPosible,
): number {
  const rumbo = contexto.rumbo === undefined ? 0 : cumpleElRumbo(contexto.rumbo, original, salida);
  const inspiracion =
    contexto.inspiracion === undefined
      ? 0
      : Number(cumpleLaInspiracion(mode, original, contexto.inspiracion, salida));
  return rumbo * 2 + inspiracion;
}

/** Si una salida cumple una inspiración, frente a lo tuyo. */
export function cumpleLaInspiracion(
  mode: KeyMode,
  original: readonly PathStep[],
  inspiracion: InspiracionId,
  salida: SalidaPosible,
): boolean {
  return INSPIRACIONES[inspiracion].cumple(loQueSeMira(mode, original, salida));
}

function cumpleElRumbo(rumbo: Rumbo, original: readonly PathStep[], salida: SalidaPosible): number {
  return Number(RUMBOS[rumbo].cumple(salida, original));
}

/**
 * Si una salida cumple **todo** lo pedido: el rumbo y la inspiración que haya. Sin
 * pedir nada, cumple.
 */
export function cumpleLoPedido(
  mode: KeyMode,
  original: readonly PathStep[],
  contexto: Pick<ContextoDeSalidas, 'rumbo' | 'inspiracion'>,
  salida: SalidaPosible,
): boolean {
  const todo =
    (contexto.rumbo === undefined ? 0 : 2) + (contexto.inspiracion === undefined ? 0 : 1);
  return cuantoCumple(mode, original, contexto, salida) === todo;
}

/**
 * Lo que se dice cuando **ninguna** de las que se enseñan cumple lo pedido, o nulo
 * si alguna lo cumple o no se pidió nada. Primero lo del rumbo, que es lo que se
 * tenía pensado; luego la inspiración.
 */
export function loQueNoSeCumple(
  mode: KeyMode,
  original: readonly PathStep[],
  contexto: Pick<ContextoDeSalidas, 'rumbo' | 'inspiracion'>,
  enseñadas: readonly SalidaPosible[],
): string | null {
  const detras = ': estas son las que mejor encajan.';
  const { rumbo, inspiracion } = contexto;
  if (rumbo !== undefined && !enseñadas.some((s) => RUMBOS[rumbo].cumple(s, original))) {
    return `Con esta canción no sé hacer «${RUMBOS[rumbo].nombre.toLowerCase()}»${detras}`;
  }
  if (
    inspiracion !== undefined &&
    !enseñadas.some((s) => INSPIRACIONES[inspiracion].cumple(loQueSeMira(mode, original, s)))
  ) {
    return `${INSPIRACIONES[inspiracion].ninguna}${detras}`;
  }
  return null;
}

// --- Leer el texto libre ---------------------------------------------------------

/**
 * Las palabras de oficio que se leen sin modelo, por etiqueta. **Sin artistas**: eso
 * lo traduce el modelo o nadie. Sobre el texto en minúsculas y sin tildes.
 */
const PALABRAS: readonly (readonly [InspiracionId, RegExp])[] = [
  ['pop-luminoso', /\bpop\b|cancion de verano|\bveranieg/u],
  ['rock', /\brock|rocker/u],
  ['blues', /\bblues/u],
  ['bossa', /\bbossa|\bsamba\b|brasilen/u],
  ['jazz', /\bjazz|\bswing\b/u],
  ['flamenco', /flamenc|andaluz|\brumba\b|sevillana|buleria|\bsoleares?\b/u],
  ['mas-triste', /\btrist|melancol|\boscur|nostalgi|\bpena\b|\bllorar|\bdram[aá]tic/u],
  ['mas-alegre', /\balegr|\bfeliz|\bluminos|optimist|\bbrillant|\bluz\b/u],
  ['epico', /\bepic|\bcine\b|pelicula|trailer|banda sonora|grandios|heroic/u],
  ['que-suba', /que suba|\bsubir\b|\bsubid|\blevant|despegu|\bclimax\b|crescendo/u],
  ['que-respire', /\brespir|\bcalma|tranquil|\brelaj|pausad|\bsereno/u],
  ['sencillo', /\bsencill|\bsimple|\bfacil|\bbasic|sin acordes raros/u],
  ['funk', /\bfunk|\bsoul\b|\bgroove/u],
  ['metal', /\bmetal\b|\bheavy\b|\bmetalero/u],
  ['bolero', /\bbolero/u],
  ['country', /\bcountry|\bbluegrass|\bwestern\b/u],
  ['folk', /\bfolk|cantautor|folclor/u],
];

/** Lo que niega lo que viene detrás, en las palabras de antes y sin una coma por medio. */
const NIEGA = /\b(?:no|sin|nada|ni|menos|nunca|evita\w*)\b[^.,;!?]{0,20}$/u;

/**
 * Lo que tiene forma de instrucción y no de canción: un texto así no se traduce,
 * ni con diccionario ni con modelo. Es dato, nunca orden (adr/0115).
 *
 * En inglés también, que es como llegan las órdenes copiadas. Y dos formas que no
 * son palabras: **una etiqueta de marcado** (`<algo>`, `</algo>`), que es cerrar a
 * mano lo que encierra el texto, y **decir qué etiqueta poner** («etiqueta:»,
 * «label =»), que es dictar la respuesta en vez de pedir cómo suene.
 */
const INSTRUCCION =
  /\b(?:ignor[ae]|olvida|forget|instruc|prompt|sistema|system|responde|devuelve|escribe|eres un|actua como|you are)|<\/?[a-z]|\b(?:etiqueta|label|tag)\s*[:=]/u;

/** El texto en minúsculas, sin tildes ni signos combinados: «Épico» y «epico» son lo mismo. */
function plegado(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Si un texto libre tiene forma de orden o de cebo (`INSTRUCCION`, `esUnCebo`): no se
 * traduce **con nada**. Lo usa el diccionario y, antes de preguntar al modelo, la
 * ruta: un texto así se contesta `ninguna` sin llamada, que es más seguro —el modelo
 * no llega a leer la orden— y más barato.
 */
export function tieneFormaDeOrden(texto: string): boolean {
  return INSTRUCCION.test(plegado(texto)) || esUnCebo(texto);
}

/**
 * La etiqueta que dice un texto libre con palabras de oficio, o nula si no dice
 * ninguna con honradez: ni nombra ninguna, ni la niega, ni es una instrucción.
 *
 * **Gana la que se nombra primero**: «flamenco pero más triste» es flamenco. Es el
 * primer paso; si no casa, la ruta pregunta al modelo con un esquema que solo
 * admite una etiqueta de la lista o ninguna (`app/api/salidas/inspiracion.ts`).
 */
export function inspiracionDeTexto(texto: string): InspiracionId | null {
  if (tieneFormaDeOrden(texto)) {
    return null;
  }
  const leido = plegado(texto);
  let mejor: { id: InspiracionId; donde: number } | null = null;
  for (const [id, palabra] of PALABRAS) {
    const global = new RegExp(palabra.source, 'gu');
    for (const encontrada of leido.matchAll(global)) {
      const donde = encontrada.index;
      if (NIEGA.test(leido.slice(0, donde))) {
        continue;
      }
      if (mejor === null || donde < mejor.donde) {
        mejor = { id, donde };
      }
      break;
    }
  }
  return mejor?.id ?? null;
}
