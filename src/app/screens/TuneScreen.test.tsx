// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSessionStore } from '@state/session-store';

import { TuneScreen } from './TuneScreen';

/**
 * Afinar y nada más.
 *
 * Aquí no hay tonalidad, ni acordes, ni sugerencias, y eso es lo que se prueba:
 * quien viene a afinar viene a eso, y cada cosa de más es una cosa que estorba.
 * Un test que mira lo que **no** está es lo único que impide que esta pantalla
 * se vuelva a llenar poco a poco.
 */

describe('La pantalla de afinar', () => {
  it('tiene la afinación y el afinador', () => {
    render(<TuneScreen />);

    expect(screen.getByRole('heading', { name: 'Herramientas' })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/afinaci/i).length).toBeGreaterThan(0);
  });

  it('y no tiene nada de teoría', () => {
    render(<TuneScreen />);

    const texto = document.body.textContent ?? '';

    expect(texto).not.toMatch(/tonalidad/i);
    expect(texto).not.toMatch(/acorde/i);
    expect(texto).not.toMatch(/sugerenc/i);
  });
});

describe('mientras el micro está abierto', () => {
  /**
   * **La afinación es una línea plegada, escuchando y parada** (adr/0144). Se
   * elige una vez; abierta se llevaba media pantalla al lado de las cuerdas, y
   * plegada solo cuando se escuchaba cambiaba de forma justo al pulsar.
   */
  it('la afinacion va plegada en una linea, y las cuerdas a la vista', () => {
    useSessionStore.getState().actions.setListening('listening');
    const { unmount } = render(<TuneScreen />);

    expect(screen.getByText('Afinación:')).toBeInTheDocument();
    expect(document.querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByRole('list', { name: 'Cuerdas de la afinación' })).toBeInTheDocument();

    unmount();
    useSessionStore.getState().actions.reset();
    render(<TuneScreen />);

    expect(document.querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByRole('list', { name: 'Cuerdas de la afinación' })).toBeInTheDocument();
  });

  /**
   * **Parada, el botón y nada más**: ni la tarjeta del vacío, ni su dibujo, ni
   * sus treinta palabras. Lo que se va a hacer lo dicen las cuerdas.
   */
  it('parada no lleva tarjeta ni vacio, solo el boton', () => {
    useSessionStore.getState().actions.reset();
    const { container } = render(<TuneScreen />);

    expect(screen.getByRole('button', { name: /escuchar la guitarra/i })).toBeInTheDocument();
    expect(screen.queryByText(/necesitamos oírte/i)).not.toBeInTheDocument();
    expect(container.querySelector('.superficie')).toBeNull();
    // Y lo que señala el recorrido sigue ahí.
    expect(container.querySelector('[data-tour="afinar-afinador"]')).not.toBeNull();
  });
  /**
   * **Escuchando se queda arriba**, y parada se centra
   * ([adr/0061](../../../docs/adr/0061-el-afinador-no-se-mueve-mientras-escucha.md)).
   * Centrado, cada cosa que crecía dentro movía la nota entera: es lo que medía
   * entre 0,19 y 0,31 de CLS.
   */
  it('escuchando no se centra, para que la nota no se mueva sola', () => {
    useSessionStore.getState().actions.setListening('listening');
    const { container, unmount } = render(<TuneScreen />);
    expect(container.querySelector('.my-auto')).toBeNull();

    unmount();
    useSessionStore.getState().actions.reset();
    const parada = render(<TuneScreen />);
    expect(parada.container.querySelector('.my-auto')).not.toBeNull();
    parada.unmount();

    // Y se recoloca al pedir el micro, no al tenerlo: lo que se mueve pasado el
    // medio segundo del clic cuenta como salto aunque lo haya pedido quien pulsa.
    useSessionStore.getState().actions.setListening('requesting');
    const pidiendo = render(<TuneScreen />);
    expect(pidiendo.container.querySelector('.my-auto')).toBeNull();
  });

  it('escuchando la nota va arriba, las cuerdas debajo y la afinacion al final', () => {
    const antesDe = (a: Element, b: Element) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    const piezas = (container: HTMLElement) => ({
      mando: container.querySelector('[data-mando-del-afinador]')!,
      cuerdas: container.querySelector('[aria-label="Cuerdas de la afinación"]')!,
      afinacion: container.querySelector('details')!,
    });

    const parada = render(<TuneScreen />);
    const quieta = piezas(parada.container);
    expect(antesDe(quieta.cuerdas, quieta.afinacion)).toBe(true);
    expect(antesDe(quieta.afinacion, quieta.mando)).toBe(true);
    parada.unmount();

    useSessionStore.getState().actions.setListening('listening');
    const { container } = render(<TuneScreen />);
    const sonando = piezas(container);
    const nota = container.querySelector('section[aria-label="Afinador"] > .grid')!;
    expect(antesDe(nota, sonando.cuerdas)).toBe(true);
    expect(antesDe(sonando.cuerdas, sonando.mando)).toBe(true);
    expect(antesDe(sonando.mando, sonando.afinacion)).toBe(true);
    expect(container.querySelectorAll('[aria-label="Cuerdas de la afinación"]')).toHaveLength(1);
  });

  it('al cambiar de orden no se desmonta nada: ni las cuerdas ni la afinacion abierta', () => {
    const { container } = render(<TuneScreen />);
    const cuerdas = container.querySelector('[aria-label="Cuerdas de la afinación"]');
    const afinacion = container.querySelector('details')!;
    fireEvent.click(afinacion.querySelector('summary')!);
    act(() => useSessionStore.getState().actions.setListening('listening'));
    expect(container.querySelector('[aria-label="Cuerdas de la afinación"]')).toBe(cuerdas);
    expect(container.querySelector('details')).toBe(afinacion);
    act(() => useSessionStore.getState().actions.setListening('idle'));
    expect(container.querySelector('[aria-label="Cuerdas de la afinación"]')).toBe(cuerdas);
  });
});

/**
 * Tres herramientas y una a la vista (adr/0211). El metrónomo y la cejilla llegan
 * en diferido: por eso se esperan.
 */
describe('las pestañas de las herramientas', () => {
  it('se entra por el afinador, que es la marcada', () => {
    useSessionStore.getState().actions.reset();
    render(<TuneScreen />);

    const pestanas = screen.getByRole('group', { name: 'Herramientas' });
    expect(pestanas.querySelectorAll('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Afinador' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('region', { name: 'Metrónomo' })).not.toBeInTheDocument();
  });

  it('el metronomo sale al pedirlo y el afinador se esconde sin desmontarse', async () => {
    const { container } = render(<TuneScreen />);

    fireEvent.click(screen.getByRole('button', { name: 'Metrónomo' }));

    expect(await screen.findByRole('region', { name: 'Metrónomo' })).toBeInTheDocument();
    expect(container.querySelector('[data-tour="afinar-afinador"]')).toHaveAttribute('hidden');
    expect(container.querySelector('[data-tour="afinar-afinador"]')).not.toHaveClass('flex');
  });

  it('la cejilla tambien, y se vuelve al afinador', async () => {
    const { container } = render(<TuneScreen />);

    fireEvent.click(screen.getByRole('button', { name: 'Cejilla' }));
    expect(await screen.findByRole('region', { name: 'Cejilla' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Afinador' }));

    expect(screen.queryByRole('region', { name: 'Cejilla' })).not.toBeInTheDocument();
    expect(container.querySelector('[data-tour="afinar-afinador"]')).not.toHaveAttribute('hidden');
  });
});
