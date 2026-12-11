// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ALTO_DE_LA_TAB, BandaDeTab, ENTRE_CUERDAS, type BandaDeTabProps } from './TabDelPunteo';

/**
 * La tab de un sistema: lo que dibuja depende de lo que le pasa la partitura, y
 * aquí se fija qué hace con ello —cortar las cuerdas detrás de cada número,
 * decir el capo, marcar lo que no cabe y elegir la nota al pulsarla—.
 */
function pintar(props: Partial<BandaDeTabProps> = {}) {
  const onElegir = vi.fn();
  const onFuera = vi.fn();
  const { container } = render(
    <svg onClick={onFuera}>
      <BandaDeTab
        y={0}
        desde={4}
        hasta={300}
        barras={[150]}
        ultimo={false}
        capo={null}
        notas={[]}
        fuera={[]}
        elegida={null}
        onElegir={onElegir}
        {...props}
      />
    </svg>,
  );
  return { container, onElegir, onFuera };
}

const NOTA = { id: 'n1', x: 100, cuerda: 2, traste: 12, ancho: 40 };

describe('La tab de un sistema', () => {
  it('mide seis cuerdas y su aire', () => {
    expect(ALTO_DE_LA_TAB).toBeGreaterThan(5 * ENTRE_CUERDAS);
  });

  it('dice TAB al principio y no se lee en voz alta', () => {
    const { container } = pintar();
    const tab = container.querySelector('[data-tab]')!;

    expect(tab).toHaveAttribute('aria-hidden', 'true');
    expect(tab.textContent).toContain('TAB');
  });

  it('sin capo no dice nada del capo, y con capo lo dice con su palabra', () => {
    expect(pintar().container.textContent).not.toContain('Capo');
    expect(pintar({ capo: 3 }).container.textContent).toContain('Capo 3');
  });

  it('escribe el traste en su cuerda y corta la cuerda detras del numero', () => {
    const { container } = pintar({ notas: [NOTA] });

    expect(container.querySelector('[data-tab-nota="n1"]')!.textContent).toBe('12');
    // La segunda cuerda va en dos tramos; las demás, en uno.
    expect(container.querySelectorAll('[data-cuerda="2"] line')).toHaveLength(2);
    expect(container.querySelectorAll('[data-cuerda="1"] line')).toHaveLength(1);
  });

  it('la elegida se pinta de laton', () => {
    const { container } = pintar({ notas: [NOTA], elegida: 'n1' });

    expect(container.querySelector('[data-tab-nota="n1"] text')).toHaveClass('fill-brass-bright');
  });

  it('pulsar el numero elige la nota y no escribe en la partitura', () => {
    const { container, onElegir, onFuera } = pintar({ notas: [NOTA] });

    fireEvent.click(container.querySelector('[data-tab-nota="n1"] rect')!);

    expect(onElegir).toHaveBeenCalledWith('n1');
    expect(onFuera).not.toHaveBeenCalled();
  });

  it('una nota corta se coge por veinticuatro de ancho', () => {
    const { container } = pintar({ notas: [{ ...NOTA, ancho: 6 }] });

    expect(container.querySelector('[data-tab-nota="n1"] rect')).toHaveAttribute('width', '24');
  });

  it('lo que no cabe va con una flecha hacia donde se sale, y se puede elegir', () => {
    const { container, onElegir, onFuera } = pintar({
      fuera: [
        { id: 'grave', x: 60, grave: true },
        { id: 'aguda', x: 200, grave: false },
      ],
      elegida: 'aguda',
    });

    expect(container.querySelector('[data-tab-fuera="grave"]')!.textContent).toBe('↓');
    expect(container.querySelector('[data-tab-fuera="aguda"]')!.textContent).toBe('↑');
    expect(container.querySelector('[data-tab-fuera="aguda"]')).toHaveClass('text-brass-bright');
    // Las seis cuerdas se cortan en los dos huecos.
    expect(container.querySelectorAll('[data-cuerda="6"] line')).toHaveLength(3);

    fireEvent.click(container.querySelectorAll('[data-tab-fuera="grave"] rect')[1]!);
    expect(onElegir).toHaveBeenCalledWith('grave');
    expect(onFuera).not.toHaveBeenCalled();
  });

  it('dos marcas que se pisan no dejan un tramo al reves', () => {
    const { container } = pintar({
      notas: [
        { ...NOTA, id: 'a', x: 100, cuerda: 1 },
        { ...NOTA, id: 'b', x: 104, cuerda: 1 },
      ],
    });

    const tramos = [...container.querySelectorAll('[data-cuerda="1"] line')].map((linea) => [
      Number(linea.getAttribute('x1')),
      Number(linea.getAttribute('x2')),
    ]);
    expect(tramos.every(([a, b]) => b! > a!)).toBe(true);
  });

  it('el ultimo sistema acaba en barra final, y los demas no', () => {
    const gruesas = (ultimo: boolean) =>
      pintar({ ultimo }).container.querySelectorAll('line[stroke-width="3"]').length;

    expect(gruesas(true)).toBe(1);
    expect(gruesas(false)).toBe(0);
  });
});

/** Lo que la teoría propone cambiar va en verde, y lo elegido manda (adr/0194). */
describe('Lo propuesto en la tab', () => {
  const ACORDE = { id: 'a', x: 100, trastes: [null, 3, 2, 0, 1, 0], dudoso: true };

  it('la columna y el número van en verde, aunque el acorde sea dudoso', () => {
    const { container } = pintar({
      acordes: [ACORDE],
      notas: [NOTA],
      conPropuesta: new Set(['a', 'n1']),
    });

    expect(container.querySelector('[data-tab-acorde="a"] text')!.getAttribute('class')).toContain(
      'fill-tube-bright',
    );
    expect(container.querySelector('[data-tab-nota="n1"] text')!.getAttribute('class')).toContain(
      'fill-tube-bright',
    );
  });

  it('lo elegido sigue en latón', () => {
    const { container } = pintar({
      acordes: [ACORDE],
      acordeElegido: 'a',
      conPropuesta: new Set(['a']),
    });

    expect(container.querySelector('[data-tab-acorde="a"] text')!.getAttribute('class')).toContain(
      'fill-brass-bright',
    );
  });
});
