// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { hechosDeComponer } from '@state/hechos-de-componer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AudioInput, AudioInputState } from '@audio/audio-input';
import type { StreamSource } from '@audio/stream-source';
import type { ChordEngine } from '@audio/chord-engine';
import type { Metronome, MetronomeOptions } from '@audio/metronome';
import type { PitchEngine, PitchFrame } from '@audio/pitch-engine';
import { pitchClassFromName, writtenBlock, type Block } from '@core/music';
import type { MicInput, MicState } from '@media/mic-input';
import type { Recording, RecorderState, SessionRecorder } from '@media/session-recorder';
import { useArrangementStore } from '@state/arrangement-store';
import { useClaqueta, VOLUMEN_DE_PARTIDA } from '@state/claqueta';
import { useMicrofono } from '@state/microfono';
import { useListening } from '@state/use-listening';
import { useSessionStore } from '@state/session-store';

import { TocarParaEscribir } from './TocarParaEscribir';

/**
 * Componer tocando.
 *
 * Lo que se prueba es **el gesto**: que una sola pulsación abra el micro, grabe
 * y empiece a apuntar, y que al parar lo tocado esté ya en la canción. Estaba
 * construido entero y en dos tiempos —«apuntar» y luego «traer lo grabado»—, y
 * el segundo paso es justo el que se olvidaba
 * ([adr/0034](../../../docs/adr/0034-tres-maneras-de-escribir-la-misma-cancion.md)).
 */

/**
 * Los falsos del audio, con la misma forma que los de `use-listening.test`: aquí
 * no se prueba el motor, se prueba el gesto.
 */
class EntradaFalsa implements AudioInput {
  state: AudioInputState = 'idle';
  readonly sampleRate = 48_000;
  readonly frameSize = 2048;
  readonly spectrumSize = 8192;
  error: AudioInput['error'] = null;
  #oyentes = new Set<(state: AudioInputState) => void>();

  // **Avisa de su estado**, que es de donde se entera la escucha: quien no lo
  // hace deja el estado en «pidiendo permiso» para siempre, y eso no es un
  // detalle del falso sino lo que hace la entrada de verdad.
  async start(): Promise<void> {
    this.state = 'running';
    for (const oyente of this.#oyentes) {
      oyente(this.state);
    }
  }
  async stop(): Promise<void> {
    this.state = 'idle';
    for (const oyente of this.#oyentes) {
      oyente(this.state);
    }
  }
  readTimeDomain(): boolean {
    return true;
  }
  readSpectrum(): boolean {
    return true;
  }
  subscribe(oyente: (state: AudioInputState) => void): () => void {
    this.#oyentes.add(oyente);
    return () => this.#oyentes.delete(oyente);
  }
}

/**
 * Una entrada que **sí tiene flujo que prestar**, como la de verdad.
 *
 * `WebAudioInput` implementa `StreamSource`: guarda el `MediaStream` que abrió y
 * se lo presta a quien grabe. Con ésta se prueba el camino bueno —un micrófono,
 * no dos—; con `EntradaFalsa`, el de respaldo.
 */
class EntradaQuePresta extends EntradaFalsa implements StreamSource {
  stream: MediaStream | null = null;
  override async start(): Promise<void> {
    await super.start();
    this.stream = { id: 'el-de-analizar' } as MediaStream;
  }
  override async stop(): Promise<void> {
    await super.stop();
    this.stream = null;
  }
}

class MotorFalso implements PitchEngine {
  readonly options = {} as PitchEngine['options'];
  running = false;
  async start(): Promise<void> {}
  stop(): void {}
  subscribe(): () => void {
    return () => {};
  }
  subscribeLevel(): () => void {
    return () => {};
  }
}

/**
 * Un motor que además entrega cada análisis, como el de verdad: es lo que lee la
 * toma para transcribir un punteo entero.
 */
class MotorConFotogramas extends MotorFalso {
  static ultimo: MotorConFotogramas | null = null;
  #oyentes = new Set<(frame: PitchFrame) => void>();
  constructor() {
    super();
    MotorConFotogramas.ultimo = this;
  }
  subscribeFrames(oyente: (frame: PitchFrame) => void): () => void {
    this.#oyentes.add(oyente);
    return () => this.#oyentes.delete(oyente);
  }
  emitir(frame: PitchFrame): void {
    for (const oyente of this.#oyentes) {
      oyente(frame);
    }
  }
}

class CromaFalso implements ChordEngine {
  running = false;
  async start(): Promise<void> {}
  stop(): void {}
  setAccidental(): void {}
  buscarSolo(especies: readonly string[] | null): void {
    buscados.push(especies);
  }
  subscribe(): () => void {
    return () => {};
  }
}

/** Lo que se le ha pedido buscar al motor de acordes, en orden. */
const buscados: (readonly string[] | null)[] = [];

class MicFalso implements MicInput {
  state: MicState = 'idle';
  errorMessage: string | null = null;
  stream: MediaStream | null = null;
  async start() {
    this.state = 'running';
    this.stream = {} as MediaStream;
  }
  async stop() {
    this.state = 'idle';
    this.stream = null;
  }
  subscribe(): () => void {
    return () => {};
  }
}

class GrabadorFalso implements SessionRecorder {
  state: RecorderState = 'idle';
  errorMessage: string | null = null;
  /** Con qué flujo arrancó: es lo que dice si se compartió el micro o no. */
  conFlujo: MediaStream | null = null;
  async start(options: { readonly audio: MediaStream }) {
    this.state = 'recording';
    this.conFlujo = options.audio;
  }
  pause(): void {}
  resume(): void {}
  subscribe(): () => void {
    return () => {};
  }
  async stop(): Promise<Recording> {
    this.state = 'idle';
    return {
      blob: new Blob(['x'], { type: 'audio/webm' }),
      filename: 'toma.webm',
      mimeType: 'audio/webm',
      durationMs: 4000,
    };
  }
}

/**
 * Un metrónomo de mentira: los pulsos los da el test.
 *
 * Hace falta uno porque en jsdom no hay `AudioContext`, así que el de verdad no
 * arranca y la cuenta se salta sola —a propósito, para no colgar la grabación—.
 * Con esto se puede probar la cuenta de verdad, golpe a golpe.
 */
class MetronomoFalso implements Metronome {
  static ultimo: MetronomoFalso | null = null;
  running = false;
  /** El volumen con el que arrancó y los que se le han ido poniendo. */
  volumenes: number[] = [];
  #onBeat: ((beat: number, instante?: number) => void) | undefined;
  #dados = 0;

  constructor() {
    MetronomoFalso.ultimo = this;
  }

  async start(options: MetronomeOptions): Promise<void> {
    this.#onBeat = options.onBeat;
    this.volumenes.push(options.volume ?? 1);
    this.running = true;
  }

  setBpm(): void {}

  setVolume(volumen: number): void {
    this.volumenes.push(volumen);
  }

  stop(): void {
    this.running = false;
  }

  async dispose(): Promise<void> {
    this.running = false;
  }

  /** Un golpe, como si hubiera sonado el clic. */
  pulso(): void {
    this.#onBeat?.(this.#dados % 4);
    this.#dados += 1;
  }
}

const DEPS = {
  createInput: () => new EntradaFalsa(),
  createEngine: () => new MotorFalso(),
  createChordEngine: () => new CromaFalso(),
  createMic: () => new MicFalso(),
  createRecorder: () => new GrabadorFalso(),
};

/** Lo mismo, pero con una claqueta que se puede llevar a mano. */
const DEPS_CON_CLAQUETA = { ...DEPS, createMetronome: () => new MetronomoFalso() };

/** Da los golpes que se le digan, esperando a que React se entere. */
async function golpes(cuantos: number): Promise<void> {
  for (let i = 0; i < cuantos; i += 1) {
    await act(async () => {
      MetronomoFalso.ultimo?.pulso();
    });
  }
}

const C = pitchClassFromName('C');
const EN_RE = { tonic: pitchClassFromName('D'), mode: 'major' as const, name: 'D mayor', score: 1 };

/**
 * El reloj avanza a saltos.
 *
 * Es `performance.now` quien marca el tramo apuntado, y en un test todo ocurre
 * en el mismo milisegundo: un acorde que dura cero no llega a un pulso y
 * `captureProgression` lo descarta, con razón. Con el reloj a saltos, lo que se
 * prueba deja de depender de lo rápido que vaya la máquina.
 */
let ahora = 0;

beforeEach(() => {
  localStorage.clear();
  useClaqueta.setState({ volumen: VOLUMEN_DE_PARTIDA, callada: false, enLaToma: false });
  useSessionStore.getState().actions.reset();
  useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
  ahora = 0;
  vi.stubGlobal('performance', { ...performance, now: () => (ahora += 2000) });
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: () => 'blob:toma',
    revokeObjectURL: () => undefined,
  });
});

/** Deja apuntado un acorde, como haría el motor de croma mientras suena. */
function suenaUnAcorde(): void {
  const { actions } = useSessionStore.getState();
  actions.setHeardChord({
    symbol: 'C',
    root: C,
    notes: [0, 4, 7],
    // Dentro del tramo apuntado: el reloj va por 2000 al empezar y estará en
    // 4000 al parar.
    at: 2500,
    score: 0.95,
    margin: 0.3,
    alternatives: [],
  });
}

