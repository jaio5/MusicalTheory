// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { citasDe } from '@core/music';

import { ConsejoDeMusico } from './ConsejoDeMusico';

/** El consejo de músico de Ideas (adr/0196): la frase, quién, dónde y otra. */
afterEach(() => {
  vi.useRealTimers();
});

describe('el consejo de músico', () => {
  it('dice la frase, el original en su idioma, quién y dónde', () => {
    // El 1 de enero es el día 1: la segunda del estilo.
    vi.useFakeTimers({ now: new Date(2026, 0, 1, 12) });
    render(<ConsejoDeMusico estilo="jazz" />);
    const cita = citasDe('jazz')[1]!;

    const figura = document.querySelector('figure')!;
    expect(figura).toHaveAttribute('data-cita', cita.id);
    expect(screen.getByText(`«${cita.texto}»`)).toBeInTheDocument();
    expect(screen.getByText(cita.original!.texto)).toHaveAttribute('lang', 'en');
    expect(figura).toHaveTextContent(
      `${cita.autor}, citado en ${cita.fuente}. La traducción es nuestra.`,
    );
  });

  it('«Otra» pasa a la siguiente, y la que está en español no dice traducción', () => {
    vi.useFakeTimers({ now: new Date(2026, 0, 1, 12) });
    render(<ConsejoDeMusico estilo="flamenco" />);
    const lista = citasDe('flamenco');
    expect(document.querySelector('figure')).toHaveAttribute('data-cita', lista[1]!.id);
    for (let vez = 0; vez < lista.length - 1; vez++) {
      fireEvent.click(screen.getByRole('button', { name: 'Otra' }));
    }
    const figura = document.querySelector('figure')!;
    expect(figura).toHaveAttribute('data-cita', 'paco-tradicion');
    expect(figura).not.toHaveTextContent('traducción');
    expect(figura.querySelector('[lang]')).toBeNull();
    expect(figura).toHaveTextContent('Paco de Lucía, citado en El País');
  });

  it('la que es de una entrevista suya dice «en»', () => {
    vi.useFakeTimers({ now: new Date(2026, 0, 1, 12) });
    render(<ConsejoDeMusico estilo="folk" />);
    while (document.querySelector('figure')!.getAttribute('data-cita') !== 'dylan-las-rimas') {
      fireEvent.click(screen.getByRole('button', { name: 'Otra' }));
    }
    expect(document.querySelector('figure')).toHaveTextContent('Bob Dylan, en Paul Zollo');
  });
});
