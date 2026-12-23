// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { writtenBlock, type Arrangement, type ScheduledStep } from '@core/music';
import type {
  ArranqueDelSonido,
  CapaSonora,
  MezclaDelFichero,
  NivelesDeLaMezcla,
  ProgressionPlayer,
} from '@audio/progression-player';

import { useCapas } from '@state/capas';
import { useSessionStore } from '@state/session-store';

import {
  mezclaDe,
  pasosDesde,
  QUEDA_PARA_ATACAR_MS,
  useArrangementPlayer,
} from './use-arrangement-player';

/**
 * Oír el montaje, y saber por qué bloque va.
 *
 * El reproductor de verdad abre un `AudioContext`, que en jsdom no existe, así
 * que aquí entra uno de mentira que guarda lo que le mandan y deja disparar los
 * avisos de paso a mano. Lo que se fija es lo que decide este enganche: cuándo
 * suena, cuándo se calla, y **qué bloque se enciende** con cada paso.
 */
class ReproductorFalso implements ProgressionPlayer {
  pasos: readonly ScheduledStep[] = [];
  avisar: ((index: number | null) => void) | undefined;
  parado = 0;
  mezclas: NivelesDeLaMezcla[] = [];
  /** Las capas que se le han dicho, cada vez, y cómo se han mezclado. */
  capasDichas: (readonly CapaSonora[])[] = [];
  mezclasDeCapas: Readonly<Record<string, number>>[] = [];
  arrancado: ArranqueDelSonido | null = null;

  mezclar(niveles: NivelesDeLaMezcla) {
    this.mezclas.push(niveles);
  }
  capas(capas: readonly CapaSonora[]) {
    this.capasDichas.push(capas);
  }
  mezclarCapas(niveles: Readonly<Record<string, number>>) {
    this.mezclasDeCapas.push(niveles);
  }
  arranque() {
    return this.arrancado;
  }
  /** Lo que se le ha pedido hacer fichero, cada vez. */
  ficheros: { pasos: readonly ScheduledStep[]; mezcla: MezclaDelFichero | undefined }[] = [];
  async enUnFichero(pasos: readonly ScheduledStep[], mezcla?: MezclaDelFichero) {
    this.ficheros.push({ pasos, mezcla });
    return { muestras: new Float32Array(2), sampleRate: 44_100 };
  }

  async play(steps: readonly ScheduledStep[], onStep?: (index: number | null) => void) {
    this.pasos = steps;
    this.avisar = onStep;
  }
  stop() {
    this.parado += 1;
  }
  async dispose() {}
}

/** Dos partes de dos acordes, que es lo mínimo para distinguir una de otra. */
const MONTAJE: Arrangement = {
  parts: [
    {
      id: 'estrofa',
      name: 'Estrofa',
      blocks: [writtenBlock('a', 'I', 4), writtenBlock('b', 'IV', 4)],
      notes: [],
      bars: 2,
    },
    {
      id: 'estribillo',
      name: 'Estribillo',
      blocks: [writtenBlock('c', 'V', 4), writtenBlock('d', 'vi', 4)],
      notes: [],
      bars: 2,
    },
  ],
};

function montar(arrangement: Arrangement = MONTAJE, tonica: number | null = 0) {
  const player = new ReproductorFalso();
  const vista = renderHook(() =>
    useArrangementPlayer(arrangement, tonica as never, 'major', 100, true, () => player),
  );
  return { player, vista };
}