/**
 * **La claqueta: dos compases y se calla.**
 *
 * Antes de esto se apuntaba desde la pulsación, y la transcripción convertía lo
 * tocado con el `bpm` de los ajustes: si tocabas a otro tempo, todo caía en el
 * sitio equivocado y nadie te había dado un pulso al que agarrarte
 * ([adr/0053](../../../docs/adr/0053-la-claqueta-cuenta-y-se-calla.md)).
 */
describe('la claqueta antes de apuntar', () => {
  beforeEach(() => {
    MetronomoFalso.ultimo = null;
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
  });

  it('cuenta dos compases antes de empezar a apuntar', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    // La toma empieza en la cuenta: la barra ya se ha apartado.
    expect(useClaqueta.getState().enLaToma).toBe(true);

    // Contando: ni se apunta todavía, ni el botón dice «parar y escribirlo».
    expect(await screen.findByText('8')).toBeInTheDocument();
    expect(useSessionStore.getState().capturing).toBe(false);
    expect(screen.getByRole('button', { name: /Dejarlo/ })).toBeInTheDocument();

    // Siete golpes y sigue contando; con el octavo, arranca.
    await golpes(7);
    expect(useSessionStore.getState().capturing).toBe(false);

    await golpes(1);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    expect(screen.getByRole('button', { name: /Parar y escribirlo/ })).toBeInTheDocument();
  });

  /**
   * **Y sigue sonando mientras se toca**, que es lo que cambia: antes se callaba
   * porque el micro lo oía. Ahora el golpe no tiene altura y vive por encima de
   * lo que se analiza, así que el pulso acompaña la toma entera y se calla al
   * parar.
   */
  it('sigue sonando durante la toma, y se calla al parar', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(8);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });

    expect(MetronomoFalso.ultimo?.running, 'la claqueta se ha callado').toBe(true);
    // La barra sabe que hay toma, y se aparta.
    expect(useClaqueta.getState().enLaToma).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    expect(MetronomoFalso.ultimo?.running).toBe(false);
    expect(useClaqueta.getState().enLaToma).toBe(false);
  });

  // La luz del pulso, para quien ha quitado el clic: se ve y no se anuncia.
  it('mientras se toca se ve el pulso y que se esta grabando', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(8);
    await waitFor(() => {
      expect(screen.getByText('Grabando')).toBeInTheDocument();
    });
    await golpes(2);

    const luces = screen
      .getByText('Grabando')
      .parentElement!.querySelectorAll('span[aria-hidden="true"] > span');
    expect(luces).toHaveLength(4);
    // Dos clics de la toma: el uno y el dos. Luce el segundo.
    expect(luces[1]).toHaveClass('bg-text-muted');
    expect(luces[0]).toHaveClass('bg-border');

    await golpes(3);
    expect(luces[0]).toHaveClass('bg-brass-bright');
  });

  /**
   * **Se puede bajar y quitar**, antes y durante. Quitarlo no para el pulso: el
   * metrónomo sigue contando en silencio, y la rejilla sigue sabiendo dónde cae
   * cada compás.
   */
  it('el clic se baja y se quita, tambien mientras suena', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    const volumen = screen.getByRole('slider', { name: 'Volumen del clic' });
    expect(volumen).toHaveValue(String(VOLUMEN_DE_PARTIDA * 100));
    expect(volumen).toHaveAttribute('aria-valuetext', '80 por ciento');

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(8);
    // Arranca con el volumen puesto.
    expect(MetronomoFalso.ultimo?.volumenes[0]).toBe(VOLUMEN_DE_PARTIDA);

    const quitar = screen.getByRole('button', { name: 'Clic durante la toma' });
    expect(quitar).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(quitar);
    expect(quitar).toHaveAttribute('aria-pressed', 'false');
    expect(MetronomoFalso.ultimo?.volumenes.at(-1)).toBe(0);
    expect(screen.getByRole('slider', { name: 'Volumen del clic' })).toHaveAttribute(
      'aria-valuetext',
      'Sin clic',
    );
    // Y sigue llevando el pulso.
    expect(MetronomoFalso.ultimo?.running).toBe(true);

    // Mover el volumen es querer oírlo: vuelve.
    act(() => {
      useClaqueta.getState().acciones.ponerVolumen(0.3);
    });
    await waitFor(() => {
      expect(MetronomoFalso.ultimo?.volumenes.at(-1)).toBe(0.3);
    });
    expect(screen.getByRole('button', { name: 'Clic durante la toma' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  // Quitado antes de tocar, el resumen de las opciones plegadas lo dice.
  it('sin clic, el resumen de las opciones lo dice', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Clic durante la toma' }));
    expect(screen.getByText(/^Opciones de la toma/)).toHaveTextContent(/Lo que toques, sin clic$/);
  });

  it('el volumen se mueve con el deslizador', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    const volumen = screen.getByRole('slider', { name: 'Volumen del clic' });

    // `fireEvent` y no `userEvent`: jsdom no sabe arrastrar un deslizador.
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(volumen, { target: { value: '40' } });

    expect(useClaqueta.getState().volumen).toBe(0.4);
  });

  // La cuenta se ve además de oírse:  // La cuenta se ve además de oírse: dos compases sin nada en pantalla se leen
  // como que la aplicación se ha quedado colgada.
  it('la cuenta se ve bajar', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    expect(await screen.findByText('8')).toBeInTheDocument();

    await golpes(3);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  /**
   * **Al lector, dos frases y no ocho números.** Su voz sale por el altavoz y el
   * micro está abierto, así que cada número leído se pisaba con la claqueta y el
   * último caía dentro de la toma. Y la región existe antes de contar: una que
   * nace con el texto dentro no se anuncia, y se perdía el primer aviso.
   */
  it('la cuenta se anuncia poco, y en una region que ya estaba', async () => {
    const { container } = render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    const region = container.querySelector('p.sr-only[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toBeEmptyDOMElement();

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await screen.findByText('8');
    // El número grande no habla: si lo hiciera, leería los ocho pulsos.
    expect(screen.getByText('8').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(region).toHaveTextContent(/Faltan dos compases/);

    await golpes(3);
    expect(region).toHaveTextContent(/Faltan dos compases/);

    await golpes(1);
    expect(region).toHaveTextContent('Último compás. Después, grabando.');

    await golpes(4);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    // **El mismo texto**, así que no se vuelve a leer: nada suena encima del
    // compás uno, y lo que se dijo en el último compás ya anunciaba la grabación.
    expect(region).toHaveTextContent('Último compás. Después, grabando.');

    // Al parar, con el micro ya cerrado, se dice.
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    expect(region).toHaveTextContent('Toma parada.');
  });

  /**
   * Cortar la cuenta no es fallar al tocar. Sin un camino propio, parar aquí
   * pasaba por apuntar lo tocado —que es nada— y contestaba «no he podido leer
   * nada», que es culpar a quien solo ha cambiado de idea.
   */
  it('cortarla no escribe nada ni dice que no se ha entendido', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(2);
    await userEvent.click(screen.getByRole('button', { name: /Dejarlo/ }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Tocar$/ })).toBeInTheDocument();
    });
    expect(useClaqueta.getState().enLaToma).toBe(false);
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.queryByText(/no he podido leer/i)).not.toBeInTheDocument();
  });
});

/**
 * **El punteo se transcribe de cada análisis, y la toma no tiene tope.**
 *
 * Se leía del historial de la sesión, que guarda las veinticuatro últimas
 * entradas: una toma de veinte notas se quedaba en las cinco del final, medido en
 * el navegador. Ahora se apunta cada análisis del motor mientras se toca.
 */
