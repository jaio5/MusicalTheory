// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Account } from '@core/billing';
import { pitchClassFromName, writtenBlock, type Part } from '@core/music';
import type { ProgressionPlayer } from '@audio/progression-player';
import { AccountProvider } from '@state/account';
import { useArrangementStore } from '@state/arrangement-store';
import { useBancoStore } from '@state/banco';
import { useSessionStore } from '@state/session-store';

import type { SalidaPropuesta, SalidaStepOut } from './contract';
import { Ideas } from './Ideas';
import type { SalidasRequest } from './peticion';

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

/**
 * La pantalla de Ideas (adr/0153): los dos pasos, los estados que dicen qué falta
 * para pedir, y lo que se hace con una idea.
 */

const MEDIO: Account = {
  email: 'javier@example.com',
  name: null,
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 30,
  aiLeftMonth: 30,
  correo: 'confirmado',
};

const BASICO: Account = { ...MEDIO, plan: 'basico' };

const ANONIMA: Account = {
  email: null,
  name: null,
  plan: 'gratis',
  aiModel: 'claude-opus-5',
  aiLeftToday: null,
  aiLeftMonth: null,
};

function paso(
  degree: SalidaStepOut['degree'],
  symbol: string,
  from: SalidaStepOut['from'],
  extra: Partial<SalidaStepOut> = {},
): SalidaStepOut {
  return { degree, beats: 4, symbol, from, move: null, ...extra };
}

const TUYOS = [
  paso('I', 'C', 'I', { fromSymbol: 'C', fromBeats: 4 }),
  paso('V', 'G', 'V', { fromSymbol: 'G', fromBeats: 4 }),
  paso('vi', 'Am', 'vi', { fromSymbol: 'Am', fromBeats: 4 }),
  paso('IV', 'F', 'IV', { fromSymbol: 'F', fromBeats: 4 }),
];

/** Una que cambia el final: el IV del 4 pasa a V, y se queda en una parte. */
const OTRO_FINAL: SalidaPropuesta = {
  title: 'Otro final que cierra',
  why: 'G en el 4: la dominante pide volver.',
  nombre: 'Su dominante en el final',
  consejo: {
    diagnostico: 'Tu estrofa se queda sin llegar a casa.',
    prueba: 'Prueba G en el 4.',
    porque: 'Así se oye que termina.',
    unidad: { id: 'e2-cadencias', title: 'Las cadencias' },
  },
  colores: ['cierra', 'tension'],
  cumple: true,
  path: 'otro-final',
  sections: [
    {
      name: 'Estrofa',
      yours: false,
      steps: [TUYOS[0]!, TUYOS[1]!, TUYOS[2]!, paso('V', 'G', 'IV', { fromSymbol: 'F' })],
    },
  ],
  steps: [TUYOS[0]!, TUYOS[1]!, TUYOS[2]!, paso('V', 'G', 'IV', { fromSymbol: 'F' })],
};

/** Una que sigue: lo tuyo y un estribillo nuevo detrás. */
const SEGUIR: SalidaPropuesta = {
  ...OTRO_FINAL,
  title: 'Sigue y cierra en casa',
  consejo: { ...OTRO_FINAL.consejo, diagnostico: null, unidad: null },
  colores: [],
  path: 'seguir',
  sections: [
    { name: 'Estrofa', yours: true, steps: TUYOS },
    { name: 'Estribillo', yours: false, steps: [paso('V', 'G', null), paso('I', 'C', null)] },
  ],
  steps: [...TUYOS, paso('V', 'G', null), paso('I', 'C', null)],
};

function contesta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parte(
  id: string,
  nombre: string,
  grados: readonly string[],
  extra: Partial<Part> = {},
): Part {
  return {
    id,
    name: nombre,
    bars: grados.length,
    blocks: grados.map((grado, i) =>
      writtenBlock(`${id}-${i}`, grado as SalidaStepOut['degree'], 4),
    ),
    notes: [],
    ...extra,
  };
}

function cancion(...partes: readonly Part[]) {
  useArrangementStore.setState({ arrangement: { parts: [...partes] }, past: [] });
}

function enDo() {
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
}

function reproductor() {
  return {
    play: vi.fn(async (_pasos: unknown, alPaso?: (i: number | null) => void) => {
      alPaso?.(0);
    }),
    stop: vi.fn(),
    dispose: vi.fn(async () => {}),
  } satisfies ProgressionPlayer;
}

function pintar(
  props: Parameters<typeof Ideas>[0] = {},
  { account = MEDIO, accounts = true }: { account?: Account; accounts?: boolean } = {},
) {
  return render(
    <AccountProvider account={account} accounts={accounts}>
      <Ideas {...props} />
    </AccountProvider>,
  );
}