describe('Escuchar el montaje', () => {
  it('empieza callado', () => {
    const { vista } = montar();

    expect(vista.result.current.playing).toBe(false);
    expect(vista.result.current.cabezal.valor).toBeNull();
  });

  // Sin tonalidad no hay acordes que resolver, así que no hay nada que sonar.
  it('sin tonalidad no suena', () => {
    const { player, vista } = montar(MONTAJE, null);

    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.playing).toBe(false);
    expect(player.pasos).toHaveLength(0);
  });

  it('una cancion en blanco tampoco', () => {
    const { vista } = montar({ parts: [] });

    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.playing).toBe(false);
  });

  it('suena el montaje entero y enciende el primer bloque', () => {
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.playing).toBe(true);
    expect(vista.result.current.playingPartId).toBeNull();
    expect(vista.result.current.cabezal.valor).toBe('a');
    expect(player.pasos.length).toBeGreaterThan(0);
  });

  it('o una parte suelta, y se dice cual', () => {
    const { vista } = montar();

    act(() => vista.result.current.toggle('estribillo'));

    expect(vista.result.current.playingPartId).toBe('estribillo');
    expect(vista.result.current.cabezal.valor).toBe('c');
  });

  /**
   * El mismo botón para sonar y para callar: escuchando dos partes seguidas, lo
   * que se quiere hacer con la que suena es cortarla.
   */
  it('volver a pulsar lo mismo lo calla', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle('estrofa'));

    act(() => vista.result.current.toggle('estrofa'));

    expect(vista.result.current.playing).toBe(false);
    expect(player.parado).toBeGreaterThan(0);
  });

  // Y pulsar otra distinta cambia de parte en vez de callarse.
  it('pulsar otra parte cambia de parte', () => {
    const { vista } = montar();
    act(() => vista.result.current.toggle('estrofa'));

    act(() => vista.result.current.toggle('estribillo'));

    expect(vista.result.current.playing).toBe(true);
    expect(vista.result.current.playingPartId).toBe('estribillo');
  });

  /**
   * Una parte de solo punteo suena sin encender ningún bloque, porque no hay
   * ninguno: el cabezal se queda apagado y eso es lo correcto, no un fallo.
   */
  it('una parte sin acordes suena sin encender nada', () => {
    const soloPunteo: Arrangement = {
      parts: [
        {
          id: 'solo',
          name: 'Solo',
          blocks: [],
          notes: [
            { id: 'n1', start: 0, length: 1, offset: 0 },
            { id: 'n2', start: 1, length: 1, offset: 2 },
          ],
          bars: 1,
        },
      ],
    };
    const { vista } = montar(soloPunteo);

    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.playing).toBe(true);
    expect(vista.result.current.cabezal.valor).toBeNull();
  });

  it('el bloque encendido sigue a los pasos', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle('estrofa'));

    act(() => player.avisar?.(1));

    expect(vista.result.current.cabezal.valor).toBe('b');
  });

  /**
   * Cuando lo que suena es una nota del punteo, el dueño del paso es nulo y el
   * bloque encendido **no cambia**: apagarlo haría parpadear el cabezal en cada
   * corchea.
   */
  it('una nota del punteo no apaga el bloque que suena', () => {
    const conPunteo: Arrangement = {
      parts: [
        {
          ...MONTAJE.parts[0]!,
          notes: [{ id: 'n1', start: 0, length: 1, offset: 0 }],
        },
      ],
    };
    const { player, vista } = montar(conPunteo);
    act(() => vista.result.current.toggle(null));
    const antes = vista.result.current.cabezal.valor;

    const paso = player.pasos.findIndex((_, i) => i > 0);
    act(() => player.avisar?.(paso));

    expect(vista.result.current.cabezal.valor).not.toBeNull();
    expect(typeof antes).toBe('string');
  });

  // Y un paso que no existe tampoco lo apaga: el reproductor y la lista de
  // dueños salen juntos de `soundOf`, pero si algún día se descuadran, lo que se
  // ve es el bloque anterior encendido y no el cabezal apagándose sin motivo.
  it('un paso fuera de la lista deja el bloque como estaba', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle('estrofa'));
    const antes = vista.result.current.cabezal.valor;

    act(() => player.avisar?.(999));

    expect(vista.result.current.cabezal.valor).toBe(antes);
  });

  /**
   * El reloj de la raya (adr/0193): cada paso lo vuelve a anclar con su pulso, y
   * sabe dónde empieza cada parte para que la raya vaya a la que suena.
   */
  it('cada paso ancla el reloj en su pulso, con las partes que suenan', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    expect(vista.result.current.reloj.valor).toBeNull();

    act(() => player.avisar?.(2));

    const paso = vista.result.current.reloj.valor!;
    expect(paso.pulso).toBe(8);
    expect(paso.msPorPulso).toBe(600);
    expect(paso.tramos).toEqual([
      { partId: 'estrofa', desde: 0, pulsos: 8 },
      { partId: 'estribillo', desde: 8, pulsos: 8 },
    ]);
  });

  it('un paso fuera de la lista no mueve el reloj', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    act(() => player.avisar?.(1));
    const antes = vista.result.current.reloj.valor;

    act(() => player.avisar?.(999));

    expect(vista.result.current.reloj.valor).toBe(antes);
  });

  it('al terminar se apaga todo', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    act(() => player.avisar?.(0));

    act(() => player.avisar?.(null));

    expect(vista.result.current.playing).toBe(false);
    expect(vista.result.current.playingPartId).toBeNull();
    expect(vista.result.current.cabezal.valor).toBeNull();
    expect(vista.result.current.reloj.valor).toBeNull();
  });

  it('y se puede cortar desde fuera', () => {
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    act(() => player.avisar?.(0));

    act(() => vista.result.current.stop());

    expect(vista.result.current.reloj.valor).toBeNull();

    expect(vista.result.current.playing).toBe(false);
    expect(player.parado).toBeGreaterThan(0);
  });

  // Sin punteo suena solo el acompañamiento, que es lo que pide el ensayo.
  it('se puede pedir sin punteo', () => {
    const player = new ReproductorFalso();
    const vista = renderHook(() =>
      useArrangementPlayer(MONTAJE, 0 as never, 'major', 100, false, () => player),
    );

    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.playing).toBe(true);
  });
});

