// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSessionStore } from '@state/session-store';

import { PresentacionDeUnidad } from './PresentacionDeUnidad';

const PRESENTACION = {
  resumen: 'Siete nombres y unas alteraciones que los mueven.',
  contenidos: ['Los siete nombres', 'Sostenido y bemol', 'Tono y semitono'],
};

function pintar(props: Partial<Parameters<typeof PresentacionDeUnidad>[0]> = {}) {
  return render(
    <PresentacionDeUnidad
      presentacion={PRESENTACION}
      queViene="Luego suena y lo dices tú."
      onEmpezar={() => {}}
      {...props}
    />,
  );
}

beforeEach(() => {
  useSessionStore.getState().actions.reset();
});

/**
 * Lo que se cuenta antes de empezar. La lista es la promesa: lo que luego se
 * pregunta, así que tiene que estar entera y en su orden.
 */
describe('la presentación de una unidad', () => {
  it('dice de qué va, qué entra y qué viene después', () => {
    pintar();

    expect(screen.getByText(PRESENTACION.resumen)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(
      PRESENTACION.contenidos,
    );
    expect(screen.getByText('Luego suena y lo dices tú.')).toBeInTheDocument();
  });

  /**
   * Sin título, sin rótulo y sin tarjeta (adr/0146): el título es el de la
   * cabecera, «En esta unidad» sobraba encima de la lista, y el relieve es para
   * lo que se mira de cerca, no para un texto que se lee una vez.
   */
  it('no repite el título ni rotula la lista, y va sobre el fondo', () => {
    const { container } = pintar();

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByText('En esta unidad')).not.toBeInTheDocument();
    expect(container.querySelector('[class*="superficie"]')).toBeNull();
    expect(container.firstElementChild).toHaveClass('max-w-prose');
  });

  it('lo que viene después solo se dice si se lo pasan', () => {
    render(<PresentacionDeUnidad presentacion={PRESENTACION} onEmpezar={() => {}} />);

    expect(screen.getAllByRole('paragraph')).toHaveLength(1);
  });

  it('empezar avisa a quien la monta', async () => {
    const empezar = vi.fn();
    pintar({ onEmpezar: empezar });

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(empezar).toHaveBeenCalledOnce();
  });

  it('la segunda salida solo sale si se la pasan', async () => {
    const atajo = vi.fn();
    const { unmount } = pintar();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    unmount();

    pintar({ atajo: { etiqueta: 'Ir directo', onClick: atajo } });
    await userEvent.click(screen.getByRole('button', { name: 'Ir directo' }));

    expect(atajo).toHaveBeenCalledOnce();
  });

  /**
   * No pide tonalidad: lo de después se escribe en Do mayor si no hay ninguna, y
   * preguntar por ella antes de saber de qué va la unidad era pedir a ciegas.
   */
  it('no ofrece tonalidades: la unidad no la pide', () => {
    pintar();

    expect(screen.queryByRole('button', { name: 'C mayor' })).not.toBeInTheDocument();
  });
});
