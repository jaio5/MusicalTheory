/**
 * Los ajustes que se recuerdan de una vez para otra.
 *
 * En qué pantalla estás no está aquí: eso lo dice la dirección, que es la que
 * manda desde que cada pantalla tiene su página. Aquí solo vive lo que eliges
 * —tonalidad, estilo, escala, afinación— y que quieres encontrarte igual al
 * volver.
 *
 * **La tonalidad llegó tarde y era la que más falta hacía.** Se recordaban el
 * estilo y la escala, y no el tono: es decir, la aplicación se acordaba de que
 * te gusta el rock y se olvidaba de en qué estabas tocando. Y no es un ajuste
 * más: sin tonalidad no hay acordes, ni escala que enseñar, ni preguntas que
 * generar, así que **las cinco pantallas empezaban pidiendo lo mismo** cada vez
 * que se recargaba. Elegirla es la primera decisión que se toma aquí, y volver
 * a pedirla mañana es no haber escuchado la primera vez.
 */

import {
  BEATS_PER_BAR,
  clampBpm,
  DEFAULT_BEATS_PER_BAR,
  DEFAULT_BPM,
  SCALES,
  STYLES,
  TODAS_LAS_PISTAS,
  type KeyMode,
  type PistasDeLaBanda,
  type PitchClass,
  type ScaleId,
  type StyleId,
} from '@core/music';
import { TUNINGS, type TuningId } from '@core/instrument';
import { CANALES_DE_ENTRADA, type CanalDeEntrada } from '@audio/audio-input';

