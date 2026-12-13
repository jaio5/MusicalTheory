// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WebAudioProgressionPlayer } from '@audio/progression-player';
import {
  earExercises,
  empezarLeccion,
  midiToFrequency,
  type Ejercicio,
  type Leccion as LeccionDef,
  type Origen,
  type Paso,
  type PasoDeEjercicio,
} from '@core/music';
import { useSessionStore } from '@state/session-store';

import { createExercise, HOLD_MS } from './exercise';
import { Leccion, type ResumenDeLaLeccion } from './Leccion';

const acierto = vi.fn(async () => true);
vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({ acierto, leccionHecha: vi.fn(), unidadCerrada: vi.fn() }),
}));
// El profesor llega aparte y llama a la IA: aquí basta con saber que se abre.
vi.mock('./Teacher', () => ({ Teacher: () => <p>El profesor contesta</p> }));

/**
 * La lección: un paso cada vez, «Comprobar», la hoja que sube y lo fallado al
 * final (adr/0161). Los pasos se escriben a mano para probar el marco y no el
 * temario, que tiene sus pruebas en `core/music/ejercicios`.
 */
function paso(id: string, ejercicio: Ejercicio, origen: Origen | null = null): PasoDeEjercicio {
  return { clase: 'ejercicio', id, origen, ejercicio };
}

const IDEA: Paso = {
  clase: 'tarjeta',
  id: 'idea',
  texto: 'La tónica da nombre a la tonalidad. Es la nota a la que todo vuelve.',
};

const TONICA = paso(
  'elegir:tonica',
  {
    tipo: 'elegir',
    enunciado: '¿Cuál es la tónica de C mayor?',
    opciones: [
      { text: 'C', correct: true },
      { text: 'G', correct: false },
    ],
    porque: 'La tónica da nombre: C.',
  },
  { unitId: 'e1-notas', index: 3 },
);

const DOMINANTE = paso('elegir:dominante', {
  tipo: 'elegir',
  enunciado: '¿Cuál es la dominante de C mayor?',
  opciones: [
    { text: 'G', correct: true },
    { text: 'F', correct: false },
  ],
  porque: 'La quinta: G.',
});

const OIDO = earExercises('degree', 0, 'major')[0]!;
const DE_OIDO = paso(
  'oir:1',
  { tipo: 'escuchar-y-elegir', oido: OIDO },
  { unitId: 'e1-oido', index: 0 },
);

function leccion(pasos: readonly Paso[]): LeccionDef {
  return { unitId: 'e1-notas', momento: 'aprende', numero: 0, pasos };
}

function pintar(pasos: readonly Paso[], extra: Partial<Parameters<typeof Leccion>[0]> = {}) {
  const onFallo = vi.fn();
  const onTerminada = vi.fn<(resumen: ResumenDeLaLeccion) => void>();
  const la = leccion(pasos);
  const pintado = render(
    <Leccion
      unitId="e1-notas"
      leccion={la}
      inicial={empezarLeccion(la)}
      tonalidad={{ tonic: 0, mode: 'major' }}
      notacion="anglosajona"
      titulo="Las notas"
      onFallo={onFallo}
      onTerminada={onTerminada}
      {...extra}
    />,
  );
  return { onFallo, onTerminada, ...pintado };
}

const opcion = (nombre: string) =>
  within(screen.getByRole('group', { name: /./ })).getByRole('button', { name: nombre });
const comprobar = () => userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
const continuar = () => userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