/** Lo que se mandó en la última petición. */
function loMandado(fetchSalidas: ReturnType<typeof vi.fn>): SalidasRequest {
  return fetchSalidas.mock.calls.at(-1)![0] as SalidasRequest;
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useArrangementStore.setState({ arrangement: { parts: [] }, past: [], selectedBlockId: null });
  useBancoStore.setState({ espacio: 'ideas', areaEnElMovil: 'arreglo' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sin nada que seguir', () => {
  it('sin tonalidad o sin acordes, el vacío lleva a escribir', async () => {
    pintar();

    expect(screen.getByText('Ideas para tu canción')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ir a Escribir' }));
    expect(useBancoStore.getState().espacio).toBe('escribir');
  });

  it('con tonalidad y la canción en blanco, también', () => {
    enDo();
    cancion(parte('a', 'Estrofa', []));
    pintar();

    expect(screen.getByText('Ideas para tu canción')).toBeInTheDocument();
  });
});

describe('pedir', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  it('enseña tu canción por su nombre y sus cifrados, nunca en grados', () => {
    pintar();

    const acordes = screen.getByRole('list', { name: 'Los acordes de Estrofa' });
    expect(
      within(acordes)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['C', 'G', 'Am', 'F']);
    expect(screen.queryByText('vi')).not.toBeInTheDocument();
    // Una sola parte: no se pregunta de cuál.
    expect(screen.queryByLabelText('De qué parte')).not.toBeInTheDocument();
  });

  it('manda el rumbo, la inspiración y lo escrito, y el rumbo decide qué se pide', async () => {
    const fetchSalidas = vi.fn().mockResolvedValue(contesta({ salidas: [OTRO_FINAL] }));
    pintar({ fetchSalidas });

    // «Seguirla» empieza puesto.
    expect(screen.getByRole('button', { name: 'Seguirla' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Otro final' }));
    await userEvent.click(screen.getByRole('button', { name: 'Más triste' }));
    fireEvent.change(screen.getByLabelText('Cuéntalo con tus palabras (si quieres)'), {
      target: { value: '  como una nana  ' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));

    await screen.findByRole('heading', { name: 'Una idea para «Estrofa»' });
    expect(loMandado(fetchSalidas)).toMatchObject({
      key: { tonic: 'C', mode: 'major' },
      kind: 'retocar',
      rumbo: 'otro-final',
      inspiracion: 'mas-triste',
      directrices: 'como una nana',
      role: 'idea',
    });
    expect(loMandado(fetchSalidas).progression.map((step) => step.degree)).toEqual([
      'I',
      'V',
      'vi',
      'IV',
    ]);
  });

  it('una inspiración se quita pulsándola otra vez, y sin escribir nada no viaja texto', async () => {
    const fetchSalidas = vi.fn().mockResolvedValue(contesta({ salidas: [SEGUIR] }));
    pintar({ fetchSalidas });

    const rock = screen.getByRole('button', { name: 'Rock' });
    await userEvent.click(rock);
    expect(rock).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(rock);
    expect(rock).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));

    await screen.findByRole('heading', { name: /para «Estrofa»/ });
    expect(loMandado(fetchSalidas)).not.toHaveProperty('inspiracion');
    expect(loMandado(fetchSalidas)).not.toHaveProperty('directrices');
    expect(loMandado(fetchSalidas).kind).toBe('continuar');
  });

  it('el contador dice cuánto queda, también cuando queda uno', () => {
    pintar();
    const campo = screen.getByLabelText('Cuéntalo con tus palabras (si quieres)');

    expect(screen.getByText(/^0\/240/)).toBeInTheDocument();
    fireEvent.change(campo, { target: { value: 'a'.repeat(239) } });
    expect(screen.getByText(/^239\/240/)).toHaveTextContent('queda un carácter');
    fireEvent.change(campo, { target: { value: 'a'.repeat(225) } });
    expect(screen.getByText(/^225\/240/)).toHaveTextContent('quedan 15 caracteres');
    // Lejos del tope no avisa: anunciar cada tecla tapaba lo que se escribía.
    fireEvent.change(campo, { target: { value: 'ab' } });
    expect(screen.getByText(/^2\/240/)).toHaveTextContent(/^2\/240$/);
  });

  it('los dos grupos de inspiración tienen nombre, y la elegida dice qué es', async () => {
    pintar();
    expect(screen.getByRole('group', { name: 'Una sensación' })).toBeInTheDocument();
    const estilos = screen.getByRole('group', { name: 'Un estilo' });
    const rock = within(estilos).getAllByRole('button')[0]!;
    await userEvent.click(rock);
    // La frase, a la vista y no solo en el `title`.
    expect(screen.getByText(rock.getAttribute('title')!, { selector: 'p' })).toBeInTheDocument();
  });

  it('el selector de parte dice el papel de la que no lo lleva en el nombre (adr/0296)', () => {
    cancion(
      parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV'], { role: 'estrofa' }),
      parte('b', 'La de la playa', ['IV', 'V', 'I'], { role: 'estribillo' }),
    );
    pintar();
    const opciones = within(screen.getByLabelText('De qué parte')).getAllByRole('option');
    expect(opciones.map((opcion) => opcion.textContent)).toEqual([
      'Estrofa',
      'Estribillo: La de la playa',
    ]);
  });

  it('con dos partes se elige de cuál, y se manda esa con su papel', async () => {
    cancion(
      parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']),
      parte('b', 'Estribillo', ['IV', 'V', 'I'], { role: 'estribillo' }),
    );
    const fetchSalidas = vi.fn().mockResolvedValue(contesta({ salidas: [OTRO_FINAL] }));
    pintar({ fetchSalidas });

    // Sin elegir nada, la última con acordes.
    expect(screen.getByLabelText('De qué parte')).toHaveValue('b');
    fireEvent.change(screen.getByLabelText('De qué parte'), { target: { value: 'a' } });
    expect(screen.getByRole('list', { name: 'Los acordes de Estrofa' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('De qué parte'), { target: { value: 'b' } });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));

    await screen.findByRole('heading', { name: /para «Estribillo»/ });
    expect(loMandado(fetchSalidas).role).toBe('estribillo');
  });

  it('la parte del bloque elegido en el lienzo manda sobre la última', () => {
    cancion(parte('a', 'Estrofa', ['I', 'V']), parte('b', 'Estribillo', ['IV', 'V']));
    useArrangementStore.setState({ selectedBlockId: 'a-1' });
    pintar();

    expect(screen.getByLabelText('De qué parte')).toHaveValue('a');
  });

  /**
   * Con la canción en el tope, detrás no cabe nada: los rumbos que añaden no se
   * pintan (adr/0145), se dice, y lo de más allá del tope se dice que no viaja.
   */
  it('en el tope solo se cambia lo que hay, y lo que pasa del tope se dice', async () => {
    const treintaYTres = Array.from({ length: 33 }, () => 'I');
    cancion(parte('a', 'Larga', treintaYTres));
    const fetchSalidas = vi.fn().mockResolvedValue(contesta({ salidas: [OTRO_FINAL] }));
    pintar({ fetchSalidas });

    expect(screen.queryByRole('button', { name: 'Seguirla' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Otro final' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/solo se puede cambiar lo que hay/)).toBeInTheDocument();
    expect(screen.getByText(/los otros 1 se quedan fuera/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    await screen.findByRole('heading', { name: /para «Larga»/ });
    expect(loMandado(fetchSalidas).progression).toHaveLength(32);
    expect(loMandado(fetchSalidas).rumbo).toBe('otro-final');
  });

  it('«Escuchar» toca tu parte, y otra vez la para', async () => {
    const player = reproductor();
    pintar({ createPlayer: () => player });

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(player.play).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(player.stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Escuchar' })).toBeInTheDocument();
  });

  it('«Pedir ideas» va fijo abajo en todos los anchos, no solo en un teléfono', () => {
    pintar();
    // jsdom no mide: se mira que la caja de la acción pida quedarse fija sin
    // variante de ancho delante (adr/0158).
    const caja = screen.getByRole('button', { name: 'Pedir ideas' }).parentElement!;
    const clases = caja.className.split(/\s+/);
    expect(clases).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'border-t']));
    expect(clases.filter((clase) => clase.includes(':sticky'))).toEqual([]);
  });

  it('lo que se manda se dice, plegado al pie', () => {
    pintar();

    expect(screen.getByText('¿Qué se manda?')).toBeInTheDocument();
    expect(screen.getByText(/Nunca el sonido/)).toBeInTheDocument();
  });
});

describe('lo que falta para pedir', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  it('sin cuenta, la pantalla entera y el botón de entrar', () => {
    pintar({ cargarEjemplo: async () => ({ ideaDeEjemplo: () => null }) }, { account: ANONIMA });

    expect(screen.getByRole('heading', { name: '¿Qué tenías pensado?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar para pedir ideas' })).toHaveAttribute(
      'href',
      '/cuenta',
    );
    expect(screen.getByText(/por cuenta, no por navegador/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir ideas' })).not.toBeInTheDocument();
  });

  it('sin cuentas en esta copia, se dice y no se manda a ningún sitio', () => {
    pintar(
      { cargarEjemplo: async () => ({ ideaDeEjemplo: () => null }) },
      { account: ANONIMA, accounts: false },
    );

    expect(screen.getByText(/en esta copia todavía no se pueden abrir/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Entrar/ })).not.toBeInTheDocument();
  });

  it('sin el plan, los planes, «A dónde ir» gratis y una idea de ejemplo sobre tu canción', async () => {
    const ideaDeEjemplo = vi.fn<(peticion: SalidasRequest) => SalidaPropuesta>(() => SEGUIR);
    const player = reproductor();
    vi.stubGlobal('requestAnimationFrame', (hacer: () => void) => {
      hacer();
      return 0;
    });
    pintar(
      { cargarEjemplo: async () => ({ ideaDeEjemplo }), createPlayer: () => player },
      { account: BASICO },
    );

    expect(screen.getByText('Pedir ideas es del plan Medio.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver los planes' })).toHaveAttribute('href', '/planes');
    expect(screen.queryByRole('button', { name: 'Pedir ideas' })).not.toBeInTheDocument();

    // **Fija**, sin lo de los chips: con ellos sería pedir ideas gratis.
    await screen.findByRole('heading', { name: 'Una idea de ejemplo para «Estrofa»' });
    expect(ideaDeEjemplo).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'continuar', rumbo: 'seguir' }),
    );
    expect(ideaDeEjemplo.mock.calls[0]![0]).not.toHaveProperty('inspiracion');
    const tarjeta = screen.getByRole('heading', { name: 'Sigue y cierra en casa' }).closest('li')!;
    // Se escucha, pero no se pone en la canción.
    expect(within(tarjeta).queryByRole('button', { name: 'Usar esta' })).not.toBeInTheDocument();
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Escuchar' }));
    expect(player.play).toHaveBeenCalled();
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Oír la mía' }));
    expect(within(tarjeta).getByRole('button', { name: 'Parar la mía' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Abrir «A dónde ir»' }));
    expect(useBancoStore.getState().espacio).toBe('escribir');
    expect(useBancoStore.getState().areaEnElMovil).toBe('camino');
  });

  it('el ejemplo con la canción en el tope cambia el final, y sin ejemplo no se pinta nada', async () => {
    cancion(
      parte(
        'a',
        'Larga',
        Array.from({ length: 32 }, () => 'I'),
      ),
    );
    const ideaDeEjemplo = vi.fn<(peticion: SalidasRequest) => SalidaPropuesta | null>(() => null);
    pintar({ cargarEjemplo: async () => ({ ideaDeEjemplo }) }, { account: BASICO });

    await waitFor(() =>
      expect(ideaDeEjemplo).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'retocar', rumbo: 'otro-final' }),
      ),
    );
    expect(screen.queryByRole('heading', { name: /idea de ejemplo/ })).not.toBeInTheDocument();
  });

  it('si se va antes de que llegue el ejemplo, no se pinta', async () => {
    let soltar: (modulo: { ideaDeEjemplo: () => SalidaPropuesta }) => void = () => {};
    const llega = new Promise<{ ideaDeEjemplo: () => SalidaPropuesta }>((resolver) => {
      soltar = resolver;
    });
    const ideaDeEjemplo = vi.fn(() => SEGUIR);
    const { unmount } = pintar({ cargarEjemplo: () => llega }, { account: BASICO });

    unmount();
    await act(async () => soltar({ ideaDeEjemplo }));

    expect(ideaDeEjemplo).not.toHaveBeenCalled();
  });

  it('con el correo por confirmar, se dice en el sitio del botón y se ofrece el enlace', () => {
    pintar({}, { account: { ...MEDIO, correo: 'por-confirmar' } });

    expect(screen.getByText('Confirma tu correo para pedir ideas.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mandarme el enlace otra vez' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir ideas' })).not.toBeInTheDocument();
  });

  it('sin envío de correo en esta copia, se dice sin ofrecer un enlace que no llegaría', () => {
    pintar({}, { account: { ...MEDIO, correo: 'sin-envio' } });

    expect(screen.getByText('Confirma tu correo para pedir ideas.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mandarme el enlace otra vez' }),
    ).not.toBeInTheDocument();
  });

  it('sin red, se dice en vez del botón', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    pintar();

    expect(screen.getByText(/Sin conexión/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir ideas' })).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

describe('preguntar por la canción', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  it('con cuenta, correo y red está debajo de pedir ideas, también sin el plan Medio', async () => {
    const fetchCancion = vi.fn(async () =>
      contesta({ consejo: 'Prueba a cerrarla.', variantes: [] }),
    );
    pintar({ fetchCancion }, { account: { ...MEDIO, plan: 'gratis' } });

    await userEvent.click(screen.getByRole('button', { name: '¿Qué le falta?' }));

    expect(await screen.findByText('Prueba a cerrarla.')).toBeInTheDocument();
  });

  it('sin cuenta, sin correo confirmado o sin red no se pinta: ya lo dice el sitio del botón', () => {
    const titulo = { name: 'Pregúntale por tu canción' };
    const { unmount } = pintar({}, { account: ANONIMA });
    expect(screen.queryByRole('heading', titulo)).not.toBeInTheDocument();
    unmount();

    for (const correo of ['por-confirmar', 'sin-envio'] as const) {
      const otra = pintar({}, { account: { ...MEDIO, correo } });
      expect(screen.queryByRole('heading', titulo)).not.toBeInTheDocument();
      otra.unmount();
    }

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    pintar();
    expect(screen.queryByRole('heading', titulo)).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

describe('cuando pedir no sale', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  async function pedirYFallar(respuesta: Response | Error) {
    const fetchSalidas =
      respuesta instanceof Error
        ? vi.fn().mockRejectedValue(respuesta)
        : vi.fn().mockResolvedValue(respuesta);
    pintar({ fetchSalidas });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    return screen.findByRole('alert');
  }

  it('vuelve al formulario con lo que pasó, y el foco va al aviso', async () => {
    const aviso = await pedirYFallar(
      contesta({ error: { code: 'rate_limited', message: 'x' } }, 429),
    );

    expect(aviso).toHaveTextContent('Has pedido muchas seguidas. Espera un momento.');
    await waitFor(() => expect(aviso).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Pedir ideas' })).toBeInTheDocument();
  });

  it('con el correo sin confirmar, ofrece el enlace otra vez', async () => {
    await pedirYFallar(contesta({ error: { code: 'email_unverified', message: 'x' } }, 403));

    expect(screen.getByRole('button', { name: 'Mandarme el enlace otra vez' })).toBeInTheDocument();
  });

  it('sin el plan o sin cupo, los planes', async () => {
    await pedirYFallar(contesta({ error: { code: 'quota_exhausted', message: 'x' } }, 429));

    expect(screen.getByRole('link', { name: 'Ver los planes' })).toBeInTheDocument();
  });

  it('una petición que no vale dice lo que dice el servidor', async () => {
    const aviso = await pedirYFallar(
      contesta({ error: { code: 'invalid_request', message: 'Con un acorde no llego.' } }, 400),
    );

    expect(aviso).toHaveTextContent('Con un acorde no llego.');
  });

  it('un 200 sin ideas es una respuesta que no encaja', async () => {
    const aviso = await pedirYFallar(contesta({ algo: 'otro' }));

    expect(aviso).toHaveTextContent('Lo que ha llegado no encaja con tu canción.');
  });

  it('sin red de verdad, que no se ha podido', async () => {
    const aviso = await pedirYFallar(new Error('caída'));

    expect(aviso).toHaveTextContent('No hemos podido pedir las ideas.');
  });
});

describe('las ideas', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  async function llegan(cuerpo: unknown, props: Parameters<typeof Ideas>[0] = {}) {
    // Una respuesta nueva cada vez: el cuerpo de una se lee una sola vez.
    const fetchSalidas = vi.fn(async () => contesta(cuerpo));
    pintar({ fetchSalidas, ...props });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    const cabecera = await screen.findByRole('heading', { name: /para «Estrofa»/ });
    return { fetchSalidas, cabecera };
  }

  it('mientras llegan, la cabecera lo dice y se anuncia; al llegar, el foco va a la cabecera', async () => {
    let soltar: (r: Response) => void = () => {};
    const fetchSalidas = vi.fn(
      () =>
        new Promise<Response>((resolver) => {
          soltar = resolver;
        }),
    );
    pintar({ fetchSalidas });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));

    expect(screen.getByRole('heading', { name: 'Buscando ideas para «Estrofa»…' })).toHaveFocus();
    expect(screen.getByText('Buscando ideas…')).toBeInTheDocument();

    await act(async () => soltar(contesta({ salidas: [OTRO_FINAL, SEGUIR] })));
    const cabecera = await screen.findByRole('heading', { name: 'Dos ideas para «Estrofa»' });
    expect(cabecera).toHaveFocus();
    expect(screen.getByText('Dos ideas para «Estrofa».')).toHaveAttribute('aria-live', 'polite');
  });

  it('cada idea dice su consejo y sus colores, y lo que cambia se resalta', async () => {
    await llegan({ salidas: [OTRO_FINAL] });

    expect(
      screen.getByText(/Tu estrofa se queda sin llegar a casa\. Prueba G en el 4\./),
    ).toBeInTheDocument();
    expect(screen.getByText('Así se oye que termina.')).toBeInTheDocument();
    const colores = screen.getByRole('list', { name: 'Cómo suena comparada con la tuya' });
    expect(
      within(colores)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Acaba en casa', 'Con más tensión']);
    const tuya = screen.getByRole('list', { name: 'Tu parte' });
    expect(
      within(tuya)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['C', 'G', 'Am', 'F']);
    const idea = screen.getByRole('list', { name: 'Estrofa, en esta idea' });
    expect(within(idea).getAllByRole('listitem').at(-1)).toHaveTextContent('G, cambia');
    expect(within(idea).getAllByRole('listitem')[0]).toHaveTextContent(/^C$/);
  });

  it('si la IA no ha podido leer lo que escribiste, se dice una vez arriba, con su motivo', async () => {
    await llegan({ salidas: [OTRO_FINAL], motivo: 'sin-cupo', leidoComo: 'ninguna' });

    expect(screen.getByText(/^Hoy ya no te quedan preguntas a la IA/)).toBeInTheDocument();
  });

  it('sin motivo no se dice nada de la IA', async () => {
    await llegan({ salidas: [OTRO_FINAL] });

    expect(screen.queryByText(/IA/)).not.toBeInTheDocument();
  });

  it('lo leído de tu texto se dice, y «Cambiar» vuelve con esa inspiración puesta', async () => {
    await llegan({ salidas: [OTRO_FINAL], leidoComo: 'pop-luminoso' });

    expect(screen.getByText(/Lo he leído como pop luminoso\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));

    expect(screen.getByRole('button', { name: 'Pop luminoso' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('heading', { name: '¿Cómo quieres que suene?' })).toHaveFocus();
  });

  it('si no se supo leer, se dice, y «Cambiar» vuelve sin poner nada', async () => {
    await llegan({ salidas: [OTRO_FINAL], leidoComo: 'ninguna' });

    expect(screen.getByText(/No he sabido leer cómo quieres que suene\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    expect(screen.getByRole('button', { name: 'Pop luminoso' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('cuando ninguna cumple lo pedido, el aviso', async () => {
    await llegan({
      salidas: [OTRO_FINAL],
      aviso: 'Con esta canción no sé hacer «otro final»: estas son las que mejor encajan.',
    });

    expect(screen.getByText(/no sé hacer «otro final»/)).toBeInTheDocument();
  });

  it('«Cambiar lo que pedí» vuelve con todo como estaba, y «Pedir otras» pide lo mismo', async () => {
    const { fetchSalidas } = await llegan({ salidas: [OTRO_FINAL] });

    await userEvent.click(screen.getByRole('button', { name: 'Pedir otras' }));
    await screen.findByRole('heading', { name: 'Una idea para «Estrofa»' });
    expect(fetchSalidas).toHaveBeenCalledTimes(2);

    await userEvent.click(screen.getByRole('button', { name: /Cambiar lo que pedí/ }));
    expect(screen.getByRole('heading', { name: 'Tu canción' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Seguirla' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('«Escuchar» y «Oír la mía» suenan, y lo que suena se enciende', async () => {
    const player = reproductor();
    await llegan({ salidas: [OTRO_FINAL, SEGUIR] }, { createPlayer: () => player });
    const tarjeta = screen.getByRole('heading', { name: 'Otro final que cierra' }).closest('li')!;
    const otra = screen.getByRole('heading', { name: 'Sigue y cierra en casa' }).closest('li')!;

    // «La mía» suena desde una tarjeta, y solo esa dice que suena.
    await userEvent.click(within(otra).getByRole('button', { name: 'Oír la mía' }));
    expect(within(otra).getByRole('button', { name: 'Parar la mía' })).toBeInTheDocument();
    expect(within(tarjeta).getByRole('button', { name: 'Oír la mía' })).toBeInTheDocument();
    await userEvent.click(within(otra).getByRole('button', { name: 'Parar la mía' }));

    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Escuchar' }));
    const idea = within(tarjeta).getByRole('list', { name: 'Estrofa, en esta idea' });
    expect(within(idea).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'true');
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Parar' }));
    expect(player.stop).toHaveBeenCalled();

    // Al acabar de sonar, el botón vuelve.
    player.play.mockImplementationOnce(async (_p, alPaso) => {
      alPaso?.(null);
    });
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Oír la mía' }));
    expect(within(tarjeta).getByRole('button', { name: 'Oír la mía' })).toBeInTheDocument();
  });

  it('«Usar esta» la pone en la canción, otra la sustituye y «Deshacer» la quita', async () => {
    await llegan({ salidas: [OTRO_FINAL, SEGUIR] });
    const antes = useArrangementStore.getState().arrangement;
    const final = screen.getByRole('heading', { name: 'Otro final que cierra' }).closest('li')!;
    const seguir = screen.getByRole('heading', { name: 'Sigue y cierra en casa' }).closest('li')!;

    await userEvent.click(within(final).getByRole('button', { name: 'Usar esta' }));
    expect(within(final).getByText(/Puesta en tu canción/)).toBeInTheDocument();
    expect(
      useArrangementStore.getState().arrangement.parts[0]!.blocks.map((block) => block.degree),
    ).toEqual(['I', 'V', 'vi', 'V']);

    // Probar otra sustituye a la anterior en vez de amontonarse.
    await userEvent.click(within(seguir).getByRole('button', { name: 'Usar esta' }));
    const partes = useArrangementStore.getState().arrangement.parts;
    expect(partes.map((part) => part.name)).toEqual(['Estrofa', 'Estribillo']);
    expect(partes[0]!.blocks.map((block) => block.degree)).toEqual(['I', 'V', 'vi', 'IV']);
    expect(within(final).getByRole('button', { name: 'Usar esta' })).toBeInTheDocument();

    await userEvent.click(within(seguir).getByRole('button', { name: 'Deshacer' }));
    expect(useArrangementStore.getState().arrangement).toBe(antes);
    expect(within(seguir).getByRole('button', { name: 'Usar esta' })).toBeInTheDocument();
  });

  it('un solo latón: el «Usar esta» de la primera, y ninguno con una ya puesta', async () => {
    await llegan({ salidas: [OTRO_FINAL, SEGUIR] });
    // El relleno de latón es la firma de la acción principal (adr/0142, adr/0158).
    const laton = (boton: HTMLElement) => /(^|\s)bg-brass(\s|$)/.test(boton.className);
    const usar = () => screen.getAllByRole('button', { name: 'Usar esta' });

    expect(usar().map(laton)).toEqual([true, false]);

    await userEvent.click(usar()[1]!);
    // La que queda sigue siendo un botón, en contorno: la acción ya está hecha.
    expect(usar().map(laton)).toEqual([false]);
    expect(screen.getAllByRole('button').filter(laton)).toEqual([]);
  });

  it('si debajo de la melodía han cambiado acordes, se dice', async () => {
    cancion(
      parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV'], {
        notes: [{ id: 'n1', offset: 0, start: 0, length: 1 }],
      }),
    );
    await llegan({ salidas: [OTRO_FINAL] });

    await userEvent.click(screen.getByRole('button', { name: 'Usar esta' }));

    expect(screen.getByText(/Tu melodía sigue igual/)).toBeInTheDocument();
  });

  it('si no caben las partes que añade, se dice en la tarjeta y la canción no cambia', async () => {
    const doce = Array.from({ length: 12 }, (_, i) => parte(`p${i}`, `Parte ${i}`, ['I']));
    cancion(...doce.slice(0, 11), parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
    await llegan({ salidas: [SEGUIR] });
    const antes = useArrangementStore.getState().arrangement;

    await userEvent.click(screen.getByRole('button', { name: 'Usar esta' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/No cabe: tu canción ya tiene 12 partes/);
    expect(useArrangementStore.getState().arrangement).toBe(antes);
  });

  it('la vista se elige una vez para todas y se recuerda', async () => {
    await llegan({ salidas: [OTRO_FINAL] });

    await userEvent.click(screen.getByRole('button', { name: 'Tablatura' }));

    expect(screen.getByRole('button', { name: 'Tablatura' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(localStorage.getItem('caos-ordenado:ideas-vista')).toBe('tablatura');
    // El dibujo llega en su trozo: se espera a que esté y a que React lo pinte.
    await act(async () => {
      await import('./DibujoDeLaIdea');
    });
    expect(await screen.findByText(/^Rasgueo: /)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Partitura' }));
    expect(screen.getByText(/^Rasgueo: /)).toBeInTheDocument();
  });
});

/**
 * **El hueco para grabar o subir** (adr/0153): Ideas no graba ni analiza; pinta
 * el selector y deja el panel de cada origen en su sitio. Lo que el panel entrega
 * son acordes revisados, nunca el sonido.
 */
describe('otros orígenes de la canción', () => {
  const LO_GRABADO = {
    nombre: 'Lo grabado',
    pasos: [
      { degree: 'I' as const, beats: 4, confidence: 0.9, alternatives: [] },
      { degree: 'V' as const, beats: 4, confidence: 0.01, alternatives: ['iii' as const] },
    ],
  };

  function grabar(entregar = LO_GRABADO) {
    return {
      id: 'grabada' as const,
      nombre: 'Grabarla',
      Panel: ({ onLista }: { onLista: (c: typeof LO_GRABADO | null) => void }) => (
        <button type="button" onClick={() => onLista(entregar)}>
          Ya está grabada
        </button>
      ),
    };
  }
  const SUBIR = {
    id: 'subida' as const,
    nombre: 'Subir un audio',
    Panel: () => <p>Aquí se sube</p>,
  };

  beforeEach(() => {
    enDo();
  });

  it('sin otros orígenes no hay selector', () => {
    cancion(parte('a', 'Estrofa', ['I', 'V']));
    pintar();

    expect(screen.queryByRole('group', { name: 'De dónde sale' })).not.toBeInTheDocument();
  });

  it('se elige de dónde sale, el panel va en su hueco, y se pide sobre lo que entrega', async () => {
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
    const fetchSalidas = vi.fn(async () => contesta({ salidas: [SEGUIR] }));
    const { container } = pintar({ fetchSalidas, origenes: [grabar(), SUBIR] });

    expect(screen.getByRole('button', { name: 'Lo escrito' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Subir un audio' }));
    expect(container.querySelector('[data-hueco="analisis-de-la-cancion"]')).toHaveTextContent(
      'Aquí se sube',
    );
    // Sin acordes entregados no hay nada que pedir.
    expect(screen.queryByRole('button', { name: 'Pedir ideas' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Grabarla' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ya está grabada' }));
    expect(screen.getByRole('list', { name: 'Los acordes de Lo grabado' })).toHaveTextContent('CG');

    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    await screen.findByRole('heading', { name: 'Una idea para «Lo grabado»' });
    expect(loMandado(fetchSalidas)).toMatchObject({
      role: 'idea',
      progression: [
        { degree: 'I', beats: 4 },
        { degree: 'V', beats: 4, heard: true },
      ],
    });

    // Lo que sale de lo grabado entra al final de la canción.
    await userEvent.click(screen.getByRole('button', { name: 'Usar esta' }));
    expect(useArrangementStore.getState().arrangement.parts.length).toBeGreaterThan(1);
  });

  it('volver a lo escrito lo enseña otra vez', async () => {
    cancion(parte('a', 'Estrofa', ['I', 'V']));
    pintar({ origenes: [grabar()] });

    await userEvent.click(screen.getByRole('button', { name: 'Grabarla' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lo escrito' }));

    expect(screen.getByRole('list', { name: 'Los acordes de Estrofa' })).toBeInTheDocument();
  });

  it('sin nada escrito, se empieza por el primer otro origen y no por el vacío', () => {
    pintar({ origenes: [grabar()] });

    expect(screen.queryByText('Ideas para tu canción')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Grabarla' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

/** Un puente en la tonalidad vecina, con su pivote (adr/0259): también del dominio. */
describe('un puente en otra tonalidad', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  const tarjeta = () => screen.getByRole('region', { name: 'Un puente en otra tonalidad' });
  const partes = () => useArrangementStore.getState().arrangement.parts;
  const camino = (texto: string) => within(tarjeta()).getByText(texto).closest('li')!;

  async function pedir(crear?: () => ReturnType<typeof reproductor>) {
    pintar({
      fetchSalidas: vi.fn(async () => contesta({ salidas: [SEGUIR] })),
      ...(crear === undefined ? {} : { createPlayer: crear }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    await screen.findByRole('heading', { name: /para «Estrofa»/ });
  }

  it('al seguir se ofrecen las dos vecinas detrás de todo, cada una con su pivote', async () => {
    await pedir();

    expect(tarjeta()).toHaveTextContent('Va detrás de «Estrofa»');
    const aSol = camino('A G mayor, la de la dominante');
    expect(
      within(within(aSol).getByRole('list', { name: 'El puente en G mayor' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Am', 'Em', 'D', 'G']);
    expect(aSol).toHaveTextContent('G trae de vuelta: es la dominante de C mayor.');
    expect(aSol).toHaveTextContent('Am es el pivote: el vi de C mayor y el ii de G mayor.');
    expect(camino('A F mayor, la de la subdominante')).toHaveTextContent(
      'Dm es el pivote: el ii de C mayor y el vi de F mayor.',
    );
    const arriba = screen.getByRole('region', { name: 'Otra vez, un tono arriba' });
    expect(
      arriba.compareDocumentPosition(tarjeta()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('ponerlo añade el puente detrás, en la vecina, y se deshace', async () => {
    await pedir();

    await userEvent.click(
      within(camino('A G mayor, la de la dominante')).getByRole('button', {
        name: 'Poner el puente',
      }),
    );

    expect(partes().map((una) => [una.name, una.sube])).toEqual([
      ['Estrofa', undefined],
      ['Puente', 7],
    ]);
    expect(partes()[1]!.blocks.map((block) => block.degree)).toEqual(['ii', 'vi', 'V', 'I']);
    expect(within(tarjeta()).getByText('Puesto en tu canción.')).toBeInTheDocument();
    // Con uno puesto, el otro no se ofrece hasta deshacer.
    expect(within(tarjeta()).queryByRole('button', { name: 'Poner el puente' })).toBeNull();

    await userEvent.click(within(tarjeta()).getByRole('button', { name: 'Deshacer' }));
    expect(partes()).toHaveLength(1);
    expect(within(tarjeta()).getAllByRole('button', { name: 'Poner el puente' })).toHaveLength(3);
  });

  it('si la canción cambió por otro lado, deshacer no deshace lo ajeno', async () => {
    await pedir();
    await userEvent.click(
      within(camino('A F mayor, la de la subdominante')).getByRole('button', {
        name: 'Poner el puente',
      }),
    );
    expect(partes()[1]!.sube).toBe(5);
    act(() => useArrangementStore.getState().actions.addPart('Final'));

    await userEvent.click(within(tarjeta()).getByRole('button', { name: 'Deshacer' }));

    expect(partes()).toHaveLength(3);
  });

  it('se oye antes de ponerlo: lo tuyo y, detrás, el puente en la vecina', async () => {
    const suena = reproductor();
    await pedir(() => suena);

    const aSol = camino('A G mayor, la de la dominante');
    await userEvent.click(within(aSol).getByRole('button', { name: 'Escuchar' }));

    const programa = suena.play.mock.calls[0]![0] as readonly { midis: readonly number[] }[];
    expect(programa).toHaveLength(8);
    const clases = (paso: { midis: readonly number[] }) =>
      [...new Set(paso.midis.map((midi) => midi % 12))].sort((a, b) => a - b);
    // Do mayor lo primero; el puente empieza en La menor, trae Re mayor con su Fa
    // sostenido y acaba en Sol, la dominante de Do.
    expect(clases(programa[0]!)).toEqual([0, 4, 7]);
    expect(clases(programa[4]!)).toEqual([0, 4, 9]);
    expect(clases(programa[6]!)).toEqual([2, 6, 9]);
    expect(clases(programa[7]!)).toEqual([2, 7, 11]);
    expect(within(aSol).getByRole('button', { name: 'Parar' })).toBeInTheDocument();
    const aFa = camino('A F mayor, la de la subdominante');
    // Pedir la otra cambia a ella: ahora la que se para es la de Fa.
    await userEvent.click(within(aFa).getByRole('button', { name: 'Escuchar' }));
    expect(within(aFa).getByRole('button', { name: 'Parar' })).toBeInTheDocument();
    expect(within(aSol).getByRole('button', { name: 'Escuchar' })).toBeInTheDocument();
    const otro = suena.play.mock.calls[1]![0] as readonly { midis: readonly number[] }[];
    // Re menor y, al final, Sol mayor: no es de Fa, y trae de vuelta a Do.
    expect(clases(otro[4]!)).toEqual([2, 5, 9]);
    expect(clases(otro[7]!)).toEqual([2, 7, 11]);
    // A la relativa suena sin subir (adr/0261): La menor y su dominante, Mi mayor.
    const aLaMenor = camino('A A menor, la relativa');
    await userEvent.click(within(aLaMenor).getByRole('button', { name: 'Escuchar' }));
    expect(within(aLaMenor).getByRole('button', { name: 'Parar' })).toBeInTheDocument();
    const tercero = suena.play.mock.calls[2]![0] as readonly { midis: readonly number[] }[];
    expect(clases(tercero[4]!)).toEqual([0, 4, 9]);
    expect(clases(tercero[5]!)).toEqual([4, 8, 11]);
  });
});

/** La parte otra vez, un tono arriba (adr/0254): la propone el dominio, sin el menú. */
describe('repetir la parte un tono arriba', () => {
  beforeEach(() => {
    enDo();
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV']));
  });

  async function pedir(cuerpo: unknown, antes: readonly string[] = []) {
    pintar({ fetchSalidas: vi.fn(async () => contesta(cuerpo)) });
    for (const boton of antes) {
      await userEvent.click(screen.getByRole('button', { name: boton }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    await screen.findByRole('heading', { name: /para «Estrofa»/ });
  }

  const tarjeta = () => screen.queryByRole('region', { name: 'Otra vez, un tono arriba' });
  const partes = () => useArrangementStore.getState().arrangement.parts;

  it('al seguir se ofrece detrás de las ideas, con los acordes de arriba', async () => {
    await pedir({ salidas: [SEGUIR] });

    const suya = tarjeta()!;
    expect(suya).toHaveTextContent('«Estrofa» se repite detrás, en D mayor.');
    const acordes = (nombre: string) =>
      within(within(suya).getByRole('list', { name: nombre }))
        .getAllByRole('listitem')
        .map((li) => li.textContent);
    expect(acordes('La parte como está')).toEqual(['C', 'G', 'Am', 'F']);
    expect(acordes('La parte, un tono arriba')).toEqual(['D', 'A', 'Bm', 'G']);
    // Detrás de las ideas: no es lo que se pidió.
    const idea = screen.getByRole('heading', { name: SEGUIR.title });
    expect(idea.compareDocumentPosition(suya) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('ponerla copia la parte detrás con su subida, y se deshace', async () => {
    await pedir({ salidas: [SEGUIR] });

    await userEvent.click(screen.getByRole('button', { name: 'Repetirla arriba' }));

    expect(partes().map((una) => [una.name, una.sube])).toEqual([
      ['Estrofa', undefined],
      ['Estrofa', 2],
    ]);
    expect(partes()[1]!.blocks.map((block) => block.degree)).toEqual(['I', 'V', 'vi', 'IV']);
    expect(within(tarjeta()!).getByText('Puesta en tu canción.')).toBeInTheDocument();

    await userEvent.click(within(tarjeta()!).getByRole('button', { name: 'Deshacer' }));
    expect(partes()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Repetirla arriba' })).toBeInTheDocument();
  });

  it('se oye antes de ponerla: la parte y, detrás, la parte un tono arriba', async () => {
    const suena = reproductor();
    pintar({
      fetchSalidas: vi.fn(async () => contesta({ salidas: [SEGUIR] })),
      createPlayer: () => suena,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pedir ideas' }));
    await screen.findByRole('heading', { name: /para «Estrofa»/ });

    await userEvent.click(within(tarjeta()!).getByRole('button', { name: 'Escuchar' }));

    const programa = suena.play.mock.calls[0]![0] as readonly { midis: readonly number[] }[];
    // Ocho acordes: los cuatro tuyos y los mismos cuatro, cada uno dos semitonos arriba.
    expect(programa).toHaveLength(8);
    for (const [i, paso] of programa.slice(0, 4).entries()) {
      expect(programa[i + 4]!.midis.map((midi) => midi % 12).sort()).toEqual(
        paso.midis.map((midi) => (midi + 2) % 12).sort(),
      );
    }
    expect(within(tarjeta()!).getByRole('button', { name: 'Parar' })).toBeInTheDocument();
  });

  it('si la canción cambió por otro lado, deshacer no deshace lo ajeno', async () => {
    await pedir({ salidas: [SEGUIR] });
    await userEvent.click(screen.getByRole('button', { name: 'Repetirla arriba' }));
    act(() => useArrangementStore.getState().actions.addPart('Puente'));

    await userEvent.click(within(tarjeta()!).getByRole('button', { name: 'Deshacer' }));

    expect(partes()).toHaveLength(3);
  });

  it('pidiendo «Que suba» va delante de las ideas', async () => {
    await pedir({ salidas: [SEGUIR] }, ['Que suba']);

    const idea = screen.getByRole('heading', { name: SEGUIR.title });
    expect(
      idea.compareDocumentPosition(tarjeta()!) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
  });

  it('y también si «Que suba» se leyó de lo escrito', async () => {
    await pedir({ salidas: [SEGUIR], leidoComo: 'que-suba' });

    const idea = screen.getByRole('heading', { name: SEGUIR.title });
    expect(
      idea.compareDocumentPosition(tarjeta()!) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
  });

  it('al retocar no se ofrece: repetir es seguir', async () => {
    await pedir({ salidas: [OTRO_FINAL] }, ['Otro final']);
    expect(tarjeta()).not.toBeInTheDocument();
  });

  it('una parte que ya sube no sube otra vez', async () => {
    cancion(parte('a', 'Estrofa', ['I', 'V', 'vi', 'IV'], { sube: 1 }));
    await pedir({ salidas: [SEGUIR] });
    expect(tarjeta()).not.toBeInTheDocument();
  });
});