/** La tonalidad fijada a mano. Nula significa «sigue a la detección». */
interface PinnedKey {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/**
 * Cómo está repartido el banco de trabajo de componer.
 *
 * Es preferencia y no sesión: quien se ha montado su sitio no quiere volver a
 * montárselo mañana ([adr/0031](../../docs/adr/0031-componer-es-un-banco-de-trabajo.md)).
 * Los anchos van en **rem y no en píxeles** porque lo que hay dentro se mide en
 * rem: guardando píxeles, quien sube el tamaño de letra del navegador se
 * encuentra las columnas donde estaban y el contenido sin caber.
 *
 * **Y hay un reparto por espacio de trabajo, no uno solo.** Los cuatro espacios
 * no necesitan lo mismo delante: tocando hace falta la rueda y poco más;
 * escribiendo, la canción y a dónde seguir; en Ideas, la columna de las ideas
 * (adr/0153); ensayando, solo la canción. Con
 * un reparto único, cada modo enseñaba las cinco áreas y la pantalla se leía
 * como un panel de control. Es la idea de los espacios de trabajo de siempre:
 * **vienen repartidos de fábrica** para quien no quiere montarse nada, y quien
 * quiera los mueve y se le recuerdan.
 */
export type EspacioDeTrabajo = 'tocando' | 'escribir' | 'ideas' | 'ensayar';

/** Las áreas que se pueden plegar a su tira. La de abajo se cierra, no se pliega. */
export type AreaPlegable = 'izquierda' | 'derecha' | 'camino';

export interface RepartoDeAreas {
  readonly izquierda: number;
  readonly derecha: number;
  readonly alto: number;
  /** Qué editor hay abierto abajo, o nulo si está cerrada. */
  readonly abajo: string | null;
  /** Las que están plegadas a su tira de icono. */
  readonly plegadas: readonly AreaPlegable[];
}

export interface BancoLayout {
  readonly espacio: EspacioDeTrabajo;
  readonly repartos: Readonly<Record<EspacioDeTrabajo, RepartoDeAreas>>;
}

/**
 * Las medidas, que son las mismas en los cuatro espacios.
 *
 * **La de la izquierda la pone la rueda de quintas**, que es lo único que vive
 * ahí: con 20 rem, quitado el relleno, la rueda medía 295 px y sus dianas 41, por
 * debajo de los 44 de todo lo que se pulsa. Con 22, 327 y 45 (adr/0158).
 */
const MEDIDAS = { izquierda: 22, derecha: 23, alto: 16 } as const;

/**
 * Los cuatro repartos de fábrica, y por qué cada uno enseña lo que enseña.
 *
 * El área de abajo empieza **cerrada** en los cuatro: en un portátil de 768 de
 * alto son doscientos y pico píxeles que no ha pedido nadie, y abrirla cuesta un
 * clic. Lo que no cuesta un clic es entender por qué la canción se ve a la mitad
 * la primera vez que entras.
 */
export const REPARTOS_DE_FABRICA: Readonly<Record<EspacioDeTrabajo, RepartoDeAreas>> = {
  // Tocando solo hace falta darle al botón: la tonalidad sale de lo que toques
  // (adr/0190), así que la rueda también viene plegada y se abre desde «Más» o
  // desde «Cambiar» al acabar la toma. El acorde y a dónde ir son para cuando ya
  // hay algo escrito.
  tocando: { ...MEDIDAS, abajo: null, plegadas: ['izquierda', 'derecha', 'camino'] },
  // Escribiendo manda la canción **y nada más abierto**: el lienzo ya trae lo
  // imprescindible para los primeros acordes —«La canción está en blanco» y la
  // lista de «Para empezar»—. La rueda ya cumplió —el tono se elige una vez—;
  // «a dónde ir» viene plegada **porque el lienzo ya lleva su propia lista**:
  // abiertas las dos, «Para empezar» y «Por dónde empezar» dicen casi lo mismo
  // en la misma pantalla
  // ([adr/0032](../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
  // Y el acorde también: venía abierto, y lo primero que se leía a la derecha era
  // «¿Y si lo tocas tú?», que invita a reconocer acordes por el micro, la parte
  // que más duda. Está a un clic en su tira
  // ([adr/0109](../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md)).
  escribir: { ...MEDIDAS, abajo: null, plegadas: ['izquierda', 'derecha', 'camino'] },
  // Ensayando no se decide nada: se toca lo que hay. Todo lo demás estorba.
  ensayar: { ...MEDIDAS, abajo: null, plegadas: ['izquierda', 'derecha', 'camino'] },
  // Ideas no tiene áreas: es una columna de lectura
  // (adr/0153). Lleva su reparto porque cada espacio tiene el suyo, y así un
  // atajo de plegar pulsado ahí no le cambia el reparto a otro.
  ideas: { ...MEDIDAS, abajo: null, plegadas: ['izquierda', 'derecha', 'camino'] },
};

export const DEFAULT_BANCO: BancoLayout = {
  // **Se entra tocando**, sin elegir nada antes
  // ([adr/0190](../../docs/adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)).
  // Se entraba por escribir porque el reconocedor duda con una guitarra de verdad
  // (adr/0109), pero escribir pide saber qué es una tonalidad y un grado, y quien
  // no sabe música se quedaba en la puerta. Lo que el reconocedor no pille se
  // corrige con un toque al acabar: es menos caro que no poder empezar.
  espacio: 'tocando',
  repartos: REPARTOS_DE_FABRICA,
};

/**
 * Lo que puede medir cada área, en rem. Fuera de esto no se guarda.
 *
 * **La izquierda no encoge por debajo de la rueda con dianas de 44**: 318 px de
 * rueda y 25 de relleno y borde son 21,5 rem (adr/0158). Más estrecha se pliega,
 * no se encoge, y un reparto guardado más estrecho se lee ya en el tope.
 */
export const TOPES_DEL_BANCO = {
  izquierda: { min: 21.5, max: 34 },
  derecha: { min: 15, max: 38 },
  alto: { min: 9, max: 32 },
} as const;

export interface WorkspacePreferences {
  readonly styleId: StyleId;
  /**
   * La escala elegida a mano, o nula para **la de la tonalidad**: la mayor en
   * una tonalidad mayor y la menor natural en una menor (`escalaDeLaTonalidad`).
   *
   * Fue la pentatónica menor para todo el mundo, y en Do mayor enseñaba Mib y Sib
   * a quien estaba aprendiendo las notas de Do. Nula no es «sin escala»: es que
   * nadie ha elegido otra, y por eso se guarda nula y no la que sale ahora, que
   * cambiaría con la tonalidad sin que nadie la tocara
   * ([adr/0109](../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md)).
   */
  readonly scaleId: ScaleId | null;
  readonly tuningId: TuningId;
  readonly pinnedKey: PinnedKey | null;
  readonly banco: BancoLayout;
  /**
   * El micrófono elegido, o nulo para el del sistema.
   *
   * **Se guarda el identificador y el nombre**, porque el identificador solo
   * aguanta una recarga si el permiso es para siempre: con «solo esta vez», el
   * navegador lo cambia en cada página, y lo elegido se perdía al recargar —medido
   * en Chromium—. El nombre, en cambio, es el mismo, y con él se le reconoce
   * (`state/microfono.ts`).
   */
  readonly microfono: MicrofonoGuardado | null;
  /**
   * La banda que toca debajo de la canción (`core/music/banda.ts`): si suena y
   * qué pistas. **El estilo no va aquí**: es el de la canción, `styleId`, el
   * mismo que mira lo que se propone, para que la base y las ideas hablen el
   * mismo idioma (adr/0170).
   */
  readonly banda: BandaGuardada;
  /**
   * Si se ha ocultado la recomendación de la entrada del estudio en la toma.
   *
   * **Una vez para siempre, y solo ahí**: quien ya toca por cable, o ha decidido
   * que no, no tiene por qué leerla en cada toma. El mando del micro la sigue
   * enseñando, que es donde se elige la entrada
   * ([adr/0188](../../docs/adr/0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md)).
   */
  readonly entradaDelEstudioOculta: boolean;
  /**
   * Qué canal del aparato se escucha (adr/0187). Va con la elección del micro y
   * no con cada aparato: quien tiene una tarjeta de dos entradas enchufa la
   * guitarra siempre en la misma.
   */
  readonly canalDeEntrada: CanalDeEntrada;
  /**
   * El volumen de oírse al tocar, de 0 a 1 (adr/0189). **Solo el volumen**: el
   * interruptor no se guarda y al recargar empieza siempre apagado, porque un
   * acople que se enciende solo al abrir la página es lo peor que puede pasar con
   * unos altavoces.
   */
  readonly volumenDeOirme: number;
  /**
   * El tempo y el compás de la canción (adr/0243). **Se guardan porque la canción
   * se guarda**: el lienzo volvía al recargar con sus acordes y su tonalidad, y a
   * 100 pulsos por minuto aunque se hubiera escrito a 140.
   */
  readonly bpm: number;
  readonly beatsPerBar: number;
}

export interface BandaGuardada {
  readonly encendida: boolean;
  readonly pistas: PistasDeLaBanda;
  /**
   * Cuánto suena cada pista, de 0 a 1 (adr/0244). Aparte del interruptor: apagar
   * una pista no le quita el volumen que tenía, y al encenderla vuelve a él. La
   * que falta suena entera.
   */
  readonly volumenes?: Partial<VolumenesDeLaBanda>;
}

export type VolumenesDeLaBanda = Readonly<Record<keyof PistasDeLaBanda, number>>;

/** El volumen de una pista de la banda: el guardado, o entero si no hay ninguno. */
export function volumenDeLaPista(banda: BandaGuardada, pista: keyof PistasDeLaBanda): number {
  return banda.volumenes?.[pista] ?? 1;
}

/**
 * Apagada de fábrica: quien abre componer por primera vez espera oír lo que ha
 * escrito, y una batería que entra sin pedirla tapa justo eso.
 */
/** Las tres pistas a su volumen entero. */
export const VOLUMEN_ENTERO: VolumenesDeLaBanda = { bateria: 1, bajo: 1, acompanamiento: 1 };

export const BANDA_DE_FABRICA: BandaGuardada = {
  encendida: false,
  pistas: TODAS_LAS_PISTAS,
  volumenes: VOLUMEN_ENTERO,
};

export interface MicrofonoGuardado {
  readonly id: string;
  /** Vacío si se eligió sin permiso, que es cuando el navegador no lo da. */
  readonly nombre: string;
}

/** Por debajo de lo que entra: se sube si hace falta, y no asusta al encenderlo. */
export const VOLUMEN_DE_OIRME_DE_FABRICA = 0.7;

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  styleId: 'rock',
  scaleId: null,
  tuningId: 'standard',
  pinnedKey: null,
  banco: DEFAULT_BANCO,
  microfono: null,
  banda: BANDA_DE_FABRICA,
  entradaDelEstudioOculta: false,
  canalDeEntrada: 'mezcla',
  volumenDeOirme: VOLUMEN_DE_OIRME_DE_FABRICA,
  bpm: DEFAULT_BPM,
  beatsPerBar: DEFAULT_BEATS_PER_BAR,
};

