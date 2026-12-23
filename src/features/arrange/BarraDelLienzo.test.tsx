// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, configure, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_ARRANGEMENT, type Arrangement } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import type * as Descargas from '@state/descargar-la-cancion';
import { useCapas } from '@state/capas';
import { deps, EntradaQueGraba } from '@state/entrada-para-tests';
import { useSessionStore } from '@state/session-store';
import { useListening, type ListeningDeps } from '@state/use-listening';

import { BarraDelLienzo } from './BarraDelLienzo';
import { crearCabezal, crearReloj } from './cabezal';
import { PUNTEOS } from './PartRow';

/**
 * **Aquí se busca también en lo oculto.** La vista, la banda, el capo y las
 * descargas viven en el menú «Hoja» del transporte, que es un `popover`
 * (adr/0202), y la hoja de estilos de jsdom da por oculto un `popover` cerrado:
 * `getByRole` no ve nada de dentro. Los tests de la pantalla lo piden uno a uno
 * con `hidden: true`; aquí serían cientos de consultas, y lo que este fichero
 * prueba es lo que hace cada mando, no desde dónde se abre. Lo que **sí** tiene
 * que estar a la vista o recogido se comprueba aparte, con `toBeVisible`.
 */
configure({ defaultHidden: true });

const descargarLaTab = vi.hoisted(() => vi.fn(() => true));
const descargarLaPartitura = vi.hoisted(() => vi.fn(() => true));
const descargarElSonido = vi.hoisted(() => vi.fn());
vi.mock('@state/descargar-la-cancion', async (original) => ({
  ...(await original<typeof Descargas>()),
  descargarLaTab,
  descargarLaPartitura,
  descargarElSonido,
}));

const PLAYER = {
  playingPartId: null,
  playing: false,
  cabezal: crearCabezal(),
  reloj: crearReloj(),
  toggle: vi.fn(),
  grabarEncima: vi.fn(() => true),
  arranque: vi.fn(() => null),
  enUnFichero: vi.fn<
    () => Promise<{ muestras: Float32Array<ArrayBuffer>; sampleRate: number } | null>
  >(async () => null),
  stop: vi.fn(),
};

const onAviso = vi.fn();

function pintar(pie?: ReactNode, escucha?: ListeningDeps) {
  return render(
    <BarraDelLienzo
      pie={pie}
      escucha={escucha}
      player={PLAYER}
      punteo="partitura"
      onPunteo={vi.fn()}
      onlyScale={false}
      onOnlyScale={vi.fn()}
      figura={1}
      onFigura={vi.fn()}
      onAnadirParte={vi.fn()}
      onAviso={onAviso}
      onTraido={vi.fn()}
    />,
  );
}

function cancion(conPunteo: boolean, capo?: number): Arrangement {
  return {
    parts: [
      {
        id: 'p',
        name: 'Riff',
        blocks: [
          { id: 'b', degree: 'I', beats: 4, source: 'written', confidence: 1, alternatives: [] },
        ],
        notes: conPunteo ? [{ id: 'n', offset: 4, start: 0, length: 1 }] : [],
        bars: 1,
      },
    ],
    ...(capo === undefined ? {} : { capo }),
  };
}

beforeEach(() => {
  useSessionStore.setState({ pinnedKey: { tonic: 0, mode: 'major' } });
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
  descargarLaTab.mockClear();
  descargarElSonido.mockClear();
  onAviso.mockClear();
});

afterEach(() => {
  useSessionStore.setState({ pinnedKey: null });
});

/**
 * La tablatura en la barra del lienzo: bajarla en texto, que solo sale con
 * punteo (adr/0145), y el capo de la canción, que sale siempre.
 */
