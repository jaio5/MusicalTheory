// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AJUSTE_MAX_MS, MAX_CAPAS } from '@core/music';
import { useCapas } from '@state/capas';
import { useSessionStore } from '@state/session-store';

import { leerWav } from '@core/wav';
import { descargarBytes } from '@media/descargar';

import { ficheroDeLaCapa, loMovido, MandoDeLasCapas } from './MandoDeLasCapas';
import type { CapaEncima } from './use-capa-encima';

vi.mock('@media/descargar', () => ({ descargarBytes: vi.fn(), TIPO_WAV: 'audio/wav' }));

const escribirUnaGrabacion = vi.fn();
vi.mock('@state/escribir-una-grabacion', () => ({
  escribirUnaGrabacion: (...a: unknown[]) => escribirUnaGrabacion(...a),
}));

/**
 * El mando de las capas: grabar una, y de cada una el interruptor, el volumen,
 * moverla a mano y quitarla.
 *
 * El `popover` no existe en jsdom, así que el panel está siempre en el árbol y
 * se pulsa directamente, como en el mando de la banda.
 */

const grabada = (bpm = 100) => ({
  samples: new Float32Array(10),
  sampleRate: 48_000,
  segundos: 75,
  desfaseMs: 2400,
  bpm,
});

const oir = vi.fn();

function pintar(cambios: Partial<CapaEncima> = {}) {
  const capa: CapaEncima = {
    fase: 'quieto',
    mensaje: null,
    grabar: vi.fn(async () => true),
    ...cambios,
  };
  const onGrabando = vi.fn();
  render(<MandoDeLasCapas capa={capa} onGrabando={onGrabando} oir={oir} />);
  return { capa, onGrabando };
}

const boton = (name: string | RegExp) =>
  screen.getByRole('button', { name, hidden: true }) as HTMLButtonElement;
const capas = () => useCapas.getState().capas;

beforeEach(() => {
  vi.mocked(descargarBytes).mockClear();
  useSessionStore.getState().actions.setTempo(100, 4);
  useCapas.getState().acciones.vaciar();
});

afterEach(() => {
  useCapas.getState().acciones.vaciar();
});

describe('sin capas', () => {
  it('el boton que abre el panel lo dice, y no hay lista', () => {
    pintar();

    // Lo abre el navegador por `popoverTarget`: pulsarlo aquí no hace nada más.
    fireEvent.click(screen.getByRole('button', { name: 'Capas, ninguna grabada' }));
    expect(screen.queryByRole('list', { hidden: true })).toBeNull();
    expect(screen.getByText(/Con auriculares/)).toBeTruthy();
    expect(screen.getByText(/el sonido no sale de este equipo/)).toBeTruthy();
  });

  it('grabar una avisa a quien lo pinta cuando ha empezado', async () => {
    const { capa, onGrabando } = pintar();

    await act(async () => {
      fireEvent.click(boton('Grabar una capa'));
    });

    expect(capa.grabar).toHaveBeenCalledTimes(1);
    expect(onGrabando).toHaveBeenCalledTimes(1);
  });

  it('si no empieza, no avisa y dice por que', async () => {
    const { onGrabando } = pintar({
      grabar: vi.fn(async () => false),
      mensaje: 'No se ha podido abrir el micrófono.',
    });

    await act(async () => {
      fireEvent.click(boton('Grabar una capa'));
    });

    expect(onGrabando).not.toHaveBeenCalled();
    expect(screen.getByRole('alert', { hidden: true }).textContent).toBe(
      'No se ha podido abrir el micrófono.',
    );
  });

  it('mientras graba no se puede empezar otra', () => {
    pintar({ fase: 'grabando' });

    expect(boton('Grabar una capa').disabled).toBe(true);
  });
});

describe('dónde viven', () => {
  it('dice que se guardan en este navegador, y si no puede, que se perderán', () => {
    pintar();
    expect(screen.getByText(/Se guardan en este navegador/)).toBeTruthy();
    expect(screen.queryByText(/no deja guardar las capas/)).toBeNull();

    act(() => useCapas.getState().acciones.avisarDeQueNoSeGuardan(true));

    expect(screen.getByText(/no deja guardar las capas/)).toBeTruthy();
    act(() => useCapas.getState().acciones.avisarDeQueNoSeGuardan(false));
  });
});