describe('con la banda', () => {
  afterEach(() => {
    useSessionStore.setState({
      banda: { encendida: false, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });
  });

  it('apagada, suena lo de siempre: sin bateria ni bajo', () => {
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    expect(player.pasos.some((paso) => paso.instrumento === 'bateria')).toBe(false);
  });

  it('encendida, toca debajo con el estilo de la cancion', () => {
    useSessionStore.setState({
      styleId: 'reggae',
      beatsPerBar: 4,
      banda: { encendida: true, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    const instrumentos = new Set(player.pasos.map((paso) => paso.instrumento));
    expect(instrumentos).toEqual(new Set(['bateria', 'bajo', 'acordes']));
    // El reggae calla en el uno: el primer acorde entra en el contratiempo.
    const primerAcorde = player.pasos.find((paso) => paso.instrumento === 'acordes')!;
    expect(primerAcorde.startMs).toBeCloseTo(300, 5);
  });

  it('el cabezal sigue encendiendo el bloque que suena', () => {
    useSessionStore.setState({
      banda: { encendida: true, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));
    const delSegundo = player.pasos.findIndex(
      (paso) => paso.instrumento === 'acordes' && paso.startMs >= 2400,
    );
    act(() => player.avisar?.(delSegundo));

    expect(vista.result.current.cabezal.valor).toBe('b');
  });

  it('programa las tres pistas aunque alguna esté apagada, y la calla con la mezcla', () => {
    useSessionStore.setState({
      banda: { encendida: true, pistas: { bateria: true, bajo: false, acompanamiento: true } },
    });
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    expect(player.pasos.some((paso) => paso.instrumento === 'bajo')).toBe(true);
    expect(player.mezclas.at(-1)).toEqual({ acordes: 1, bajo: 0, bateria: 1 });
  });

  it('mover una pista mientras suena se oye al momento, sin volver a programar', () => {
    useSessionStore.setState({
      banda: { encendida: true, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    const programado = player.pasos;

    act(() =>
      useSessionStore.setState({
        banda: { encendida: true, pistas: { bateria: false, bajo: true, acompanamiento: true } },
      }),
    );

    expect(player.mezclas.at(-1)).toEqual({ acordes: 1, bajo: 1, bateria: 0 });
    expect(player.pasos).toBe(programado);
    expect(player.parado).toBe(0);
  });

  it('parada, mover una pista no toca el reproductor', () => {
    const { player } = montar();

    act(() =>
      useSessionStore.setState({
        banda: { encendida: true, pistas: { bateria: false, bajo: true, acompanamiento: true } },
      }),
    );

    expect(player.mezclas).toEqual([]);
  });

  it('un reproductor que no mezcla suena igual', () => {
    useSessionStore.setState({
      banda: { encendida: true, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });
    const sinMezcla = { play: vi.fn(async () => undefined), stop: vi.fn(), dispose: vi.fn() };
    const vista = renderHook(() =>
      useArrangementPlayer(MONTAJE, 0, 'major', 100, true, () => sinMezcla as never),
    );

    act(() => vista.result.current.toggle(null));

    expect(sinMezcla.play).toHaveBeenCalledTimes(1);
  });
});

describe('cuánto suena cada instrumento', () => {
  const pistas = { bateria: true, bajo: false, acompanamiento: false };

  it('sin banda programada, todo suena', () => {
    expect(mezclaDe({ encendida: true, pistas }, false)).toEqual({
      acordes: 1,
      bajo: 1,
      bateria: 1,
    });
  });

  it('con ella, cada pista sigue a su interruptor', () => {
    expect(mezclaDe({ encendida: true, pistas }, true)).toEqual({
      acordes: 0,
      bajo: 0,
      bateria: 1,
    });
  });

  it('cada pista suena a su volumen, y la apagada a cero aunque lo tenga (adr/0244)', () => {
    const todas = { bateria: true, bajo: true, acompanamiento: false };
    const volumenes = { bateria: 0.5, acompanamiento: 0.8 };

    expect(mezclaDe({ encendida: true, pistas: todas, volumenes }, true)).toEqual({
      acordes: 0,
      // El que no tiene volumen guardado suena entero.
      bajo: 1,
      bateria: 0.5,
    });
  });

  it('apagarla a mitad calla la batería y el bajo, y deja el acompañamiento', () => {
    expect(mezclaDe({ encendida: false, pistas }, true)).toEqual({
      acordes: 1,
      bajo: 0,
      bateria: 0,
    });
  });
});

describe('con capas grabadas encima (adr/0278)', () => {
  const grabada = (bpm = 100) => ({
    samples: new Float32Array(10),
    sampleRate: 48_000,
    segundos: 12,
    desfaseMs: 2400,
    bpm,
  });

  afterEach(() => {
    useCapas.getState().acciones.vaciar();
  });

  it('la cancion entera suena con sus capas, cada una en su sitio', () => {
    useCapas.getState().acciones.anadir(grabada());
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    expect(player.capasDichas.at(-1)).toMatchObject([{ entraMs: -2400, nivel: 1 }]);
  });

  it('con una parte suelta, entran por donde esa parte cae en la cancion (adr/0280)', () => {
    useCapas.getState().acciones.anadir(grabada());
    const { player, vista } = montar();

    act(() => vista.result.current.toggle('estribillo'));

    // El estribillo empieza a los ocho pulsos: a 100, 4800 ms más adentro.
    expect(player.capasDichas.at(-1)).toMatchObject([{ entraMs: -2400 - 4800 }]);
  });

  it('con la primera parte suelta, entran como con la cancion entera', () => {
    useCapas.getState().acciones.anadir(grabada());
    const { player, vista } = montar();

    act(() => vista.result.current.toggle('estrofa'));

    expect(player.capasDichas.at(-1)).toMatchObject([{ entraMs: -2400 }]);
  });

  it('la grabada a otro tempo no suena', () => {
    useCapas.getState().acciones.anadir(grabada(90));
    const { player, vista } = montar();

    act(() => vista.result.current.toggle(null));

    expect(player.capasDichas.at(-1)).toEqual([]);
  });

  it('mover el volumen de una mientras suena se oye al momento', () => {
    useCapas.getState().acciones.anadir(grabada());
    const { id } = useCapas.getState().capas[0]!;
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));

    act(() => useCapas.getState().acciones.ponerVolumen(id, 0.3));

    expect(player.mezclasDeCapas.at(-1)).toEqual({ [id]: 0.3 });
  });

  it('parada, mover una capa no toca el reproductor', () => {
    useCapas.getState().acciones.anadir(grabada());
    const { player } = montar();

    act(() => useCapas.getState().acciones.alternar(useCapas.getState().capas[0]!.id));

    expect(player.mezclasDeCapas).toHaveLength(0);
  });
});

const BANDA_POR_DEFECTO = {
  encendida: false,
  pistas: { bateria: true, bajo: true, acompanamiento: true },
};

describe('la canción hecha fichero (adr/0300)', () => {
  afterEach(() => {
    useCapas.getState().acciones.vaciar();
    useSessionStore.setState({ banda: BANDA_POR_DEFECTO });
  });

  it('pide lo que sonaría: la canción entera, con la mezcla y las capas, sin sonar', async () => {
    useCapas.getState().acciones.anadir({
      samples: new Float32Array(10),
      sampleRate: 48_000,
      segundos: 12,
      desfaseMs: 2400,
      bpm: 100,
    });
    const { player, vista } = montar();

    const hecho = await vista.result.current.enUnFichero();

    expect(hecho).toEqual({ muestras: new Float32Array(2), sampleRate: 44_100 });
    const [pedido] = player.ficheros;
    expect(pedido!.pasos).toHaveLength(4);
    expect(pedido!.mezcla!.capas).toMatchObject([{ entraMs: -2400, nivel: 1 }]);
    expect(pedido!.mezcla!.niveles).toEqual({ acordes: 1, bajo: 1, bateria: 1 });
    expect(player.pasos).toEqual([]);
    expect(vista.result.current.playing).toBe(false);
  });

  it('con la banda encendida, va con ella', async () => {
    useSessionStore.setState({ banda: { ...BANDA_POR_DEFECTO, encendida: true } });
    const { player, vista } = montar();

    await vista.result.current.enUnFichero();

    expect(player.ficheros[0]!.pasos.some((paso) => paso.instrumento === 'bateria')).toBe(true);
  });

  it('sin tonalidad, o con un reproductor que no sabe, no hay fichero', async () => {
    const { vista } = montar(MONTAJE, null);
    await expect(vista.result.current.enUnFichero()).resolves.toBeNull();

    const mudo = { play: async () => {}, stop: () => {}, dispose: async () => {} };
    const otra = renderHook(() =>
      useArrangementPlayer(MONTAJE, 0 as never, 'major', 100, true, () => mudo),
    );
    await expect(otra.result.current.enUnFichero()).resolves.toBeNull();
  });
});

describe('la banda cambia mientras suena (adr/0304)', () => {
  const ENCENDIDA = {
    encendida: true,
    pistas: { bateria: true, bajo: true, acompanamiento: true },
  };
  const APAGADA = { ...ENCENDIDA, encendida: false };

  afterEach(() => {
    vi.restoreAllMocks();
    useSessionStore.setState({ banda: APAGADA, styleId: 'rock' });
    useCapas.getState().acciones.vaciar();
  });

  /** Suena, y el reloj se para en `ms` después de arrancar. */
  function sonandoDesdeHace(ms: number, parte: string | null = null) {
    const montado = montar();
    montado.player.arrancado = { empezoEn: 1000, salidaMs: 0 };
    act(() => montado.vista.result.current.toggle(parte));
    vi.spyOn(performance, 'now').mockReturnValue(1000 + ms);
    return montado;
  }

  it('encenderla la programa desde donde va, sin volver al principio', () => {
    // A 100, el pulso son 600 ms: a los 3000 va por el segundo acorde.
    const { player, vista } = sonandoDesdeHace(3000);
    const antes = player.pasos;

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    expect(player.pasos).not.toBe(antes);
    expect(player.pasos.some((paso) => paso.instrumento === 'bateria')).toBe(true);
    expect(Math.min(...player.pasos.map((paso) => paso.startMs))).toBeGreaterThanOrEqual(0);
    // Quedaban 6600 ms de los 9600 de la canción.
    const acaba = Math.max(...player.pasos.map((paso) => paso.startMs + paso.durationMs));
    expect(acaba).toBeCloseTo(6600, 5);
    expect(vista.result.current.playing).toBe(true);
    expect(player.mezclas.at(-1)).toEqual({ acordes: 1, bajo: 1, bateria: 1 });
  });

  it('apagarla deja la canción sola, y el acorde que sonaba se ataca con lo que le queda', () => {
    useSessionStore.setState({ banda: ENCENDIDA });
    const { player } = sonandoDesdeHace(3000);

    act(() => useSessionStore.setState({ banda: APAGADA }));

    expect(player.pasos.some((paso) => paso.instrumento === 'bateria')).toBe(false);
    // El segundo acorde va de 2400 a 4800: entra ya, y le quedan 1800.
    expect(player.pasos[0]).toMatchObject({ startMs: 0, durationMs: 1800 });
    expect(player.pasos[1]!.startMs).toBeCloseTo(1800, 5);
  });

  it('el bloque encendido no cambia, y un sonido que ya venía no devuelve la raya atrás', () => {
    const { player, vista } = sonandoDesdeHace(3000);
    act(() => player.avisar?.(1));
    expect(vista.result.current.cabezal.valor).toBe('b');
    act(() => useSessionStore.setState({ banda: ENCENDIDA }));
    // Vuelve a arrancar, y se apaga en el mismo instante: sigue en el pulso cinco.
    player.arrancado = { empezoEn: 4000, salidaMs: 0 };
    act(() => useSessionStore.setState({ banda: APAGADA }));

    expect(vista.result.current.cabezal.valor).toBe('b');
    // El paso 1 empezó en el pulso cuatro; la raya sigue en el cinco, donde va.
    act(() => player.avisar?.(1));
    expect(vista.result.current.reloj.valor!.pulso).toBeCloseTo(5, 5);
    act(() => player.avisar?.(2));
    expect(vista.result.current.reloj.valor!.pulso).toBeCloseTo(8, 5);
  });

  it('cambiar de estilo con la banda encendida también; apagada, no hay nada que cambiar', () => {
    const { player } = sonandoDesdeHace(3000);
    const sinBanda = player.pasos;

    act(() => useSessionStore.setState({ styleId: 'reggae' }));
    expect(player.pasos).toBe(sinBanda);

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));
    const enReggae = player.pasos;
    act(() => useSessionStore.setState({ styleId: 'pop' }));

    expect(player.pasos).not.toBe(enReggae);
  });

  it('dos cambios seguidos siguen cada uno desde donde iba el anterior', () => {
    const { player } = sonandoDesdeHace(3000);
    act(() => useSessionStore.setState({ banda: ENCENDIDA }));
    // El reproductor arranca otra vez: 1200 ms después, va por los 4200.
    player.arrancado = { empezoEn: 4000, salidaMs: 0 };
    vi.spyOn(performance, 'now').mockReturnValue(5200);

    act(() => useSessionStore.setState({ banda: APAGADA }));

    const acaba = Math.max(...player.pasos.map((paso) => paso.startMs + paso.durationMs));
    expect(acaba).toBeCloseTo(9600 - 4200, 5);
  });

  it('una parte suelta sigue siendo esa parte', () => {
    const { player, vista } = sonandoDesdeHace(600, 'estribillo');

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    expect(vista.result.current.playingPartId).toBe('estribillo');
    const acaba = Math.max(...player.pasos.map((paso) => paso.startMs + paso.durationMs));
    expect(acaba).toBeCloseTo(4800 - 600, 5);
  });

  it('las capas entran corridas lo que ya ha sonado', () => {
    useCapas.getState().acciones.anadir({
      samples: new Float32Array(10),
      sampleRate: 48_000,
      segundos: 12,
      desfaseMs: 2400,
      bpm: 100,
    });
    const { player } = sonandoDesdeHace(3000);
    const antes = player.capasDichas.at(-1)![0]!.entraMs;

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    expect(player.capasDichas.at(-1)![0]!.entraMs).toBeCloseTo(antes - 3000, 5);
  });

  it('si el reproductor no dice cuándo arrancó, cuenta desde que se pidió', () => {
    vi.spyOn(performance, 'now').mockReturnValue(500);
    const { player, vista } = montar();
    act(() => vista.result.current.toggle(null));
    vi.spyOn(performance, 'now').mockReturnValue(500 + 2400);

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    const acaba = Math.max(...player.pasos.map((paso) => paso.startMs + paso.durationMs));
    expect(acaba).toBeCloseTo(9600 - 2400, 5);
  });

  it('si ya había acabado de sonar todo, se calla', () => {
    const { player, vista } = sonandoDesdeHace(20_000);
    const antes = player.pasos;

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    expect(player.pasos).toBe(antes);
    expect(vista.result.current.playing).toBe(false);
  });

  it('grabando encima no se toca: movería el arranque con el que se coloca la capa', () => {
    const { player, vista } = montar();
    act(() => {
      vista.result.current.grabarEncima();
    });
    const antes = player.pasos;

    act(() => useSessionStore.setState({ banda: ENCENDIDA }));

    expect(player.pasos).toBe(antes);
    // Y se callan o suenan las pistas con la mezcla, como antes.
    expect(player.mezclas.at(-1)).toEqual({ acordes: 1, bajo: 1, bateria: 1 });
  });
});

describe('los pasos desde un momento', () => {
  const paso = (startMs: number, durationMs: number, index = 0): ScheduledStep => ({
    index,
    startMs,
    durationMs,
    midis: [60],
  });

  it('desde el principio son los mismos', () => {
    const pasos = [paso(0, 600), paso(600, 600, 1)];
    expect(pasosDesde(pasos, 0)).toEqual(pasos);
  });

  it('lo acabado se cae, lo que viene se corre y lo que suena se ataca con lo que le queda', () => {
    expect(pasosDesde([paso(0, 500), paso(400, 1000, 1), paso(1200, 300, 2)], 600)).toEqual([
      paso(0, 800, 1),
      paso(600, 300, 2),
    ]);
  });

  it('la cola de un golpe no se vuelve a atacar', () => {
    expect(pasosDesde([paso(0, 600 + QUEDA_PARA_ATACAR_MS - 1)], 600)).toEqual([]);
    expect(pasosDesde([paso(0, 600 + QUEDA_PARA_ATACAR_MS)], 600)).toHaveLength(1);
  });
});

describe('grabar encima', () => {
  afterEach(() => {
    useCapas.getState().acciones.vaciar();
  });

  it('suena entera, con un compas de clics delante y lo demas corrido', () => {
    const { player, vista } = montar();

    let empezo = false;
    act(() => {
      empezo = vista.result.current.grabarEncima();
    });

    expect(empezo).toBe(true);
    expect(vista.result.current.playing).toBe(true);
    expect(vista.result.current.playingPartId).toBeNull();
    const clics = player.pasos.filter((paso) => paso.claqueta === true);
    // A 100, cuatro pulsos de 600 ms.
    expect(clics.map((clic) => clic.startMs)).toEqual([0, 600, 1200, 1800]);
    expect(player.pasos.find((paso) => paso.claqueta !== true)!.startMs).toBe(2400);
  });

  it('un clic no enciende ningun bloque ni mueve el reloj', () => {
    const { player, vista } = montar();
    act(() => {
      vista.result.current.grabarEncima();
    });

    act(() => player.avisar?.(-1));

    expect(vista.result.current.cabezal.valor).toBe('a');
    expect(vista.result.current.reloj.valor).toBeNull();
  });

  it('y despues de los clics, el reloj va con la cancion y no con la entrada', () => {
    const { player, vista } = montar();
    act(() => {
      vista.result.current.grabarEncima();
    });

    act(() => player.avisar?.(0));

    expect(vista.result.current.reloj.valor).toMatchObject({ pulso: 0 });
  });

  it('si ya sonaba, lo corta y empieza: no es el boton de callar', () => {
    const { vista } = montar();
    act(() => vista.result.current.toggle(null));

    act(() => {
      vista.result.current.grabarEncima();
    });

    expect(vista.result.current.playing).toBe(true);
  });

  it('las capas que ya habia suenan corridas ese compas', () => {
    useCapas.getState().acciones.anadir({
      samples: new Float32Array(10),
      sampleRate: 48_000,
      segundos: 12,
      desfaseMs: 2400,
      bpm: 100,
    });
    const { player, vista } = montar();

    act(() => {
      vista.result.current.grabarEncima();
    });

    expect(player.capasDichas.at(-1)).toMatchObject([{ entraMs: 0 }]);
  });

  it('sin tonalidad o sin nada escrito no empieza', () => {
    const sinTono = montar(MONTAJE, null);
    const enBlanco = montar({ parts: [] });

    expect(sinTono.vista.result.current.grabarEncima()).toBe(false);
    expect(enBlanco.vista.result.current.grabarEncima()).toBe(false);
  });
});

describe('cuando arranco lo que suena', () => {
  it('sin haber sonado nada no se sabe', () => {
    const { vista } = montar();

    expect(vista.result.current.arranque()).toBeNull();
  });

  it('es el del reproductor, con lo que duro el compas de entrada', () => {
    const { player, vista } = montar();
    act(() => {
      vista.result.current.grabarEncima();
    });
    player.arrancado = { empezoEn: 5000, salidaMs: 20 };

    expect(vista.result.current.arranque()).toEqual({
      empezoEn: 5000,
      salidaMs: 20,
      entradaMs: 2400,
    });
  });

  it('si el reproductor aun no ha arrancado, nulo', () => {
    const { vista } = montar();
    act(() => vista.result.current.toggle(null));

    expect(vista.result.current.arranque()).toBeNull();
  });

  it('lo que no llega a sonar borra el arranque de la escucha anterior', () => {
    const player = new ReproductorFalso();
    player.arrancado = { empezoEn: 5000, salidaMs: 20 };
    let montaje: Arrangement = MONTAJE;
    const vista = renderHook(() =>
      useArrangementPlayer(montaje, 0 as never, 'major', 100, true, () => player),
    );
    act(() => vista.result.current.toggle(null));
    expect(vista.result.current.arranque()).not.toBeNull();

    montaje = { parts: [] };
    vista.rerender();
    act(() => {
      vista.result.current.grabarEncima();
    });

    expect(vista.result.current.arranque()).toBeNull();
  });
});