describe('la tab en la barra del lienzo', () => {
  /**
   * El capo, siempre que haya canción: cuenta también las formas de los
   * acordes, así que quien solo escribe acordes tiene que poder ponerlo.
   */
  it('sin punteo no hay «Tab en texto», pero el capo sí', () => {
    useArrangementStore.setState({ arrangement: cancion(false, 4) });
    pintar();

    expect(screen.getByRole('button', { name: 'MIDI' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tab en texto' })).not.toBeInTheDocument();
    // La partitura sí: con solo acordes sale con sus cifrados (adr/0197).
    fireEvent.click(screen.getByRole('button', { name: 'MusicXML' }));
    expect(descargarLaPartitura).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Capo 4' })).toBeInTheDocument();
  });

  it('«Sonido» hace el fichero de lo que suena y lo baja, diciéndolo mientras (adr/0300)', async () => {
    useArrangementStore.setState({ arrangement: cancion(false) });
    const hecho = { muestras: new Float32Array(2), sampleRate: 44_100 };
    let acabar: (sonido: typeof hecho) => void = () => {};
    PLAYER.enUnFichero.mockReturnValueOnce(new Promise((resolver) => (acabar = resolver)));
    pintar();

    fireEvent.click(screen.getByRole('button', { name: 'Sonido' }));
    expect(screen.getByRole('button', { name: 'Haciendo el sonido…' })).toBeDisabled();

    await act(async () => acabar(hecho));

    expect(descargarElSonido).toHaveBeenCalledWith(hecho);
    expect(screen.getByRole('button', { name: 'Sonido' })).toBeEnabled();
  });

  it('si el navegador no sabe hacerlo, lo dice y no baja nada', async () => {
    useArrangementStore.setState({ arrangement: cancion(false) });
    pintar();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sonido' })));

    expect(onAviso).toHaveBeenCalledWith(
      'No se ha podido hacer el sonido de la canción en este navegador.',
    );
    expect(descargarElSonido).not.toHaveBeenCalled();
  });

  it('con punteo, «Tab en texto» la baja y el capo dice que no hay', () => {
    useArrangementStore.setState({ arrangement: cancion(true) });
    pintar();

    fireEvent.click(screen.getByRole('button', { name: 'Tab en texto' }));
    expect(descargarLaTab).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Sin capo' })).toBeInTheDocument();
  });

  it('ofrece las vistas del punteo que trae el lienzo, con tab incluida', () => {
    useArrangementStore.setState({ arrangement: cancion(true) });
    pintar();

    for (const { name } of PUNTEOS) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});

/**
 * **El transporte lleva al final lo que le ponga la pantalla** (adr/0202): el
 * tempo y «Tocar» son de componer, no del lienzo, y van fuera de lo que se
 * desplaza de lado para que no queden nunca tras un gesto.
 */
describe('el pie del transporte', () => {
  it('va dentro del transporte y fuera de la fila que se desplaza', () => {
    const { container } = pintar(<button type="button">Tocar</button>);

    const tocar = screen.getByRole('button', { name: 'Tocar' });
    expect(container.querySelector('[data-transporte]')).toContainElement(tocar);
    expect(tocar.closest('.overflow-x-auto')).toBeNull();
    expect(screen.getByRole('button', { name: 'Hoja' }).closest('.overflow-x-auto')).not.toBeNull();
  });

  it('sin pie, el transporte acaba en lo suyo', () => {
    const { container } = pintar();

    expect(container.querySelector('[data-transporte]')!.children).toHaveLength(1);
  });
});

/**
 * Las capas en la barra (adr/0278): el mando vive en la hoja, junto a la banda,
 * y mientras se graba se dice junto al botón que la para.
 */
describe('las capas en la barra del lienzo', () => {
  afterEach(async () => {
    useCapas.getState().acciones.vaciar();
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
    const { result, unmount } = renderHook(() => useListening({}));
    await act(() => result.current.stop());
    unmount();
  });

  it('sin cancion no hay capas que grabar', () => {
    pintar();

    expect(screen.queryByRole('button', { name: 'Capas, ninguna grabada' })).toBeNull();
  });

  it('al grabar una, cierra la hoja y dice que graba junto a «Parar»', async () => {
    const cerrar = vi.fn();
    HTMLElement.prototype.hidePopover = cerrar;
    useArrangementStore.setState({ arrangement: cancion(false) });
    pintar(undefined, deps(new EntradaQueGraba()));
    expect(screen.queryByRole('status')).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Grabar una capa' }));
    });

    expect(PLAYER.grabarEncima).toHaveBeenCalled();
    expect(cerrar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Grabando capa');
  });

  it('en un navegador sin `popover`, graba igual', async () => {
    useArrangementStore.setState({ arrangement: cancion(false) });
    pintar(undefined, deps(new EntradaQueGraba()));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Grabar una capa' }));
    });

    expect(screen.getByRole('status')).toHaveTextContent('Grabando capa');
  });
});
