// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  acordeDeCifrado,
  digitarAcordes,
  golpesDeLaTablatura,
  PATRONES,
  patronDelEstilo,
} from '@core/instrument';
import { STYLE_IDS } from '@core/music';

import { anchoDelPulso, compasesPorLinea, Tablatura } from './Tablatura';

/**
 * La tablatura de las ideas.
 *
 * Lo que se defiende es que **pinte lo que dice el dato**: un número por cuerda
 * que suena en cada golpe, una flecha por rasgueo y ninguna en un arpegio, la
 * cejilla debajo y el cifrado encima. Y que quien no ve el dibujo tenga lo mismo
 * en texto, y que en un teléfono vayan dos compases por línea.
 */

const tab = (...acordes: [string, number][]) =>
  digitarAcordes(acordes.map(([cifrado, pulsos]) => acordeDeCifrado(cifrado, pulsos)!));

/** Un `ResizeObserver` de mentira que deja dar la medida a mano. */
function conObservador() {
  const avisos: ((entradas: unknown) => void)[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(aviso: (entradas: unknown) => void) {
        avisos.push(aviso);
      }
      observe() {}
      disconnect() {}
    },
  );
  return (ancho: number) =>
    act(() => avisos.forEach((aviso) => aviso([{ contentRect: { width: ancho } }])));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('la tablatura', () => {
  it('se anuncia como imagen, con los acordes, la cejilla y el rasgueo en palabras', () => {
    render(<Tablatura tablatura={tab(['C', 2], ['F', 2])} patron={PATRONES.pop} />);
    const dibujo = screen.getByRole('img');
    expect(dibujo).toHaveAccessibleName(
      expect.stringContaining('Compás 1: C, x32010; F, 133211, cejilla en el 1.'),
    );
    expect(dibujo.getAttribute('aria-label')).toContain('Rasgueo pop: abajo en el 1');
  });

  it('con capo, la forma va al lado del cifrado, entre paréntesis', () => {
    const conCapo = digitarAcordes([acordeDeCifrado('D', 4)!], { capo: 2 });
    const { container } = render(<Tablatura tablatura={conCapo} patron={PATRONES.pop} />);
    expect(container.querySelector('[data-acorde="0"] text')).toHaveTextContent(/^D$/);
    expect(container.querySelector('[data-acorde="0"] [data-forma]')).toHaveTextContent('(C)');
    // La forma va en su propia línea, debajo del cifrado: todo lo demás baja.
    expect(container.querySelector('[data-linea="0"]')).toHaveAttribute(
      'transform',
      'translate(0 14)',
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      expect.stringContaining('con el capo en el 2'),
    );
  });

  it('sin capo, el cifrado va solo', () => {
    const { container } = render(<Tablatura tablatura={tab(['D', 4])} patron={PATRONES.pop} />);
    expect(container.querySelector('[data-forma]')).toBeNull();
    expect(container.querySelector('[data-linea="0"]')).toHaveAttribute(
      'transform',
      'translate(0 0)',
    );
  });

  it('un número por cuerda que suena en cada golpe, y la flecha hacia donde va', () => {
    const { container } = render(<Tablatura tablatura={tab(['C', 4])} patron={PATRONES.pop} />);
    const golpes = container.querySelectorAll('[data-golpe]');
    expect(golpes).toHaveLength(6);
    // El primero, abajo y sobre las cinco que suenan; el tercero, arriba y en las agudas.
    expect(golpes[0]!.getAttribute('data-golpe')).toBe('abajo');
    expect([...golpes[0]!.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      '3',
      '2',
      '0',
      '1',
      '0',
    ]);
    expect(golpes[2]!.getAttribute('data-golpe')).toBe('arriba');
    expect(golpes[2]!.querySelectorAll('text')).toHaveLength(3);
    // El acento, más grueso.
    expect(golpes[0]!.querySelector('line')!.getAttribute('stroke-width')).toBe('2.4');
    expect(golpes[1]!.querySelector('line')!.getAttribute('stroke-width')).toBe('1.4');
  });

  it('el arpegio no lleva flecha, el apagado se escribe con una equis y el corto lleva su punto', () => {
    const { container, rerender } = render(
      <Tablatura tablatura={tab(['Am', 4])} patron={PATRONES.arpegio} />,
    );
    const arpegio = container.querySelector('[data-golpe="arpegio"]')!;
    expect(arpegio.querySelector('line')).toBeNull();
    expect(arpegio.querySelectorAll('text')).toHaveLength(1);

    rerender(<Tablatura tablatura={tab(['Am', 4])} patron={PATRONES.rumba} />);
    const apagado = container.querySelector('[data-golpe="apagado"]')!;
    expect([...apagado.querySelectorAll('text')].every((t) => t.textContent === 'x')).toBe(true);

    rerender(<Tablatura tablatura={tab(['Am', 4])} patron={PATRONES.skank} />);
    expect(container.querySelectorAll('[data-corto]')).toHaveLength(2);
  });

  it('el cifrado encima de cada acorde y la cejilla debajo', () => {
    const { container } = render(<Tablatura tablatura={tab(['C', 2], ['F', 2])} patron={null} />);
    expect(container.querySelector('[data-acorde="0"] text')).toHaveTextContent('C');
    expect(container.querySelector('[data-acorde="0"] [data-cejilla]')).toBeNull();
    expect(container.querySelector('[data-acorde="1"] [data-cejilla="1"]')).toHaveTextContent(
      'Cejilla 1',
    );
    // Sin patrón, un golpe por acorde.
    expect(container.querySelectorAll('[data-golpe]')).toHaveLength(2);
  });

  it('las cuerdas se cortan detrás de cada número para que se lea', () => {
    const { container } = render(<Tablatura tablatura={tab(['E', 4])} patron={null} />);
    // La sexta suena en E 022100: su línea va en dos trozos, antes y después del 0.
    expect(container.querySelectorAll('[data-cuerda="6"] line')).toHaveLength(2);
  });

  it('el swing se dice encima', () => {
    const { container, rerender } = render(
      <Tablatura tablatura={tab(['E7', 4])} patron={PATRONES.shuffle} />,
    );
    expect(container.querySelector('[data-swing]')).toHaveTextContent('Con swing');
    rerender(<Tablatura tablatura={tab(['E7', 4])} patron={PATRONES.rock} />);
    expect(container.querySelector('[data-swing]')).toBeNull();
  });

  /**
   * Iba alineado a la derecha en la banda del cifrado, y con dos acordes por
   * compás quedaba pegado al último de la línea. Ahora va en su propia banda,
   * encima: lo que se comprueba es que **ningún cifrado sube hasta ella**, con y
   * sin capo y en todos los estilos.
   */
  it('el swing tiene su banda y ningún cifrado la pisa, en ningún estilo, con y sin capo', () => {
    const acordes = ['C', 'Am', 'F', 'G', 'Dm', 'G7', 'Em', 'A7'].map((cifrado) =>
      acordeDeCifrado(cifrado, 2)!,
    );
    let conSwing = 0;
    for (const capo of [0, 2]) {
      for (const estilo of STYLE_IDS) {
        const patron = patronDelEstilo(estilo);
        const { container, unmount } = render(
          <Tablatura tablatura={digitarAcordes(acordes, { capo })} patron={patron} />,
        );
        const rotulo = container.querySelector('[data-swing]');
        expect(rotulo !== null).toBe(patron.swing === true);
        if (rotulo !== null) {
          conSwing += 1;
          // La base del rótulo, más lo que baja una letra de 12, contra lo más
          // alto de cada cifrado: su base menos lo que sube una letra de 16.
          const fondoDelRotulo = Number(rotulo.getAttribute('y')) + 3;
          for (const linea of container.querySelectorAll('[data-linea]')) {
            const bajada = Number(
              /translate\(0 ([\d.]+)\)/.exec(linea.getAttribute('transform')!)![1],
            );
            for (const cifrado of linea.querySelectorAll('[data-acorde] > text:first-child')) {
              const techo = bajada + Number(cifrado.getAttribute('y')) - 12;
              expect(techo).toBeGreaterThanOrEqual(fondoDelRotulo);
            }
          }
          // Y el dibujo crece lo que ocupa la banda: no se corta por abajo.
          const [, , , alto] = container.querySelector('svg')!.getAttribute('viewBox')!.split(' ');
          const sinSwing = render(
            <Tablatura tablatura={digitarAcordes(acordes, { capo })} patron={PATRONES.pop} />,
          );
          const [, , , altoSin] = sinSwing.container
            .querySelector('svg')!
            .getAttribute('viewBox')!
            .split(' ');
          expect(Number(alto) - Number(altoSin)).toBe(16);
          sinSwing.unmount();
        }
        unmount();
      }
    }
    expect(conSwing).toBeGreaterThan(0);
  });
});

