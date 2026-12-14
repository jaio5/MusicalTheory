import { afterEach, describe, expect, it, vi } from 'vitest';

import { LESSONS, lessonNotes } from '../lessons';

import { leccionYaPedida, pedirLaLeccion } from './a-pedir';

/**
 * La lección que la unidad pide sola tiene que ser **la misma** que la del temario
 * entero: si una apuntara al fichero equivocado, o repartiera las opciones de otra
 * forma, la misma pregunta cambiaría según por dónde llegara, y la cola de repaso
 * —que guarda posiciones— señalaría otra.
 */
describe('pedir una lección sola', () => {
  afterEach(() => {
    vi.doUnmock('./texturas');
    vi.resetModules();
  });

  it('cada una escribe lo mismo que el temario entero, en mayor y en menor', async () => {
    for (const { id } of LESSONS) {
      const construir = await pedirLaLeccion(id);
      expect(construir(7, 'major'), id).toEqual(lessonNotes(id, 7, 'major'));
      expect(construir(9, 'minor'), id).toEqual(lessonNotes(id, 9, 'minor'));
    }
  });

  it('la que ya llegó se da sin volver a pedirla', async () => {
    const construir = await pedirLaLeccion('degrees');
    expect(leccionYaPedida('degrees')).toBe(construir);
    expect(await pedirLaLeccion('degrees')).toBe(construir);
  });

  it('si no llega no se guarda, y la siguiente vez se vuelve a pedir', async () => {
    vi.resetModules();
    vi.doMock('./texturas', () => {
      throw new Error('sin red');
    });
    const fresco = await import('./a-pedir');
    await expect(fresco.pedirLaLeccion('texturas')).rejects.toThrow();
    expect(fresco.leccionYaPedida('texturas')).toBeUndefined();

    vi.doUnmock('./texturas');
    const construir = await fresco.pedirLaLeccion('texturas');
    expect(construir(0, 'major')).toEqual(lessonNotes('texturas', 0, 'major'));
  });
});
