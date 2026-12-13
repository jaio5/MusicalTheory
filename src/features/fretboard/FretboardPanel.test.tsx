// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { A4_FREQUENCY, midiToFrequency, pitchClassFromName } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore } from '@state/session-store';

import { PROPORCION } from './Fretboard';
import { FretboardPanel, RotulosDelMastil } from './FretboardPanel';

/**
 * El panel con sus rótulos, que en la aplicación van en la cabecera del área y
 * aquí hay que montar a mano ([adr/0037](../../../docs/adr/0037-el-mastil-pide-su-alto.md)).
 */
function ElMastilEntero() {
  return (
    <>
      <RotulosDelMastil />
      <FretboardPanel />
    </>
  );
}

describe('Panel del mástil', () => {
  it('pide una tonalidad mientras no haya ninguna', () => {
    render(<FretboardPanel />);
    expect(screen.getByText(/toca unas notas sueltas o elige una tonalidad/i)).toBeInTheDocument();
  });

  /**
   * Sin escala elegida, **la de la tonalidad**: la menor natural en La menor. Era
   * la pentatónica menor para todo el mundo, y en Do mayor enseñaba Mib y Sib a
   * quien aprendía las notas de Do (adr/0109).
   */
  it('enseña la escala de la tonalidad fijada', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });

    render(<ElMastilEntero />);

    // El nombre lo dice el selector de la cabecera, y la frase sigue detrás de él.
    expect(await screen.findByRole('combobox', { name: 'Escala' })).toHaveValue('naturalMinor');
    expect(screen.getByText(/^de A:/)).toBeInTheDocument();
    expect(screen.getByText('A · B · C · D · E · F · G')).toBeInTheDocument();
  });

  it('y en Do mayor, la mayor: ni un bemol', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });

    render(<ElMastilEntero />);

    expect(await screen.findByRole('combobox', { name: 'Escala' })).toHaveValue('major');
    expect(screen.getByText('C · D · E · F · G · A · B')).toBeInTheDocument();
  });

  it('cambia de escala al elegir otra', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });

    render(<ElMastilEntero />);

    // Elegida fuera del mástil —en la tonalidad—, el mástil pinta la que esté
    // puesta: es la misma escala para toda la aplicación.
    await act(async () => {
      useSessionStore.getState().actions.setScale('blues');
    });

    expect(await screen.findByText('A · C · D · Eb · E · G')).toBeInTheDocument();
  });

  it('describe el mástil para quien no lo ve', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });

    render(<FretboardPanel />);

    expect(
      await screen.findByRole('img', { name: /mástil de 12 trastes.*menor natural.*A/i }),
    ).toBeInTheDocument();
  });

  it('no enciende ninguna nota si no hay señal', async () => {
    const { actions } = useSessionStore.getState();
    actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });
    actions.setPitch(midiToFrequency(45), 0.99, 0);
    actions.setPitch(null);

    render(<FretboardPanel />);

    // Con la señal caída, la nota deja de estar encendida aunque siga siendo
    // la última leída.
    expect(useSessionStore.getState().hasSignal).toBe(false);
    expect(await screen.findByRole('img')).toBeInTheDocument();
  });

  it('acumula lo tocado y acaba proponiendo una tonalidad', () => {
    const { actions } = useSessionStore.getState();
    // Un rato en A menor, con instantes separados para que el histograma
    // llegue a recalcularse.
    const sequence = [45, 48, 52, 45, 55, 52, 50, 48, 45, 52, 45];
    sequence.forEach((midi, index) => {
      actions.setPitch(midiToFrequency(midi), 0.99, index * 300);
    });

    render(<FretboardPanel />);

    expect(useSessionStore.getState().keyCandidates.length).toBeGreaterThan(0);
    expect(screen.queryByText(/toca unas notas sueltas o elige/i)).not.toBeInTheDocument();
  });

  it('el diapasón por sí solo no rompe nada', () => {
    useSessionStore.getState().actions.setPitch(A4_FREQUENCY, 0.99, 0);
    render(<FretboardPanel />);

    // Una nota suelta no basta para saber la tonalidad, y el mástil lo dice en
    // vez de pintar una escala inventada.
    expect(screen.getByText(/toca unas notas sueltas/i)).toBeInTheDocument();
  });
});

/**
 * El mástil marca **el bloque que tienes elegido**.
 *
 * Era el último del camino —la segunda canción paralela a la de verdad—, así que
 * elegías un acorde de tu canción y el mástil seguía marcando otro
 * ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
 */