const STORAGE_KEY = 'caos-ordenado:workspace';

/**
 * Interpreta lo guardado. Lo que no reconoce se descarta —una pantalla que ya
 * no existe, basura de otra cosa en la misma clave— y se queda con lo de
 * fábrica, que siempre es algo que funciona.
 */
export function parsePreferences(raw: unknown): WorkspacePreferences {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return DEFAULT_PREFERENCES;
  }
  const record = raw as Record<string, unknown>;

  return {
    styleId: unoDe(STYLES, record['styleId'], DEFAULT_PREFERENCES.styleId),
    // Lo que alguien guardó se respeta, aunque sea la pentatónica de antes: no se
    // sabe si la eligió o le vino de fábrica, y quitársela sería decidir por él.
    scaleId: unoDe(SCALES, record['scaleId'], null),
    tuningId: unoDe(TUNINGS, record['tuningId'], DEFAULT_PREFERENCES.tuningId),
    pinnedKey: parsePinnedKey(record['pinnedKey']),
    banco: parseBanco(record['banco']),
    microfono: parseMicrofono(record['microfono']),
    banda: parseBanda(record['banda']),
    // Solo un `true` la oculta: cualquier otra cosa es que nadie la ocultó.
    entradaDelEstudioOculta: record['entradaDelEstudioOculta'] === true,
    canalDeEntrada:
      CANALES_DE_ENTRADA.find((canal) => canal === record['canalDeEntrada']) ?? 'mezcla',
    volumenDeOirme: parseVolumen(record['volumenDeOirme']),
    bpm: parseBpm(record['bpm']),
    beatsPerBar:
      BEATS_PER_BAR.find((pulsos) => pulsos === record['beatsPerBar']) ?? DEFAULT_BEATS_PER_BAR,
  };
}

