// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_PARTS, pitchClassFromName, writtenBlock, type Part } from '@core/music';
import type { ProgressionPlayer } from '@audio/progression-player';
import { useArrangementStore } from '@state/arrangement-store';
import { useSessionStore } from '@state/session-store';

import { ERRORES_DE_LA_CANCION, type RespuestaPorLaCancion } from './pregunta-por-la-cancion';
import {
  ES_UNA_OPINION,
  LA_SIGUIENTE_LA_RECUERDA,
  PreguntarPorLaCancion,
  type CuerpoDeLaPregunta,
} from './PreguntarPorLaCancion';

/**
 * «Pregúntale por tu canción» (adr/0208): qué se manda, qué se enseña de lo que
 * vuelve y qué se hace con una variante.
 */

const ESTROFA: Part = {
  id: 'estrofa',
  name: 'Estrofa',
  bars: 4,
  blocks: (['I', 'V', 'vi', 'IV'] as const).map((grado, i) => writtenBlock(`b${i}`, grado, 4)),
  notes: [],
};

const POR_EL_TRES = {
  parte: 'estrofa',
  acordes: [
    { grado: 'I', pulsos: 4 },
    { grado: 'iii', pulsos: 4 },
    { grado: 'vi', pulsos: 4 },
    { grado: 'IV', pulsos: 4, especie: 'major7' },
  ],
  porque: 'El Em suaviza la bajada.',
} as const;
const A_CASA = {
  parte: 'estrofa',
  acordes: [
    { grado: 'I', pulsos: 8 },
    { grado: 'V', pulsos: 4 },
    { grado: 'I', pulsos: 4 },
  ],
  porque: 'Acaba en casa.',
} as const;

const RESPUESTA: RespuestaPorLaCancion = {
  consejo: 'Tu estrofa gira siempre igual. Prueba a pasar por el Em.',
  variantes: [POR_EL_TRES, A_CASA],
};

function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function reproductor() {
  let avisar: (i: number | null) => void = () => {};
  return {
    play: vi.fn(async (_pasos: unknown, alPaso?: (i: number | null) => void) => {
      avisar = alPaso!;
      alPaso?.(0);
    }),
    stop: vi.fn(),
    dispose: vi.fn(async () => {}),
    acabar: () => avisar(null),
  } satisfies ProgressionPlayer & { acabar: () => void };
}

function pintar(respuesta: Response | Error = contesta(RESPUESTA)) {
  const fetchCancion = vi.fn<(cuerpo: CuerpoDeLaPregunta) => Promise<Response>>(async () => {
    if (respuesta instanceof Error) {
      throw respuesta;
    }
    return respuesta;
  });
  const player = reproductor();
  render(<PreguntarPorLaCancion fetchCancion={fetchCancion} createPlayer={() => player} />);
  return { fetchCancion, player };
}

