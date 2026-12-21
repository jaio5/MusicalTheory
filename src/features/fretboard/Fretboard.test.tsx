// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TUNINGS } from '@core/instrument';
import { pitchClassFromName } from '@core/music';

import { Fretboard, PROPORCION } from './Fretboard';

/**
 * El mástil se estira a lo ancho del hueco que tenga
 * ([adr/0039](../../../docs/adr/0039-el-mastil-se-estira-a-lo-ancho.md)).
 *
 * jsdom no trae `ResizeObserver`, así que se pone uno de mentira que guarda la
 * llamada y la deja disparar a mano, igual que en el pentagrama.
 */
describe('El mástil se estira a su caja', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Monta el mástil con un observador de mentira y devuelve cómo dispararlo. */
  function conObservador() {
    const avisos: Array<(entradas: unknown) => void> = [];
    const desconectar = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entradas: unknown) => void) {
          avisos.push(cb);
        }
        observe() {}
        disconnect = desconectar;
      },
    );

    const pintado = render(
      <Fretboard tonic={pitchClassFromName('C')} scaleId="major" soundingMidi={null} />,
    );

    const medir = (ancho: number, alto: number) =>
      act(() => {
        for (const aviso of avisos) aviso([{ contentRect: { width: ancho, height: alto } }]);
      });

    const anchoDelDibujo = () =>
      Number(pintado.container.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[2]);

    const medirSinEntradas = () =>
      act(() => {
        for (const aviso of avisos) aviso([]);
      });

    return { ...pintado, medir, medirSinEntradas, anchoDelDibujo, desconectar };
  }

  it('se estira para llenar una caja mas ancha que su proporcion', () => {
    const { medir, anchoDelDibujo } = conObservador();
    const natural = anchoDelDibujo();

    // Un poco más ancha que su proporción, que es lo normal en un monitor.
    medir(900, 220);

    expect(anchoDelDibujo()).toBeGreaterThan(natural);
    expect(anchoDelDibujo() / 198).toBeCloseTo(900 / 220, 1);
  });

  /**
   * **Y no más fino de cinco a uno.** Sin tope, en una ventana baja llenaba el
   * ancho entero y quedaba una tira de siete y pico a uno con las notas
   * diminutas ([adr/0040](../../../docs/adr/0040-ni-cuadrado-ni-tira.md)).
   */
  it('no se estira hasta volverse una tira', () => {
    const { medir, anchoDelDibujo } = conObservador();

    // La caja de una ventana baja: daría 7,8 a 1.
    medir(1290, 166);

    expect(anchoDelDibujo() / 198).toBeCloseTo(5, 5);
  });

  /**
   * **Y no se encoge.** Apretando los trastes las notas dejarían de caber
   * dentro, así que por debajo de su proporción natural se queda como está y se
   * centra en su caja, que es lo que hacía siempre.
   */
  it('no se encoge en una caja mas estrecha que su proporcion', () => {
    const { medir, anchoDelDibujo } = conObservador();
    const natural = anchoDelDibujo();

    medir(400, 600);

    expect(anchoDelDibujo()).toBe(natural);
    expect(natural / 198).toBeCloseTo(PROPORCION, 5);
  });

  /**
   * Un aviso sin entradas tampoco cambia nada. Pasa cuando el observador se
   * dispara con la caja aún sin medir, y sin esto se leería `undefined`.
   */
  it('un aviso sin medidas no rompe el dibujo', () => {
    const { medirSinEntradas, anchoDelDibujo } = conObservador();
    const natural = anchoDelDibujo();

    medirSinEntradas();

    expect(anchoDelDibujo()).toBe(natural);
  });

  /** Una caja sin alto todavía —el primer pintado— no cambia nada. */
  it('sin alto medido se queda en su tamano natural', () => {
    const { medir, anchoDelDibujo } = conObservador();
    const natural = anchoDelDibujo();

    medir(0, 0);

    expect(anchoDelDibujo()).toBe(natural);
  });

  it('suelta el observador al irse', () => {
    const { unmount, desconectar } = conObservador();
    unmount();
    expect(desconectar).toHaveBeenCalled();
  });
});

/**
 * El mástil escribía la escala entera con una sola alteración, y la menor
 * armónica mezcla: en La enseñaba Ab donde va la sensible, G#.
 */