/** Un tempo de los que se pueden poner; lo que no sea un número, el de fábrica. */
function parseBpm(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? clampBpm(raw) : DEFAULT_BPM;
}

/** Un volumen entre 0 y 1; lo que no lo sea, el de fábrica. */
function parseVolumen(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 && raw <= 1
    ? raw
    : VOLUMEN_DE_OIRME_DE_FABRICA;
}

/** La banda guardada, interruptor a interruptor: lo que no sea un sí o un no, de fábrica. */
function parseBanda(raw: unknown): BandaGuardada {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return BANDA_DE_FABRICA;
  }
  const { encendida, pistas } = raw as Record<string, unknown>;
  const guardadas =
    typeof pistas === 'object' && pistas !== null && !Array.isArray(pistas)
      ? (pistas as Record<string, unknown>)
      : {};
  const pista = (nombre: keyof PistasDeLaBanda): boolean => {
    const valor = guardadas[nombre];
    return typeof valor === 'boolean' ? valor : TODAS_LAS_PISTAS[nombre];
  };
  const { volumenes } = raw as Record<string, unknown>;
  const guardados =
    typeof volumenes === 'object' && volumenes !== null && !Array.isArray(volumenes)
      ? (volumenes as Record<string, unknown>)
      : {};
  // Entre 0 y 1, o entero: un volumen raro no puede dejar una pista muda sin mando.
  const volumen = (nombre: keyof PistasDeLaBanda): number => {
    const valor = guardados[nombre];
    return typeof valor === 'number' && valor >= 0 && valor <= 1 ? valor : 1;
  };
  return {
    encendida: typeof encendida === 'boolean' ? encendida : BANDA_DE_FABRICA.encendida,
    pistas: {
      bateria: pista('bateria'),
      bajo: pista('bajo'),
      acompanamiento: pista('acompanamiento'),
    },
    volumenes: {
      bateria: volumen('bateria'),
      bajo: volumen('bajo'),
      acompanamiento: volumen('acompanamiento'),
    },
  };
}