function grados(): string[] {
  return useArrangementStore.getState().arrangement.parts[0]!.blocks.map((b) => b.degree);
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
  useArrangementStore.setState({ arrangement: { parts: [ESTROFA] }, past: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sin nada que leer', () => {
  it('sin canción, dice qué hace falta y no hay a quién preguntar', () => {
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    pintar();

    expect(screen.getByText(/Toca o escribe algún acorde/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Preguntar' })).not.toBeInTheDocument();
  });

  it('sin tonalidad, lo mismo', () => {
    useSessionStore.getState().actions.reset();
    pintar();

    expect(screen.getByText(/Toca o escribe algún acorde/)).toBeInTheDocument();
  });
});

describe('preguntar', () => {
  it('una pregunta hecha manda la canción entera en símbolos y enseña el consejo como una opinión', async () => {
    const { fetchCancion } = pintar();

    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    const mandado = fetchCancion.mock.calls[0]![0];
    expect(mandado.pregunta).toBe('¿Qué le falta?');
    expect(mandado.cancion.partes[0]!.acordes.map((a) => a.grado)).toEqual(['I', 'V', 'vi', 'IV']);
    const estado = screen.getByRole('status');
    expect(within(estado).getByText(RESPUESTA.consejo)).toBeInTheDocument();
    expect(within(estado).getByText('«¿Qué le falta?»')).toBeInTheDocument();
    expect(within(estado).getByText(ES_UNA_OPINION)).toBeInTheDocument();
  });

  it('la afinación que viaja es la de la canción, no la del afinador', async () => {
    const { fetchCancion } = pintar();
    act(() => {
      useSessionStore.setState({ tuningId: 'dropC' });
      useArrangementStore.setState((estado) => ({
        arrangement: { ...estado.arrangement, afinacion: 'dropD' },
      }));
    });

    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    expect(fetchCancion.mock.calls[0]![0].cancion.afinacion).toBe('dropD');
    act(() => useSessionStore.setState({ tuningId: 'standard' }));
  });

  it('con tus palabras: vacío no se manda, y lo escrito va recortado de espacios', async () => {
    const { fetchCancion } = pintar();
    const boton = screen.getByRole('button', { name: 'Preguntar' });
    expect(boton).toBeDisabled();

    await userEvent.type(screen.getByLabelText('O pregúntalo con tus palabras'), '   ');
    // Aunque el formulario se envíe por otro camino que el botón apagado.
    fireEvent.submit(boton.closest('form')!);
    expect(fetchCancion).not.toHaveBeenCalled();

    await userEvent.type(
      screen.getByLabelText('O pregúntalo con tus palabras'),
      'el estribillo no levanta ',
    );
    await userEvent.click(boton);

    expect(fetchCancion.mock.calls[0]![0].pregunta).toBe('el estribillo no levanta');
  });

  it('las variantes se leen con los acordes de tu tonalidad y el nombre de tu parte', async () => {
    pintar();
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    expect(
      await screen.findByRole('heading', { name: 'Estrofa: C · Em · Am · Fmaj7' }),
    ).toBeInTheDocument();
    expect(screen.getByText('El Em suaviza la bajada.')).toBeInTheDocument();
  });

  it('un aviso de la aplicación no se presenta como opinión de la IA', async () => {
    pintar(contesta({ consejo: 'No ha salido.', variantes: [], fuente: 'aviso' }));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    expect(await screen.findByText('No ha salido.')).toBeInTheDocument();
    expect(screen.queryByText(ES_UNA_OPINION)).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});

/** Que siga la conversación (adr/0213). */
describe('la pregunta siguiente', () => {
  it('la primera va sola; la segunda lleva la anterior y lo que se contestó, y se dice', async () => {
    const { fetchCancion } = pintar();
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    expect(fetchCancion.mock.calls[0]![0].anterior).toBeUndefined();
    expect(await screen.findByText(LA_SIGUIENTE_LA_RECUERDA)).toBeInTheDocument();

    fetchCancion.mockResolvedValueOnce(contesta({ consejo: 'Acaba en Do mayor.', variantes: [] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Cómo la acabo?' }));
    await screen.findByText('Acaba en Do mayor.');

    expect(fetchCancion.mock.calls[1]![0].anterior).toEqual({
      pregunta: '¿Qué le falta?',
      consejo: RESPUESTA.consejo,
      puso: false,
    });

    // La tercera lleva la anterior y, de la de antes de esa, la pregunta (adr/0264).
    fetchCancion.mockResolvedValueOnce(contesta({ consejo: 'Repite el final.', variantes: [] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    await screen.findByText('Repite el final.');
    expect(fetchCancion.mock.calls[2]![0].anterior).toEqual({
      pregunta: '¿Cómo la acabo?',
      consejo: 'Acaba en Do mayor.',
      puso: false,
      antes: '¿Qué le falta?',
    });
  });

  it('si se puso una variante, la siguiente lo cuenta', async () => {
    const { fetchCancion } = pintar();
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    const [primera] = await screen.findAllByRole('listitem');
    await userEvent.click(within(primera!).getByRole('button', { name: 'Ponerla en la canción' }));

    fetchCancion.mockResolvedValueOnce(contesta({ consejo: 'Acaba en Do mayor.', variantes: [] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Cómo la acabo?' }));
    await screen.findByText('Acaba en Do mayor.');

    expect(fetchCancion.mock.calls[1]![0].anterior!.puso).toBe(true);
  });

  it('tras un aviso de la aplicación no hay nada que recordar, ni se dice', async () => {
    const { fetchCancion } = pintar(
      contesta({ consejo: 'No ha salido.', variantes: [], fuente: 'aviso' }),
    );
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    await screen.findByText('No ha salido.');
    expect(screen.queryByText(LA_SIGUIENTE_LA_RECUERDA)).not.toBeInTheDocument();

    fetchCancion.mockResolvedValueOnce(contesta(RESPUESTA));
    await userEvent.click(screen.getByRole('button', { name: '¿Cómo la acabo?' }));
    await screen.findByText(RESPUESTA.consejo);
    expect(fetchCancion.mock.calls[1]![0].anterior).toBeUndefined();
  });
});

describe('las correcciones a toda la canción', () => {
  it('salen debajo del consejo, se hacen al pulsar y otra pregunta trae otra lista', async () => {
    const { fetchCancion } = pintar(
      contesta({
        consejo: 'Con la cejilla en el 2 te queda en tu voz.',
        variantes: [],
        cambios: [{ tipo: 'cejilla', traste: 2 }],
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    const lista = await screen.findByRole('list', { name: 'Cambios en toda la canción' });
    await userEvent.click(within(lista).getByRole('button', { name: 'Hacerlo' }));
    expect(useArrangementStore.getState().arrangement.capo).toBe(2);

    fetchCancion.mockResolvedValueOnce(contesta({ consejo: 'Nada que cambiar.', variantes: [] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Cómo la acabo?' }));
    await screen.findByText('Nada que cambiar.');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});

describe('sin nada inyectado', () => {
  it('pregunta a /api/cancion con la canción y la pregunta en el cuerpo', async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
      contesta(RESPUESTA),
    );
    vi.stubGlobal('fetch', fetch);
    render(<PreguntarPorLaCancion />);

    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('/api/cancion');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toMatchObject({ pregunta: '¿Qué le falta?' });
    expect(await screen.findByText(RESPUESTA.consejo)).toBeInTheDocument();
  });
});

describe('cuando no sale', () => {
  it('lo que dice el servidor, si dice algo', async () => {
    pintar(contesta({ error: { code: 'quota_exhausted', message: 'Eran 15 al mes.' } }, 429));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    expect(await screen.findByText('Eran 15 al mes.')).toBeInTheDocument();
  });

  it('la frase del contrato, si solo dice el código, y la de no poder hablar si ni eso', async () => {
    pintar(contesta({ error: { code: 'rate_limited' } }, 429));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    expect(await screen.findByText(ERRORES_DE_LA_CANCION.rate_limited)).toBeInTheDocument();
  });

  it('un error sin cuerpo que se entienda es no haber podido hablar', async () => {
    pintar(contesta({}, 502));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    expect(await screen.findByText(ERRORES_DE_LA_CANCION.model_unavailable)).toBeInTheDocument();
  });

  it('un 200 con otro cuerpo no se pinta', async () => {
    pintar(contesta({ salidas: [] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    expect(await screen.findByText(ERRORES_DE_LA_CANCION.unparseable_response)).toBeInTheDocument();
  });

  it('sin red de verdad, que no se ha podido', async () => {
    pintar(new Error('sin red'));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    expect(await screen.findByText(ERRORES_DE_LA_CANCION.model_unavailable)).toBeInTheDocument();
  });
});

describe('una variante', () => {
  async function conVariantes() {
    const montado = pintar();
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    const [primera, segunda] = await screen.findAllByRole('listitem');
    return { ...montado, primera: primera!, segunda: segunda! };
  }

  it('«Escuchar» la toca, «Parar» la para, y al acabar sola vuelve a «Escuchar»', async () => {
    const { player, primera } = await conVariantes();

    await userEvent.click(within(primera).getByRole('button', { name: 'Escuchar' }));
    expect(player.play).toHaveBeenCalledTimes(1);
    const programa = player.play.mock.calls[0]![0] as { length?: number };
    expect(programa).toBeDefined();

    await userEvent.click(within(primera).getByRole('button', { name: 'Parar' }));
    expect(player.stop).toHaveBeenCalled();
    expect(within(primera).getByRole('button', { name: 'Escuchar' })).toBeInTheDocument();

    await userEvent.click(within(primera).getByRole('button', { name: 'Escuchar' }));
    player.acabar();
    await waitFor(() =>
      expect(within(primera).getByRole('button', { name: 'Escuchar' })).toBeInTheDocument(),
    );
  });

  it('«Ponerla en la canción» cambia esa parte, otra la sustituye y «Quitarla» la deshace', async () => {
    const { primera, segunda } = await conVariantes();

    await userEvent.click(within(primera).getByRole('button', { name: 'Ponerla en la canción' }));
    expect(grados()).toEqual(['I', 'iii', 'vi', 'IV']);
    expect(within(primera).getByText('Puesta en «Estrofa».')).toBeInTheDocument();

    await userEvent.click(within(segunda).getByRole('button', { name: 'Ponerla en la canción' }));
    expect(grados()).toEqual(['I', 'V', 'I']);
    // Un solo paso detrás: la primera se quitó antes de poner la segunda.
    expect(useArrangementStore.getState().past).toHaveLength(1);

    await userEvent.click(within(segunda).getByRole('button', { name: 'Quitarla' }));
    expect(grados()).toEqual(['I', 'V', 'vi', 'IV']);
  });

  it('si la canción cambió por otro lado, «Quitarla» no deshace lo ajeno', async () => {
    const { primera } = await conVariantes();
    await userEvent.click(within(primera).getByRole('button', { name: 'Ponerla en la canción' }));

    const actual = useArrangementStore.getState().arrangement;
    useArrangementStore.getState().actions.replace({ parts: [{ ...actual.parts[0]!, bars: 8 }] });
    await userEvent.click(within(primera).getByRole('button', { name: 'Quitarla' }));

    expect(useArrangementStore.getState().arrangement.parts[0]!.bars).toBe(8);
    expect(grados()).toEqual(['I', 'iii', 'vi', 'IV']);
  });

  it('si la parte ya no está, se dice y la canción no cambia', async () => {
    const { primera } = await conVariantes();
    const otra: Part = { ...ESTROFA, id: 'otra' };
    useArrangementStore.setState({ arrangement: { parts: [otra] }, past: [] });

    await userEvent.click(within(primera).getByRole('button', { name: 'Ponerla en la canción' }));

    expect(within(primera).getByText('Esa parte ya no está en tu canción.')).toBeInTheDocument();
    expect(grados()).toEqual(['I', 'V', 'vi', 'IV']);
  });

  /** Una parte que la canción no tiene (adr/0215). */
  describe('nueva', () => {
    const NUEVA = {
      parte: '',
      nueva: { compases: 2 },
      acordes: [
        { grado: 'IV', pulsos: 4 },
        { grado: 'V', pulsos: 4 },
      ],
      porque: 'Un puente corto antes de volver.',
    } as const;

    async function conUnaNueva() {
      pintar(contesta({ consejo: 'Le falta un puente que suba.', variantes: [NUEVA] }));
      await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
      return screen.findByRole('listitem');
    }

    it('se dice que es nueva, se pone al final y «Quitarla» la quita', async () => {
      const nueva = await conUnaNueva();
      expect(
        within(nueva).getByRole('heading', { name: 'Una parte nueva: F · G' }),
      ).toBeInTheDocument();

      await userEvent.click(within(nueva).getByRole('button', { name: 'Ponerla en la canción' }));

      const partes = () => useArrangementStore.getState().arrangement.parts;
      expect(partes()).toHaveLength(2);
      expect(partes()[1]!.blocks.map((b) => b.degree)).toEqual(['IV', 'V']);
      expect(grados()).toEqual(['I', 'V', 'vi', 'IV']);
      expect(within(nueva).getByText('Puesta al final de tu canción.')).toBeInTheDocument();

      await userEvent.click(within(nueva).getByRole('button', { name: 'Quitarla' }));
      expect(partes()).toHaveLength(1);
    });

    it('si la canción se llenó de partes, se dice y no cambia', async () => {
      const nueva = await conUnaNueva();
      const llena = Array.from({ length: MAX_PARTS }, (_, i) => ({ ...ESTROFA, id: `p${i}` }));
      useArrangementStore.setState({ arrangement: { parts: llena }, past: [] });

      await userEvent.click(within(nueva).getByRole('button', { name: 'Ponerla en la canción' }));

      expect(within(nueva).getByText('En tu canción no cabe otra parte.')).toBeInTheDocument();
      expect(useArrangementStore.getState().arrangement.parts).toBe(llena);
    });
  });

  it('una variante con un acorde invertido se cifra y suena con su bajo (adr/0301)', async () => {
    const invertida = {
      ...POR_EL_TRES,
      acordes: [{ grado: 'I', pulsos: 4, bajo: 'tercera' }, ...POR_EL_TRES.acordes.slice(1)],
    };
    const { player } = pintar(contesta({ ...RESPUESTA, variantes: [invertida] }));
    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));
    const [primera] = await screen.findAllByRole('listitem');

    expect(within(primera!).getByRole('heading')).toHaveTextContent('C/E · Em · Am · Fmaj7');

    await userEvent.click(within(primera!).getByRole('button', { name: 'Escuchar' }));
    const programa = player.play.mock.calls[0]![0] as { midis: number[] }[];
    // Mi abajo, y el Do encima.
    expect(programa[0]!.midis[0]! % 12).toBe(4);
    expect(programa[1]!.midis[0]! % 12).toBe(4);
    expect(programa[2]!.midis[0]! % 12).toBe(9);
  });

  it('preguntar otra vez para lo que suena y limpia lo puesto', async () => {
    const { player, primera, fetchCancion } = await conVariantes();
    await userEvent.click(within(primera).getByRole('button', { name: 'Escuchar' }));
    fetchCancion.mockResolvedValueOnce(contesta({ consejo: 'Otra cosa distinta.', variantes: [] }));

    await userEvent.click(screen.getByRole('button', { name: '¿Cómo la acabo?' }));

    expect(player.stop).toHaveBeenCalled();
    expect(await screen.findByText('Otra cosa distinta.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
