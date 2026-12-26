import { describe, expect, it, vi } from 'vitest';

import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import type { CapturedChord, FotogramaDeTono } from '@core/music';

import { desdeQueSuena, escribirLaHoja, sacarLaHoja } from './hoja-de-un-audio';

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
      pulsosPorCompas: 4,
      anacrusa: 0,
      empiezaEnMs: 0,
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

  it('dice dónde empieza: en el primer acorde, no en el principio del fichero', async () => {
    const escribir = vi.fn().mockResolvedValue(new Uint8Array([1]));
    const tarde = { acordes: [{ ...DO, at: 1300 }, LA_MENOR], acabaEnMs: 4000 };

    const hoja = await escribirLaHoja(tarde, 'x', 120, escribir);

    expect(hoja!.empiezaEnMs).toBe(1300);
    expect(hoja!.anacrusa).toBe(0);
  });

  it('si los acordes cambian a mitad de compás abre con un compás corto, salvo que se pida la barra en el primero', async () => {
    const escribir = vi.fn().mockResolvedValue(new Uint8Array([1]));
    // A 120: el primero dura dos pulsos y los demás cambian cada cuatro.
    const aMitad = {
      acordes: [DO, { ...LA_MENOR, at: 1000 }, { ...DO, at: 3000 }, { ...LA_MENOR, at: 5000 }],
      acabaEnMs: 7000,
    };

    const leida = await escribirLaHoja(aMitad, 'x', 120, escribir);
    const enElPrimero = await escribirLaHoja(aMitad, 'x', 120, escribir, 'primer-acorde');

    expect(leida!.anacrusa).toBe(2);
    expect(escribir.mock.calls[0]![0].anacrusa).toBe(2);
    expect(enElPrimero!.anacrusa).toBe(0);
  });

  it('se escribe a cuatro, y a tres si se pide', async () => {
    const escribir = vi.fn().mockResolvedValue(new Uint8Array([1]));

    const aCuatro = await escribirLaHoja(oido, 'x', 120, escribir);
    const aTres = await escribirLaHoja(oido, 'x', 120, escribir, 'leida', 3);

    expect(aCuatro!.pulsosPorCompas).toBe(4);
    expect(aTres!.pulsosPorCompas).toBe(3);
    // Cuatro segundos a 120 son ocho pulsos: tres compases de tres.
    expect(escribir.mock.calls[1]![0]).toMatchObject({ pulsosPorCompas: 3 });
    expect(escribir.mock.calls[1]![0].pulsos).toHaveLength(9);
    expect(escribir.mock.calls[1]![0].compuesto).toBe(false);
  });

  it('a seis por ocho le dice al fichero que el pulso es la negra con puntillo', async () => {
    const escribir = vi.fn().mockResolvedValue(new Uint8Array([1]));

    const aSeis = await escribirLaHoja(oido, 'x', 81, escribir, 'leida', 2);

    expect(aSeis!.pulsosPorCompas).toBe(2);
    expect(aSeis!.bpm).toBe(82);
    expect(escribir.mock.calls[0]![0]).toMatchObject({ pulsosPorCompas: 2, compuesto: true });
  });
});

describe('el primer acorde, desde que suena', () => {
  const calla = (at: number) => ({ at, rms: 0.001 }) as FotogramaDeTono;
  const suena = (at: number) => ({ at, rms: 0.05 }) as FotogramaDeTono;
  const TEMPRANO = { ...DO, at: 500 };

  it('si se dio por empezado antes de sonar, se trae al primer análisis que suena', () => {
    const acordes = desdeQueSuena([TEMPRANO, LA_MENOR], [calla(500), calla(950), suena(1000)]);

    // El retardo del motor de tono, descontado.
    expect(acordes[0]!.at).toBe(960);
    expect(acordes[1]).toBe(LA_MENOR);
  });

  it('si ya sonaba antes, o no suena nada, se queda donde estaba', () => {
    const acordes = [TEMPRANO, LA_MENOR];

    expect(desdeQueSuena(acordes, [suena(100)])).toBe(acordes);
    expect(desdeQueSuena(acordes, [calla(100)])).toBe(acordes);
    expect(desdeQueSuena([], [suena(100)])).toEqual([]);
  });

  it('no lo lleva más allá del segundo acorde', () => {
    const acordes = [TEMPRANO, LA_MENOR];

    expect(desdeQueSuena(acordes, [suena(2500)])).toBe(acordes);
    expect(desdeQueSuena([TEMPRANO], [suena(2500)])[0]!.at).toBe(2460);
  });

  it('sacar la hoja lo aplica: la hoja empieza donde suena', async () => {
    const con = piezas([TEMPRANO, LA_MENOR]);
    con.oir.mockResolvedValue({
      chords: [TEMPRANO, LA_MENOR],
      fotogramas: [calla(500), suena(1000)],
      bpm: 120,
    });

    const hoja = await sacarLaHoja(fichero(), 'guitarra', con);

    expect(hoja).toMatchObject({ ok: true, empiezaEnMs: 960 });
  });
});
