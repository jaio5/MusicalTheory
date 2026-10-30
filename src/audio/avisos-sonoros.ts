/**
 * Los avisos de la lección: **música, no pitidos**
 * ([adr/0159](../../docs/adr/0159-los-avisos-de-la-leccion-son-musica-y-callan-con-el-micro.md)).
 *
 * Tres momentos y tres giros que se estudian en el propio temario:
 *
 * - **Acierto**: una tercera mayor ascendente, tónica y mediante.
 * - **Lección hecha**: V–I, la resolución en pequeño.
 * - **Unidad cerrada**: I–IV–V–I, la cadencia perfecta.
 *
 * El fallo no suena: no se castiga con el oído, y la hoja de respuesta ya lo dice
 * con texto y forma.
 *
 * Suenan con la cuerda pulsada de `cuerda-pulsada.ts`, el timbre de la casa, y no
 * con osciladores: un seno o un triángulo cortos son justo el «pitido de
 * videojuego» que se quería evitar. Las muestras se calculan aquí y se meten en
 * un `AudioBuffer`, que el navegador toca sin que el hilo de JavaScript tenga que
 * llegar a tiempo: **todo se programa de una vez contra el reloj del audio**, como
 * el reproductor de progresiones.
 *
 * **Con el micro abierto no suena.** En un paso de tocar, el aviso entraría por el
 * micrófono y se leería como una nota. Esta capa no sabe si el micro está abierto
 * —eso es de `state/use-listening.ts`, que es quien lo sujeta (adr/0079)—, así que
 * se le pregunta a quien la crea con `microAbierto`.
 */

import type { PitchClass } from '@core/music';

import { cerrarContexto, contextoDespierto } from './audio-context';
import { cuerda } from './cuerda-pulsada';

export type Aviso = 'acierto' | 'leccion-hecha' | 'unidad-cerrada';

export interface AvisosSonoros {
  /**
   * Cada uno suena en la tonalidad que se le dé (Do si no se da) y resuelve a si
   * ha sonado: no suena sin `AudioContext`, con el micro abierto, o si el
   * navegador tardó tanto en dejar sonar que el momento ya pasó.
   */
  acierto(tonica?: PitchClass): Promise<boolean>;
  leccionHecha(tonica?: PitchClass): Promise<boolean>;
  unidadCerrada(tonica?: PitchClass): Promise<boolean>;
  /** Suelta el contexto de audio. */
  dispose(): Promise<void>;
}

export interface OpcionesDeLosAvisos {
  /** Si el micrófono está escuchando ahora mismo. Si sí, el aviso calla. */
  readonly microAbierto: () => boolean;
  /** El reloj de pared, en milisegundos. Solo se cambia en las pruebas. */
  readonly ahora?: () => number;
}

/** Una nota de un aviso: altura, cuándo entra y cuánto suena, en segundos. */
export interface NotaDeAviso {
  readonly midi: number;
  readonly desde: number;
  readonly dura: number;
  /** Lo fuerte que suena frente a una nota sola. */
  readonly peso: number;
}

/**
 * **El volumen de todo**, pensado para no asustar: un aviso es lo más fuerte que
 * suena en la lección cuando no hay nada sonando, y se oye con auriculares. Queda
 * por debajo de la nota de referencia (0,2 con un triángulo, que a igual pico
 * suena más que una cuerda que se apaga).
 */
export const VOLUMEN_DE_LOS_AVISOS = 0.16;

/**
 * Si el navegador tarda más que esto en dejar sonar, el aviso ya no se toca.
 *
 * Sin una pulsación previa, `resume()` no resuelve hasta la siguiente: el acierto
 * de hace un minuto sonaría al tocar otra cosa, que es peor que no sonar.
 */
export const TARDE_MS = 250;

/** Lo que separa una cuerda de la siguiente al rasguear un acorde, hacia arriba. */
const RASGUEO_S = 0.015;

/** La tónica de la octava central, sin pasar del Fa sostenido: G3 a F#4. */
function tonicaEnMidi(tonica: PitchClass): number {
  return tonica > 6 ? 48 + tonica : 60 + tonica;
}

