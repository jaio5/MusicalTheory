// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Metronome, MetronomeOptions } from '@audio/metronome';
import type { ReferenceTone } from '@audio/reference-tone';
import {
  cantarLaMelodia,
  dictadoEscrito,
  earExercises,
  leerDeprisa,
  midiToFrequency,
  type LeerRitmo,
  type Paso,
} from '@core/music';
import { useSessionStore } from '@state/session-store';

import { HOLD_MS } from '../exercise';
import { CantarLaMelodia } from './CantarLaMelodia';
import { DictadoMelodicoDelPaso, LecturaRapidaDelPaso } from './Escribir';
import { LeerUnRitmo } from './LeerUnRitmo';
import { PasoDeLeccion } from './PasoDeLeccion';

/**
 * Lo práctico: leer un ritmo pulsando, cantar una melodía leída, escribir el
 * dictado y leer deprisa. Como en `micro.test.tsx`, lo que el micro oiría se
 * mete en el almacén a mano, y el metrónomo es un doble que da los pulsos.
 */
const comun = { notacion: 'anglosajona' as const, etiquetadaPor: 'titulo' };

class MetronomoFalso implements Metronome {
  running = false;
  opciones: MetronomeOptions | null = null;
  parado = 0;
  liberado = false;
  async start(opciones: MetronomeOptions): Promise<void> {
    this.opciones = opciones;
    this.running = true;
  }
  setBpm(): void {}
  stop(): void {
    this.parado += 1;
    this.running = false;
  }
  async dispose(): Promise<void> {
    this.liberado = true;
  }
  /** Da un pulso: el número dentro del compás y cuándo suena. */
  pulso(beat: number, instante?: number) {
    act(() => this.opciones!.onBeat!(beat, instante));
  }
}

class TonoFalso implements ReferenceTone {
  sonadas: number[] = [];
  liberado = false;
  async play(frecuencia: number): Promise<void> {
    this.sonadas.push(frecuencia);
  }
  stop(): void {}
  async dispose(): Promise<void> {
    this.liberado = true;
  }
}

beforeEach(() => {
  useSessionStore.getState().actions.reset();
});

/** Dos negras y una blanca a 60: un compás de cuatro, los golpes a 0, 1000 y 2000 ms. */
const RITMO: LeerRitmo = {
  tipo: 'leer-ritmo',
  enunciado: 'Lee',
  ritmo: ['negra', 'negra', 'blanca'],
  compuesto: false,
  pulsosPorCompas: 4,
  bpm: 60,
  porque: '',
};

