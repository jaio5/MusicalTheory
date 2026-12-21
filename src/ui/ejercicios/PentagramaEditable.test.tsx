// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  keySignature,
  nombreConOctava,
  pitchClassFromName,
  type KeySignature,
  type NotaEscrita,
} from '@core/music';

import { PentagramaEditable } from './PentagramaEditable';

const DO4: NotaEscrita = { letter: 'C', alter: 0, octave: 4 };

/** Con su estado, como lo monta la lección. */
function Montado({
  inicial = [DO4, null, null],
  armadura,
  onCambiar = () => {},
  corregida = null,
}: {
  readonly inicial?: readonly (NotaEscrita | null)[];
  readonly armadura?: KeySignature;
  readonly onCambiar?: (notas: readonly (NotaEscrita | null)[]) => void;
  readonly corregida?: { readonly buenas: readonly boolean[] } | null;
}) {
  const [notas, setNotas] = useState(inicial);
  return (
    <PentagramaEditable
      clave="sol"
      armadura={armadura}
      notas={notas}
      fijas={1}
      nombreDe={(nota) => nombreConOctava(nota, 'cientifica')}
      corregida={corregida}
      onCambiar={(nuevas) => {
        setNotas(nuevas);
        onCambiar(nuevas);
      }}
    />
  );
}

const casilla = (indice: number) => screen.getAllByRole('spinbutton')[indice]!;