describe('el punteo de una toma entera', () => {
  beforeEach(() => {
    MetronomoFalso.ultimo = null;
    MotorConFotogramas.ultimo = null;
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    // A 60, un pulso es un segundo.
    useSessionStore.getState().actions.setTempo(60, 4);
  });

  it('cuarenta notas seguidas entran todas, con su sitio en la rejilla', async () => {
    render(
      <TocarParaEscribir
        deps={{ ...DEPS_CON_CLAQUETA, createEngine: () => new MotorConFotogramas() }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Punteo' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    // El reloj del test avanza 2000 en cada lectura: los clics de la cuenta caen
    // donde caigan, y el compás uno es un pulso después del octavo.
    await golpes(8);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    const desde = useSessionStore.getState().captureStartedAt;
    // Cambiar el tempo a mitad no cambia contra qué se mide: se tocó a 60.
    useSessionStore.getState().actions.setTempo(120, 4);

    // Cuarenta negras, Do y Re alternos, cada una con cuatro análisis.
    act(() => {
      for (let nota = 0; nota < 40; nota += 1) {
        for (let k = 0; k < 4; k += 1) {
          MotorConFotogramas.ultimo!.emitir({
            at: desde + 40 + nota * 1000 + k * 200,
            frequency: nota % 2 === 0 ? 261.63 : 293.66,
            clarity: 0.98,
            rms: 0.1 - k * 0.01,
          });
        }
      }
      // Y el silencio del final, que también se apunta: es donde acaba la última.
      MotorConFotogramas.ultimo!.emitir({
        at: desde + 40 + 40 * 1000,
        frequency: null,
        clarity: 0,
        rms: 0.0004,
      });
    });
    // Que el final quede detrás de la última nota.
    ahora = desde + 50_000;
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    const [parte] = useArrangementStore.getState().arrangement.parts;
    expect(parte!.notes).toHaveLength(40);
    expect(parte!.notes.map((nota) => nota.start)).toEqual(Array.from({ length: 40 }, (_, i) => i));
    expect(screen.getByText(/He apuntado 40 notas de punteo/)).toBeInTheDocument();
  });

  /**
   * **Sin decir qué es, la toma se lee sola** (adr/0228): con nota en casi todo
   * lo que suena es un punteo, y entra como notas. Lo dice, y a un toque se lee
   * como lo otro sin volver a tocar.
   */
  it('sin elegir papel, un punteo se lee solo, lo dice y se puede leer como acordes', async () => {
    render(
      <TocarParaEscribir
        deps={{ ...DEPS_CON_CLAQUETA, createEngine: () => new MotorConFotogramas() }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(8);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    expect(screen.getByText('Escuchando qué tocas')).toBeInTheDocument();
    const desde = useSessionStore.getState().captureStartedAt;

    // Cuatro negras a 60, cada una con cuatro análisis con nota.
    act(() => {
      for (let nota = 0; nota < 4; nota += 1) {
        for (let k = 0; k < 4; k += 1) {
          MotorConFotogramas.ultimo!.emitir({
            at: desde + 40 + nota * 1000 + k * 200,
            frequency: nota % 2 === 0 ? 261.63 : 293.66,
            clarity: 0.98,
            rms: 0.1 - k * 0.01,
          });
        }
      }
    });
    // Mientras suena ya dice lo que parece, y enseña la nota y no el acorde.
    expect(await screen.findByText('Suena a punteo')).toBeInTheDocument();
    expect(screen.getByText(/escuchando el punteo/)).toBeInTheDocument();
    ahora = desde + 5000;
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(screen.getByText('Lo he leído como punteo.')).toBeInTheDocument();
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(4);

    // No lo era: se quita lo escrito y se lee como acordes, que aquí no hay.
    await userEvent.click(screen.getByRole('button', { name: 'Eran acordes' }));
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.getByText('Lo he leído como acordes.')).toBeInTheDocument();
    expect(
      screen.getByText('No he podido leer ni un acorde de lo que has tocado.'),
    ).toBeInTheDocument();

    // Y de vuelta, con la misma toma.
    await userEvent.click(screen.getByRole('button', { name: 'Era un punteo' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(4);
    expect(screen.getByText('Lo he leído como punteo.')).toBeInTheDocument();
  });

  it('sin elegir papel, lo que suena sin nota se dice que suena a acordes', async () => {
    render(
      <TocarParaEscribir
        deps={{ ...DEPS_CON_CLAQUETA, createEngine: () => new MotorConFotogramas() }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await golpes(8);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    act(() => {
      for (let k = 0; k < 12; k += 1) {
        MotorConFotogramas.ultimo!.emitir({ at: k * 50, frequency: null, clarity: 0, rms: 0.08 });
      }
    });

    expect(await screen.findByText('Suena a acordes')).toBeInTheDocument();
    expect(screen.getByText(/acordes apuntados/)).toBeInTheDocument();
  });

  /**
   * Si el micro se cierra durante la cuenta —desde otro botón de escuchar—, la
   * toma no tiene motor del que apuntarse: sigue, y al parar no escribe notas.
   */
  it('si el micro se cierra durante la cuenta, la toma no revienta', async () => {
    function CerrarMicro() {
      const { stop } = useListening();
      return (
        <button type="button" onClick={() => void stop()}>
          Cerrar el micro
        </button>
      );
    }
    render(
      <>
        <TocarParaEscribir
          deps={{ ...DEPS_CON_CLAQUETA, createEngine: () => new MotorConFotogramas() }}
        />
        <CerrarMicro />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Punteo' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar el micro' }));
    await golpes(8);
    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
  });

  /**
   * **Diez minutos y se para sola, escribiendo lo tocado.** No es un tope musical:
   * es la red para quien deja el micro abierto y se va.
   */
  it('a los diez minutos se para y escribe, y lo dice', async () => {
    let reloj = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => reloj);
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();

    reloj = 601_000;
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: /^Tocar$/ })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(screen.getByText(/ha llegado a los 10 minutos y se ha parado sola/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

/**
 * **Solo grabar: el tercer papel, que antes era otra pantalla.**
 *
 * Había una herramienta aparte —una pastilla «Grabar» en la fila de abajo— que
 * hacía lo mismo que esto menos transcribir, con su propio reproductor, su propia
 * descarga y **su propio micrófono**. Lo único suyo era no escribir en la canción,
 * y eso es un papel de la toma
 * ([adr/0056](../../../docs/adr/0056-grabar-es-un-papel-de-la-toma.md)).
 */
describe('solo grabar', () => {
  beforeEach(() => {
    MetronomoFalso.ultimo = null;
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
  });

  /** Elige «Solo grabar», graba y para. */
  async function unaToma() {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Solo grabar' }));
    await userEvent.click(screen.getByRole('button', { name: /^Grabar$/ }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Parar la grabación/ })).toBeInTheDocument();
    });
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar la grabación/ }));
  }

  // Sin clic que decir: no hay rejilla, y el resumen no lo promete.
  it('el resumen de las opciones no habla del clic', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Solo grabar' }));
    expect(screen.getByText(/^Opciones de la toma/)).toHaveTextContent(
      /^Opciones de la toma: Solo grabar$/,
    );
  });

  /**
   * **No cuenta los dos compases.** No se escribe nada, así que no hay rejilla que
   * cuadrar y contar sería esperar por esperar.
   */
  it('no cuenta compases antes de empezar', async () => {
    const { container } = render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    await userEvent.click(screen.getByRole('button', { name: 'Solo grabar' }));
    // Sin rejilla no hay clic, y no se ofrece.
    expect(screen.queryByRole('slider', { name: 'Volumen del clic' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Grabar$/ }));

    await waitFor(() => {
      expect(useSessionStore.getState().capturing).toBe(true);
    });
    expect(screen.queryByText('8'), 'ha contado').not.toBeInTheDocument();
    // Aquí sí se dice «grabando»: lo que se oiga de la voz no se va a escribir.
    expect(container.querySelector('p.sr-only[aria-live="polite"]')).toHaveTextContent('Grabando.');
  });

  /**
   * Y no escribe. Sin este camino, la toma pasaba por leer los dos motores, no
   * encontraba nada —porque no se le ha pedido— y contestaba «no he podido leer ni
   * un acorde», que es culpar al micro de hacer lo que se le mandó.
   */
  it('no escribe nada en la cancion, y no lo llama fallo', async () => {
    await unaToma();

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.queryByText(/no he podido leer/i)).not.toBeInTheDocument();
  });

  // La toma sí se queda: para oírla y llevártela, que es a lo que se venía.
  it('la toma se queda para oirla y descargarla', async () => {
    await unaToma();

    expect(await screen.findByLabelText('La toma que acabas de grabar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar/ })).toBeInTheDocument();
  });

  /**
   * **Y se puede grabar sin haber elegido tonalidad**, que era lo único que el
   * grabador suelto hacía y esto no: los otros dos papeles escriben grados sobre
   * una tonalidad, y este no escribe nada.
   *
   * En `/componer` tampoco hay puerta antes: Tocando no pide tonalidad y los
   * otros dos papeles la sacan de lo tocado
   * ([adr/0190](../../../docs/adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)).
   * Solo grabar no la busca, porque no escribe grados
   * ([adr/0056](../../../docs/adr/0056-grabar-es-un-papel-de-la-toma.md)).
   */
  it('sin tonalidad se puede grabar, y no la fija', async () => {
    useSessionStore.getState().actions.reset();
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: 'Solo grabar' }));

    await userEvent.click(screen.getByRole('button', { name: /^Grabar$/ }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Parar la grabación/ })).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', { name: /Parar la grabación/ }));

    expect(await screen.findByLabelText('La toma que acabas de grabar')).toBeInTheDocument();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    // Solo grabar no escribe grados, así que no hay tonalidad que sacar.
    expect(useSessionStore.getState().pinnedKey).toBeNull();
  });

  /**
   * Y se puede tirar. Lo traía el grabador suelto y aquí no estaba: la toma solo
   * desaparecía cuando la reemplazaba la siguiente.
   */
  it('se puede tirar la toma', async () => {
    await unaToma();
    expect(await screen.findByLabelText('La toma que acabas de grabar')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Descartar la toma' }));

    expect(screen.queryByLabelText('La toma que acabas de grabar')).not.toBeInTheDocument();
  });
  /**
   * **Y no promete escribir.** El botón decía «Parar y escribirlo», la línea de
   * debajo «escuchando el punteo» y el párrafo «al parar, esto entra en la
   * canción»: con una tonalidad puesta, las tres cosas eran mentira en una toma
   * que no escribe nada.
   */
  it('lo que dice mientras graba no promete escribir en la cancion', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    // Con la hoja en blanco, el titular promete escribir (adr/0235)...
    expect(screen.getByRole('heading', { name: 'Toca algo y sale escrito' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Solo grabar' }));
    // ... y solo grabar no escribe: se va con su promesa.
    expect(
      screen.queryByRole('heading', { name: 'Toca algo y sale escrito' }),
    ).not.toBeInTheDocument();

    expect(screen.getByText(/sin apuntar nada/)).toBeInTheDocument();
    expect(screen.queryByText(/lo tocado entra en la canción/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Grabar$/ }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Parar la grabación/ })).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /escribirlo/ })).not.toBeInTheDocument();
    expect(screen.getByText(/grabando el sonido/)).toBeInTheDocument();
    expect(screen.queryByText(/escuchando el punteo/)).not.toBeInTheDocument();
    expect(screen.getByText(/No se escribe nada en la canción/)).toBeInTheDocument();
    expect(screen.queryByText(/esto entra en la canción/)).not.toBeInTheDocument();
  });
});