/**
 * El micrófono guardado, si parece uno.
 *
 * No se puede comprobar contra la lista al leer —la lista llega después, y sin
 * permiso viene vacía—, así que aquí solo se mira la forma: un identificador no
 * vacío y los dos de un largo razonable (los de Chromium son 64 caracteres). Lo
 * que no esté conectado lo resuelve quien abre el micro, que cae en el del
 * sistema y lo dice.
 */
const LARGO_MAXIMO_DEL_MICROFONO = 256;

function parseMicrofono(raw: unknown): MicrofonoGuardado | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const { id, nombre } = raw as Record<string, unknown>;
  const valeId = typeof id === 'string' && id !== '' && id.length <= LARGO_MAXIMO_DEL_MICROFONO;
  if (!valeId) {
    return null;
  }
  return {
    id,
    nombre: typeof nombre === 'string' && nombre.length <= LARGO_MAXIMO_DEL_MICROFONO ? nombre : '',
  };
}

/**
 * Lo guardado, **si está en el catálogo**; si no, lo de fábrica.
 *
 * Bastaba con que fuera texto, y un texto no es una escala. Una que ya no existe
 * —se renombró, o la guardó otra versión— llegaba hasta el mástil, que buscaba
 * sus intervalos en `SCALES`, encontraba `undefined` y **tumbaba `/componer`
 * entera** al cargar, sin manera de arreglarlo desde la aplicación: la
 * preferencia rota se volvía a leer en cada recarga. Medido con `lydian` —que
 * entonces no existía— y `reggae` guardados: «This page couldn't load» en
 * componer y nada en las demás.
 *
 * `Object.hasOwn` y no `in`: con `in`, un `toString` guardado pasaría por una
 * escala, porque lo tiene cualquier objeto.
 */
function unoDe<Id extends string, PorDefecto extends Id | null>(
  catalogo: Readonly<Record<Id, unknown>>,
  raw: unknown,
  porDefecto: PorDefecto,
): Id | PorDefecto {
  return typeof raw === 'string' && Object.hasOwn(catalogo, raw) ? (raw as Id) : porDefecto;
}

/**
 * La escala que sale de una tonalidad cuando nadie ha elegido otra: la suya.
 *
 * La mayor en mayor y la menor natural en menor, que son las que tienen las siete
 * notas de la armadura y ninguna más. Es lo que espera ver quien aprende las
 * notas de su tonalidad, y es lo que la rueda ya da por hecho al proponer acordes.
 */
export function escalaDeLaTonalidad(mode: KeyMode | null): ScaleId {
  return mode === 'minor' ? 'naturalMinor' : 'major';
}

/**
 * El reparto guardado, medida a medida.
 *
 * Cada una se comprueba y se acota por separado en vez de descartar el objeto
 * entero: si un día se añade un área más, lo guardado por la versión anterior
 * **sigue valiendo para las que ya había**. Descartarlo entero convertiría cada
 * campo nuevo en un reparto perdido para todo el mundo.
 *
 * Y se acota al leer, no solo al escribir: un ancho de nueve mil deja un área
 * que tapa la pantalla y ningún divisor a mano para arreglarlo.
 */