describe('el pentagrama en el que se escribe', () => {
  it('cada nota es una casilla que dice lo escrito y su sitio; la dada no se cambia', async () => {
    const onCambiar = vi.fn();
    render(<Montado onCambiar={onCambiar} />);

    expect(casilla(0)).toHaveAccessibleName('Nota 1 de 3, dada');
    expect(casilla(0)).toHaveAttribute(
      'aria-valuetext',
      'C4, en la primera línea adicional por debajo',
    );
    expect(casilla(0)).toHaveAttribute('aria-readonly', 'true');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'vacía');
    // Se empieza en la primera que se escribe.
    expect(casilla(1)).toHaveAttribute('tabindex', '0');

    casilla(0).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(onCambiar).not.toHaveBeenCalled();
  });

  it('con el teclado: una letra la pone cerca de la anterior, las flechas la mueven y la alteran', async () => {
    const onCambiar = vi.fn();
    render(<Montado onCambiar={onCambiar} />);
    casilla(1).focus();

    await userEvent.keyboard('e');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'E4, en la primera línea');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'G4, en la segunda línea');
    await userEvent.keyboard('{ArrowDown}+');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'F#4, en el primer espacio');
    await userEvent.keyboard('-');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'Fb4, en el primer espacio');
    await userEvent.keyboard('0');
    expect(casilla(1)).toHaveAttribute('aria-valuenow', '1');

    // A la derecha: vacía, y la flecha arriba la pone donde iba la de antes.
    await userEvent.keyboard('{ArrowRight}');
    expect(casilla(2)).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(casilla(2)).toHaveAttribute('aria-valuetext', 'F4, en el primer espacio');
    await userEvent.keyboard('{Backspace}');
    expect(casilla(2)).toHaveAttribute('aria-valuetext', 'vacía');
    await userEvent.keyboard('#');
    expect(casilla(2)).toHaveAttribute('aria-valuetext', 'vacía');
    await userEvent.keyboard('{Home}');
    expect(casilla(0)).toHaveFocus();
    await userEvent.keyboard('{End}{Delete}x');
    expect(casilla(2)).toHaveFocus();
    // Una tecla con Control no es para esto.
    await userEvent.keyboard('{Control>}c{/Control}');
    expect(casilla(2)).toHaveAttribute('aria-valuetext', 'vacía');
    expect(onCambiar).toHaveBeenLastCalledWith([DO4, { letter: 'F', alter: 0, octave: 4 }, null]);
  });

  it('una letra se escribe con la armadura, y sin nota antes va al centro', async () => {
    render(
      <Montado inicial={[null, null]} armadura={keySignature(pitchClassFromName('D'), 'major')} />,
    );
    // Sin dada (fijas = 1 pero la primera está vacía): la segunda no tiene de dónde salir.
    casilla(1).focus();
    await userEvent.keyboard('f');
    expect(casilla(1)).toHaveAttribute('aria-valuetext', 'F#4, en el primer espacio');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(casilla(0)).toHaveFocus();
  });

  it('el doble sostenido solo se ofrece donde la sensible lo pide: cinco sostenidos o más', async () => {
    const { unmount } = render(
      <Montado armadura={keySignature(pitchClassFromName('E'), 'major')} />,
    );
    expect(screen.queryByRole('button', { name: '𝄪, Doble sostenido' })).toBeNull();
    unmount();

    // Sol♯ menor: cinco sostenidos, y su sensible es Fa doble sostenido.
    const onCambiar = vi.fn();
    render(
      <Montado
        inicial={[DO4, null]}
        armadura={keySignature(pitchClassFromName('G#'), 'minor')}
        onCambiar={onCambiar}
      />,
    );
    casilla(1).focus();
    await userEvent.keyboard('f');
    await userEvent.click(screen.getByRole('button', { name: '𝄪, Doble sostenido' }));
    expect(onCambiar).toHaveBeenLastCalledWith([DO4, { letter: 'F', alter: 2, octave: 4 }]);
  });

  it('con los botones se escribe igual, y se dice lo escrito', async () => {
    render(<Montado />);
    const boton = (nombre: string) => screen.getByRole('button', { name: nombre });
    expect(boton('♯, Sostenido')).toBeDisabled();

    await userEvent.click(boton('Subir'));
    expect(casilla(1)).toHaveAttribute(
      'aria-valuetext',
      'C4, en la primera línea adicional por debajo',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Nota 2: C4, en la primera línea adicional por debajo.',
    );
    await userEvent.click(boton('Bajar'));
    await userEvent.click(boton('♭, Bemol'));
    expect(casilla(1)).toHaveAttribute(
      'aria-valuetext',
      'Bb3, debajo de la primera línea adicional por debajo',
    );
    await userEvent.click(boton('♮, Becuadro'));
    await userEvent.click(boton('♯, Sostenido'));
    expect(casilla(1)).toHaveAttribute(
      'aria-valuetext',
      'B#3, debajo de la primera línea adicional por debajo',
    );
    await userEvent.click(boton('Borrar'));
    expect(screen.getByRole('status')).toHaveTextContent('Nota 2: borrada.');
    await userEvent.click(boton('Siguiente'));
    expect(casilla(2)).toHaveFocus();
    await userEvent.click(boton('Anterior'));
    await userEvent.click(boton('Anterior'));
    expect(casilla(0)).toHaveFocus();
    expect(boton('Subir')).toBeDisabled();
  });

  it('con el dedo, la nota va a la altura pulsada', () => {
    render(<Montado />);
    const cuadro = casilla(2);
    // Sin caja medida (la de jsdom mide cero) solo se elige la casilla.
    fireEvent.pointerDown(cuadro, { clientY: 10 });
    expect(cuadro).toHaveAttribute('aria-valuetext', 'vacía');

    // Alto del pentagrama: 18 pasos de 6 px. El tercer espacio (paso 5) cae a 48 px.
    cuadro.getBoundingClientRect = () =>
      ({ top: 0, height: 108, left: 0, width: 48, right: 48, bottom: 108 }) as DOMRect;
    fireEvent.pointerDown(cuadro, { clientY: 48 });
    expect(cuadro).toHaveAttribute('aria-valuetext', 'C5, en el tercer espacio');
    // Fuera de lo que se ve, se queda en el borde.
    fireEvent.pointerDown(cuadro, { clientY: 0 });
    expect(cuadro).toHaveAttribute('aria-valuenow', '11');
  });

  it('corregida, cada casilla lleva su marca y ya no se escribe', async () => {
    const onCambiar = vi.fn();
    const { container } = render(
      <Montado
        inicial={[DO4, { letter: 'D', alter: 0, octave: 4 }, null]}
        corregida={{ buenas: [true, true, false] }}
        onCambiar={onCambiar}
      />,
    );
    expect(container.querySelector('[data-nota="1"] [data-marca="bien"]')).not.toBeNull();
    expect(container.querySelector('[data-hueco="2"] [data-marca="mal"]')).not.toBeNull();
    expect(container.querySelector('[data-nota="0"] [data-marca]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Subir' })).toBeNull();
    casilla(1).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(onCambiar).not.toHaveBeenCalled();
  });
});
