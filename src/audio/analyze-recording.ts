/**
 * Analizar una grabación, en un worker si se puede y aquí mismo si no.
 *
 * **Aquí mismo solo cuando el worker no llega a arrancar**: no hay `Worker` —un
 * test—, el empaquetador no sabe construirlo o su script no carga. Es lo que hace
 * que esto no dependa del empaquetador, y tarda lo mismo; lo único que se pierde
 * es que la pantalla no se congele.
 *
 * **Si el worker arrancó y no ha dado nada, no se repite aquí** (adr/0200). El
 * análisis es determinista: si falló dentro, aquí fallaría igual después de
 * congelar la pantalla lo que tarde; y si se acabó el plazo, es que el equipo es
 * lento, y empezar de cero en el hilo principal era congelarlo otro tanto. Se
 * rechaza con `NoSeLeyo` y quien llama lo dice.
 *
 * Los pesos del modelo de acordes se piden antes (`pesos-del-modelo.ts`) y viajan
 * al worker con las muestras; si no llegan, se lee con las plantillas (adr/0233).
 *
 * Las muestras se copian en vez de cederse: un buffer transferido deja el original
 * vacío, y el respaldo analizaría silencio si el script del worker fallara al
 * cargar después de mandárselas.
 */

import type { CapturedChord, FotogramaDeTono } from '@core/music';

import { acordesDeUnaGrabacion } from './acordes-de-una-grabacion';
import type { AnalysisOptions } from './offline-chords';
import { pesosDelModelo } from './pesos-del-modelo';
import type { Recording } from './recorder';
import { tempoDeUnaGrabacion } from './tempo-de-una-grabacion';
import { tonoDeUnaGrabacion } from './tono-de-una-grabacion';

interface WorkerAnswer {
  readonly ok: boolean;
  readonly chords: CapturedChord[];
  readonly fotogramas?: FotogramaDeTono[];
  readonly bpm?: number | null;
}

/** El worker arrancó y no ha dado acordes: falló dentro o se le acabó el plazo. */
export class NoSeLeyo extends Error {
  constructor(readonly porque: 'fallo' | 'plazo') {
    super(porque === 'fallo' ? 'El análisis falló en el worker' : 'El worker no contestó a tiempo');
    this.name = 'NoSeLeyo';
  }
}

/**
 * Lo que se espera al worker de base, y lo que se suma por cada segundo de sonido.
 *
 * Crece con la grabación porque lo que tarda crece con ella: cinco minutos son
 * unos tres segundos en un sobremesa y hasta treinta en un móvil lento. Con un
 * plazo fijo de treinta segundos, ese móvil se quedaba sin plazo trabajando bien.
 * Un segundo de espera por segundo de sonido va muy por encima de lo medido: esto
 * no es un tope de calidad, es la red por si el worker no contesta nunca.
 */
export const ESPERA_BASE_MS = 30_000;
export const ESPERA_POR_SEGUNDO_MS = 1_000;

/** Cuánto se espera al worker con una grabación de tantas muestras. */
export function plazoDelWorker(recording: Recording): number {
  return ESPERA_BASE_MS + (recording.samples.length / recording.sampleRate) * ESPERA_POR_SEGUNDO_MS;
}

export async function analyzeRecording(
  recording: Recording,
  options: Omit<AnalysisOptions, 'sampleRate'> = {},
): Promise<CapturedChord[]> {
  const settings: AnalysisOptions = { ...options, sampleRate: recording.sampleRate };

  const pesos = await pesosDelModelo();

  const inWorker = await tryInWorker(
    recording.samples,
    settings,
    pesos,
    plazoDelWorker(recording),
    false,
  );
  if (inWorker !== null) {
    return inWorker.chords;
  }
  return acordesDeUnaGrabacion(recording.samples, settings, pesos);
}

/** Lo que se oye en una grabación entera: sus acordes y cada análisis del motor de tono. */
export interface GrabacionOida {
  readonly chords: CapturedChord[];
  readonly fotogramas: FotogramaDeTono[];
  /** El tempo que sale del audio, o nulo si no se pudo sacar (adr/0230). */
  readonly bpm: number | null;
}

/**
 * Como `analyzeRecording`, y además el tono: lo que hace falta para leer un
 * fichero como una toma —saber si es rasgueo o punteo y escribir las notas—
 * ([adr/0229](../../docs/adr/0229-una-grabacion-se-escribe-en-la-cancion.md)).
 * Mismo worker, mismo plazo y mismo respaldo en el hilo principal.
 */
export async function oirLaGrabacionEntera(
  recording: Recording,
  options: Omit<AnalysisOptions, 'sampleRate'> = {},
): Promise<GrabacionOida> {
  const settings: AnalysisOptions = { ...options, sampleRate: recording.sampleRate };

  const pesos = await pesosDelModelo();

  const inWorker = await tryInWorker(
    recording.samples,
    settings,
    pesos,
    plazoDelWorker(recording),
    true,
  );
  if (inWorker !== null) {
    return {
      chords: inWorker.chords,
      fotogramas: inWorker.fotogramas ?? [],
      bpm: inWorker.bpm ?? null,
    };
  }
  return {
    chords: acordesDeUnaGrabacion(recording.samples, settings, pesos),
    fotogramas: tonoDeUnaGrabacion(recording.samples, recording.sampleRate),
    bpm: tempoDeUnaGrabacion(recording.samples, recording.sampleRate),
  };
}

async function tryInWorker(
  samples: Float32Array<ArrayBuffer>,
  options: AnalysisOptions,
  pesos: ArrayBuffer | null,
  plazo: number,
  conTono: boolean,
): Promise<WorkerAnswer | null> {
  if (typeof Worker === 'undefined') {
    return null;
  }

  let worker: Worker;
  try {
    worker = new Worker(new URL('./analizador.worker.ts', import.meta.url));
  } catch {
    return null;
  }

  try {
    return await new Promise<WorkerAnswer | null>((resolver, rechazar) => {
      const reloj = setTimeout(() => rechazar(new NoSeLeyo('plazo')), plazo);

      worker.addEventListener('message', (evento: MessageEvent<WorkerAnswer>) => {
        clearTimeout(reloj);
        if (evento.data.ok) {
          resolver(evento.data);
        } else {
          rechazar(new NoSeLeyo('fallo'));
        }
      });
      // El worker atrapa todo lo que falla al analizar y contesta `ok: false`, así
      // que un `error` es que su script no ha cargado: no ha empezado nada, y aquí
      // se puede hacer.
      worker.addEventListener('error', () => {
        clearTimeout(reloj);
        resolver(null);
      });

      // **Se copia, no se cede.** Ceder el buffer ahorraría copiar 34 MB —unos
      // veinte milisegundos— pero deja el array de aquí vacío, y entonces el
      // respaldo de arriba analizaría silencio si el script fallara al cargar.
      worker.postMessage({ samples, options, pesos, ...(conTono ? { conTono } : {}) });
    });
  } finally {
    worker.terminate();
  }
}
