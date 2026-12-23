// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  findNote,
  pitchClassFromName,
  writtenBlock,
  type LeadNote,
  type PitchClass,
} from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { elegirNumeracion } from '@state/numeracion';

import { LoElegido } from './LoElegido';

/**
 * La cuerda de la nota elegida: dónde se puede tocar, dónde la pone la tab y
 * cómo se fija o se devuelve a la aplicación. Lo demás del panel lo prueba el
 * lienzo entero.
 */
const DO = pitchClassFromName('C');

function conNota(note: Partial<LeadNote>, capo = 0, tonic: PitchClass = DO, conTab = true) {
  const { actions } = useArrangementStore.getState();
  actions.replace({
    parts: [
      {
        id: 'p',
        name: 'Estrofa',
        bars: 4,
        blocks: [],
        notes: [{ id: 'n', offset: 0, start: 0, length: 1, ...note }],
      },
    ],
  });
  actions.setCapo(capo);
  return render(
    <LoElegido
      tonic={tonic}
      mode="major"
      beatsPerBar={4}
      selectedNoteId="n"
      conTab={conTab}
      onSoltar={vi.fn()}
      onLlevado={vi.fn()}
    />,
  );
}

const cuerdaGuardada = () => findNote(useArrangementStore.getState().arrangement, 'n')?.note.cuerda;

beforeEach(() => {
  useArrangementStore.getState().actions.replace({ parts: [] });
});