describe('Las notas del mástil', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('llevan la letra de su grado: la sensible de La menor armónica es G#', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <Fretboard
        tonic={pitchClassFromName('A')}
        scaleId="harmonicMinor"
        accidental="flat"
        soundingMidi={null}
      />,
    );
    const rotulos = [...container.querySelectorAll('text')].map((texto) => texto.textContent);
    expect(rotulos).toContain('G#');
    expect(rotulos).not.toContain('Ab');
  });

  /**
   * La escala de tonos no tiene armadura propia: con el modo, parte de la tónica
   * como la escribe la tonalidad, y el mástil dice lo mismo que la lección
   * `cromatica` —en Re# menor, D# E# G A B C# y no Eb F G A B Db—.
   */
  it('la escala de tonos de Re# menor sale D# E# G A B C#, como la lección', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <Fretboard
        tonic={pitchClassFromName('D#')}
        scaleId="wholeTone"
        mode="minor"
        soundingMidi={null}
      />,
    );
    const rotulos = new Set([...container.querySelectorAll('text')].map((t) => t.textContent));
    for (const nota of ['D#', 'E#', 'G', 'A', 'B', 'C#']) {
      expect(rotulos, nota).toContain(nota);
    }
    for (const nota of ['Eb', 'F', 'Db']) {
      expect(rotulos, nota).not.toContain(nota);
    }
  });
});

/**
 * El capo y la nota elegida del punteo: lo que enseña dónde se toca lo que
 * escribe la tablatura.
 */
describe('el capo y la nota elegida', () => {
  const DO = pitchClassFromName('C');

  function pintar(props: Partial<Parameters<typeof Fretboard>[0]> = {}) {
    return render(<Fretboard tonic={DO} scaleId="major" soundingMidi={null} {...props} />);
  }

  it('sin capo no hay barra, y con él lo de detrás se apaga', () => {
    const sinCapo = pintar();
    expect(sinCapo.container.querySelector('[data-capo]')).toBeNull();
    sinCapo.unmount();

    const { container, getByRole } = pintar({ capo: 3 });
    expect(container.querySelector('[data-capo]')).not.toBeNull();
    expect(getByRole('img').getAttribute('aria-label')).toContain('Con el capo en el traste 3.');
    // El Do del primer traste de la segunda queda detrás del capo; el del quinto
    // de la tercera, no.
    const apagadas = container.querySelectorAll('g[opacity="0.3"]');
    expect(apagadas.length).toBeGreaterThan(0);
  });

  it('la nota elegida se enmarca con su nombre, aunque no sea de la escala', () => {
    // La 1.ª en el 2 es un F#, que en Do mayor no está.
    const { container, getByRole } = pintar({ notaElegida: { cuerda: 1, traste: 2 } });

    const marca = container.querySelector('[data-nota-elegida]');
    expect(marca?.textContent).toBe('F#');
    expect(getByRole('img').getAttribute('aria-label')).toContain(
      'La nota elegida, F#, va en la cuerda 1, traste 2.',
    );
  });

  it('al aire se dice al aire, y pasado lo dibujado se dice sin enmarcar', () => {
    // En otra afinación el nombre sale de cómo está afinada esa cuerda.
    const enDropD = pintar({
      notaElegida: { cuerda: 6, traste: 0 },
      afinacion: TUNINGS.dropD.strings,
    });
    expect(enDropD.getByRole('img').getAttribute('aria-label')).toContain(
      'La nota elegida, D, va en la cuerda 6 al aire.',
    );
    enDropD.unmount();
    const alAire = pintar({ notaElegida: { cuerda: 6, traste: 0 } });
    expect(alAire.getByRole('img').getAttribute('aria-label')).toContain(
      'va en la cuerda 6 al aire.',
    );
    alAire.unmount();

    const lejos = pintar({ notaElegida: { cuerda: 1, traste: 15 }, capo: 15 });
    expect(lejos.container.querySelector('[data-nota-elegida]')).toBeNull();
    // Un capo pasado de lo dibujado tampoco se pinta.
    expect(lejos.container.querySelector('[data-capo]')).toBeNull();
    expect(lejos.getByRole('img').getAttribute('aria-label')).toContain(
      'traste 15, más allá de lo dibujado.',
    );
  });

  it('una cuerda que la afinación no tiene no enciende nada', () => {
    const { container } = pintar({ notaElegida: { cuerda: 7, traste: 1 } });
    expect(container.querySelector('[data-nota-elegida]')).toBeNull();
  });
});
