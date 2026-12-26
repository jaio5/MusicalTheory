/**
 * Una hoja de acordes sacada de lo que suena en un vídeo o un sonido propio
 * (adr/0242): lo que el motor oyó, puesto pulso a pulso para que alphaTab lo
 * pinte como una tablatura y corra con el fichero.
 *
 * **La hoja empieza donde entra el primer acorde** (adr/0246), y de ahí cuenta
 * los pulsos al tempo que se le da: lo de antes —silencio, alguien hablando, una
 * cuenta— no se escribe, y quien la toca arranca la tablatura en ese momento del
 * fichero (`empiezaEnMs`, que es el `inicioMs` de la sincronía). Así el uno del
 * primer compás es un acorde y no el principio del fichero.
 *
 * **Dónde cae la barra se saca de dónde cambian los acordes** (adr/0289): un
 * acorde suele entrar con el compás, así que si los cambios caen casi todos uno,
 * dos o tres pulsos después de donde irían las barras contando desde el primer
 * acorde, lo oído empezó a mitad de compás y la hoja abre con un compás corto
 * —una anacrusa— de esos pulsos. Con pocos cambios, o repartidos, se queda como
 * estaba: la barra en el primer acorde.
 */

import { chordVoicings, relativeIntervals } from '@core/instrument';
import { confianzaDe, DUDOSO, type CapturedChord } from '@core/music';
import { cifradoDe } from '@core/music/medir-tomas';

/** A qué tempo se escribe cuando el audio no deja sacar el suyo. */
export const TEMPO_POR_DEFECTO = 120;

/** Los pulsos de un compás de la hoja: no se sabe el de la canción, y cuatro es lo que más hay. */
export const PULSOS_POR_COMPAS = 4;

/**
 * Los compases en que se escribe la hoja, en pulsos. El de tres no se lee del
 * sonido: lo dice quien la mira, como dice que el tempo es la mitad o el doble
 * (adr/0302). **Dos es el seis por ocho** (adr/0306): el pulso es la negra con
 * puntillo, que es lo que se marca con el pie y lo que sigue quien saca el tempo.
 */
export type CompasDeLaHoja = 2 | 3 | 4;

/** Los pulsos del seis por ocho: dos negras con puntillo. */
export const PULSOS_DEL_SEIS_POR_OCHO = 2;

/**
 * Hasta qué compás se miran los cambios para buscar la barra. Más allá, un tempo
 * leído con un pulso de error por cada veinticinco ya ha corrido los cambios un
 * pulso entero y dicen otra cosa.
 */
export const COMPASES_PARA_LA_BARRA = 8;

/** Lo mismo en pulsos, con el compás de cuatro. */
export const PULSOS_PARA_LA_BARRA = COMPASES_PARA_LA_BARRA * PULSOS_POR_COMPAS;

/** Cuántos cambios más que en el primer pulso hacen falta para mover la barra. */
export const VENTAJA_PARA_MOVER_LA_BARRA = 2;

/** Entre qué tempos se escribe: los que sabe sacar el motor (`audio/tempo-de-una-grabacion`). */
export const TEMPO_MINIMO = 50;
export const TEMPO_MAXIMO = 220;

/**
 * Las fundamentales que delatan una canción de bemoles: Mi, La y Si bemoles, que
 * en un cancionero casi nunca se ven como Re, Sol y La sostenidos. Con una de
 * ellas la hoja entera va con bemoles —un Re bemol junto a un La bemol, y no un
 * Do sostenido—; sin ninguna, con sostenidos.
 */
const DELATAN_BEMOLES = new Set([3, 8, 10]);

export interface PulsoDeLaHoja {
  /** Traste por cuerda, de la sexta a la primera, con nulo en la muda. Nulo entero si no cabe en la mano. */
  readonly trastes: readonly (number | null)[] | null;
  /**
   * El cifrado, en el pulso en que entra el acorde y al empezar cada compás: un
   * acorde que dura varios se sigue sabiendo cuál es sin mirar atrás. Con `?` si
   * se oyó con duda.
   */
  readonly cifrado?: string;
}

/** De dónde sale la primera barra: de dónde cambian los acordes, o del primero sin más. */
export type BarraDeLaHoja = 'leida' | 'primer-acorde';

export interface HojaDeLoOido {
  readonly bpm: number;
  readonly pulsosPorCompas: CompasDeLaHoja;
  /**
   * Cuántos pulsos lleva el compás corto con el que abre, antes de la primera
   * barra. Cero si el primer acorde entra con el compás, que es lo que se supone
   * mientras los cambios no digan otra cosa.
   */
  readonly anacrusa: number;
  /** En qué milisegundo del fichero suena el primer pulso de la hoja: donde entra el primer acorde. */
  readonly empiezaEnMs: number;
  /** La anacrusa y, detrás, compases enteros: el último se completa con lo que sonaba. */
  readonly pulsos: readonly PulsoDeLaHoja[];
  /** Cuántos acordes distintos seguidos lleva, para decirlo. */
  readonly acordes: number;
}