describe('Dónde se toca la nota elegida', () => {
  it('salen todos los sitios del mastil, con el de la tab marcado', () => {
    conNota({});
    // El Do central es C3 en la de conservatorio, la de partida (adr/0177).
    const grupo = screen.getByRole('group', { name: 'Dónde se toca C3' });
    const sitios = [...grupo.querySelectorAll('button')];

    // El Do central: en la segunda, la tercera, la cuarta, la quinta y la sexta.
    expect(sitios.map((boton) => boton.getAttribute('aria-label'))).toEqual([
      'Cuerda 2, traste 1',
      'Cuerda 3, traste 5',
      'Cuerda 4, traste 10',
      'Cuerda 5, traste 15',
      'Cuerda 6, traste 20',
    ]);
    expect(screen.getByRole('button', { name: 'Cuerda 2, traste 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(grupo).toHaveTextContent('La elige la aplicación');
    expect(screen.queryByRole('button', { name: 'Que la elija la aplicación' })).toBeNull();
  });

  it('sin la tab a la vista no se ofrece', () => {
    conNota({}, 0, DO, false);

    expect(screen.queryByRole('group', { name: 'Dónde se toca C3' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Quitar C3' })).toBeInTheDocument();
    // Y en la científica, C4.
    act(() => elegirNumeracion('cientifica'));
    expect(screen.getByRole('button', { name: 'Quitar C4' })).toBeInTheDocument();
    act(() => elegirNumeracion('conservatorio'));
  });

  it('pulsar otro sitio fija esa cuerda', () => {
    conNota({});

    fireEvent.click(screen.getByRole('button', { name: 'Cuerda 3, traste 5' }));

    expect(cuerdaGuardada()).toBe(3);
    expect(screen.getByRole('button', { name: 'Cuerda 3, traste 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('La fijaste en la cuerda 3.')).toBeInTheDocument();
  });

  it('y se puede devolver a la aplicacion', () => {
    conNota({ cuerda: 3 });

    fireEvent.click(screen.getByRole('button', { name: 'Que la elija la aplicación' }));

    expect(cuerdaGuardada()).toBeUndefined();
  });

  it('una cuerda fijada que no llega se dice, con el capo si lo hay', () => {
    // La primera al aire es un Mi, más aguda que el Do: no llega. Con el capo
    // en el 2 tampoco la segunda, y va en la tercera.
    conNota({ cuerda: 1 }, 2);

    expect(
      screen.getByText(
        'Fijaste la cuerda 1, pero con el capo en el 2 no llega a esta nota: va en la 3.',
      ),
    ).toBeInTheDocument();
  });

  it('una nota mas grave que la guitarra no ofrece sitios y dice hacia donde llevarla', () => {
    conNota({ offset: -25 });

    expect(
      screen.getByText(
        'No cabe en la guitarra: es más grave que la sexta. Súbela para que salga en la tab.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Cuerda/ })).toBeNull();
  });

  it('y una mas aguda que el ultimo traste, con el capo puesto', () => {
    conNota({ offset: 24 }, 1, pitchClassFromName('B'));

    expect(
      screen.getByText(
        'No cabe en la guitarra con el capo en el 1: es más aguda que el traste 22. Bájala para que salga en la tab.',
      ),
    ).toBeInTheDocument();
  });
});

const notaGuardada = () => findNote(useArrangementStore.getState().arrangement, 'n')?.note;

/** El traste se escribe, y la nota se queda en su cuerda (adr/0210). */
describe('El traste de la nota elegida', () => {
  it('dice la cuerda y el traste, y el más la sube un traste en la misma cuerda', () => {
    conNota({});
    const mandos = screen.getByRole('group', { name: 'Traste de C3' });
    expect(mandos).toHaveTextContent('Cuerda 2, traste 1');

    fireEvent.click(screen.getByRole('button', { name: 'Un traste más' }));

    expect(notaGuardada()).toMatchObject({ offset: 1, cuerda: 2 });
    expect(screen.getByText('Cuerda 2, traste 2')).toBeInTheDocument();
  });

  it('es un solo paso del deshacer', () => {
    conNota({});
    fireEvent.click(screen.getByRole('button', { name: 'Un traste más' }));

    act(() => useArrangementStore.getState().actions.undo());

    expect(notaGuardada()?.offset).toBe(0);
    expect(notaGuardada()?.cuerda).toBeUndefined();
  });

  it('el menos baja hasta la cuerda al aire y ahí se apaga', () => {
    conNota({});

    fireEvent.click(screen.getByRole('button', { name: 'Un traste menos' }));

    expect(notaGuardada()).toMatchObject({ offset: -1, cuerda: 2 });
    expect(screen.getByRole('button', { name: 'Un traste menos' })).toBeDisabled();
  });

  it('el teclado de trastes escribe el número de una vez', () => {
    conNota({});
    const teclado = screen.getByRole('group', { name: 'Escribir el traste de C3' });
    expect(teclado.querySelectorAll('button')).toHaveLength(13);

    fireEvent.click(screen.getByRole('button', { name: 'Traste 5' }));

    expect(notaGuardada()).toMatchObject({ offset: 4, cuerda: 2 });
    expect(screen.getByRole('button', { name: 'Traste 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('con el capo arriba el teclado acaba donde acaba el mastil', () => {
    conNota({ offset: 12 }, 9);

    const teclado = screen.getByRole('group', { name: /^Escribir el traste de/ });

    // Capo en el 9: quedan trece trastes, del 0 al 13, y el teclado llega al 12.
    expect(teclado.querySelectorAll('button')).toHaveLength(13);
  });
});

describe('Lo que dura la nota elegida', () => {
  it('marca la figura que tiene y otra la cambia', () => {
    conNota({});
    expect(screen.getByRole('button', { name: 'Negra' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Blanca' }));

    expect(notaGuardada()?.length).toBe(2);
    expect(screen.getByRole('button', { name: 'Blanca' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('«Tresillo» la hace corchea de tresillo, en el tercio de pulso más cercano (adr/0291)', () => {
    conNota({ start: 1.25 });

    fireEvent.click(screen.getByRole('button', { name: 'Tresillo' }));

    expect(notaGuardada()?.length).toBeCloseTo(1 / 3);
    expect(notaGuardada()?.start).toBeCloseTo(4 / 3);
    expect(screen.getByText('corchea de tresillo')).toBeInTheDocument();
  });

  it('se ofrece también sin la tab a la vista', () => {
    conNota({}, 0, DO, false);

    expect(screen.getByRole('group', { name: 'Lo que dura C3' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Traste de C3' })).not.toBeInTheDocument();
  });
});

/**
 * Cómo se coge el acorde elegido (adr/0222): las formas entre las que se elige,
 * cuál está puesta y cómo se fija o se devuelve a la aplicación.
 */
describe('Cómo se coge el acorde elegido', () => {
  type Bloque = { id: string; degree: 'I' | 'IV' | 'V'; forma?: (number | null)[] };

  function conAcordes(
    bloques: Bloque[],
    {
      capo = 0,
      conTab = true,
      punteo = false,
    }: { capo?: number; conTab?: boolean; punteo?: boolean } = {},
  ) {
    const { actions } = useArrangementStore.getState();
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estrofa',
          bars: 4,
          blocks: bloques.map((bloque) => ({
            ...bloque,
            beats: 4,
            source: 'written' as const,
            confidence: 1,
            alternatives: [],
          })),
          notes: punteo ? [{ id: 'n', offset: 0, start: 0, length: 1 }] : [],
        },
      ],
    });
    actions.setCapo(capo);
    actions.elegirBloque(bloques[0]!.id);
    return render(
      <LoElegido
        tonic={DO}
        mode="major"
        beatsPerBar={4}
        selectedNoteId={null}
        conTab={conTab}
        onSoltar={vi.fn()}
        onLlevado={vi.fn()}
      />,
    );
  }

  const formaGuardada = () => useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.forma;

  it('enseña las formas, con la que pone la aplicación marcada', () => {
    conAcordes([{ id: 'a', degree: 'I' }]);

    const grupo = screen.getByRole('group', { name: 'Cómo se coge C' });
    expect(grupo).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Al aire: x32010' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByRole('button', { name: '3.ª posición con cejilla: x35553' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/La elige la aplicación/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Que la elija la aplicación' })).toBeNull();
  });

  it('pulsar otra la fija, y se puede devolver a la aplicación', () => {
    conAcordes([{ id: 'a', degree: 'I' }]);

    fireEvent.click(screen.getByRole('button', { name: '3.ª posición con cejilla: x35553' }));

    expect(formaGuardada()).toEqual([null, 3, 5, 5, 5, 3]);
    expect(
      screen.getByRole('button', { name: '3.ª posición con cejilla: x35553' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/La fijaste tú/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Que la elija la aplicación' }));

    expect(formaGuardada()).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Al aire: x32010' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('una fijada que ya no da el acorde lo dice, y se puede soltar', () => {
    // La forma de Sol guardada en un bloque que ahora es Do.
    conAcordes([{ id: 'a', degree: 'I', forma: [3, 2, 0, 0, 0, 3] }]);

    expect(screen.getByText(/ya no da este acorde/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Al aire: x32010' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Que la elija la aplicación' })).toBeInTheDocument();
  });

  it('sin mástil para el acorde no hay entre qué elegir, y dice qué hacer', () => {
    conAcordes([{ id: 'a', degree: 'IV' }], { capo: 9 });

    expect(screen.getByText(/No queda mástil para este acorde/)).toBeInTheDocument();
    expect(screen.getByText(/Baja el capo/)).toBeInTheDocument();
  });

  it('sin la tab a la vista no se ofrece, ni en una parte con punteo', () => {
    conAcordes([{ id: 'a', degree: 'I' }], { conTab: false });
    expect(screen.queryByRole('group', { name: 'Cómo se coge C' })).toBeNull();
    cleanup();

    conAcordes([{ id: 'a', degree: 'I' }], { punteo: true });
    expect(screen.queryByRole('group', { name: 'Cómo se coge C' })).toBeNull();
  });
});

/** Lo elegido se lee en el tono de su parte, que puede subir (adr/0253). */
describe('Lo elegido en una parte que sube de tono', () => {
  const SI = pitchClassFromName('B');

  function enUnaParteSubida(selectedNoteId: string | null) {
    const { actions } = useArrangementStore.getState();
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estribillo',
          bars: 4,
          sube: 2,
          blocks: [writtenBlock('b', 'I', 4)],
          notes: [{ id: 'n', offset: 0, start: 0, length: 1 }],
        },
      ],
    });
    if (selectedNoteId === null) {
      act(() => useArrangementStore.getState().actions.elegirBloque('b'));
    }
    return render(
      <LoElegido
        tonic={SI}
        mode="major"
        beatsPerBar={4}
        selectedNoteId={selectedNoteId}
        conTab
        onSoltar={vi.fn()}
        onLlevado={vi.fn()}
      />,
    );
  }

  it('la nota se nombra donde suena, y el traste se escribe sin la octava de más', () => {
    enUnaParteSubida('n');
    // Un tono sobre el Si: el Re bemol de la octava de arriba, no el de abajo.
    const mandos = screen.getByRole('group', { name: 'Traste de Db4' });
    expect(mandos).toHaveTextContent('Cuerda 1, traste 9');

    fireEvent.click(screen.getByRole('button', { name: 'Un traste más' }));

    expect(notaGuardada()).toMatchObject({ offset: 1, cuerda: 1 });
  });

  it('el acorde se nombra en el tono de su parte', () => {
    enUnaParteSubida(null);
    expect(screen.getByRole('region', { name: 'Lo elegido' })).toHaveTextContent('Db');
  });
});

/**
 * El bajo del acorde elegido (adr/0281): la fundamental o una de sus otras
 * notas, cada una con su nombre.
 */
describe('El bajo del acorde elegido', () => {
  function conAcorde(bloque: Partial<ReturnType<typeof writtenBlock>> = {}) {
    const { actions } = useArrangementStore.getState();
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estrofa',
          bars: 4,
          blocks: [{ ...writtenBlock('a', 'I', 4), ...bloque }],
          notes: [],
        },
      ],
    });
    actions.elegirBloque('a');
    return render(
      <LoElegido
        tonic={DO}
        mode="major"
        beatsPerBar={4}
        selectedNoteId={null}
        conTab={false}
        onSoltar={vi.fn()}
        onLlevado={vi.fn()}
      />,
    );
  }

  const bajoGuardado = () => useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.bajo;

  it('ofrece la fundamental y las notas del acorde, con la fundamental marcada', () => {
    conAcorde();

    const grupo = screen.getByRole('group', { name: 'El bajo de C' });
    expect(grupo).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'C, la fundamental' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'E, la tercera' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'G, la quinta' })).toBeInTheDocument();
    // Una tríada no tiene séptima que poner abajo.
    expect(screen.queryByRole('button', { name: /la séptima/ })).toBeNull();
  });

  it('pulsar una nota la pone abajo y el acorde pasa a llamarse con ella', () => {
    conAcorde();

    fireEvent.click(screen.getByRole('button', { name: 'E, la tercera' }));

    expect(bajoGuardado()).toBe('tercera');
    expect(screen.getByRole('group', { name: 'El bajo de C/E' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'E, la tercera' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'C, la fundamental' }));
    expect(bajoGuardado()).toBeUndefined();
  });

  it('un acorde con séptima ofrece también su séptima', () => {
    conAcorde(writtenBlock('a', 'V', 4, 'dominant7'));
    expect(screen.getByRole('button', { name: 'F, la séptima' })).toBeInTheDocument();
  });

  it('un bajo de fuera del acorde se ve puesto, y se quita eligiendo otro', () => {
    // adr/0299
    conAcorde({ bajo: '+2' });

    expect(screen.getByRole('group', { name: 'El bajo de C/D' })).toBeInTheDocument();
    const deFuera = screen.getByRole('button', { name: 'D, de fuera del acorde' });
    expect(deFuera).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(deFuera);
    expect(bajoGuardado()).toBe('+2');

    fireEvent.click(screen.getByRole('button', { name: 'C, la fundamental' }));
    expect(bajoGuardado()).toBeUndefined();
    expect(screen.queryByRole('button', { name: /de fuera del acorde/ })).toBeNull();
  });

  it('cambiarlo por otro escrito con barra lo pone con su bajo', () => {
    conAcorde();

    fireEvent.click(screen.getByText('Cambiar por…'));
    fireEvent.change(screen.getByLabelText('Cambiar C por'), { target: { value: 'F/A' } });
    fireEvent.click(screen.getByRole('button', { name: 'F/A' }));

    const [bloque] = useArrangementStore.getState().arrangement.parts[0]!.blocks;
    expect(bloque).toMatchObject({ degree: 'IV', bajo: 'tercera' });
  });
});

// adr/0287: la toma no distingue una nota sola de su quinta, y se corrige aquí.
describe('Un acorde oído que era una nota suelta', () => {
  function conAcordes(oido: boolean) {
    const { actions } = useArrangementStore.getState();
    const quinta = writtenBlock('b', 'V', 2);
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estrofa',
          bars: 2,
          blocks: [
            writtenBlock('a', 'I', 4),
            oido ? { ...quinta, source: 'heard', confidence: 0.4 } : quinta,
          ],
          notes: [],
        },
      ],
    });
    actions.elegirBloque('b');
    const onSoltar = vi.fn();
    render(
      <LoElegido
        tonic={DO}
        mode="major"
        beatsPerBar={4}
        selectedNoteId={null}
        conTab={false}
        onSoltar={onSoltar}
        onLlevado={vi.fn()}
      />,
    );
    return onSoltar;
  }

  it('en un acorde escrito a mano no se ofrece', () => {
    conAcordes(false);

    expect(screen.queryByRole('button', { name: /era una nota suelta/i })).not.toBeInTheDocument();
  });

  it('en uno oído, quita el acorde, escribe su fundamental y suelta lo elegido', () => {
    const onSoltar = conAcordes(true);

    fireEvent.click(screen.getByRole('button', { name: 'G era una nota suelta' }));

    const parte = useArrangementStore.getState().arrangement.parts[0]!;
    expect(parte.blocks.map((b) => [b.id, b.beats])).toEqual([['a', 6]]);
    expect(parte.notes).toHaveLength(1);
    expect(parte.notes[0]).toMatchObject({ offset: 7, start: 4, length: 2 });
    expect(onSoltar).toHaveBeenCalledOnce();
  });
});

// adr/0288: la vuelta. Una nota oída que era un acorde.
describe('Una nota oída que era un acorde', () => {
  function conLaNota(note: Partial<LeadNote>, bloques = [writtenBlock('a', 'I', 4)]) {
    const { actions } = useArrangementStore.getState();
    actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estrofa',
          bars: 1,
          blocks: bloques,
          notes: [{ id: 'n', offset: 7, start: 2, length: 1, clarity: 0.9, ...note }],
        },
      ],
    });
    const onSoltar = vi.fn();
    render(
      <LoElegido
        tonic={DO}
        mode="major"
        beatsPerBar={4}
        selectedNoteId="n"
        conTab={false}
        onSoltar={onSoltar}
        onLlevado={vi.fn()}
      />,
    );
    return onSoltar;
  }
  const elBoton = () => screen.queryByRole('button', { name: /era el acorde/i });

  it('en una nota escrita a mano no se ofrece', () => {
    conLaNota({ clarity: undefined });

    expect(elBoton()).not.toBeInTheDocument();
  });

  it('ni en una de fuera de la escala, ni en una que dejaría un hueco', () => {
    conLaNota({ offset: 1 });
    expect(elBoton()).not.toBeInTheDocument();
    cleanup();

    conLaNota({ start: 6 });
    expect(elBoton()).not.toBeInTheDocument();
  });

  it('en una oída, quita la nota, parte el acorde de debajo y deja elegido el nuevo', () => {
    const onSoltar = conLaNota({});

    fireEvent.click(screen.getByRole('button', { name: /era el acorde G/ }));

    const { arrangement, selectedBlockId } = useArrangementStore.getState();
    const parte = arrangement.parts[0]!;
    expect(parte.blocks.map((b) => [b.degree, b.beats])).toEqual([
      ['I', 2],
      ['V', 1],
      ['I', 1],
    ]);
    expect(parte.notes).toEqual([]);
    expect(onSoltar).toHaveBeenCalledOnce();
    expect(parte.blocks[1]!.id).toBe(selectedBlockId);
  });
});