describe('Tocar para escribir', () => {
  /**
   * **Sin tonalidad se toca igual**, y al parar se saca de lo tocado y se dice
   * (adr/0190). Pedirla antes era la puerta cerrada para quien no sabe qué es.
   */
  it('sin tonalidad se toca, y al parar la saca de los acordes y lo dice', async () => {
    const cambiar = vi.fn();
    render(<TocarParaEscribir deps={DEPS} onCambiarTonalidad={cambiar} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    expect(screen.getByText(/te digo en qué tonalidad tocas/)).toBeInTheDocument();
    suenaUnAcorde();

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useSessionStore.getState().pinnedKey).toEqual({ tonic: C, mode: 'major' });
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent(/Parece que tocas en C mayor/);
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    expect(cambiar).toHaveBeenCalledOnce();
  });

  /**
   * Leída como acordes y no lo eran: al leerla como punteo se quita lo escrito
   * **y se suelta la tonalidad que salió de esos acordes**, que nadie eligió.
   */
  it('leer la toma como lo otro suelta la tonalidad que salio de la primera lectura', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    expect(screen.getByText('Lo he leído como acordes.')).toBeInTheDocument();
    expect(useSessionStore.getState().pinnedKey).toEqual({ tonic: C, mode: 'major' });

    await userEvent.click(screen.getByRole('button', { name: 'Era un punteo' }));

    expect(useSessionStore.getState().pinnedKey).toBeNull();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.getByText('Lo he leído como punteo.')).toBeInTheDocument();
    expect(
      screen.getByText('No he podido leer ni una nota de lo que has tocado.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Ya está en la canción/)).not.toBeInTheDocument();
  });

  it('con el papel dicho no se ofrece leerla como lo otro', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Rítmica' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(screen.queryByText(/Lo he leído como/)).not.toBeInTheDocument();
  });

  it('sin tonalidad y sin nada oído, lo dice y no fija ninguna', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useSessionStore.getState().pinnedKey).toBeNull();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(
      screen.getByText('No he podido leer ni un acorde de lo que has tocado.'),
    ).toBeInTheDocument();
  });

  it('sin tonalidad, un punteo sin notas también lo dice en sus términos', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Punteo' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    // Con histograma, pero sin una nota que escribir: no se fija la tonalidad
    // que saldría de él, porque no ha entrado nada que la diga.
    useSessionStore.setState({ keyCandidates: [EN_RE] });

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(
      screen.getByText('No he podido leer ni una nota de lo que has tocado.'),
    ).toBeInTheDocument();
    expect(useSessionStore.getState().pinnedKey).toBeNull();
    expect(screen.queryByText(/Parece que tocas en/)).not.toBeInTheDocument();
  });

  it('sin tonalidad ni histograma, un punteo sin notas lo dice igual', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Punteo' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    expect(
      screen.getByText('No he podido leer ni una nota de lo que has tocado.'),
    ).toBeInTheDocument();
  });

  /**
   * **Rasgueando sin un acorde leído, el histograma no cuenta**: lo llena el
   * motor de una voz, o lo que sonó al probar el sonido (adr/0190).
   */
  it('sin acordes leidos, la ritmica no saca la tonalidad del histograma', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    useSessionStore.setState({ keyCandidates: [EN_RE] });

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useSessionStore.getState().pinnedKey).toBeNull();
    expect(
      screen.getByText('No he podido leer ni un acorde de lo que has tocado.'),
    ).toBeInTheDocument();
  });

  it('una sola pulsacion abre el micro y empieza a apuntar', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(useSessionStore.getState().listening).toBe('listening');
    expect(useSessionStore.getState().capturing).toBe(true);
    expect(screen.getByRole('button', { name: /Parar y escribirlo/ })).toBeInTheDocument();
  });

  /**
   * **Mientras se abre el micro, el botón no suelta el foco.** Iba con
   * `disabled`, y un botón que se apaga con el foco dentro lo manda al `<body>`:
   * el siguiente tabulador empezaba otra vez por arriba de la página.
   */
  it('mientras se abre el micro el boton sigue con el foco, y no hace caso', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    let abrir: () => void = () => {};
    class EntradaLenta extends EntradaFalsa {
      override start(): Promise<void> {
        return new Promise<void>((listo) => {
          abrir = () => void super.start().then(listo);
        });
      }
    }
    render(<TocarParaEscribir deps={{ ...DEPS, createInput: () => new EntradaLenta() }} />);
    const boton = screen.getByRole('button', { name: /^Tocar$/ });
    boton.focus();

    await userEvent.click(boton);

    const abriendo = screen.getByRole('button', { name: /Abriendo el micro/ });
    expect(abriendo).toHaveFocus();
    expect(abriendo).not.toBeDisabled();
    expect(abriendo).toHaveAttribute('aria-disabled', 'true');
    // Otro clic mientras abre no empieza otra toma.
    await userEvent.click(abriendo);

    await act(async () => abrir());
    expect(await screen.findByRole('button', { name: /Parar y escribirlo/ })).toHaveFocus();
  });

  // Tocar contra una pantalla quieta es tocar a ciegas: hay que ver que te oye.
  it('mientras suena se ve el acorde que reconoce', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    suenaUnAcorde();

    expect(await screen.findByText('C')).toBeInTheDocument();
  });

  /**
   * **El papel se elige antes de tocar, y cambia lo que se ve.**
   *
   * Los dos motores corren a la vez sobre la misma entrada, así que una toma
   * daba acordes y notas siempre y nadie decía cuál era la buena: un punteo
   * salía escrito como acordes. Con el punteo puesto, el acorde que el croma
   * cree reconocer **no se va a escribir**, así que enseñarlo sería prometer
   * algo que no pasa.
   */
  it('con el punteo puesto no se ensena el acorde que oye el croma', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'Punteo' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    suenaUnAcorde();

    await waitFor(() => expect(screen.getByText('Punteo')).toBeInTheDocument());
    expect(screen.queryByText('C')).not.toBeInTheDocument();
    expect(screen.getByText(/escuchando el punteo/)).toBeInTheDocument();
  });

  /**
   * **Una toma de power chords solo busca quintas** (adr/0205): el motor se
   * entera al elegirla, lo oído se enseña y lo que entra es una quinta.
   */
  it('con power chords el motor busca solo quintas, y lo tocado entra como quinta', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    buscados.length = 0;
    const { unmount } = render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'Power chords' }));
    expect(screen.getByText(/Solo se buscan quintas/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    expect(buscados.at(-1)).toEqual(['5']);

    suenaUnAcorde();
    expect(await screen.findByText('C')).toBeInTheDocument();
    expect(screen.getByText(/1 acorde apuntado/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    const [parte] = useArrangementStore.getState().arrangement.parts;
    expect(parte?.blocks.map((bloque) => bloque.especie)).toEqual(['quinta']);

    // Y al irse se devuelve: la toma siguiente, que es una rítmica, lo busca todo.
    unmount();
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    expect(buscados.at(-1)).toBeNull();
  });

  /**
   * El papel elegido iba en latón macizo, el mismo que «Tocar» justo debajo, y
   * no se sabía cuál de los dos empezaba. Es un segmentado: la elegida dice que
   * está puesta, y el latón macizo queda solo para la acción.
   */
  it('el papel elegido no se viste como la accion de tocar', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    const papeles = within(screen.getByRole('group', { name: 'Qué vas a tocar' }));
    await userEvent.click(papeles.getByRole('button', { name: 'Punteo' }));

    const elegido = papeles.getByRole('button', { name: 'Punteo' });
    expect(elegido).toHaveAttribute('aria-pressed', 'true');
    expect(papeles.getByRole('button', { name: 'Rítmica' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(elegido.className).not.toContain('bg-brass ');
    expect(screen.getByRole('button', { name: /^Tocar$/ }).className).toContain('bg-brass');
  });

  it('y con la ritmica, que es lo de siempre, si', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'Rítmica' }));
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    suenaUnAcorde();

    expect(await screen.findByText('C')).toBeInTheDocument();
  });

  /**
   * El paso que se olvidaba: antes había que acordarse de pulsar además «traer
   * lo grabado», y sin eso lo tocado no entraba en ninguna parte.
   */
  it('al parar, lo tocado ya esta en la cancion', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent(/Ya está en la canción/);
    // Elegida a mano, no se dice que la ha sacado la aplicación.
    expect(screen.queryByText(/Parece que tocas/)).not.toBeInTheDocument();
  });

  it('y el micro se cierra al parar', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useSessionStore.getState().listening).toBe('idle');
    expect(useSessionStore.getState().capturing).toBe(false);
  });

  /**
   * La toma se queda al lado de lo transcrito, y no es adorno: transcribir
   * pierde cosas a propósito —las notas iguales seguidas se funden, el croma
   * olvida la octava— y el sonido de verdad es lo que deja comprobar qué se
   * perdió.
   */
  it('la toma de audio se queda para poder oirla', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(screen.getByLabelText('La toma que acabas de grabar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar/ })).toBeInTheDocument();
    // Y cuánto dura, dicho por nosotros: el WebM de `MediaRecorder` no lleva la
    // duración en la cabecera, así que el reproductor enseña «0:00» de total
    // hasta que la toma se reproduce entera.
    expect(screen.getByText('0:04')).toBeInTheDocument();
  });

  it('y lleva a verlo escrito, que es a donde se va despues', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const ido: string[] = [];
    render(<TocarParaEscribir deps={DEPS} onEscrito={() => ido.push('escribir')} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    await userEvent.click(screen.getByRole('button', { name: /Verlo en la partitura/ }));

    expect(ido).toEqual(['escribir']);
  });

  // Y a pedir ideas para seguir, sin buscar la pestaña (adr/0191).
  it('y a pedir ideas para seguir', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const ideas = vi.fn();
    render(<TocarParaEscribir deps={DEPS} onIdeas={ideas} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    await userEvent.click(screen.getByRole('button', { name: /Ideas para seguir/ }));

    expect(ideas).toHaveBeenCalledOnce();
  });

  /**
   * **Probar el sonido antes de tocar**, y solo antes: mientras suena lo que se
   * mira es la toma (adr/0191). La pieza la pone la pantalla; aquí, el hueco.
   */
  it('el hueco para probar el sonido sale en reposo y no mientras se toca', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} probarElSonido={<p>la prueba</p>} />);
    expect(screen.getByText('la prueba')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(screen.queryByText('la prueba')).not.toBeInTheDocument();
  });

  /**
   * **Las opciones de la toma, plegadas**, y el resumen dice lo que hay puesto:
   * quien no sabe qué es «Rítmica» toca sin tener que decidirlo (adr/0191).
   */
  it('las opciones van plegadas y su resumen dice lo elegido', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const { container } = render(<TocarParaEscribir deps={DEPS} />);

    const opciones = within(container)
      .getByText(/^Opciones de la toma/)
      .closest('details')!;
    expect(opciones).not.toHaveAttribute('open');
    expect(opciones).toContainElement(screen.getByRole('group', { name: 'Qué vas a tocar' }));
    expect(within(opciones).getByText(/^Opciones de la toma/)).toHaveTextContent(/Lo que toques/);
  });
});