function parseBanco(raw: unknown): BancoLayout {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return DEFAULT_BANCO;
  }
  const record = raw as Record<string, unknown>;
  const espacio = record['espacio'];
  const guardados = record['repartos'];
  const repartos =
    typeof guardados === 'object' && guardados !== null && !Array.isArray(guardados)
      ? (guardados as Record<string, unknown>)
      : {};

  return {
    espacio: esEspacio(espacio) ? espacio : DEFAULT_BANCO.espacio,
    repartos: {
      tocando: parseReparto(repartos['tocando'], REPARTOS_DE_FABRICA.tocando),
      escribir: parseReparto(repartos['escribir'], REPARTOS_DE_FABRICA.escribir),
      ideas: parseReparto(repartos['ideas'], REPARTOS_DE_FABRICA.ideas),
      ensayar: parseReparto(repartos['ensayar'], REPARTOS_DE_FABRICA.ensayar),
    },
  };
}

function esEspacio(raw: unknown): raw is EspacioDeTrabajo {
  return raw === 'tocando' || raw === 'escribir' || raw === 'ideas' || raw === 'ensayar';
}

const PLEGABLES: readonly AreaPlegable[] = ['izquierda', 'derecha', 'camino'];

/**
 * Un reparto guardado, medida a medida.
 *
 * Cada una se comprueba y se acota por separado en vez de descartar el objeto
 * entero: si un día se añade un área más, lo guardado por la versión anterior
 * **sigue valiendo para las que ya había**. Descartarlo entero convertiría cada
 * campo nuevo en un reparto perdido para todo el mundo.
 *
 * Y se acota al leer, no solo al escribir: un ancho de nueve mil deja un área
 * que tapa la pantalla y ningún divisor a mano para arreglarlo.
 */
function parseReparto(raw: unknown, porDefecto: RepartoDeAreas): RepartoDeAreas {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return porDefecto;
  }
  const record = raw as Record<string, unknown>;
  const abajo = record['abajo'];
  const plegadas = record['plegadas'];

  return {
    izquierda: medida(record['izquierda'], TOPES_DEL_BANCO.izquierda, porDefecto.izquierda),
    derecha: medida(record['derecha'], TOPES_DEL_BANCO.derecha, porDefecto.derecha),
    alto: medida(record['alto'], TOPES_DEL_BANCO.alto, porDefecto.alto),
    abajo: typeof abajo === 'string' && abajo !== '' ? abajo : null,
    // Lo que no se reconozca se cae, y lo que se repita cuenta una vez: un área
    // plegada dos veces no es nada, pero un nombre inventado dejaría una tira
    // sin nada que desplegar.
    plegadas: Array.isArray(plegadas)
      ? PLEGABLES.filter((area) => plegadas.includes(area))
      : porDefecto.plegadas,
  };
}

function medida(
  raw: unknown,
  topes: { readonly min: number; readonly max: number },
  porDefecto: number,
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return porDefecto;
  }
  return Math.min(topes.max, Math.max(topes.min, Math.round(raw * 10) / 10));
}

/**
 * La tonalidad guardada, si vale.
 *
 * Se comprueba de verdad y no se confía en el tipo, a diferencia del estilo o la
 * escala: esos son cadenas que, si están mal, dejan un desplegable sin
 * seleccionar y poco más. Una tónica fuera de 0-11 se cuela en `scaleNotes`, en
 * la rueda y en el generador de preguntas, y de ahí sale una pantalla rota con
 * un `NaN` en medio. Cualquier cosa que no cuadre se descarta y se vuelve a
 * seguir la detección, que es lo que hace la aplicación recién abierta.
 */
function parsePinnedKey(raw: unknown): PinnedKey | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const tonic = record['tonic'];
  const mode = record['mode'];

  if (typeof tonic !== 'number' || !Number.isInteger(tonic) || tonic < 0 || tonic > 11) {
    return null;
  }
  if (mode !== 'major' && mode !== 'minor') {
    return null;
  }

  return { tonic: tonic as PitchClass, mode };
}

/**
 * Lee y escribe en localStorage, sin reventar donde no lo hay —el servidor, o
 * un navegador en modo privado con el almacenamiento bloqueado—.
 */
export function loadPreferences(): WorkspacePreferences {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_PREFERENCES;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? DEFAULT_PREFERENCES : parsePreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(preferences: WorkspacePreferences): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Modo privado o cuota llena: se pierde la preferencia, no la sesión.
  }
}
