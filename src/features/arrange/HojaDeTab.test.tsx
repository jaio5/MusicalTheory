// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  EMPTY_ARRANGEMENT,
  pitchClassFromName,
  writtenBlock,
  type Block,
  type LeadNote,
} from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';

import { crearReloj } from './cabezal';
import { HojaDeTab } from './HojaDeTab';

/**
 * La hoja en tablatura (adr/0193): los cifrados encima y la tab debajo, sin
 * pentagrama. Se fija lo que se lee —qué va en la tab según haya punteo o no—
 * y lo que se hace —elegir un acorde o una nota, con el ratón y con el teclado—.
 */
function pintar(props: Partial<React.ComponentProps<typeof HojaDeTab>> = {}) {
  const manos = { onSelectBlock: vi.fn(), onBlockKeyDown: vi.fn(), onSelect: vi.fn() };
  const { container } = render(
    <HojaDeTab
      notes={[]}
      blocks={[writtenBlock('a', 'vi', 4), writtenBlock('b', 'IV', 4)]}
      bars={2}
      beatsPerBar={4}
      tonic={pitchClassFromName('C')}
      mode="major"
      partName="Estrofa"
      partId="estrofa"
      selectedNoteId={null}
      selectedBlockId={null}
      {...manos}
      {...props}
    />,
  );
  return { ...manos, container, svg: container.querySelector('[data-hoja-de-tab]')! };
}

const DUDOSO: Block = {
  ...writtenBlock('b', 'IV', 4),
  source: 'heard',
  confidence: 0.01,
  alternatives: ['ii'],
};

const NOTAS: LeadNote[] = [
  { id: 'do', start: 0, length: 1, offset: 0 },
  { id: 'mi', start: 1, length: 1, offset: 2 },
];