beforeEach(() => {
  sessionStorage.clear();
  acierto.mockClear();
  useSessionStore.getState().actions.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('una lección', () => {
  it('lleva el nombre de la unidad de título, la barra y la ✕', () => {
    pintar([IDEA, TONICA], { encabezado: <span>Aprende</span>, debajo: <p>La tonalidad</p> });

    expect(screen.getByRole('heading', { level: 1, name: 'Las notas' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 2');
    expect(screen.getByRole('button', { name: 'Cerrar la lección' })).toBeInTheDocument();
    expect(screen.getByText('Aprende')).toBeInTheDocument();
    expect(screen.getByText('La tonalidad')).toBeInTheDocument();
  });

  it('una idea se lee y se sigue; el foco va al título del paso nuevo', async () => {
    pintar([IDEA, TONICA]);

    expect(
      screen.getByRole('heading', { name: 'La tónica da nombre a la tonalidad.' }),
    ).toBeVisible();
    expect(screen.getByText('Es la nota a la que todo vuelve.')).toBeInTheDocument();
    await continuar();

    expect(screen.getByRole('heading', { name: /tónica de C mayor/ })).toHaveFocus();
    // Por dónde se va se apunta en cada paso.
    expect(JSON.parse(sessionStorage.getItem('caos-ordenado:leccion:e1-notas')!)).toMatchObject({
      leccion: 0,
      paso: 1,
    });
  });

  it('acertar suena, dice el porqué y sigue; la última acaba la lección', async () => {
    const { onTerminada, onFallo } = pintar([TONICA]);

    await comprobar();
    expect(screen.getByText('Elige una respuesta primero.')).toBeInTheDocument();
    await userEvent.click(opcion('C'));
    await comprobar();

    expect(screen.getByText('Eso es.')).toBeInTheDocument();
    expect(screen.getByText('La tónica da nombre: C.')).toBeInTheDocument();
    expect(acierto).toHaveBeenCalledWith(0);
    expect(onFallo).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();

    await continuar();
    expect(onTerminada).toHaveBeenCalledWith({
      completa: true,
      sinFallos: true,
      aLaPrimera: 1,
      ejercicios: 1,
    });
    // Terminada, la próxima vez se empieza de nuevo.
    expect(sessionStorage.getItem('caos-ordenado:leccion:e1-notas')).toBeNull();
  });

  /**
   * Lo fallado no bloquea: dice la buena, se apunta para el repaso con su llave
   * de siempre y vuelve al final, con otra cara, hasta acertarlo.
   */
  it('fallar dice la buena, apunta la pregunta y la vuelve a pedir al final', async () => {
    const { onFallo, onTerminada } = pintar([TONICA, DOMINANTE]);

    await userEvent.click(opcion('G'));
    await comprobar();
    expect(screen.getByText('La buena era «C».')).toBeInTheDocument();
    expect(screen.getByText('Vuelve al final de la lección.')).toBeInTheDocument();
    expect(onFallo).toHaveBeenCalledWith('e1-notas', 3);
    expect(acierto).not.toHaveBeenCalled();

    await continuar();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 2');
    // La que no viene de una pregunta guardada vuelve, pero no va a la cola.
    await userEvent.click(opcion('F'));
    await comprobar();
    expect(onFallo).toHaveBeenCalledTimes(1);
    // El «vuelve al final» se dice la primera vez y ya.
    expect(screen.queryByText('Vuelve al final de la lección.')).toBeNull();
    await continuar();

    expect(screen.getByRole('heading', { name: /tónica de C mayor/ })).toBeInTheDocument();
    await userEvent.click(opcion('C'));
    await comprobar();
    await continuar();
    await userEvent.click(opcion('G'));
    await comprobar();
    await continuar();

    expect(onTerminada).toHaveBeenCalledWith({
      completa: true,
      sinFallos: false,
      aLaPrimera: 0,
      ejercicios: 2,
    });
  });

  it('tres seguidas se cuentan arriba', async () => {
    const pasos = ['a', 'b', 'c', 'd'].map((id) => ({ ...TONICA, id }));
    pintar(pasos);

    expect(screen.getByText('0 seguidas')).toHaveClass('invisible');
    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(opcion('C'));
      await comprobar();
      await continuar();
    }
    expect(screen.getByText('3 seguidas')).not.toHaveClass('invisible');
  });

  it('con el teclado, Intro comprueba lo elegido y no hace nada sin elegir', async () => {
    pintar([TONICA, DOMINANTE]);

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.queryByText('Eso es.')).toBeNull();

    await userEvent.click(opcion('C'));
    // En un botón, el Intro es del botón.
    fireEvent.keyDown(opcion('C'), { key: 'Enter' });
    expect(screen.queryByText('Eso es.')).toBeNull();

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.getByText('Eso es.')).toBeInTheDocument();
    // Comprobada, otro Intro fuera de un botón no vuelve a comprobar.
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(acierto).toHaveBeenCalledTimes(1);
  });

  /** La ✕ y Esc preguntan «¿Lo dejas?», sin culpa. */
  it('la ✕ y Esc preguntan si lo dejas; salir lleva al camino y seguir lo cierra', async () => {
    pintar([TONICA]);

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar la lección' }));
    expect(screen.getByRole('group', { name: '¿Lo dejas?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Salir' })).toHaveAttribute('href', '/aprender');
    await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(screen.queryByRole('group', { name: '¿Lo dejas?' })).toBeNull();

    // Una tecla cualquiera no hace nada; Esc lo pregunta.
    fireEvent.keyDown(document.body, { key: 'a' });
    expect(screen.queryByRole('group', { name: '¿Lo dejas?' })).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('group', { name: '¿Lo dejas?' })).toBeInTheDocument();
  });

  it('al fallar, «¿Te lo explico?» trae al profesor debajo del paso, con el foco', async () => {
    pintar([TONICA, DOMINANTE]);

    await userEvent.click(opcion('G'));
    await comprobar();
    await userEvent.click(screen.getByRole('button', { name: '¿Te lo explico?' }));
    expect(await screen.findByText('El profesor contesta')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'El profesor' })).toHaveFocus();

    // Al seguir, se va con el paso.
    await continuar();
    expect(screen.queryByText('El profesor contesta')).toBeNull();
  });

  it('sin red, el profesor lo dice en vez de desaparecer', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    pintar([TONICA]);

    await userEvent.click(opcion('G'));
    await comprobar();
    expect(screen.getByRole('button', { name: 'Sin conexión' })).toBeInTheDocument();
  });

  it('tapada por lo que se abre arriba, lo de abajo va inerte', () => {
    pintar([TONICA], { tapado: true });
    expect(document.querySelector('[inert]')).toHaveClass('inert:opacity-50');
  });
});

