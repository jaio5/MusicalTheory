import { describe, expect, it, vi } from 'vitest';

import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import type { CapturedChord } from '@core/music';

import { escribirLaHoja, sacarLaHoja } from './hoja-de-un-audio';

const GRABACION = { samples: new Float32Array(8), sampleRate: 22_050 };
const DO: CapturedChord = { root: 0, notes: [0, 4, 7], at: 0, score: 0.9, margin: 0.4 };
const LA_MENOR: CapturedChord = { root: 9, notes: [9, 0, 4], at: 2000, score: 0.9, margin: 0.4 };

function fichero(nombre = 'mi ensayo.mp3'): File {
  return new File([new Uint8Array([1])], nombre);
}

function piezas(acordes: CapturedChord[] = [DO, LA_MENOR], bpm: number | null = 100) {
  return {
    leer: vi.fn().mockResolvedValue({ ok: true, recording: GRABACION, segundos: 4 }),
    oir: vi.fn().mockResolvedValue({ chords: acordes, fotogramas: [], bpm }),
    escribir: vi.fn().mockResolvedValue(new Uint8Array([5, 5, 5])),
  };
}

describe('sacar la hoja de un vídeo o un sonido', () => {
  it('lo lee, lo oye y lo escribe con el nombre del fichero por título', async () => {
    const con = piezas();

    const hoja = await sacarLaHoja(fichero(), 'guitarra', con);

    expect(hoja).toEqual({
      ok: true,
      fichero: new Uint8Array([5, 5, 5]),
      titulo: 'mi ensayo',
      acordes: 2,
      bpm: 100,
      oido: { acordes: [DO, LA_MENOR], acabaEnMs: 4000 },
    });
    expect(con.oir).toHaveBeenCalledWith(GRABACION, {});
    const escrito = con.escribir.mock.calls[0]![0];
    expect(escrito.titulo).toBe('mi ensayo');
    expect(escrito.bpm).toBe(100);
    // Cuatro segundos a cien: siete pulsos, que son dos compases enteros.
    expect(escrito.pulsos).toHaveLength(8);
  });

  it('una canción entera se oye con el ajuste para mezclas', async () => {
    const con = piezas();

    await sacarLaHoja(fichero(), 'cancion', con);

    expect(con.oir).toHaveBeenCalledWith(GRABACION, PARA_UNA_MEZCLA);
  });

  it('un fichero que es solo extensión se queda sin título y se dice', async () => {
    const hoja = await sacarLaHoja(fichero('.mp3'), 'guitarra', piezas());

    expect(hoja).toMatchObject({ ok: true, titulo: 'Sin título' });
  });

  it('si el fichero no se deja leer dice por qué, sin oír nada', async () => {
    const con = piezas();
    con.leer.mockResolvedValue({ ok: false, fallo: 'largo' });

    const hoja = await sacarLaHoja(fichero(), 'guitarra', con);

    expect(hoja).toMatchObject({ ok: false, porQue: expect.stringMatching(/5 minutos/) });
    expect(con.oir).not.toHaveBeenCalled();
  });

  it('si no se oye ningún acorde lo dice con el nombre del fichero', async () => {
    const con = piezas([]);

    const hoja = await sacarLaHoja(fichero(), 'guitarra', con);

    expect(hoja).toEqual({ ok: false, porQue: 'No he oído ningún acorde en «mi ensayo.mp3».' });
    expect(con.escribir).not.toHaveBeenCalled();
  });

  it('si el análisis falla lo dice en vez de quedarse leyendo', async () => {
    const con = piezas();
    con.oir.mockRejectedValue(new Error('el worker se cayó'));

    const hoja = await sacarLaHoja(fichero(), 'guitarra', con);

    expect(hoja).toMatchObject({ ok: false, porQue: expect.stringMatching(/No he podido leer/) });
  });
});

describe('escribir la hoja a otro tempo', () => {
  const oido = { acordes: [DO, LA_MENOR], acabaEnMs: 4000 };

  it('con lo ya oído, a la mitad lleva la mitad de pulsos', async () => {
    const escribir = vi.fn().mockResolvedValue(new Uint8Array([1]));

    const hoja = await escribirLaHoja(oido, 'ensayo', 50, escribir);

    expect(hoja).toMatchObject({ ok: true, titulo: 'ensayo', bpm: 50, acordes: 2, oido });
    // Cuatro segundos a cincuenta: cuatro pulsos, un compás.
    expect(escribir.mock.calls[0]![0].pulsos).toHaveLength(4);
  });

  it('sin acordes no hay hoja que escribir', async () => {
    const escribir = vi.fn();

    expect(await escribirLaHoja({ acordes: [], acabaEnMs: 1000 }, 'x', 100, escribir)).toBeNull();
    expect(escribir).not.toHaveBeenCalled();
  });
});