/**
 * Un micrófono, no dos.
 *
 * Lo fueron: `audio/` abría el suyo para el tono y el croma y `media/` otro para
 * los bytes. Dos `getUserMedia` sobre el mismo aparato son dos permisos y dos
 * pilotos, y en un iPhone el segundo puede quedarse con el dispositivo y dejar
 * al primero sin señal, que es la mitad de la aplicación apagándose sola.
 */
describe('el microfono se comparte', () => {
  it('graba sobre el flujo que ya abrio el analisis, sin pedir otro', async () => {
    const mic = new MicFalso();
    const grabador = new GrabadorFalso();
    const entrada = new EntradaQuePresta();
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={{
          ...DEPS,
          createInput: () => entrada,
          createMic: () => mic,
          createRecorder: () => grabador,
        }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(grabador.conFlujo).toBe(entrada.stream);
    // Y el de `media/` ni se toca: ése es el segundo permiso que ya no se pide.
    expect(mic.state).toBe('idle');
  });

  // Una entrada sin flujo que prestar —un doble, un navegador raro— sigue
  // teniendo su camino: quedarse sin la toma no puede ser la respuesta.
  it('y si no hay flujo que prestar, se abre el de media como siempre', async () => {
    const mic = new MicFalso();
    const grabador = new GrabadorFalso();
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={{ ...DEPS, createMic: () => mic, createRecorder: () => grabador }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(mic.state).toBe('running');
    expect(grabador.conFlujo).toBe(mic.stream);
  });
});

/**
 * Lo que pasa cuando algo de todo esto falla, que es la mitad de lo que hace
 * este gesto: abrir el micro, grabar y apuntar son tres cosas, y solo la
 * primera es imprescindible.
 */
describe('cuando algo no sale', () => {
  /** Una entrada que no llega a arrancar: sin motor no hay nada que apuntar. */
  class EntradaQueNoArranca extends EntradaFalsa {
    override async start(): Promise<void> {}
  }

  class MicQueNoArranca implements MicInput {
    state: MicState = 'idle';
    errorMessage: string | null = 'No me dejan abrir el micrófono.';
    stream: MediaStream | null = null;
    async start() {
      this.state = 'error';
    }
    async stop() {}
    subscribe(): () => void {
      return () => {};
    }
  }

  class GrabadorQueNoArranca extends GrabadorFalso {
    override async start() {
      this.state = 'error';
      this.errorMessage = 'Este navegador no graba en ese formato.';
    }
  }

  it('sin motor no se empieza, y el boton vuelve a su sitio', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={{ ...DEPS, createInput: () => new EntradaQueNoArranca() }} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(useSessionStore.getState().capturing).toBe(false);
    expect(screen.getByRole('button', { name: /^Tocar$/ })).toBeInTheDocument();
  });

  /**
   * Sin sonido grabado sí se sigue: lo que se viene a hacer es escribir la
   * canción, y quedarse sin la toma no impide ninguna de las dos cosas. Lo que
   * no se puede es callárselo.
   */
  it('sin micro de respaldo se sigue, contando por que', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={{ ...DEPS, createMic: () => new MicQueNoArranca() }} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(useSessionStore.getState().capturing).toBe(true);
    expect(screen.getByText('No me dejan abrir el micrófono.')).toBeInTheDocument();
  });

  it('y si el que falla es el grabador, tambien', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const mic = new MicFalso();
    render(
      <TocarParaEscribir
        deps={{ ...DEPS, createMic: () => mic, createRecorder: () => new GrabadorQueNoArranca() }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(useSessionStore.getState().capturing).toBe(true);
    expect(screen.getByText('Este navegador no graba en ese formato.')).toBeInTheDocument();
    // Y el micro que se abrió para nada se cierra: es el peor fallo posible en
    // una aplicación cuya primera promesa es que el audio no sale de aquí.
    expect(mic.state).toBe('idle');
  });

  // Sin motivo que dar, una frase que al menos diga qué se ha perdido.
  it('sin motivo, se dice igual que no hay grabacion', async () => {
    class GrabadorMudo extends GrabadorQueNoArranca {
      override async start() {
        this.state = 'error';
        this.errorMessage = null;
      }
    }
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={{ ...DEPS, createRecorder: () => new GrabadorMudo() }} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(screen.getByText(/te sigo oyendo/)).toBeInTheDocument();
  });
});

describe('la toma, una detras de otra', () => {
  /**
   * Cada toma tiene su dirección, y la anterior se suelta: un `blob:` que nadie
   * libera se queda en memoria hasta que se cierra la pestaña, y aquí se graba
   * una vez detrás de otra.
   */
  it('al grabar otra, la anterior se suelta', async () => {
    const soltadas: string[] = [];
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: () => 'blob:toma',
      revokeObjectURL: (url: string) => soltadas.push(url),
    });
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    for (let vez = 0; vez < 2; vez += 1) {
      await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
      await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
    }

    expect(soltadas).toEqual(['blob:toma']);
  });

  // Y se descarga: el sonido es tuyo y no sale de aquí si no lo sacas tú.
  it('se descarga con el nombre que trae', async () => {
    const pulsados: Array<{ href: string; download: string }> = [];
    const crear = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((etiqueta: string) => {
      const nodo = crear(etiqueta) as HTMLAnchorElement;
      if (etiqueta === 'a') {
        nodo.click = () => pulsados.push({ href: nodo.href, download: nodo.download });
      }
      return nodo;
    });
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    await userEvent.click(screen.getByRole('button', { name: /Descargar/ }));

    expect(pulsados).toEqual([{ href: 'blob:toma', download: 'toma.webm' }]);
    vi.restoreAllMocks();
  });

  /**
   * Y sin fábricas que sustituyan el micro y el grabador se usan los de verdad,
   * que en jsdom no arrancan: no hay toma, pero lo tocado se escribe igual.
   * Es el camino de un navegador que no deja grabar.
   */
  it('con el micro y el grabador de verdad, se escribe sin toma', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={{
          createInput: () => new EntradaFalsa(),
          createEngine: () => new MotorFalso(),
          createChordEngine: () => new CromaFalso(),
        }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
    expect(screen.queryByLabelText('La toma que acabas de grabar')).not.toBeInTheDocument();
  });
});