describe('lo que suena', () => {
  it('se oye al pedirlo, y otra vez con la respuesta delante', async () => {
    const play = vi.spyOn(WebAudioProgressionPlayer.prototype, 'play').mockResolvedValue(undefined);
    pintar([DE_OIDO]);

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(play).toHaveBeenCalledTimes(1);

    const buena = OIDO.choices.find((uno) => uno.correct)!.text;
    await userEvent.click(
      within(screen.getByRole('group'))
        .getAllByRole('button')
        .find((boton) => boton.textContent?.includes(buena))!,
    );
    await comprobar();
    expect(screen.getByText('Bien oído.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Oír otra vez' }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  // «Ahora sin sonido» quita lo que suena y deja la lección pendiente.
  it('«Ahora sin sonido» lo salta, y la lección acaba sin apuntarse', async () => {
    const { onTerminada } = pintar([DE_OIDO]);

    await userEvent.click(screen.getByRole('button', { name: 'Ahora sin sonido' }));
    expect(onTerminada).toHaveBeenCalledWith(expect.objectContaining({ completa: false }));
  });
});

describe('tocar', () => {
  const ESCALA = createExercise(0, 'major', 'major').steps;
  const TRAMO = paso(
    'tocar:1',
    {
      tipo: 'tocar',
      enunciado: 'Toca estas 2 notas.',
      que: { escala: 'major' },
      desde: 2,
      hasta: 4,
    },
    { unitId: 'e1-escala', index: 2 },
  );

  function sostener(midi: number, desde: number) {
    const { actions } = useSessionStore.getState();
    act(() => {
      actions.setPitch(midiToFrequency(midi), 1, desde);
      actions.setPitch(midiToFrequency(midi), 1, desde + HOLD_MS + 10);
    });
  }

  it('no pasa por «Comprobar»: lo juzga el micro, y lo que costó se apunta', () => {
    useSessionStore.setState({ listening: 'listening' });
    const { onFallo } = pintar([TRAMO]);

    expect(screen.queryByRole('button', { name: 'Comprobar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ahora sin guitarra' })).toBeInTheDocument();
    const { actions } = useSessionStore.getState();
    for (const at of [0, 100]) {
      act(() => {
        actions.setPitch(midiToFrequency(ESCALA[2]!.midi), 1, at);
        actions.setPitch(null);
      });
    }
    sostener(ESCALA[2]!.midi, 200);
    sostener(ESCALA[3]!.midi, 1200);

    expect(screen.getByText('Sonó limpio.')).toBeInTheDocument();
    expect(onFallo).toHaveBeenCalledWith('e1-escala', 2);
    expect(onFallo).toHaveBeenCalledTimes(1);
  });

  it('«No me sale» apunta la nota en la que se estaba, y vuelve al final', async () => {
    useSessionStore.setState({ listening: 'listening' });
    const { onFallo } = pintar([TRAMO]);

    sostener(ESCALA[2]!.midi, 0);
    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onFallo).toHaveBeenCalledWith('e1-escala', 3);
    expect(onFallo).toHaveBeenCalledTimes(1);
    expect(screen.getByText('La buena era «Tocar el tramo entero».')).toBeInTheDocument();
  });

  it('sin origen, fallar no apunta nada', async () => {
    useSessionStore.setState({ listening: 'listening' });
    const { onFallo } = pintar([{ ...TRAMO, origen: null }]);

    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onFallo).not.toHaveBeenCalled();
  });

  // Cantar pide el micro, y se puede dejar para otro rato.
  it('cantar se salta con «Ahora no puedo cantar»', async () => {
    const { onTerminada } = pintar([
      paso('cantar:1', {
        tipo: 'cantar',
        enunciado: 'Canta la tercera.',
        referencia: 60,
        objetivo: 64,
        nombre: 'E',
        toleranciaCents: 50,
        porque: 'Do–Mi.',
      }),
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Ahora no puedo cantar' }));
    expect(onTerminada).toHaveBeenCalledWith(expect.objectContaining({ completa: false }));
  });
});
