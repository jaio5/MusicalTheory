/**
 * Un audio que se sube, **leído en el navegador**: del fichero a las muestras en
 * un canal, que es lo que sabe analizar `analyzeRecording`.
 *
 * El fichero no sale de aquí. Se lee con `Blob.arrayBuffer`, lo decodifica el
 * propio navegador con `decodeAudioData` —el mismo que ya usa la grabación de la
 * entrada, `web-audio-input.ts`— y lo que se devuelve son números en memoria. No
 * hay ni una línea de subida, igual que en `recorder.ts`: la regla 4 de CLAUDE.md
 * sigue en pie ([adr/0154](../../docs/adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)).
 *
 * Vive en `audio/` porque necesita un contexto de Web Audio, y un componente no
 * abre uno suelto (regla 3).
 */

import type { Recording } from './recorder';

/**
 * Lo más largo que se lee, en segundos: cinco minutos.
 *
 * Es una canción entera. A 44,1 kHz son trece millones de números —53 MB en
 * memoria— y el análisis tarda unos tres segundos en un ordenador de sobremesa;
 * en un teléfono, entre cinco y diez veces más. Más largo que esto ya no es una
 * canción, y lo que se manda a Ideas cabe en mucho menos (`MAX_SALIDAS_DEGREES`).
 */
export const MAX_SEGUNDOS_DEL_AUDIO = 300;

/**
 * Lo más pesado que se abre, en bytes: 50 MB.
 *
 * Cinco minutos de WAV estéreo a 44,1 kHz son 53 MB; en MP3 o en M4A, cinco o
 * seis. Se mira **antes de leerlo**: un fichero de dos gigas no llega a cargarse
 * en memoria para decir después que no.
 */
export const MAX_BYTES_DEL_AUDIO = 50 * 1024 * 1024;

/**
 * La frecuencia a la que se decodifica. La de las tomas con las que se midió el
 * motor (GuitarSet, [adr/0152](../../docs/adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)),
 * y la de casi cualquier audio que se sube: así casi nunca hay que remuestrear.
 */
const FRECUENCIA = 44_100;

/**
 * Lo más que se espera al decodificador, en milisegundos: treinta segundos.
 *
 * **Un decodificador que no contesta no puede dejar la pantalla esperando.** En
 * un WebKit sin sus códecs, `decodeAudioData` ni resuelve ni rechaza, ni con un
 * WAV ni con basura: «Leyendo la grabación…» se quedaba para siempre, y al parar
 * una toma —que se relee de lo grabado, adr/0234— no se escribía nada. Pasado el
 * plazo se cuenta como un formato que no se sabe leer, y la toma se queda con lo
 * que se oyó en vivo. Cinco minutos de audio se decodifican en uno o dos
 * segundos en un ordenador; treinta dejan sitio a un teléfono lento.
 */
export const PLAZO_PARA_DECODIFICAR_MS = 30_000;

/** Por qué no se ha podido leer, dicho como se le cuenta a quien lo subió. */
export type FalloAlLeer = 'vacio' | 'pesado' | 'largo' | 'formato';

export type AudioLeido =
  | { readonly ok: true; readonly recording: Recording; readonly segundos: number }
  | { readonly ok: false; readonly fallo: FalloAlLeer };

/** Lo que hace falta de un `AudioBuffer`. */
export interface AudioDecodificado {
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  readonly duration: number;
  getChannelData(canal: number): Float32Array;
}

/** Lo que hace falta de un contexto: saber decodificar. */
export interface Decodificador {
  decodeAudioData(datos: ArrayBuffer): Promise<AudioDecodificado>;
}

/* v8 ignore start -- jsdom no tiene Web Audio: los tests pasan su decodificador */
function decodificadorDeCasa(): Decodificador {
  // Un contexto sin conexión, de una muestra: no suena ni pide permiso, y solo
  // sirve para decodificar a `FRECUENCIA`.
  return new OfflineAudioContext(1, 1, FRECUENCIA);
}
/* v8 ignore stop */

/**
 * Los canales, mezclados en uno: la media muestra a muestra.
 *
 * La media y no el primer canal, que es lo que hace la grabación del micro: un
 * micro de guitarra es mono, pero una canción que se sube puede llevar la
 * guitarra solo a un lado, y quedarse con el otro sería analizar lo que no es.
 */
export function mezclarAMono(canales: readonly Float32Array[]): Float32Array<ArrayBuffer> {
  const largo = Math.min(...canales.map((canal) => canal.length));
  const mezcla = new Float32Array(Number.isFinite(largo) ? largo : 0);
  for (const canal of canales) {
    for (let i = 0; i < mezcla.length; i += 1) {
      mezcla[i]! += canal[i]! / canales.length;
    }
  }
  return mezcla;
}

/**
 * Lee un fichero de audio y lo deja en un canal, o dice por qué no.
 *
 * El tamaño se mira antes de leer y la duración después de decodificar, que es
 * cuando se sabe. Un formato que el navegador no conoce —o un fichero que no es
 * audio aunque lo diga su nombre— es `formato`.
 */
export async function leerUnAudio(
  fichero: Blob,
  crearDecodificador: () => Decodificador = decodificadorDeCasa,
  plazoMs: number = PLAZO_PARA_DECODIFICAR_MS,
): Promise<AudioLeido> {
  if (fichero.size === 0) {
    return { ok: false, fallo: 'vacio' };
  }
  if (fichero.size > MAX_BYTES_DEL_AUDIO) {
    return { ok: false, fallo: 'pesado' };
  }

  let decodificado: AudioDecodificado;
  let aviso: ReturnType<typeof setTimeout> | undefined;
  try {
    decodificado = await Promise.race([
      crearDecodificador().decodeAudioData(await fichero.arrayBuffer()),
      new Promise<never>((_, rechazar) => {
        aviso = setTimeout(() => rechazar(new Error('el decodificador no contesta')), plazoMs);
      }),
    ]);
  } catch {
    return { ok: false, fallo: 'formato' };
  } finally {
    clearTimeout(aviso);
  }

  if (decodificado.duration > MAX_SEGUNDOS_DEL_AUDIO) {
    return { ok: false, fallo: 'largo' };
  }
  const canales = Array.from({ length: decodificado.numberOfChannels }, (_, canal) =>
    decodificado.getChannelData(canal),
  );
  const samples = mezclarAMono(canales);
  if (samples.length === 0) {
    return { ok: false, fallo: 'vacio' };
  }
  return {
    ok: true,
    recording: { samples, sampleRate: decodificado.sampleRate },
    segundos: decodificado.duration,
  };
}

/** Lo que no se ha podido leer, dicho a quien subió el fichero. */
export function porQueNoSeLee(fallo: FalloAlLeer): string {
  switch (fallo) {
    case 'vacio':
      return 'Ese fichero está vacío: no hay sonido que leer.';
    case 'pesado':
      return 'Ese fichero pasa de 50 MB. Prueba con uno más corto o en MP3.';
    case 'largo':
      return 'Ese audio dura más de 5 minutos. Recórtalo a la parte que quieras seguir.';
    case 'formato':
      return 'No sé leer ese fichero. Prueba con un MP3, un WAV o un M4A.';
  }
}
