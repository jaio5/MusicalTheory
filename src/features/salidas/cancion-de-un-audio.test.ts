import { describe, expect, it, vi } from 'vitest';

import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import { pitchClassFromName } from '@core/music';

import { escribirLoOido, oirLaGrabacion } from './cancion-de-un-audio';
import { OIDO_EN_DO } from './oido-de-prueba';

const DO = { tonic: pitchClassFromName('C'), mode: 'major' } as const;

describe('oirLaGrabacion', () => {
  it('por defecto la oye el diferido de siempre, y mide hasta dónde dura', async () => {
    // Un segundo de silencio: no hay acordes, pero sí duración.
    const oido = await oirLaGrabacion({ samples: new Float32Array(8000), sampleRate: 8000 }, DO);
    expect(oido).toEqual({ acordes: [], acabaEn: 1000 });
  });

  it('si el análisis falla, lo dice en vez de rechazar', async () => {
    const oido = await oirLaGrabacion({ samples: new Float32Array(8), sampleRate: 8000 }, DO, () =>
      Promise.reject(new Error('sin plazo')),
    );
    expect(oido).toBe('no-se-leyo');
  });
});

describe('qué suena', () => {
  const grabacion = { samples: new Float32Array(8), sampleRate: 8000 };

  it('una guitarra sola va con el motor de serie y la tonalidad', async () => {
    const analizar = vi.fn(async () => []);
    await oirLaGrabacion(grabacion, DO, analizar);
    expect(analizar).toHaveBeenCalledWith(grabacion, { key: DO });
  });

  it('una canción entera, con el ajuste para mezclas y la tonalidad también', async () => {
    const analizar = vi.fn(async () => []);
    await oirLaGrabacion(grabacion, DO, analizar, 'cancion');
    expect(analizar).toHaveBeenCalledWith(grabacion, { key: DO, ...PARA_UNA_MEZCLA });
  });
});

describe('escribirLoOido', () => {
  it('en grados de la canción, medido en pulsos de su tempo y sin tope', () => {
    const escrito = escribirLoOido(OIDO_EN_DO, { ...DO, bpm: 120, beatsPerBar: 4 });
    expect(escrito.steps.map((paso) => [paso.degree, paso.beats])).toEqual([
      ['I', 4],
      ['V', 4],
      ['vi', 4],
      ['IV', 4],
    ]);
  });
});