/** Un acorde rasgueado: las notas entran una tras otra, y el peso se reparte. */
function acorde(
  tonica: number,
  intervalos: readonly number[],
  desde: number,
  dura: number,
): NotaDeAviso[] {
  return intervalos.map((intervalo, orden) => ({
    midi: tonica + intervalo,
    desde: desde + orden * RASGUEO_S,
    dura,
    // Repartido, como en el reproductor de progresiones: tres cuerdas al peso de
    // una suenan tres veces más fuerte.
    peso: 1 / intervalos.length,
  }));
}

/** Qué notas suena cada aviso, en una tonalidad. */
export function notasDelAviso(aviso: Aviso, tonica: PitchClass = 0): NotaDeAviso[] {
  const t = tonicaEnMidi(tonica);
  switch (aviso) {
    case 'acierto':
      // Tónica y mediante, casi juntas: lo bastante separadas para oír el
      // intervalo, lo bastante cerca para no esperar a la segunda.
      return [
        { midi: t, desde: 0, dura: 0.5, peso: 1 },
        { midi: t + 4, desde: 0.12, dura: 0.6, peso: 1 },
      ];
    case 'leccion-hecha':
      // V (en primera posición, bajo la tónica) a I: la sensible sube a la tónica.
      return [...acorde(t, [-5, -1, 2], 0, 0.42), ...acorde(t, [0, 4, 7], 0.38, 0.9)];
    case 'unidad-cerrada':
      // I–IV–V–I con las voces quietas: la tónica se queda arriba en IV, la
      // sensible baja a por ella en V, y el último I se abre a la octava.
      return [
        ...acorde(t, [0, 4, 7], 0, 0.36),
        ...acorde(t, [0, 5, 9], 0.32, 0.36),
        ...acorde(t, [-1, 2, 7], 0.64, 0.36),
        ...acorde(t, [0, 4, 7, 12], 0.96, 0.95),
      ];
  }
}

export class WebAudioAvisosSonoros implements AvisosSonoros {
  readonly #microAbierto: () => boolean;
  readonly #ahora: () => number;
  #context: AudioContext | null = null;
  #salida: GainNode | null = null;

  constructor({ microAbierto, ahora = () => Date.now() }: OpcionesDeLosAvisos) {
    this.#microAbierto = microAbierto;
    this.#ahora = ahora;
  }

  acierto(tonica?: PitchClass): Promise<boolean> {
    return this.#sonar('acierto', tonica);
  }

  leccionHecha(tonica?: PitchClass): Promise<boolean> {
    return this.#sonar('leccion-hecha', tonica);
  }

  unidadCerrada(tonica?: PitchClass): Promise<boolean> {
    return this.#sonar('unidad-cerrada', tonica);
  }

  async #sonar(aviso: Aviso, tonica: PitchClass | undefined): Promise<boolean> {
    // Antes de crear nada: con el micro abierto no hace falta ni el contexto.
    if (typeof AudioContext === 'undefined' || this.#microAbierto()) {
      return false;
    }

    const pedido = this.#ahora();
    // Un solo contexto para todos los avisos, creado en el primero: los avisos
    // siempre vienen de una pulsación («Comprobar»), y creado antes nacería
    // suspendido por la política de autoreproducción. Se crea sin esperar a
    // nada, para que dos avisos seguidos no abran dos.
    if (this.#context === null) {
      this.#context = new AudioContext();
      this.#salida = this.#context.createGain();
      this.#salida.gain.value = VOLUMEN_DE_LOS_AVISOS;
      this.#salida.connect(this.#context.destination);
    }
    const salida = this.#salida!;
    const context = await contextoDespierto(this.#context);

    // Se vuelve a mirar: el micro ha podido abrirse mientras se despertaba.
    if (this.#microAbierto() || this.#ahora() - pedido > TARDE_MS) {
      return false;
    }

    const empieza = context.currentTime;
    for (const nota of notasDelAviso(aviso, tonica)) {
      const muestras = cuerda(nota.midi, nota.dura, nota.peso, 1, context.sampleRate);
      const buffer = context.createBuffer(1, muestras.length, context.sampleRate);
      buffer.copyToChannel(muestras, 0);
      const fuente = context.createBufferSource();
      fuente.buffer = buffer;
      fuente.connect(salida);
      fuente.start(empieza + nota.desde);
    }
    return true;
  }

  async dispose(): Promise<void> {
    const context = this.#context;
    this.#context = null;
    this.#salida = null;
    await cerrarContexto(context);
  }
}