describe('leer un ritmo pulsando', () => {
  it('entrada, toma con la barra espaciadora y la tecla, y la respuesta desde el primer pulso', async () => {
    const metronomo = new MetronomoFalso();
    let reloj = 0;
    const onResponder = vi.fn();
    const { unmount } = render(
      <LeerUnRitmo
        ejercicio={RITMO}
        corregido={false}
        onResponder={onResponder}
        {...comun}
        crearMetronomo={() => metronomo}
        ahora={() => reloj}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
    expect(metronomo.opciones).toMatchObject({ bpm: 60, beatsPerBar: 4 });

    // El compás de entrada: el primer clic suena a los 500 ms.
    metronomo.pulso(0, 500);
    expect(screen.getByText('Entrada')).toBeInTheDocument();
    // Pulsar durante la cuenta no cuenta.
    reloj = 600;
    fireEvent.keyDown(window, { key: ' ' });
    metronomo.pulso(1);
    metronomo.pulso(2);
    metronomo.pulso(3);
    metronomo.pulso(0);
    expect(screen.getByText('Ahora')).toBeInTheDocument();

    reloj = 4520;
    fireEvent.keyDown(window, { key: ' ' });
    // Mantener la tecla no repite.
    fireEvent.keyDown(window, { key: ' ', repeat: true });
    // Otra tecla no pulsa.
    fireEvent.keyDown(window, { key: 'a' });
    reloj = 5450;
    fireEvent.pointerDown(screen.getByRole('button', { name: /Pulsa aquí/ }));
    reloj = 6500;
    fireEvent.keyDown(window, { key: 'Enter' });
    for (const beat of [1, 2, 3, 0]) metronomo.pulso(beat);
    expect(onResponder).toHaveBeenLastCalledWith({
      tipo: 'pulsos',
      instantes: [-3900, 20, 950, 2000],
    });
    expect(metronomo.parado).toBe(1);
    expect(screen.getByRole('status')).toHaveTextContent('Hecho: 4 pulsaciones.');
    // Ya no escucha la barra.
    reloj = 9000;
    fireEvent.keyDown(window, { key: ' ' });

    // Otra vez: vuelve a la entrada y borra la respuesta.
    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
    unmount();
    expect(metronomo.liberado).toBe(true);
  });

  it('sin instante del metrónomo usa el reloj; corregido dice cómo entró cada golpe', async () => {
    const metronomo = new MetronomoFalso();
    let reloj = 1000;
    const onResponder = vi.fn();
    const props = {
      ejercicio: RITMO,
      onResponder,
      ...comun,
      crearMetronomo: () => metronomo,
      ahora: () => reloj,
    };
    const { rerender } = render(<LeerUnRitmo {...props} corregido={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    metronomo.pulso(0);
    for (const beat of [1, 2, 3]) metronomo.pulso(beat);
    reloj = 5000;
    fireEvent.keyDown(window, { key: ' ' });
    reloj = 6150;
    fireEvent.keyDown(window, { key: ' ' });
    for (const beat of [0, 1, 2, 3, 0]) metronomo.pulso(beat);

    rerender(<LeerUnRitmo {...props} corregido />);
    expect(screen.getAllByRole('listitem').map((golpe) => golpe.textContent)).toEqual([
      '1: a tiempo',
      '2: tarde (+150 ms)',
      '3: no entró',
    ]);
    expect(screen.queryByRole('button', { name: 'Otra vez' })).toBeNull();
  });

  it('en seis por ocho el compás escrito mide tres negras y el metrónomo cuenta dos', async () => {
    const metronomo = new MetronomoFalso();
    render(
      <LeerUnRitmo
        ejercicio={{
          ...RITMO,
          ritmo: ['tresCorcheas', 'negraConPuntillo'],
          compuesto: true,
          pulsosPorCompas: 2,
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
        crearMetronomo={() => metronomo}
      />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Ritmo: tres corcheas, negra con puntillo',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(metronomo.opciones).toMatchObject({ beatsPerBar: 2 });
    // Con el reloj de verdad, que es el de `performance.now`.
    fireEvent.keyDown(window, { key: ' ' });
  });
});

describe('leer un ritmo que cambia de compás (adr/0266)', () => {
  it('el metrónomo recibe la entrada y cada compás, las luces siguen al que suena y acaba al final', async () => {
    const metronomo = new MetronomoFalso();
    const onResponder = vi.fn();
    const { container } = render(
      <LeerUnRitmo
        ejercicio={{
          ...RITMO,
          ritmo: ['negra', 'negra', 'negra', 'negra', 'negra'],
          pulsosPorCompas: 2,
          cambios: [2, 3],
        }}
        corregido={false}
        onResponder={onResponder}
        {...comun}
        crearMetronomo={() => metronomo}
        ahora={() => 0}
      />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Ritmo en 2/4, 3/4: negra, negra, negra, negra, negra',
    );
    expect(
      [...container.querySelectorAll('[data-cifra-de-compas]')].map((cifra) =>
        cifra.getAttribute('data-cifra-de-compas'),
      ),
    ).toEqual(['2/4', '3/4']);
    expect(container.querySelectorAll('[data-barra-de-compas]')).toHaveLength(1);
    const luces = () => container.querySelectorAll('[data-pulso]').length;
    expect(luces()).toBe(2);

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    expect(metronomo.opciones).toMatchObject({ beatsPerBar: 2, compases: [2, 2, 3] });
    // La entrada, de dos.
    metronomo.pulso(0, 0);
    metronomo.pulso(1);
    expect(screen.getByText('Entrada')).toBeInTheDocument();
    // El primer compás, de dos.
    metronomo.pulso(0);
    expect(screen.getByText('Ahora')).toBeInTheDocument();
    expect(luces()).toBe(2);
    metronomo.pulso(1);
    // El segundo, de tres: las luces cambian con él.
    metronomo.pulso(0);
    expect(luces()).toBe(3);
    metronomo.pulso(1);
    metronomo.pulso(2);
    expect(metronomo.parado).toBe(0);
    // Siete pulsos son todo: el octavo cierra la toma.
    metronomo.pulso(0);
    expect(metronomo.parado).toBe(1);
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'pulsos', instantes: [] });

    // Otra vez: las luces vuelven a las de la entrada.
    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(luces()).toBe(2);
  });
});

describe('leer un ritmo que cambia con equivalencia (adr/0267)', () => {
  it('los pulsos no cambian, y el dibujo escribe 2/4 y 6/8 con lo que mide cada uno', async () => {
    const metronomo = new MetronomoFalso();
    const { container } = render(
      <LeerUnRitmo
        ejercicio={{
          ...RITMO,
          ritmo: ['negra', 'negra', 'tresCorcheas', 'negraConPuntillo'],
          pulsosPorCompas: 2,
          equivalencia: [false, true],
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
        crearMetronomo={() => metronomo}
        ahora={() => 0}
      />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Ritmo en 2/4, 6/8: negra, negra, tres corcheas, negra con puntillo',
    );
    expect(
      [...container.querySelectorAll('[data-cifra-de-compas]')].map((cifra) => cifra.textContent),
    ).toEqual(['24', '68']);
    expect(container.querySelectorAll('[data-barra-de-compas]')).toHaveLength(1);
    expect(container.querySelector('[data-hueco]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    // Un metrónomo de dos, sin lista de compases: el pulso es el mismo.
    expect(metronomo.opciones).toMatchObject({ beatsPerBar: 2 });
    expect(metronomo.opciones).not.toHaveProperty('compases');
    // Entrada y dos compases de dos pulsos: seis, y el séptimo cierra.
    for (const beat of [0, 1, 0, 1, 0, 1]) metronomo.pulso(beat, 0);
    expect(container.querySelectorAll('[data-pulso]')).toHaveLength(2);
    expect(metronomo.parado).toBe(0);
    metronomo.pulso(0);
    expect(metronomo.parado).toBe(1);
  });
});

function sostener(midi: number, desde: number) {
  const { actions } = useSessionStore.getState();
  act(() => {
    actions.setPitch(midiToFrequency(midi), 1, desde);
    actions.setPitch(midiToFrequency(midi), 1, desde + HOLD_MS + 10);
  });
}

describe('cantar una melodía leída', () => {
  const MELODIA = cantarLaMelodia(earExercises('melody', 0, 'major')[0]!, 0, 'major');

  it('nota a nota, sin la octava, con la marca en la que toca, y avisa al acabar', () => {
    useSessionStore.setState({ listening: 'listening' });
    const onResuelto = vi.fn();
    const { container } = render(
      <CantarLaMelodia
        ejercicio={MELODIA}
        notacion="latina"
        onResuelto={onResuelto}
        onOir={vi.fn()}
      />,
    );
    expect(screen.getByText('Nota 1 de 3: Do. Cántala y sostenla.')).toBeInTheDocument();
    expect(container.querySelector('[data-nota="0"] [data-marca="actual"]')).not.toBeNull();

    // Desafinado: guía.
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(61), 1, 0));
    expect(screen.getByText('Un poco más abajo.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(59), 1, 10));
    expect(screen.getByText('Un poco más arriba.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(midiToFrequency(60), 1, 20));
    expect(screen.getByText('Ahí. Sostenla.')).toBeInTheDocument();
    act(() => useSessionStore.getState().actions.setPitch(null));
    // Una octava por debajo vale.
    sostener(48, 100);
    expect(screen.getByText('Nota 2 de 3: Re. Cántala y sostenla.')).toBeInTheDocument();
    expect(container.querySelector('[data-nota="0"] [data-marca="bien"]')).not.toBeNull();
    sostener(62, 1000);
    expect(onResuelto).not.toHaveBeenCalled();
    sostener(64, 2000);
    expect(onResuelto).toHaveBeenCalledWith(true, []);
    expect(screen.getByText('Melodía completa.')).toBeInTheDocument();
  });

  it('mientras suena la referencia el micro no cuenta; la primera suena con el tono', async () => {
    useSessionStore.setState({ listening: 'listening', bpm: 120 });
    const onResuelto = vi.fn();
    const onOir = vi.fn();
    const tono = new TonoFalso();
    let reloj = 0;
    const { unmount } = render(
      <CantarLaMelodia
        ejercicio={MELODIA}
        notacion="anglosajona"
        onResuelto={onResuelto}
        onOir={onOir}
        createTone={() => tono}
        ahora={() => reloj}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Oír la cadencia' }));
    expect(onOir).toHaveBeenCalledWith(MELODIA.referencia);
    // Cinco pasos a 120 son 2,5 s, y un cuarto de segundo de cola.
    reloj = 2700;
    sostener(60, 0);
    expect(screen.getByText(/Nota 1 de 3/)).toBeInTheDocument();
    reloj = 2800;
    sostener(60, 0);
    expect(screen.getByText(/Nota 2 de 3: D\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Oír la primera' }));
    expect(tono.sonadas).toEqual([midiToFrequency(60)]);
    unmount();
    expect(tono.liberado).toBe(true);
  });

  it('sin micro lo pide y deja decir que no sale; corregido no escucha', async () => {
    const onResuelto = vi.fn();
    const sinMicro = {
      createInput: () =>
        ({
          state: 'denied',
          start: vi.fn(async () => {
            throw new Error('denegado');
          }),
          stop: vi.fn(),
          onStateChange: () => () => {},
        }) as never,
    };
    const { rerender } = render(
      <CantarLaMelodia
        ejercicio={MELODIA}
        notacion="anglosajona"
        onResuelto={onResuelto}
        onOir={vi.fn()}
        {...sinMicro}
      />,
    );
    expect(screen.getByText(/canta las 3 notas/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir el micro y cantar' }));
    act(() => useSessionStore.setState({ listening: 'requesting' }));
    expect(screen.getByText('Abriendo el micrófono…')).toBeInTheDocument();
    act(() => useSessionStore.setState({ listening: 'denied' }));
    expect(screen.getByText('El micrófono está cerrado.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onResuelto).toHaveBeenCalledWith(false, []);

    act(() => useSessionStore.setState({ listening: 'listening' }));
    rerender(
      <CantarLaMelodia
        ejercicio={MELODIA}
        notacion="anglosajona"
        onResuelto={onResuelto}
        onOir={vi.fn()}
        corregido
      />,
    );
    sostener(60, 0);
    expect(screen.queryByRole('button', { name: 'No me sale' })).toBeNull();
  });
});

describe('escribir el dictado y leer deprisa', () => {
  const DICTADO = dictadoEscrito(earExercises('melody', 0, 'major')[0]!, 0, 'major');

  it('el dictado empieza con la dada, suena y avisa con las notas escritas', async () => {
    const onResponder = vi.fn();
    const onOir = vi.fn();
    const props = { ejercicio: DICTADO, onResponder, onOir, ...comun, notacion: 'latina' as const };
    const { rerender, container } = render(<DictadoMelodicoDelPaso {...props} corregido={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(onOir).toHaveBeenCalledWith(DICTADO.oido);

    const casillas = screen.getAllByRole('spinbutton');
    expect(casillas[0]).toHaveAttribute('aria-valuetext', expect.stringMatching(/^Do3/));
    casillas[1]!.focus();
    await userEvent.keyboard('d{ArrowRight}f');
    expect(onResponder).toHaveBeenLastCalledWith({
      tipo: 'notas',
      notas: [DICTADO.notas[0], DICTADO.notas[1], { letter: 'F', alter: 0, octave: 4 }],
    });

    rerender(<DictadoMelodicoDelPaso {...props} corregido />);
    expect(container.querySelector('[data-nota="1"] [data-marca="bien"]')).not.toBeNull();
    expect(container.querySelector('[data-nota="2"] [data-marca="mal"]')).not.toBeNull();
  });

  it('una casilla vacía se corrige como mal', () => {
    const { container } = render(
      <DictadoMelodicoDelPaso
        ejercicio={DICTADO}
        onResponder={vi.fn()}
        onOir={vi.fn()}
        {...comun}
        corregido
      />,
    );
    expect(container.querySelector('[data-hueco="1"] [data-marca="mal"]')).not.toBeNull();
  });

  it('leer deprisa avisa con lo elegido y lo tardado, y en la notación elegida', async () => {
    const lectura = leerDeprisa('sol', 'prueba', 1);
    const onResponder = vi.fn();
    render(
      <LecturaRapidaDelPaso
        ejercicio={lectura}
        corregido={false}
        onResponder={onResponder}
        {...comun}
        notacion="latina"
        ahora={() => 0}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sol' }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'lectura', letras: ['G'], ms: 0 });
    await userEvent.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
  });
});

describe('el despachador con los tipos nuevos', () => {
  const pasos: Paso[] = [
    { clase: 'ejercicio', id: 'r', origen: null, ejercicio: RITMO },
    {
      clase: 'ejercicio',
      id: 'c',
      origen: null,
      ejercicio: cantarLaMelodia(earExercises('melody', 0, 'major')[0]!, 0, 'major'),
    },
    {
      clase: 'ejercicio',
      id: 'd',
      origen: null,
      ejercicio: dictadoEscrito(earExercises('melody', 0, 'major')[0]!, 0, 'major'),
    },
    { clase: 'ejercicio', id: 'l', origen: null, ejercicio: leerDeprisa('do3', 'x') },
  ];

  it.each(pasos)('pinta $id con su enunciado de título', (paso) => {
    render(
      <PasoDeLeccion
        paso={paso}
        corregido={false}
        onResponder={vi.fn()}
        notacion="latina"
        tonalidad={{ tonic: 0, mode: 'major' }}
        onOir={vi.fn()}
        onResuelto={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('tabindex', '-1');
  });
});