describe('con capas grabadas', () => {
  it('el boton dice cuantas, y cada una su nombre y lo que dura', () => {
    useCapas.getState().acciones.anadir(grabada());
    pintar();

    expect(screen.getByRole('button', { name: 'Capas: 1' })).toBeTruthy();
    expect(boton('Capa 1, 1:15').getAttribute('aria-pressed')).toBe('true');
  });

  it('se calla y vuelve, y callada no se le mueve el volumen', () => {
    useCapas.getState().acciones.anadir(grabada());
    pintar();

    fireEvent.click(boton('Capa 1, 1:15'));

    expect(capas()[0]!.suena).toBe(false);
    expect((screen.getByLabelText('Volumen: Capa 1') as HTMLInputElement).disabled).toBe(true);
  });

  it('el volumen va en tantos por ciento', () => {
    useCapas.getState().acciones.anadir(grabada());
    pintar();

    fireEvent.change(screen.getByLabelText('Volumen: Capa 1'), { target: { value: '35' } });

    expect(capas()[0]!.volumen).toBe(0.35);
    expect(screen.getByLabelText('Volumen: Capa 1').getAttribute('aria-valuetext')).toBe(
      '35 por ciento',
    );
  });

  it('se mueve a mano de diez en diez, y lo dice', () => {
    useCapas.getState().acciones.anadir(grabada());
    pintar();
    expect(screen.getByText('en su sitio')).toBeTruthy();

    fireEvent.click(boton('Atrasar Capa 1'));
    fireEvent.click(boton('Atrasar Capa 1'));
    expect(screen.getByText('20 ms después')).toBeTruthy();

    fireEvent.click(boton('Adelantar Capa 1'));
    fireEvent.click(boton('Adelantar Capa 1'));
    fireEvent.click(boton('Adelantar Capa 1'));
    expect(screen.getByText('10 ms antes')).toBeTruthy();
  });

  it('en el tope no se mueve mas hacia ese lado', () => {
    useCapas.getState().acciones.anadir(grabada());
    useCapas.getState().acciones.ajustar(capas()[0]!.id, AJUSTE_MAX_MS);
    pintar();
    expect(boton('Atrasar Capa 1').disabled).toBe(true);
    expect(boton('Adelantar Capa 1').disabled).toBe(false);

    act(() => useCapas.getState().acciones.ajustar(capas()[0]!.id, -AJUSTE_MAX_MS));
    expect(boton('Adelantar Capa 1').disabled).toBe(true);
  });

  it('se quita', () => {
    useCapas.getState().acciones.anadir(grabada());
    pintar();

    fireEvent.click(boton('Quitar Capa 1'));

    expect(capas()).toHaveLength(0);
  });

  it('la grabada a otro tempo lo dice en vez de dejarse mover', () => {
    useCapas.getState().acciones.anadir(grabada(92));
    pintar();

    expect(screen.getByText(/Grabada a 92/)).toBeTruthy();
    expect(boton('Capa 1, 1:15').disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Atrasar Capa 1', hidden: true })).toBeNull();
  });

  it('con las que caben, no deja grabar otra y lo dice', () => {
    for (let i = 0; i < MAX_CAPAS; i += 1) {
      useCapas.getState().acciones.anadir(grabada());
    }
    pintar();

    expect(boton('Grabar una capa').disabled).toBe(true);
    expect(screen.getByText(`Caben ${MAX_CAPAS}: quita una para grabar otra.`)).toBeTruthy();
  });
});

describe('lo movido, dicho', () => {
  it.each([
    [0, 'en su sitio'],
    [-30, '30 ms antes'],
    [40, '40 ms después'],
  ])('%i es «%s»', (ajuste, frase) => {
    expect(loMovido(ajuste)).toBe(frase);
  });
});

describe('llevarse las capas mezcladas (adr/0298)', () => {
  const capaDe = (valor: number, muestras: number) => ({
    samples: new Float32Array(muestras).fill(valor),
    sampleRate: 1000,
    segundos: muestras / 1000,
    desfaseMs: 400,
    bpm: 100,
  });

  it('con una sola que suene no se ofrece', () => {
    useCapas.getState().acciones.anadir(capaDe(0.25, 1000));
    pintar();
    expect(screen.queryByRole('button', { name: 'Descargar la mezcla', hidden: true })).toBeNull();
  });

  it('con dos, las descarga en un fichero desde el compás uno, cada una a su volumen', () => {
    const { acciones } = useCapas.getState();
    acciones.anadir(capaDe(0.25, 1000));
    acciones.anadir(capaDe(0.5, 800));
    acciones.ponerVolumen(capas()[1]!.id, 0.5);
    pintar();
    expect(screen.getByText(/Las 2 capas que suenan, en un solo fichero/)).toBeInTheDocument();

    fireEvent.click(boton('Descargar la mezcla'));

    const [bytes, nombre, tipo] = vi.mocked(descargarBytes).mock.calls[0]!;
    expect(nombre).toBe('mezcla-de-capas-100bpm.wav');
    expect(tipo).toBe('audio/wav');
    const leido = leerWav(bytes);
    expect(leido.sampleRate).toBe(1000);
    // La más larga, sin su compás de entrada: 1000 menos 400.
    expect(leido.samples).toHaveLength(600);
    // Donde suenan las dos, la suma; al final, solo la primera.
    expect(leido.samples[0]).toBeCloseTo(0.5, 2);
    expect(leido.samples[599]).toBeCloseTo(0.25, 2);
  });

  it('la callada y la de otro tempo no cuentan', () => {
    const { acciones } = useCapas.getState();
    acciones.anadir(capaDe(0.25, 1000));
    acciones.anadir(capaDe(0.5, 1000));
    acciones.anadir({ ...capaDe(0.5, 1000), bpm: 140 });
    acciones.alternar(capas()[1]!.id);
    pintar();
    expect(screen.queryByRole('button', { name: 'Descargar la mezcla', hidden: true })).toBeNull();
  });
});

describe('llevarse una capa en un fichero (adr/0283)', () => {
  it('la descarga como un WAV que empieza en el compás uno de la canción', () => {
    // Un segundo a mil muestras: el compás uno cae en el milisegundo 400.
    useCapas.getState().acciones.anadir({
      samples: new Float32Array(1000).fill(0.25),
      sampleRate: 1000,
      segundos: 1,
      desfaseMs: 400,
      bpm: 100,
    });
    pintar();

    fireEvent.click(boton('Descargar Capa 1'));

    expect(descargarBytes).toHaveBeenCalledTimes(1);
    const [bytes, nombre, tipo] = vi.mocked(descargarBytes).mock.calls[0]!;
    expect(nombre).toBe('capa-1-100bpm.wav');
    expect(tipo).toBe('audio/wav');
    const leido = leerWav(bytes);
    expect(leido.sampleRate).toBe(1000);
    expect(leido.samples).toHaveLength(600);
  });

  it('el fichero se llama como la capa, sin nada que un disco no admita', () => {
    expect(ficheroDeLaCapa({ nombre: 'Capa 3', bpm: 92.4 })).toBe('capa-3-92bpm.wav');
  });
});

describe('escribir una capa en la hoja (adr/0290)', () => {
  const OIDA = { chords: [{ root: 0, notes: [0, 4, 7], at: 2400 }], fotogramas: [], bpm: 100 };

  beforeEach(() => {
    oir.mockReset();
    oir.mockResolvedValue(OIDA);
    escribirUnaGrabacion.mockReset();
    escribirUnaGrabacion.mockReturnValue({ partId: 'p1', partIds: ['p1'], papel: 'ritmica' });
    useCapas.getState().acciones.anadir(grabada());
  });

  it('la oye entera y la escribe con el compás uno donde lo marcó la cuenta, movido lo que se movió', async () => {
    useCapas.getState().acciones.ajustar(capas()[0]!.id, 20);
    pintar();

    fireEvent.click(boton('Escribir Capa 1 en la hoja'));
    expect(screen.getByText('Leyéndola…')).toBeInTheDocument();
    expect(boton('Escribir Capa 1 en la hoja')).toBeDisabled();

    expect(await screen.findByText(/Escrita al final de la hoja como acordes/)).toBeInTheDocument();
    expect(oir).toHaveBeenCalledWith({ samples: capas()[0]!.samples, sampleRate: 48_000 });
    expect(escribirUnaGrabacion).toHaveBeenCalledWith(
      { chords: OIDA.chords, fotogramas: [], dura: 75_000 },
      { nombre: 'Capa 1', bpm: 100, empiezaEn: 2380 },
    );
    expect(boton('Escribir Capa 1 en la hoja')).toBeEnabled();
  });

  it('un punteo lo dice como punteo', async () => {
    escribirUnaGrabacion.mockReturnValue({ partId: 'p1', partIds: ['p1'], papel: 'punteo' });
    pintar();

    fireEvent.click(boton('Escribir Capa 1 en la hoja'));

    expect(await screen.findByText(/como punteo: la parte «Capa 1»/)).toBeInTheDocument();
  });

  it('si no se lee nada dice por qué', async () => {
    escribirUnaGrabacion.mockReturnValue({
      partId: null,
      partIds: [],
      papel: 'ritmica',
      aviso: 'No he podido leer ni un acorde de la grabación.',
    });
    pintar();

    fireEvent.click(boton('Escribir Capa 1 en la hoja'));

    expect(await screen.findByText(/ni un acorde de la grabación/)).toBeInTheDocument();
  });

  it('si el análisis falla lo dice en vez de quedarse leyendo', async () => {
    oir.mockRejectedValue(new Error('sin worker'));
    pintar();

    fireEvent.click(boton('Escribir Capa 1 en la hoja'));

    expect(await screen.findByText('No he podido leer esta capa.')).toBeInTheDocument();
  });

  it('a otro tempo no se ofrece: sus compases no son los de la canción', () => {
    useSessionStore.getState().actions.setTempo(120, 4);
    pintar();

    expect(
      screen.queryByRole('button', { name: 'Escribir Capa 1 en la hoja', hidden: true }),
    ).not.toBeInTheDocument();
  });
});