describe('qué acorde marca el mástil', () => {
  it('el del bloque elegido, y no el ultimo del camino', () => {
    const { actions } = useSessionStore.getState();
    actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    // En el camino, un La menor; en la canción, elegido, un Fa.
    actions.pushChord({ symbol: 'Am', label: 'vi', root: 9, notes: [9, 0, 4], why: '' });
    const parte = useArrangementStore.getState().actions.addPart('Estrofa');
    const bloque = useArrangementStore.getState().actions.addBlock(parte, 'IV', 4);
    useArrangementStore.getState().actions.elegirBloque(bloque);

    render(<ElMastilEntero />);

    expect(screen.getByText(/las notas de F:/)).toBeInTheDocument();
    expect(screen.queryByText(/las notas de Am:/)).not.toBeInTheDocument();
  });

  /**
   * El hueco pone **el máximo**, y dentro de él manda la proporción del dibujo
   * ([adr/0039](../../../docs/adr/0039-el-mastil-se-estira-a-lo-ancho.md),
   * [adr/0046](../../../docs/adr/0046-el-mastil-solo-ocupa-lo-que-dibuja.md)).
   */
  it('el hueco pone el maximo, y el dibujo su proporcion', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });

    const { container } = render(<FretboardPanel />);

    const dibujo = await screen.findByRole('img', { name: /mástil de/i });
    // El dibujo va dentro de la caja que se mide, y esa dentro del hueco.
    const hueco = dibujo.parentElement!.parentElement;
    expect(hueco).not.toBeNull();
    // Leída con `parseFloat` porque jsdom la normaliza a «3.8 / 1».
    // En estrecho el alto lo pone la proporción natural, y va en una clase
    // porque Tailwind lee el fichero. **Si dejan de coincidir, esto avisa.**
    expect(hueco!.className).toContain('aspect-[712/198]');
    expect(PROPORCION).toBeCloseTo(712 / 198);
    // **La proporción manda en los dos, y el hueco solo pone el techo.** Cuando
    // el alto del hueco era fijo, en una ventana alta la caja se quedaba más
    // alta de lo que el dibujo puede usar y sobraban 149 px de bandas vacías a
    // 1440×900 y 206 a 1920×1080 —arriba y abajo del mástil— mientras el arreglo
    // estaba en su suelo. Con `max-h` el dibujo mide **exactamente lo mismo** y
    // esos píxeles vuelven a la canción.
    expect(hueco!.className).not.toContain('lg:aspect-auto');
    expect(hueco!.className).toContain('lg:max-h-[max(14rem,calc(100dvh-31rem))]');
    expect(container.querySelector('svg')).toHaveClass('h-full', 'w-full');
  });

  /** Sin tonalidad no hay escala, así que la cabecera no dice nada. */
  it('los rotulos callan mientras no haya tonalidad', () => {
    const { container } = render(<RotulosDelMastil />);
    expect(container).toBeEmptyDOMElement();
  });
});

/**
 * **La lectura nueva no repinta el mástil si la nota es la misma.** Llega veinte
 * veces por segundo, y el panel se suscribía al objeto entero: más de cien nodos
 * de SVG repintados a ese ritmo para dibujar lo mismo.
 */
describe('lo que repinta el mástil', () => {
  it('sostener la misma nota no lo repinta; cambiarla, sí', () => {
    useSessionStore.getState().actions.reset();
    useArrangementStore.setState({ arrangement: { parts: [] } });
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });
    let pintadas = 0;
    render(
      <Profiler id="mastil" onRender={() => (pintadas += 1)}>
        <FretboardPanel />
      </Profiler>,
    );
    const { actions } = useSessionStore.getState();
    act(() => actions.setPitch(A4_FREQUENCY, 0.95, 0));
    const conLaNota = pintadas;

    for (let at = 50; at <= 1000; at += 50) {
      act(() => actions.setPitch(A4_FREQUENCY * 1.001, 0.95, at));
    }
    expect(pintadas).toBe(conLaNota);

    act(() => actions.setPitch(midiToFrequency(64), 0.95, 1050));
    expect(pintadas).toBe(conLaNota + 1);
  });
});

/**
 * La nota del punteo elegida en el lienzo se enciende en el mástil, en la cuerda
 * y el traste de la tablatura. Llega por el almacén: el lienzo y el mástil son
 * dos `features` y no se importan.
 */