describe('cuántos compases por línea', () => {
  it('sin medir, dos; o los que haya si es uno', () => {
    expect(compasesPorLinea(0, 200, 4)).toBe(2);
    expect(compasesPorLinea(0, 200, 1)).toBe(1);
  });

  it('a 390 de ancho caben dos en corcheas y uno en semicorcheas; en un escritorio, más', () => {
    const corcheas = 4 * anchoDelPulso(golpesDeLaTablatura(tab(['C', 4]), PATRONES.pop)) + 20;
    const semicorcheas = 4 * anchoDelPulso(golpesDeLaTablatura(tab(['C', 4]), PATRONES.funk)) + 20;
    expect(compasesPorLinea(358, corcheas, 8)).toBe(2);
    expect(compasesPorLinea(358, semicorcheas, 8)).toBe(1);
    expect(compasesPorLinea(1200, corcheas, 8)).toBeGreaterThanOrEqual(4);
    // Nunca más de los que hay, ni menos de uno.
    expect(compasesPorLinea(1200, corcheas, 3)).toBe(3);
    expect(compasesPorLinea(100, corcheas, 3)).toBe(1);
  });

  it('el pulso crece con el golpe más corto, y en negras no baja de 24', () => {
    expect(anchoDelPulso([])).toBe(24);
    expect(anchoDelPulso(golpesDeLaTablatura(tab(['C', 4]), PATRONES.negras))).toBe(24);
    expect(anchoDelPulso(golpesDeLaTablatura(tab(['C', 4]), PATRONES.pop))).toBe(32);
    expect(anchoDelPulso(golpesDeLaTablatura(tab(['C', 4]), PATRONES.funk))).toBe(64);
  });

  it('se parte en líneas al medir la caja, con la barra doble solo al final', () => {
    const medir = conObservador();
    const { container } = render(
      <Tablatura tablatura={tab(['C', 4], ['G', 4], ['Am', 4], ['F', 4])} patron={PATRONES.pop} />,
    );
    // Sin medir: dos por línea.
    expect(container.querySelectorAll('[data-linea]')).toHaveLength(2);
    medir(358);
    expect(container.querySelectorAll('[data-linea]')).toHaveLength(2);
    const svg = container.querySelector('svg')!;
    expect(Number(svg.getAttribute('width'))).toBeLessThanOrEqual(358);
    medir(1400);
    expect(container.querySelectorAll('[data-linea]')).toHaveLength(1);
  });
});

describe('las piezas de dibujo no leen estado', () => {
  it('ni la tablatura ni la partitura importan del estado, del audio ni de un feature', () => {
    for (const fichero of ['Tablatura.tsx', 'PartituraDeAcordes.tsx', 'grabado.ts']) {
      const fuente = readFileSync(join(__dirname, fichero), 'utf8');
      expect(fuente, fichero).not.toMatch(/from '@(state|audio|media|features|server)\//);
      expect(fuente, fichero).not.toMatch(/use[A-Z]\w*Store\b/);
    }
  });
});