describe('La hoja en tablatura', () => {
  it('sin punteo, los acordes con su forma y su cifrado encima', () => {
    const { container, svg } = pintar();

    expect(svg).toHaveAttribute('aria-label', 'Tablatura de Estrofa: 2 acordes');
    const am = container.querySelector('[data-tab-acorde="a"]')!;
    expect([...am.querySelectorAll('text')].map((t) => t.textContent).join('')).toBe('02210');
    expect(screen.getByRole('button', { name: 'Am, grado vi, 4 pulsos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'F, grado IV, 4 pulsos' })).toBeInTheDocument();
  });

  it('con punteo, la tab es la del punteo y el grupo cuenta notas', () => {
    const { container, svg } = pintar({ notes: NOTAS });

    expect(svg).toHaveAttribute('aria-label', 'Tablatura de Estrofa: 2 notas');
    expect(container.querySelector('[data-tab-acorde]')).toBeNull();
    expect(container.querySelector('[data-tab-nota="do"]')).not.toBeNull();
  });

  it('en otra afinación, los trastes son los de sus cuerdas', () => {
    const trastesDe = (container: HTMLElement, que: string) =>
      [...container.querySelector(que)!.querySelectorAll('text')]
        .map((t) => t.textContent)
        .join('');
    // Un Mi2 en Do mayor: la sexta al aire, y en Drop D su traste 2.
    const mi: LeadNote[] = [{ id: 'mi', start: 0, length: 1, offset: -20 }];
    const estandar = pintar({ notes: mi });
    expect(trastesDe(estandar.container, '[data-tab-nota="mi"]')).toBe('0');
    estandar.container.remove();

    useArrangementStore.setState({ arrangement: { parts: [], afinacion: 'dropD' } });
    try {
      expect(trastesDe(pintar({ notes: mi }).container, '[data-tab-nota="mi"]')).toBe('2');
      // Y el Mi menor, que usa la sexta, la pisa en el 2 en vez de dejarla al aire.
      const { container } = pintar({ blocks: [writtenBlock('e', 'iii', 4)], bars: 1 });
      expect(trastesDe(container, '[data-tab-acorde="e"]')).not.toBe('022000');
    } finally {
      useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT });
    }
  });

  it('una nota o un acorde, en singular', () => {
    expect(pintar({ notes: [NOTAS[0]!] }).svg).toHaveAttribute(
      'aria-label',
      'Tablatura de Estrofa: 1 nota',
    );
    expect(pintar({ blocks: [writtenBlock('a', 'I', 4)] }).svg.getAttribute('aria-label')).toBe(
      'Tablatura de Estrofa: 1 acorde',
    );
  });

  it('el capo se dice en el grupo y encima de la tab', () => {
    const { container, svg } = pintar({ capo: 3 });

    expect(svg).toHaveAttribute('aria-label', 'Tablatura de Estrofa: 2 acordes, capo 3');
    expect(container.textContent).toContain('Capo 3');
  });

  it('sin acordes ni notas no dice capo aunque lo haya', () => {
    const { svg } = pintar({ blocks: [], capo: 3 });

    expect(svg).toHaveAttribute('aria-label', 'Tablatura de Estrofa: 0 acordes');
  });

  it('lo que el punteo no alcanza con el capo sale fuera de la tab', () => {
    const { container } = pintar({
      notes: [{ id: 'grave', start: 0, length: 1, offset: -20 }],
      capo: 2,
    });

    expect(container.querySelector('[data-tab-fuera="grave"]')!.textContent).toBe('↓');
  });

  it('el dudoso lleva su interrogante y lo dice', () => {
    const { container } = pintar({ blocks: [writtenBlock('a', 'vi', 4), DUDOSO] });

    expect(screen.getByRole('button', { name: 'F, grado IV, 4 pulsos, dudoso' })).toHaveTextContent(
      'F?',
    );
    expect(container.querySelector('[data-tab-acorde="b"] text')!.getAttribute('class')).toContain(
      'fill-brass',
    );
  });

  it('el elegido se enciende en el cifrado y en la tab', () => {
    const { container } = pintar({ selectedBlockId: 'a' });

    const cifrado = screen.getByRole('button', { name: /^Am/ });
    expect(cifrado).toHaveAttribute('aria-pressed', 'true');
    expect(cifrado.getAttribute('class')).toContain('text-brass-bright');
    expect(container.querySelector('[data-tab-acorde="a"] text')!.getAttribute('class')).toContain(
      'fill-brass-bright',
    );
  });

  it('pulsar un cifrado o su columna elige el acorde', () => {
    const { container, onSelectBlock } = pintar();

    fireEvent.click(screen.getByRole('button', { name: /^F/ }));
    expect(onSelectBlock).toHaveBeenLastCalledWith('b');
    fireEvent.click(container.querySelector('[data-tab-acorde="a"] rect')!);
    expect(onSelectBlock).toHaveBeenLastCalledWith('a');
  });

  it('con el teclado: Intro y Espacio lo eligen, lo demás va al lienzo', () => {
    const { onSelectBlock, onBlockKeyDown } = pintar();
    const am = screen.getByRole('button', { name: /^Am/ });

    fireEvent.keyDown(am, { key: 'Enter' });
    fireEvent.keyDown(am, { key: ' ' });
    expect(onSelectBlock).toHaveBeenCalledTimes(2);
    expect(onBlockKeyDown).not.toHaveBeenCalled();

    fireEvent.keyDown(am, { key: 'ArrowRight' });
    expect(onBlockKeyDown).toHaveBeenCalledWith(expect.anything(), 'a');
  });

  it('pulsar un número del punteo elige su nota', () => {
    const { container, onSelect } = pintar({ notes: NOTAS });

    fireEvent.click(container.querySelector('[data-nota="mi"] rect')!);
    expect(onSelect).toHaveBeenCalledWith('mi');
  });

  it('cada nota se alcanza con el teclado y dice qué es y dónde se toca', () => {
    const { onSelect } = pintar({ notes: NOTAS, selectedNoteId: 'do' });
    const notas = screen.getAllByRole('button', { name: /en el pulso/ });

    expect(notas).toHaveLength(2);
    expect(notas[0]).toHaveAttribute('tabindex', '0');
    expect(notas[0]).toHaveAttribute('aria-pressed', 'true');
    expect(notas[0]!.getAttribute('aria-label')).toMatch(
      /^C3, 1 pulso, en el pulso 0, cuerda \d, traste \d+$/,
    );

    fireEvent.keyDown(notas[1]!, { key: 'Enter' });
    fireEvent.keyDown(notas[1]!, { key: 'ArrowUp' });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('mi');
  });

  it('una nota que no cabe lo dice, y una dudosa también', () => {
    pintar({
      notes: [{ id: 'grave', start: 0, length: 1, offset: -20, clarity: 0.01 }],
      capo: 2,
    });

    expect(screen.getByRole('button', { name: /en el pulso/ }).getAttribute('aria-label')).toMatch(
      /no cabe en la guitarra, dudosa$/,
    );
  });

  it('con el capo en el 9, el acorde sin forma va con su «?» y se dice', () => {
    const { container } = pintar({ capo: 9 });

    expect(container.querySelector('[data-tab-sin-forma]')).not.toBeNull();
    expect(container.querySelector('[data-sin-forma]')!.textContent).toContain('Baja el capo');
  });

  it('en un teléfono se parte en sistemas, y cada cifrado cae en el suyo', () => {
    const observadores: Array<(e: unknown) => void> = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (e: unknown) => void) {
          observadores.push(cb);
        }
        observe() {}
        disconnect() {}
      },
    );
    const bloques = Array.from({ length: 4 }, (_, i) => writtenBlock(`b${i}`, 'I', 4));
    const { container } = pintar({ blocks: bloques, bars: 4 });
    act(() => observadores[0]?.([{ contentRect: { width: 364 } }]));
    vi.unstubAllGlobals();

    const sistemas = container.querySelectorAll('[data-sistema]');
    expect(sistemas).toHaveLength(2);
    expect(sistemas[1]!.getAttribute('transform')).toMatch(/^translate\(0 /);
    expect(container.querySelector('[data-bloque="b0"]')!.getAttribute('transform')).toBeNull();
    expect(container.querySelector('[data-bloque="b3"]')!.getAttribute('transform')).toMatch(
      /^translate\(0 /,
    );
  });

  it('mientras suena, la raya cruza la tab en su pulso', () => {
    const correr = conFotogramas();
    const reloj = crearReloj();
    const { container } = pintar({ reloj });

    act(() =>
      reloj.cambiarA({
        pulso: 4,
        cuando: performance.now(),
        msPorPulso: 1e9,
        tramos: [{ partId: 'estrofa', desde: 0, pulsos: 8 }],
      }),
    );
    correr();
    vi.unstubAllGlobals();

    const raya = container.querySelector('[data-raya-que-suena]')!;
    expect(raya).toHaveAttribute('visibility', 'visible');
    expect(Number(raya.getAttribute('y2'))).toBeGreaterThan(Number(raya.getAttribute('y1')));
  });
});

/** Un fotograma de la raya, dado a mano: se guarda el que pide y se corre uno. */
function conFotogramas() {
  const pedidos: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (fotograma: FrameRequestCallback) => {
    pedidos.push(fotograma);
    return pedidos.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return () => pedidos.splice(0).forEach((fotograma) => fotograma(0));
}