describe('la nota elegida del punteo', () => {
  function conUnaNota(offset: number, capo?: number) {
    useSessionStore.getState().actions.reset();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Riff',
            blocks: [],
            notes: [{ id: 'n', offset, start: 0, length: 1, cuerda: 2 }],
            bars: 1,
          },
        ],
        ...(capo === undefined ? {} : { capo }),
      },
      selectedNoteId: 'n',
      selectedBlockId: null,
    });
  }

  it('se enmarca en el mástil y la cabecera dice dónde va', () => {
    // El Mi de encima del Do central, pedido en la segunda: su traste 5.
    conUnaNota(4);
    const { container } = render(<ElMastilEntero />);

    expect(container.querySelector('[data-nota-elegida]')?.textContent).toBe('E');
    expect(screen.getByText(/La nota elegida va en la 2\.ª, traste 5\./)).toBeInTheDocument();
  });

  it('con capo, el traste de la cabecera es el de la tab y el mástil pinta el capo', () => {
    conUnaNota(4, 2);
    const { container } = render(<ElMastilEntero />);

    expect(container.querySelector('[data-capo]')).not.toBeNull();
    expect(
      screen.getByText(/La nota elegida va en la 2\.ª, traste 3 desde el capo\./),
    ).toBeInTheDocument();
  });

  it('al aire, pasado lo dibujado, o fuera de la guitarra, se dice', () => {
    // El Si de la segunda al aire.
    conUnaNota(-1);
    const alAire = render(<RotulosDelMastil />);
    expect(screen.getByText(/en la 2\.ª al aire\./)).toBeInTheDocument();
    alAire.unmount();

    // El Sol de dos octavas arriba, pedido en la segunda: su traste 20.
    conUnaNota(19);
    const lejos = render(<RotulosDelMastil />);
    expect(screen.getByText(/traste 20, más allá del 12 que se dibuja\./)).toBeInTheDocument();
    lejos.unmount();

    conUnaNota(60, 4);
    render(<ElMastilEntero />);
    // La frase larga, desde `xl`, y el aviso corto, entre `lg` y `xl`.
    expect(
      screen.getAllByText(/La nota elegida no cabe en la guitarra con el capo en el 4\./),
    ).toHaveLength(2);
  });

  /**
   * Sin capo también puede no caber: el techo de lo guardado va de tónica a
   * tónica, y una nota de arriba del todo se sale al cambiar de tonalidad. No se
   * culpa a un capo que no está.
   */
  it('sin capo, lo que no cabe no nombra el capo', () => {
    conUnaNota(60);
    render(<ElMastilEntero />);
    expect(screen.getAllByText(/La nota elegida no cabe en la guitarra\./)).toHaveLength(2);
    expect(screen.queryByText(/capo en el/)).not.toBeInTheDocument();
  });

  /**
   * En la hoja de un teléfono la cabecera no tiene sitio: si la nota no se ve en
   * el dibujo, se dice debajo. Si se ve, no se dice nada.
   */
  it('en la hoja, el aviso va debajo del dibujo y solo si la nota no se ve', () => {
    conUnaNota(19);
    const lejos = render(<FretboardPanel hoja />);
    expect(
      screen.getByText('La nota elegida va en el traste 20 de la 2.ª, más allá del dibujo.'),
    ).toBeInTheDocument();
    lejos.unmount();

    conUnaNota(4);
    render(<FretboardPanel hoja />);
    expect(screen.queryByText(/más allá del dibujo|no cabe/)).not.toBeInTheDocument();
  });
});

/**
 * La hoja del teléfono se arrastra de lado: la nota elegida se trae al centro al
 * abrirla y al elegir otra, sin deslizarse si el sistema pide menos movimiento.
 */
describe('la hoja se desplaza hasta la nota elegida', () => {
  function conNotas() {
    useSessionStore.getState().actions.reset();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Riff',
            blocks: [],
            notes: [
              { id: 'a', offset: 4, start: 0, length: 1, cuerda: 2 },
              { id: 'b', offset: 11, start: 1, length: 1, cuerda: 2 },
            ],
            bars: 1,
          },
        ],
      },
      selectedNoteId: 'a',
      selectedBlockId: null,
    });
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('al abrirla y al elegir otra, deslizándose', () => {
    conNotas();
    const desplazar = vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(() => {});
    render(<FretboardPanel hoja />);

    expect(desplazar).toHaveBeenCalledTimes(1);
    expect(desplazar).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });

    act(() => useArrangementStore.getState().actions.elegirNota('b'));
    expect(desplazar).toHaveBeenCalledTimes(2);
  });

  it('sin animación si se pide menos movimiento, y fuera de la hoja no se mueve', () => {
    conNotas();
    vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta.includes('reduce') }));
    const desplazar = vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(() => {});
    const hoja = render(<FretboardPanel hoja />);
    expect(desplazar).toHaveBeenLastCalledWith({ left: 0, behavior: 'auto' });
    hoja.unmount();

    desplazar.mockClear();
    render(<FretboardPanel />);
    expect(desplazar).not.toHaveBeenCalled();
  });
});