describe('lo que se ve mientras tocas', () => {
  /**
   * El contador de segundos es una de las tres señales de que te está oyendo, y
   * la única que se mueve sola: sin él, una pantalla quieta durante medio minuto
   * se lee como que esto se ha colgado.
   */
  it('los segundos corren mientras se toca', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    // Con el reloj de verdad y no con uno falso: este fichero ya tiene
    // `performance.now` a saltos para medir el tramo apuntado, y dos relojes
    // fingidos a la vez dejan el contador donde estaba.
    await waitFor(() => expect(screen.getByText(/· 1s/)).toBeInTheDocument(), { timeout: 3000 });
  });

  /**
   * Y con el flujo prestado pero sin fábrica de grabador se usa el de verdad,
   * que en jsdom no tiene `MediaRecorder`: se sigue apuntando y se cuenta.
   */
  it('sin fabrica de grabador, el de verdad no arranca y se dice', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={{
          createInput: () => new EntradaQuePresta(),
          createEngine: () => new MotorFalso(),
          createChordEngine: () => new CromaFalso(),
        }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(useSessionStore.getState().capturing).toBe(true);
    expect(screen.getByRole('button', { name: /Parar y escribirlo/ })).toBeInTheDocument();
  });

  /**
   * **Lo que ya llevas, delante.** Aquí había un botón sobre una pantalla en
   * negro —el 97 % del área vacío, medido— y lo que se toca entra como una
   * parte más al final: sin ver qué hay ya, se graba sin saber dónde.
   */
  it('ensena lo que ya llevas escrito antes de tocar', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const id = useArrangementStore.getState().actions.addPart('Estrofa');
    useArrangementStore.getState().actions.addBlock(id, 'I', 4);

    render(<TocarParaEscribir deps={DEPS} />);

    const llevas = within(screen.getByRole('list', { name: 'Lo que ya llevas' }));
    expect(llevas.getByText('C')).toBeInTheDocument();
  });

  it('con la cancion en blanco no ensena nada', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });

    render(<TocarParaEscribir deps={DEPS} />);

    expect(screen.queryByRole('list', { name: 'Lo que ya llevas' })).not.toBeInTheDocument();
  });

  /** Tocando estorba: lo que importa entonces es lo que te está oyendo. */
  it('mientras se toca, se quita de en medio', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const id = useArrangementStore.getState().actions.addPart('Estrofa');
    useArrangementStore.getState().actions.addBlock(id, 'I', 4);
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(screen.queryByRole('list', { name: 'Lo que ya llevas' })).not.toBeInTheDocument();
  });

  /**
   * **Encendida, no apagada**: al sesenta por ciento y en gris se leía como una
   * lista deshabilitada. Los cifrados, en la letra de los títulos.
   */
  it('lo que ya llevas se lee como la cancion, no como algo apagado', () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const id = useArrangementStore.getState().actions.addPart('Estrofa');
    useArrangementStore.getState().actions.addBlock(id, 'I', 4);

    render(<TocarParaEscribir deps={DEPS} />);

    const lista = screen.getByRole('list', { name: 'Lo que ya llevas' });
    expect(lista.className).not.toMatch(/opacity/);
    const acorde = within(lista).getByText('C');
    expect(acorde).toHaveClass('text-text', 'border-border-strong', 'font-display');
    expect(acorde).not.toHaveClass('font-mono');
  });
});

/**
 * **El porqué de un micro que no se abre, junto a «Tocar».** Salía en la
 * esquina de la barra, en rojo pequeño y escondido en un teléfono.
 */
describe('cuando el micro no se abre', () => {
  class EntradaDenegada extends EntradaFalsa {
    override error = {
      state: 'denied',
      message: 'Pulsa el candado de la barra de direcciones.',
    } as const;
    // Se queda sin abrir y avisa, que es de donde la escucha saca el mensaje.
    override async start(): Promise<void> {
      await super.stop();
      this.state = 'denied';
    }
  }

  it('lo dice pegado al boton que se pulso', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(<TocarParaEscribir deps={{ ...DEPS, createInput: () => new EntradaDenegada() }} />);
    const tocar = screen.getByRole('button', { name: /^Tocar$/ });

    await userEvent.click(tocar);

    const aviso = await screen.findByText(/candado/);
    // En la misma caja que el botón, y no al final de la columna.
    expect(aviso.parentElement).toBe(tocar.parentElement);
  });
});

/**
 * **La entrada del estudio**: la toma es donde se prepara lo que se va a
 * grabar, y ahí se recomienda la guitarra por cable
 * ([adr/0188](../../../docs/adr/0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md)).
 * Se oculta una vez y no vuelve, y solo dice que suena por el ordenador cuando
 * el nombre de la entrada lo dice.
 */
describe('la entrada del estudio', () => {
  beforeEach(() => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    useMicrofono.setState({
      elegido: null,
      nombreElegido: '',
      cargado: false,
      entradas: [],
      delSistema: null,
      cayo: false,
      estudioOculto: false,
    });
  });

  const recomendacion = () => screen.queryByRole('region', { name: 'La entrada del estudio' });

  it('se recomienda antes de tocar, sin suponer por dónde suena', () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    const aparte = recomendacion()!;
    expect(
      within(aparte).getByRole('list', { name: 'De la guitarra al ordenador' }),
    ).toBeInTheDocument();
    expect(within(aparte).queryByText(/propio ordenador/)).not.toBeInTheDocument();
  });

  it('si la entrada se llama como la del ordenador, lo dice', () => {
    useMicrofono.setState({ delSistema: 'Micrófono (Realtek(R) Audio)' });
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    expect(
      within(recomendacion()!).getByText('Ahora suena por la entrada del propio ordenador.'),
    ).toBeInTheDocument();
  });

  // La tarjeta elegida y desenchufada antes de pulsar «Tocar»: todavía no se ha
  // abierto nada, pero con la lista leída ya se sabe que sonará por la del sistema.
  it('con la tarjeta desenchufada, lo dice antes de tocar', () => {
    useMicrofono.setState({
      cargado: true,
      elegido: 'tarjeta',
      nombreElegido: 'Scarlett Solo USB',
      entradas: [{ id: 'portatil', nombre: 'MacBook Pro Microphone' }],
      delSistema: 'MacBook Pro Microphone',
    });
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    expect(
      within(recomendacion()!).getByText('Ahora suena por la entrada del propio ordenador.'),
    ).toBeInTheDocument();
  });

  it('ocultarla deja el foco en tocar, y no vuelve', async () => {
    const { unmount } = render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: 'Ocultar la entrada del estudio' }));

    expect(recomendacion()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Tocar$/ })).toHaveFocus();
    unmount();

    useMicrofono.setState({ estudioOculto: false, cargado: false });
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);
    expect(recomendacion()).not.toBeInTheDocument();
  });

  it('mientras suena no está: lo que se mira es la toma', async () => {
    render(<TocarParaEscribir deps={DEPS_CON_CLAQUETA} />);

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));

    expect(await screen.findByRole('button', { name: /Dejarlo/ })).toBeInTheDocument();
    expect(recomendacion()).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Dejarlo/ }));
  });
});

/**
 * **Lo que no se pilló se corrige aquí, con un toque** (adr/0191): cada acorde de
 * la canción es un botón, lo dudoso va con «?», y se elige el bueno por su
 * nombre entre lo que dudó el motor y los de la tonalidad.
 */
describe('corregir desde la toma', () => {
  /** Am oído con poca confianza, que pudo ser F; y un G escrito a mano. */
  const dudoso: Block = {
    ...writtenBlock('duda', 'vi', 4),
    source: 'heard',
    confidence: 0.01,
    alternatives: ['IV'],
  };

  beforeEach(() => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Lo que has tocado',
            blocks: [dudoso, writtenBlock('seguro', 'V', 4)],
            notes: [],
            bars: 2,
          },
        ],
      },
      past: [],
    });
  });

  /**
   * **Lo que has hecho, con lo que llevas, y cambia al corregir** (adr/0192):
   * Am G acaba en la dominante; corregido a Am C, acaba en casa.
   */
  it('lo que has hecho se dice, y cambia al corregir', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    const tarjeta = () => screen.getByRole('region', { name: 'Lo que has hecho' });
    expect(tarjeta()).toHaveTextContent(/Acabas en G, que pide volver a C/);

    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Corregir el acorde' })).getByRole('button', {
        name: /^C/,
      }),
    );

    expect(tarjeta()).toHaveTextContent(/Acabas en C, la casa de C mayor/);
  });

  it('mientras se toca no se ve', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    expect(screen.queryByRole('region', { name: 'Lo que has hecho' })).not.toBeInTheDocument();
  });

  it('lo dudoso sale marcado, y al tocarlo se elige el bueno por su nombre', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    const lista = screen.getByRole('list', { name: 'Lo que ya llevas' });

    await userEvent.click(within(lista).getByRole('button', { name: 'Am, dudoso. Cambiarlo' }));

    const corregir = screen.getByRole('region', { name: 'Corregir el acorde' });
    expect(corregir).toHaveTextContent('No lo oí claro. ¿Era esto?');
    expect(corregir).toHaveTextContent('Lo que has tocado, compás 1');
    // Primero lo que dudó el motor, y detrás los de la tonalidad, sin el puesto.
    const opciones = within(corregir)
      .getAllByRole('button')
      .map((boton) => boton.textContent);
    expect(opciones.slice(0, 4)).toEqual(['FIV', 'CI', 'GV', 'Dmii']);
    expect(opciones).not.toContain('Amvi');

    await userEvent.click(within(corregir).getByRole('button', { name: /^F/ }));

    const bloque = useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!;
    expect(bloque.degree).toBe('IV');
    expect(bloque.source).toBe('fixed');
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
    // El foco vuelve al acorde corregido, no al cuerpo de la página.
    expect(screen.getByRole('button', { name: 'F. Cambiarlo' })).toHaveFocus();
  });

  it('lo que no dudó también se cambia, pero no hay nada que dar por bueno', async () => {
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));

    const corregir = screen.getByRole('region', { name: 'Corregir el acorde' });
    expect(corregir).toHaveTextContent('¿Qué acorde era?');
    // No dudaba, y pudo escribirlo la persona: no se dice «Apunté».
    expect(corregir).toHaveTextContent('Está G en Lo que has tocado, compás 2');
    expect(within(corregir).queryByRole('button', { name: 'Estaba bien' })).not.toBeInTheDocument();

    // Volver a tocarlo lo cierra, y «Dejarlo así» también.
    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo así' }));
    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'G. Cambiarlo' })).toHaveFocus();
  });

  it('dar por bueno lo dudoso deja de marcarlo', async () => {
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'Am, dudoso. Cambiarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Estaba bien' }));

    expect(screen.getByRole('button', { name: 'Am. Cambiarlo' })).toHaveFocus();
  });

  it('se puede quitar, y deshacer lo corregido sin ir al lienzo', async () => {
    render(<TocarParaEscribir deps={DEPS} />);

    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Quitarlo' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks).toHaveLength(1);
    // Lo quitado ya no está: el foco, a deshacerlo.
    expect(screen.getByRole('button', { name: 'Deshacer el cambio' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer el cambio' }));

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Deshacer el cambio' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Am, dudoso. Cambiarlo' })).toHaveFocus();
  });

  // Quitado el único acorde no queda lista, pero sí «Deshacer el cambio».
  it('quitado el unico acorde, el foco va a deshacer y vuelve al acorde', async () => {
    useArrangementStore.setState({
      arrangement: {
        parts: [{ id: 'p', name: 'Lo que has tocado', blocks: [dudoso], notes: [], bars: 1 }],
      },
      past: [],
    });
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Am, dudoso. Cambiarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Quitarlo' }));
    expect(screen.queryByRole('list', { name: 'Lo que ya llevas' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deshacer el cambio' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer el cambio' }));
    expect(screen.getByRole('button', { name: 'Am, dudoso. Cambiarlo' })).toHaveFocus();
  });

  it('una toma nueva cierra lo que se estaba corrigiendo', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    await userEvent.click(screen.getByRole('button', { name: 'G. Cambiarlo' }));

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(screen.queryByRole('region', { name: 'Corregir el acorde' })).not.toBeInTheDocument();
  });
});