/**
 * Cuántos pulsos hay del primer acorde a la primera barra, de cero a uno menos
 * que el compás, mirando en qué pulsos entra un acorde después del primero.
 *
 * Cero es la barra en el primer acorde. Solo se mueve si en otro pulso entran al
 * menos `VENTAJA_PARA_MOVER_LA_BARRA` acordes más que en ese y más que en
 * cualquier otro: un empate no mueve nada.
 */
export function anacrusaDe(
  acordes: readonly CapturedChord[],
  pulsoMs: number,
  porCompas: CompasDeLaHoja = PULSOS_POR_COMPAS,
): number {
  const primero = acordes[0];
  // Cada pulso cuenta una vez: dos acordes que entran en el mismo son un parpadeo, no dos cambios.
  const pulsos = new Set(
    acordes
      .slice(1)
      // `primero` existe si hay un segundo.
      .map((acorde) => Math.round((acorde.at - primero!.at) / pulsoMs))
      .filter((pulso) => pulso > 0 && pulso <= COMPASES_PARA_LA_BARRA * porCompas),
  );
  const entran = new Array<number>(porCompas).fill(0);
  for (const pulso of pulsos) {
    entran[pulso % porCompas]! += 1;
  }
  const mas = Math.max(...entran);
  const donde = entran.indexOf(mas);
  const unico = entran.filter((cuantos) => cuantos === mas).length === 1;
  return unico && mas - entran[0]! >= VENTAJA_PARA_MOVER_LA_BARRA ? donde : 0;
}

/**
 * Lo oído, escrito pulso a pulso. Nulo si no se oyó ningún acorde.
 *
 * `acordes` va en el orden en que sonaron, con su `at` en milisegundos desde el
 * principio del fichero, y `acabaEnMs` es lo que dura. Con `barra` en
 * `'primer-acorde'` no se busca la barra: es la salida de quien ve que la leída
 * no es. Y con `porCompas` en tres se escribe a tres por cuatro (adr/0302).
 *
 * Con dos, a seis por ocho, **el tempo va de dos en dos** (adr/0306): el fichero
 * guarda negras por minuto y en números enteros, y una negra con puntillo es
 * negra y media, así que solo un tempo par se escribe sin que la hoja se vaya
 * corriendo respecto al sonido.
 */
export function hojaDeLoOido(
  acordes: readonly CapturedChord[],
  acabaEnMs: number,
  bpm: number | null,
  barra: BarraDeLaHoja = 'leida',
  porCompas: CompasDeLaHoja = PULSOS_POR_COMPAS,
): HojaDeLoOido | null {
  if (acordes.length === 0) {
    return null;
  }
  const paso = porCompas === PULSOS_DEL_SEIS_POR_OCHO ? 2 : 1;
  const tempo =
    Math.round(Math.min(TEMPO_MAXIMO, Math.max(TEMPO_MINIMO, bpm ?? TEMPO_POR_DEFECTO)) / paso) *
    paso;
  const pulsoMs = 60_000 / tempo;
  const empiezaEnMs = Math.round(acordes[0]!.at);
  const hasta = Math.max(acabaEnMs, acordes.at(-1)!.at + pulsoMs) - empiezaEnMs;
  const anacrusa = barra === 'leida' ? anacrusaDe(acordes, pulsoMs, porCompas) : 0;
  const compases = Math.ceil((hasta / pulsoMs - anacrusa) / porCompas);

  const accidental = acordes.some((uno) => DELATAN_BEMOLES.has(uno.root)) ? 'flat' : 'sharp';

  const pulsos: PulsoDeLaHoja[] = [];
  // El primero suena desde el primer pulso: la hoja empieza en él.
  let sonando = 0;
  let escritos = 0;
  for (let i = 0; i < anacrusa + compases * porCompas; i += 1) {
    // Lo que suena a mitad del pulso: un cambio se va al pulso que más ocupa.
    const medio = empiezaEnMs + (i + 0.5) * pulsoMs;
    let ahora = sonando;
    while (ahora + 1 < acordes.length && acordes[ahora + 1]!.at <= medio) {
      ahora += 1;
    }
    const acorde = acordes[ahora]!;
    const forma = chordVoicings(acorde.root, relativeIntervals(acorde), { limit: 1 })[0];
    const entra = i === 0 || ahora !== sonando;
    sonando = ahora;
    escritos += entra ? 1 : 0;
    pulsos.push({
      trastes: forma?.frets ?? null,
      ...((entra || (i - anacrusa) % porCompas === 0) && {
        cifrado: cifradoConDuda(acorde, accidental),
      }),
    });
  }
  return {
    bpm: tempo,
    pulsosPorCompas: porCompas,
    anacrusa,
    empiezaEnMs,
    pulsos,
    acordes: escritos,
  };
}

function cifradoConDuda(acorde: CapturedChord, accidental: 'flat' | 'sharp'): string {
  const cifrado = cifradoDe(acorde, accidental);
  return confianzaDe(acorde) < DUDOSO ? `${cifrado}?` : cifrado;
}
