import { describe, expect, it } from 'vitest';

import {
  leerUnAudio,
  MAX_BYTES_DEL_AUDIO,
  MAX_SEGUNDOS_DEL_AUDIO,
  mezclarAMono,
  type AudioDecodificado,
  type Decodificador,
} from './leer-un-audio';

/**
 * Leer un audio que se sube: el tamaño antes de leerlo, la duración después, y
 * todo en un canal. El decodificador es de mentira: jsdom no tiene Web Audio.
 */

function decodificador(audio: Partial<AudioDecodificado> & { canales?: Float32Array[] }): {
  crear: () => Decodificador;
  recibido: ArrayBuffer[];
} {
  const recibido: ArrayBuffer[] = [];
  const canales = audio.canales ?? [new Float32Array([0.5, -0.5])];
  return {
    recibido,
    crear: () => ({
      decodeAudioData: (datos) => {
        recibido.push(datos);
        return Promise.resolve({
          numberOfChannels: canales.length,
          sampleRate: audio.sampleRate ?? 44_100,
          duration: audio.duration ?? 2,
          getChannelData: (canal) => canales[canal]!,
        });
      },
    }),
  };
}

/** Un fichero que dice pesar lo que se le pida sin ocuparlo. */
function ficheroDe(bytes: number): Blob {
  const blob = new Blob([new Uint8Array(Math.min(bytes, 16))]);
  Object.defineProperty(blob, 'size', { value: bytes });
  return blob;
}

describe('mezclarAMono', () => {
  it('hace la media de los canales muestra a muestra', () => {
    const mezcla = mezclarAMono([new Float32Array([1, 0, 0.5]), new Float32Array([0, 1, 0.5])]);
    expect(Array.from(mezcla)).toEqual([0.5, 0.5, 0.5]);
  });

  it('se queda con el largo del canal más corto', () => {
    expect(mezclarAMono([new Float32Array(4), new Float32Array(3)])).toHaveLength(3);
  });

  it('sin canales no hay muestras', () => {
    expect(mezclarAMono([])).toHaveLength(0);
  });
});

describe('leerUnAudio', () => {
  it('un fichero vacío no se intenta leer', async () => {
    const { crear, recibido } = decodificador({});
    expect(await leerUnAudio(new Blob([]), crear)).toEqual({ ok: false, fallo: 'vacio' });
    expect(recibido).toHaveLength(0);
  });

  it('uno de más de 50 MB se rechaza antes de cargarlo en memoria', async () => {
    const { crear, recibido } = decodificador({});
    expect(await leerUnAudio(ficheroDe(MAX_BYTES_DEL_AUDIO + 1), crear)).toEqual({
      ok: false,
      fallo: 'pesado',
    });
    expect(recibido).toHaveLength(0);
  });

  it('lo que el navegador no sabe decodificar es un formato que no se lee', async () => {
    const crear = (): Decodificador => ({
      decodeAudioData: () => Promise.reject(new DOMException('no', 'EncodingError')),
    });
    expect(await leerUnAudio(ficheroDe(100), crear)).toEqual({ ok: false, fallo: 'formato' });
  });

  /**
   * En un WebKit sin códecs, `decodeAudioData` ni resuelve ni rechaza: la
   * pantalla se quedaba en «Leyendo la grabación…» y la toma sin escribir.
   */
  it('un decodificador que no contesta se da por perdido al pasar el plazo', async () => {
    const crear = (): Decodificador => ({
      decodeAudioData: () => new Promise<AudioDecodificado>(() => {}),
    });
    expect(await leerUnAudio(ficheroDe(100), crear, 5)).toEqual({ ok: false, fallo: 'formato' });
  });

  it('más de cinco minutos es demasiado largo', async () => {
    const { crear } = decodificador({ duration: MAX_SEGUNDOS_DEL_AUDIO + 1 });
    expect(await leerUnAudio(ficheroDe(100), crear)).toEqual({ ok: false, fallo: 'largo' });
  });

  it('un audio sin muestras es un audio vacío', async () => {
    const { crear } = decodificador({ canales: [new Float32Array(0)] });
    expect(await leerUnAudio(ficheroDe(100), crear)).toEqual({ ok: false, fallo: 'vacio' });
  });

  it('un estéreo se lee en un canal, con su frecuencia y su duración', async () => {
    const { crear, recibido } = decodificador({
      canales: [new Float32Array([1, 1]), new Float32Array([0, 0])],
      sampleRate: 48_000,
      duration: 1.5,
    });
    const leido = await leerUnAudio(ficheroDe(100), crear);
    expect(recibido).toHaveLength(1);
    expect(leido).toEqual({
      ok: true,
      recording: { samples: new Float32Array([0.5, 0.5]), sampleRate: 48_000 },
      segundos: 1.5,
    });
  });
});