/**
 * **Una grabación que ya tienes entra como una toma** (adr/0229): se lee en el
 * navegador, sale sola si es rasgueo o punteo y se escribe. Sin micro.
 */
describe('empezar de una idea', () => {
  it('se ofrece con la hoja en blanco, y lo elegido lleva a verlo', async () => {
    const onEscrito = vi.fn();
    render(<TocarParaEscribir deps={DEPS} onEscrito={onEscrito} />);

    await userEvent.click(screen.getByRole('button', { name: 'Empezar de una idea' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sencillo' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Empezar con esta: Los tres acordes principales' }),
    );

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks).toHaveLength(4);
    expect(onEscrito).toHaveBeenCalledOnce();
    // Con algo escrito ya no se ofrece: por dónde seguir se pide en Ideas.
    expect(screen.queryByRole('button', { name: 'Empezar de una idea' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '¿Cómo quieres que suene?' })).toBeNull();
  });
});

describe('subir una grabacion', () => {
  const FICHERO = new File([new Uint8Array(8)], 'ensayo del martes.mp3', { type: 'audio/mpeg' });
  const LEIDO = {
    ok: true as const,
    recording: { samples: new Float32Array(8), sampleRate: 44_100 },
    segundos: 6.5,
  };
  /** Do, Sol y Do, dos segundos cada uno. */
  const ACORDES = [
    { root: C, notes: [0, 4, 7] as never, at: 500 },
    { root: pitchClassFromName('G'), notes: [7, 11, 2] as never, at: 2500 },
    { root: C, notes: [0, 4, 7] as never, at: 4500 },
  ];
  /** Cuatro negras a 100 con nota en todos sus análisis. */
  const NOTAS = [60, 62, 64, 65].flatMap((midi, n) =>
    Array.from({ length: 12 }, (_, i) => ({
      at: 300 + n * 600 + i * 50,
      midi,
      clarity: 0.98,
      rms: 0.05,
    })),
  );

  function elCampo(): HTMLInputElement {
    return document.querySelector<HTMLInputElement>('input[type="file"]')!;
  }

  it('unos acordes entran en la cancion, con su nombre, y dice como que los leyo', async () => {
    const oir = vi.fn(async () => ({ chords: ACORDES, fotogramas: [], bpm: null }));
    render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText('Lo he leído como acordes.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Ya está en la canción/);
    expect(screen.getByRole('status')).toHaveTextContent(/Parece que tocas en C mayor/);
    const [parte] = useArrangementStore.getState().arrangement.parts;
    expect(parte!.name).toBe('ensayo del martes');
    expect(parte!.blocks).toHaveLength(3);
    // Sin tonalidad fijada, el análisis no lleva ninguna.
    expect(oir).toHaveBeenCalledWith(LEIDO.recording, {});
  });

  it('con tonalidad fijada el analisis la lleva, y un punteo entra como notas', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const oir = vi.fn(async () => ({ chords: ACORDES, fotogramas: NOTAS, bpm: null }));
    render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText('Lo he leído como punteo.')).toBeInTheDocument();
    expect(oir).toHaveBeenCalledWith(LEIDO.recording, { key: { tonic: C, mode: 'major' } });
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(4);

    // Y se lee como lo otro sin volver a subirla.
    await userEvent.click(screen.getByRole('button', { name: 'Eran acordes' }));
    const partes = useArrangementStore.getState().arrangement.parts;
    expect(partes).toHaveLength(1);
    expect(partes[0]!.notes).toEqual([]);
    expect(partes[0]!.blocks.length).toBeGreaterThan(0);
    expect(screen.getByText('Lo he leído como acordes.')).toBeInTheDocument();
    expect(oir).toHaveBeenCalledOnce();
  });

  /**
   * **Eran power chords** (adr/0297): la grabación se oye otra vez buscando solo
   * quintas y lo escrito se cambia en su sitio.
   */
  describe('eran power chords', () => {
    const E = pitchClassFromName('E');
    const A = pitchClassFromName('A');
    /** Lo que escriben los armónicos de un `E5` y un `A5`: dos séptimas. */
    const SEPTIMAS = [
      { root: E, notes: [4, 8, 11, 2] as never, at: 500 },
      { root: A, notes: [9, 1, 4, 7] as never, at: 2500 },
    ];
    const QUINTAS = [
      { root: E, notes: [4, 11] as never, at: 500 },
      { root: A, notes: [9, 4] as never, at: 2500 },
    ];

    it('se vuelve a oír buscando solo quintas y se escribe en el sitio de lo anterior', async () => {
      useSessionStore.getState().actions.pinKey({ tonic: E, mode: 'minor' });
      const oir = vi
        .fn()
        .mockResolvedValueOnce({ chords: SEPTIMAS, fotogramas: [], bpm: null })
        .mockResolvedValueOnce({ chords: QUINTAS, fotogramas: [], bpm: null });
      render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);
      await userEvent.upload(elCampo(), FICHERO);
      expect(await screen.findByText('Lo he leído como acordes.')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Eran power chords' }));

      expect(await screen.findByText('Lo he leído como power chords.')).toBeInTheDocument();
      expect(oir).toHaveBeenLastCalledWith(LEIDO.recording, {
        key: { tonic: E, mode: 'minor' },
        especies: ['5'],
      });
      const partes = useArrangementStore.getState().arrangement.parts;
      expect(partes).toHaveLength(1);
      expect(partes[0]!.blocks.map((bloque) => bloque.especie)).toEqual(['quinta', 'quinta']);
      // Ya lo es: no se ofrece otra vez, y lo otro sigue a un toque.
      expect(screen.queryByRole('button', { name: 'Eran power chords' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Era un punteo' })).toBeInTheDocument();
    });

    it('si no se puede volver a oír, lo escrito se queda y se dice', async () => {
      const oir = vi
        .fn()
        .mockResolvedValueOnce({ chords: SEPTIMAS, fotogramas: [], bpm: null })
        .mockRejectedValueOnce(new Error('sin memoria'));
      render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);
      await userEvent.upload(elCampo(), FICHERO);
      await screen.findByText('Lo he leído como acordes.');
      const antes = useArrangementStore.getState().arrangement;

      await userEvent.click(screen.getByRole('button', { name: 'Eran power chords' }));

      expect(
        await screen.findByText(/No he podido volver a leer esa grabación/),
      ).toBeInTheDocument();
      expect(oir).toHaveBeenLastCalledWith(LEIDO.recording, { especies: ['5'] });
      expect(useArrangementStore.getState().arrangement).toBe(antes);
      expect(screen.getByText('Lo he leído como acordes.')).toBeInTheDocument();
    });
  });

  /**
   * **El tempo sale del audio** (adr/0230) cuando la canción está vacía: se dice,
   * se queda puesto, y la mitad y el doble están a un toque.
   */
  it('en una cancion vacia se escribe al tempo del audio, y se cambia a la mitad o al doble', async () => {
    const oir = vi.fn(async () => ({ chords: ACORDES, fotogramas: [], bpm: 120 }));
    render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText('A 120 pulsos por minuto.')).toBeInTheDocument();
    expect(useSessionStore.getState().bpm).toBe(120);
    // Dos segundos a 120 son cuatro pulsos.
    const pulsos = () =>
      useArrangementStore.getState().arrangement.parts[0]!.blocks.map((bloque) => bloque.beats);
    expect(pulsos()).toEqual([4, 4, 4]);

    await userEvent.click(screen.getByRole('button', { name: 'La mitad' }));
    expect(screen.getByText('A 60 pulsos por minuto.')).toBeInTheDocument();
    expect(useSessionStore.getState().bpm).toBe(60);
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
    expect(pulsos()).toEqual([2, 2, 2]);

    await userEvent.click(screen.getByRole('button', { name: 'El doble' }));
    expect(screen.getByText('A 120 pulsos por minuto.')).toBeInTheDocument();
    expect(pulsos()).toEqual([4, 4, 4]);

    // Leerla como lo otro no pierde el tempo.
    await userEvent.click(screen.getByRole('button', { name: 'Era un punteo' }));
    expect(useSessionStore.getState().bpm).toBe(120);
  });

  it('no ofrece un tempo que no se puede marcar', async () => {
    const oir = vi.fn(async () => ({ chords: ACORDES, fotogramas: [], bpm: 50 }));
    const { unmount } = render(
      <TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />,
    );
    await userEvent.upload(elCampo(), FICHERO);
    expect(await screen.findByText('A 50 pulsos por minuto.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'La mitad' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'El doble' })).toBeInTheDocument();
    unmount();

    useSessionStore.getState().actions.reset();
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    oir.mockResolvedValue({ chords: ACORDES, fotogramas: [], bpm: 200 });
    render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);
    await userEvent.upload(elCampo(), FICHERO);
    expect(await screen.findByText('A 200 pulsos por minuto.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'El doble' })).not.toBeInTheDocument();
  });

  it('con algo ya escrito manda el tempo de la cancion, y no se dice otro', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    useSessionStore.getState().actions.setTempo(90, 4);
    useArrangementStore.getState().actions.addPart('Estrofa');
    const oir = vi.fn(async () => ({ chords: ACORDES, fotogramas: [], bpm: 140 }));
    render(<TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} oirAudio={oir} />);

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText('Lo he leído como acordes.')).toBeInTheDocument();
    expect(useSessionStore.getState().bpm).toBe(90);
    expect(screen.queryByText(/pulsos por minuto/)).not.toBeInTheDocument();
  });

  it('un fichero que no se puede leer lo dice, y no escribe nada', async () => {
    render(
      <TocarParaEscribir
        deps={DEPS}
        leerAudio={async () => ({ ok: false, fallo: 'largo' })}
        oirAudio={async () => ({ chords: [], fotogramas: [], bpm: null })}
      />,
    );

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText(/dura más de 5 minutos/)).toBeInTheDocument();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.queryByText(/Lo he leído como/)).not.toBeInTheDocument();
  });

  it('si el analisis falla lo dice, y el boton vuelve a estar', async () => {
    render(
      <TocarParaEscribir
        deps={DEPS}
        leerAudio={async () => LEIDO}
        oirAudio={async () => {
          throw new Error('el worker no contestó');
        }}
      />,
    );

    await userEvent.upload(elCampo(), FICHERO);

    expect(await screen.findByText(/No he podido leer esa grabación/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subir una grabación' })).not.toHaveAttribute(
      'aria-busy',
    );
  });

  it('mientras se toca no se ofrece subir nada', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    expect(screen.getByRole('button', { name: 'Subir una grabación' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    await screen.findByRole('button', { name: /Parar y escribirlo/ });

    expect(screen.queryByRole('button', { name: 'Subir una grabación' })).not.toBeInTheDocument();
  });

  it('el boton abre el campo de fichero, que va escondido', async () => {
    render(<TocarParaEscribir deps={DEPS} />);
    const abrir = vi.spyOn(elCampo(), 'click');

    await userEvent.click(screen.getByRole('button', { name: 'Subir una grabación' }));

    expect(abrir).toHaveBeenCalledOnce();
  });
});

/**
 * **La toma se relee al parar** (adr/0234): lo grabado pasa por el análisis de
 * una grabación entera —el modelo de acordes— y sus acordes sustituyen a los que
 * el motor fue apuntando en vivo. Si no se puede, se queda lo de en vivo.
 *
 * El reloj de estos tests da un salto de dos segundos cada vez que se le mira: la
 * toma empieza en 2000, se graba desde 4000 y se para pasado el 6000.
 */
describe('la toma se relee al parar', () => {
  const F = pitchClassFromName('F');
  const G = pitchClassFromName('G');
  const D = pitchClassFromName('D');
  const LEIDO = {
    ok: true as const,
    recording: { samples: new Float32Array(8), sampleRate: 44_100 },
    segundos: 4,
  };
  const acorde = (root: number, tercera: number, at: number) =>
    ({
      root,
      notes: [root, (root + tercera) % 12, (root + 7) % 12],
      at,
      score: 0.9,
      margin: 0.5,
    }) as never;

  async function tomaConUnDoEnVivo(): Promise<void> {
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));
  }

  function grados(): string[] {
    return useArrangementStore
      .getState()
      .arrangement.parts.flatMap((parte) => parte.blocks.map((bloque) => bloque.degree));
  }

  it('se escriben los acordes releidos, no los que se oyeron en vivo', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const leerAcordes = vi.fn(async () => [acorde(F, 4, 0), acorde(G, 4, 1000)]);
    render(
      <TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} leerAcordes={leerAcordes} />,
    );

    await tomaConUnDoEnVivo();

    expect(grados()).toEqual(['IV', 'V']);
    // Con la tonalidad fijada, el análisis la recibe.
    expect(leerAcordes).toHaveBeenCalledWith(LEIDO.recording, { key: { tonic: C, mode: 'major' } });
    expect(screen.getByText(/Ya está en la canción/)).toBeInTheDocument();
  });

  it('sin tonalidad fijada, sale de lo releido', async () => {
    const leerAcordes = vi.fn(async () => [
      acorde(G, 4, 0),
      acorde(C, 4, 400),
      acorde(D, 4, 800),
      acorde(G, 4, 1200),
    ]);
    render(
      <TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} leerAcordes={leerAcordes} />,
    );

    await tomaConUnDoEnVivo();

    expect(leerAcordes).toHaveBeenCalledWith(LEIDO.recording, {});
    expect(useSessionStore.getState().pinnedKey).toEqual({ tonic: G, mode: 'major' });
  });

  it('cuenta como oido por el micro: da la medalla', async () => {
    const hechos: string[] = [];
    const baja = hechosDeComponer.suscribir((hecho) => hechos.push(hecho));
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={DEPS}
        leerAudio={async () => LEIDO}
        leerAcordes={async () => [acorde(F, 4, 0)]}
      />,
    );

    await tomaConUnDoEnVivo();

    expect(hechos).toContain('oido');
    baja();
  });

  it('mientras relee lo dice, y no escribe hasta acabar', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    let acabar: (acordes: never[]) => void = () => {};
    const leerAcordes = () => new Promise<never[]>((resolver) => (acabar = resolver));
    render(
      <TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} leerAcordes={leerAcordes} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Tocar$/ }));
    suenaUnAcorde();
    await userEvent.click(screen.getByRole('button', { name: /Parar y escribirlo/ }));

    expect(await screen.findByText('Leyendo los acordes de la toma…')).toBeInTheDocument();
    expect(grados()).toEqual([]);

    await act(async () => acabar([acorde(G, 4, 0)]));

    expect(grados()).toEqual(['V']);
    expect(screen.queryByText('Leyendo los acordes de la toma…')).not.toBeInTheDocument();
  });

  it('si lo grabado no se puede decodificar, se queda lo de en vivo', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const leerAcordes = vi.fn();
    render(
      <TocarParaEscribir
        deps={DEPS}
        leerAudio={async () => ({ ok: false, fallo: 'formato' })}
        leerAcordes={leerAcordes}
      />,
    );

    await tomaConUnDoEnVivo();

    expect(leerAcordes).not.toHaveBeenCalled();
    expect(grados()).toEqual(['I']);
  });

  it('si la relectura no lee ningun acorde, se queda lo de en vivo', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir deps={DEPS} leerAudio={async () => LEIDO} leerAcordes={async () => []} />,
    );

    await tomaConUnDoEnVivo();

    expect(grados()).toEqual(['I']);
  });

  it('si el analisis falla, se queda lo de en vivo y no se dice nada raro', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    render(
      <TocarParaEscribir
        deps={DEPS}
        leerAudio={async () => LEIDO}
        leerAcordes={async () => {
          throw new Error('el worker no contestó');
        }}
      />,
    );

    await tomaConUnDoEnVivo();

    expect(grados()).toEqual(['I']);
    expect(screen.getByText(/Ya está en la canción/)).toBeInTheDocument();
  });

  it('una toma de power chords no se relee: solo busca quintas', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
    const leerAudio = vi.fn(async () => LEIDO);
    render(<TocarParaEscribir deps={DEPS} leerAudio={leerAudio} leerAcordes={async () => []} />);
    await userEvent.click(screen.getByRole('button', { name: 'Power chords' }));

    await tomaConUnDoEnVivo();

    expect(leerAudio).not.toHaveBeenCalled();
  });
});
