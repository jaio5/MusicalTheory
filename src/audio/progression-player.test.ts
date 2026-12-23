import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { midiToFrequency, type ScheduledStep } from '@core/music';

import {
  ponerAudioFalso,
  ponerAudioFueraDeTiempo,
  quitarAudioFalso,
  quitarAudioFueraDeTiempo,
  type ContextoDeAudioFalso,
  type GananciaConValor,
  FuenteFalsa,
  OsciladorFalso,
} from './para-tests';
import { FUNDIDO_DE_LA_CAPA_S, WebAudioProgressionPlayer } from './progression-player';

/**
 * Oír una progresión.
 *
 * Lo que hay que fijar es que **todo se programa de una vez contra el reloj del
 * audio**: una sola llamada deja colocados los tres acordes en sus instantes, sin
 * temporizadores encadenados que acumulen el retraso de cada uno. Con dos motores
 * de análisis corriendo, una progresión encadenada con `setTimeout` se arrastra.
 *
 * Lo otro que se ve aquí y no oyéndolo es el reparto del volumen: tres notas al
 * mismo volumen que una suenan tres veces más fuerte, y un acorde de cinco satura.
 */

const PROGRESION: ScheduledStep[] = [
  { index: 0, startMs: 0, durationMs: 1000, midis: [60, 64, 67] },
  { index: 1, startMs: 1000, durationMs: 1000, midis: [65, 69, 72] },
  { index: 2, startMs: 2000, durationMs: 1000, midis: [67, 71, 74] },
];

let contexto: ContextoDeAudioFalso;

beforeEach(() => {
  vi.useFakeTimers();
  contexto = ponerAudioFalso();
});

afterEach(() => {
  vi.useRealTimers();
  quitarAudioFalso();
});

describe('programar la progresion', () => {
  it('sin contexto de audio no revienta', async () => {
    quitarAudioFalso();

    await expect(new WebAudioProgressionPlayer().play(PROGRESION)).resolves.toBeUndefined();
  });

  it('una progresion vacia no crea nada', async () => {
    await new WebAudioProgressionPlayer().play([]);

    expect(contexto.osciladores).toHaveLength(0);
  });

  it('todo queda programado en una sola pasada', async () => {
    // Nueve notas colocadas antes de que pase un solo milisegundo del reloj de
    // JavaScript: eso es lo que no puede hacer una cadena de `setTimeout`.
    await new WebAudioProgressionPlayer().play(PROGRESION);

    expect(contexto.osciladores).toHaveLength(9);
    expect(contexto.osciladores.every((o) => o.empiezaEn !== null)).toBe(true);
  });

  it('cada acorde entra en su instante', async () => {
    await new WebAudioProgressionPlayer().play(PROGRESION);

    const entradas = [...new Set(contexto.osciladores.map((o) => o.empiezaEn))];

    expect(entradas).toEqual([0, 1, 2]);
  });

  it('cada nota suena a su frecuencia', async () => {
    await new WebAudioProgressionPlayer().play(PROGRESION);

    const primeras = contexto.osciladores.slice(0, 3).map((o) => o.frequency.cambios[0]!.valor);

    expect(primeras).toEqual([60, 64, 67].map(midiToFrequency));
  });

  it('el volumen se reparte entre las notas del acorde', async () => {
    // Fijo, un acorde de cinco satura.
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 1000, midis: [60] },
      { index: 1, startMs: 1000, durationMs: 1000, midis: [60, 64, 67, 71] },
    ]);

    const sola = contexto.osciladores[0]!.volumen;
    const enAcorde = contexto.osciladores[1]!.volumen;

    expect(enAcorde).toBeCloseTo(sola / 4, 5);
  });

  it('un acorde sin notas no divide entre cero', async () => {
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 500, midis: [] },
    ]);

    expect(contexto.osciladores).toHaveLength(0);
  });

  it('cada acorde acaba un poco antes que el siguiente', async () => {
    // Sin ese hueco, el final de un acorde y el principio del siguiente se
    // solapan y suena a barrido.
    await new WebAudioProgressionPlayer().play(PROGRESION);

    expect(contexto.osciladores[0]!.acabaEn!).toBeLessThan(1);
    expect(contexto.osciladores[0]!.acabaEn!).toBeGreaterThan(0.8);
  });

  it('un acorde cortisimo dura al menos lo que su envolvente', async () => {
    // Con menos, la nota se apagaría antes de haber llegado a su volumen.
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 10, midis: [60] },
    ]);

    expect(contexto.osciladores[0]!.acabaEn!).toBeGreaterThanOrEqual(0.09);
  });

  it('el contexto dormido se despierta', async () => {
    contexto.state = 'suspended';

    await new WebAudioProgressionPlayer().play(PROGRESION);

    expect(contexto.reanudaciones).toBe(1);
  });
});

describe('avisar a la pantalla', () => {
  it('dice qué acorde va sonando, y nulo al terminar', async () => {
    // Este aviso sí va con temporizador: si llega un fotograma tarde no se nota,
    // y usar el reloj del audio obligaría a un bucle de sondeo todo el rato.
    const pasos: (number | null)[] = [];
    await new WebAudioProgressionPlayer().play(PROGRESION, (i) => pasos.push(i));

    await vi.advanceTimersByTimeAsync(3000);

    expect(pasos).toEqual([0, 1, 2, null]);
  });

  it('sin quien escuche, tampoco falla', async () => {
    // El temporizador del final corre igual, y sin `onStep` no tiene a quien
    // avisar: lo que no puede es reventar dentro de un temporizador suelto.
    await new WebAudioProgressionPlayer().play(PROGRESION);

    await vi.advanceTimersByTimeAsync(3000);

    expect(contexto.osciladores).toHaveLength(9);
  });
});

describe('cortar', () => {
  it('para las notas que quedaban y deja de avisar', async () => {
    const pasos: (number | null)[] = [];
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION, (i) => pasos.push(i));

    reproductor.stop();
    await vi.advanceTimersByTimeAsync(3000);

    expect(pasos).toEqual([]);
    expect(contexto.osciladores.every((o) => o.cortes === 1)).toBe(true);
  });

  it('una nota que ya se apago sola no es un error al cortarla', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION);
    contexto.osciladores[0]!.terminado = true;

    expect(() => reproductor.stop()).not.toThrow();
  });

  it('poner otra progresion corta la anterior', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION);

    await reproductor.play([{ index: 0, startMs: 0, durationMs: 500, midis: [60] }]);

    expect(contexto.osciladores.slice(0, 9).every((o) => o.cortes === 1)).toBe(true);
  });

  it('al acabar del todo se olvida de las notas', async () => {
    // Si no, cortar después intentaría parar osciladores que ya se apagaron.
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION);

    await vi.advanceTimersByTimeAsync(3000);
    reproductor.stop();

    expect(contexto.osciladores.every((o) => o.cortes === 0)).toBe(true);
  });
});

describe('soltarlo', () => {
  it('cierra el contexto una sola vez', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION);

    await reproductor.dispose();
    await reproductor.dispose();

    expect(contexto.cierres).toBe(1);
  });
});

describe('la banda', () => {
  it('el bajo es un diente de sierra con el filtro cerrado', async () => {
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 1000, midis: [36], instrumento: 'bajo' },
    ]);

    const [oscilador] = contexto.osciladores;
    expect(oscilador!.type).toBe('sawtooth');
    expect(oscilador!.frequency.cambios[0]!.valor).toBeCloseTo(midiToFrequency(36), 5);
    expect(contexto.filtros[0]!.type).toBe('lowpass');
    expect(contexto.filtros[0]!.frequency.cambios[0]!.valor).toBe(700);
  });

  it('el bombo es un seno que cae de tono, y suena con su fuerza', async () => {
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 250, midis: [36], instrumento: 'bateria', fuerza: 0.5 },
    ]);

    const [bombo] = contexto.osciladores;
    expect(bombo!.type).toBe('sine');
    expect(bombo!.frequency.cambios.map((cambio) => cambio.clase)).toEqual([
      'valor',
      'exponencial',
    ]);
    expect(bombo!.volumen).toBeCloseTo(0.45, 5);
    // Sin ruido: es solo parche.
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('los metales son ruido filtrado, y el ruido se hace una vez', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play([
      { index: 0, startMs: 0, durationMs: 250, midis: [42], instrumento: 'bateria' },
      { index: 1, startMs: 250, durationMs: 250, midis: [49], instrumento: 'bateria' },
    ]);
    await reproductor.play([
      { index: 0, startMs: 0, durationMs: 250, midis: [51], instrumento: 'bateria' },
    ]);

    expect(contexto.osciladores).toHaveLength(0);
    expect(contexto.fuentes).toHaveLength(3);
    expect(contexto.buffers).toBe(1);
    expect(contexto.filtros.every((filtro) => filtro.type === 'highpass')).toBe(true);
    // El platillo dura más que el charles.
    const [charles, platillo] = contexto.fuentes;
    expect(platillo!.acabaEn! - platillo!.empiezaEn!).toBeGreaterThan(
      charles!.acabaEn! - charles!.empiezaEn!,
    );
  });

  it('la caja tiene de los dos', async () => {
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 250, midis: [38], instrumento: 'bateria' },
    ]);

    expect(contexto.osciladores).toHaveLength(1);
    expect(contexto.fuentes).toHaveLength(1);
  });

  it('un golpe que no se conoce no suena', async () => {
    await new WebAudioProgressionPlayer().play([
      { index: 0, startMs: 0, durationMs: 250, midis: [99], instrumento: 'bateria' },
    ]);

    expect(contexto.osciladores).toHaveLength(0);
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('cortar para tambien los golpes de ruido', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play([
      { index: 0, startMs: 0, durationMs: 250, midis: [49], instrumento: 'bateria' },
    ]);

    reproductor.stop();

    expect(contexto.fuentes[0]!.cortes).toBe(1);
  });

  it('el final es el del sonido que acaba mas tarde', async () => {
    // El acorde entra primero y dura un compás; el último en entrar es un golpe
    // de charles que acaba mucho antes.
    const pasos: (number | null)[] = [];
    await new WebAudioProgressionPlayer().play(
      [
        { index: 0, startMs: 0, durationMs: 2000, midis: [60] },
        { index: 1, startMs: 500, durationMs: 125, midis: [42], instrumento: 'bateria' },
      ],
      (i) => pasos.push(i),
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(pasos).toEqual([0, 1]);

    await vi.advanceTimersByTimeAsync(1000);
    expect(pasos).toEqual([0, 1, null]);
  });

  it('con otro contexto, el ruido se vuelve a hacer', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play([
      { index: 0, startMs: 0, durationMs: 250, midis: [42], instrumento: 'bateria' },
    ]);
    await reproductor.dispose();
    contexto = ponerAudioFalso();

    await reproductor.play([
      { index: 0, startMs: 0, durationMs: 250, midis: [42], instrumento: 'bateria' },
    ]);

    expect(contexto.buffers).toBe(1);
  });
});

describe('la mezcla', () => {
  const BANDA: ScheduledStep[] = [
    { index: 0, startMs: 0, durationMs: 1000, midis: [60, 64, 67], instrumento: 'acordes' },
    { index: 1, startMs: 0, durationMs: 1000, midis: [36], instrumento: 'bajo' },
    { index: 2, startMs: 0, durationMs: 100, midis: [36, 42], instrumento: 'bateria' },
    { index: 3, startMs: 0, durationMs: 500, midis: [72], instrumento: 'punteo' },
  ];
  /** Las salidas de instrumento: las únicas ganancias enchufadas al altavoz. */
  const salidas = () => contexto.salidas.filter((uno) => uno.destino === contexto.destination);

  it('cada instrumento sale por su salida, una sola, y a su volumen', async () => {
    await new WebAudioProgressionPlayer().play(BANDA);

    expect(salidas()).toHaveLength(4);
    expect(salidas().every((uno) => uno.gain.value === 1)).toBe(true);
  });

  it('lo mezclado antes de sonar vale al empezar', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.mezclar({ bajo: 0 });
    await reproductor.play(BANDA);

    // Acordes, bajo, batería y punteo, en el orden en que suenan.
    expect(salidas().map((uno) => uno.gain.value)).toEqual([1, 0, 1, 1]);
  });

  it('mezclar mientras suena mueve la salida con una rampa corta, sin reprogramar', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(BANDA);
    const sonidos = contexto.osciladores.length;
    contexto.currentTime = 2;

    reproductor.mezclar({ bateria: 0 });

    expect(contexto.osciladores).toHaveLength(sonidos);
    const [acordes, , bateria] = salidas();
    expect(bateria!.gain.cambios.at(-1)).toEqual({ clase: 'rampa', valor: 0, cuando: 2.03 });
    // Lo que no se nombra se queda en lo suyo.
    expect(acordes!.gain.cambios.at(-1)).toMatchObject({ clase: 'rampa', valor: 1 });
  });

  it('las salidas se rehacen con otro contexto, y recuerdan la mezcla', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.mezclar({ acordes: 0 });
    await reproductor.play(BANDA);
    await reproductor.dispose();
    const otro = ponerAudioFalso();
    await reproductor.play(BANDA);

    const nuevas = otro.salidas.filter((uno) => uno.destino === otro.destination);
    expect(nuevas).toHaveLength(4);
    expect(nuevas[0]!.gain.value).toBe(0);
  });
});

describe('las capas grabadas', () => {
  const muestras = (largo: number) => new Float32Array(largo).fill(0.5);
  const capa = (id: string, entraMs: number, nivel = 1) => ({
    id,
    samples: muestras(48_000),
    sampleRate: 48_000,
    entraMs,
    nivel,
  });

  it('sin capas dichas no suena ninguna', async () => {
    await new WebAudioProgressionPlayer().play(PROGRESION);

    expect(contexto.fuentes).toHaveLength(0);
  });

  it('la que empezo a grabarse antes que la cancion se salta ese trozo', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', -250)]);
    contexto.currentTime = 3;
    await reproductor.play(PROGRESION);

    expect(contexto.fuentes).toHaveLength(1);
    expect(contexto.fuentes[0]).toMatchObject({ empiezaEn: 3, desde: 0.25 });
    expect(contexto.fuentes[0]!.pico).toBe(0.5);
  });

  it('la que entra despues se retrasa contra el mismo reloj', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 500)]);
    contexto.currentTime = 3;
    await reproductor.play(PROGRESION);

    expect(contexto.fuentes[0]).toMatchObject({ empiezaEn: 3.5, desde: null });
  });

  it('cada una sale a su volumen, y se mueve mientras suena', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 0, 0.4), capa('b', 0, 1)]);
    await reproductor.play(PROGRESION);
    const deCapas = () => contexto.fuentes.map((fuente) => fuente.salida as GananciaConValor);
    expect(deCapas().map((salida) => salida.gain.value)).toEqual([0.4, 1]);

    contexto.currentTime = 2;
    reproductor.mezclarCapas({ a: 0 });

    const [a, b] = deCapas();
    expect(a!.gain.cambios.at(-1)).toEqual({ clase: 'rampa', valor: 0, cuando: 2.03 });
    // La que no se nombra se queda como estaba.
    expect(b!.gain.cambios).toHaveLength(0);
  });

  it('mezclar capas sin haber sonado nada no hace nada', () => {
    expect(() => new WebAudioProgressionPlayer().mezclarCapas({ a: 0 })).not.toThrow();
  });

  it('el buffer de una capa se hace una vez y vale para volver a escuchar', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 0)]);
    await reproductor.play(PROGRESION);
    await reproductor.play(PROGRESION);

    expect(contexto.buffers).toBe(1);
    expect(contexto.fuentes).toHaveLength(2);
    // Volver a escuchar corta la de antes.
    expect(contexto.fuentes[0]!.cortes).toBe(1);
  });

  it('con otro contexto el buffer se rehace', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    const capas = [capa('a', 0)];
    reproductor.capas(capas);
    await reproductor.play(PROGRESION);
    await reproductor.dispose();
    const otro = ponerAudioFalso();
    await reproductor.play(PROGRESION);

    expect(otro.buffers).toBe(1);
  });

  it('parar corta tambien las capas, que no se sueltan al acabar la cancion', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 0)]);
    await reproductor.play(PROGRESION);
    vi.advanceTimersByTime(3000);
    reproductor.stop();

    expect(contexto.fuentes[0]!.cortes).toBe(1);
  });

  it('se apaga con lo que suena, en una ganancia aparte de la del volumen', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 0, 0.5)]);
    contexto.currentTime = 1;
    await reproductor.play(PROGRESION);

    // La progresión dura tres segundos: el fundido empieza en el cuatro.
    const fuente = contexto.fuentes[0]!;
    const volumen = fuente.salida as GananciaConValor;
    const fundido = volumen.destino as GananciaConValor;
    expect(fundido.gain.cambios).toEqual([
      { clase: 'valor', valor: 1, cuando: 4 },
      { clase: 'rampa', valor: 0, cuando: 4 + FUNDIDO_DE_LA_CAPA_S },
    ]);
    expect(fundido.destino).toBe(contexto.destination);
    expect(fuente.acabaEn).toBe(4 + FUNDIDO_DE_LA_CAPA_S);
    // Mezclar a mitad mueve el volumen, no el fundido.
    reproductor.mezclarCapas({ a: 0 });
    expect(fundido.gain.cambios).toHaveLength(2);
  });

  it('quitar las capas las quita de lo siguiente que suene', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.capas([capa('a', 0)]);
    reproductor.capas([]);
    await reproductor.play(PROGRESION);

    expect(contexto.fuentes).toHaveLength(0);
  });
});

describe('cuando arranco el sonido', () => {
  it('antes de sonar nada no se sabe', () => {
    expect(new WebAudioProgressionPlayer().arranque()).toBeNull();
  });

  it('dice el instante y lo que tarda en salir por el altavoz', async () => {
    vi.setSystemTime(0);
    contexto.outputLatency = 0.02;
    const reproductor = new WebAudioProgressionPlayer();
    const antes = performance.now();
    await reproductor.play(PROGRESION);

    expect(reproductor.arranque()).toEqual({ empezoEn: antes, salidaMs: 20 });
  });

  it('sin la latencia de salida vale la base, que es lo que da Safari', async () => {
    contexto.baseLatency = 0.005;
    const reproductor = new WebAudioProgressionPlayer();
    await reproductor.play(PROGRESION);

    expect(reproductor.arranque()!.salidaMs).toBe(5);
  });
});

describe('el clic del compas de entrada', () => {
  it('suena aunque la bateria este apagada: no pasa por su salida', async () => {
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.mezclar({ bateria: 0 });
    await reproductor.play([
      {
        index: -1,
        startMs: 0,
        durationMs: 100,
        midis: [37],
        instrumento: 'bateria',
        claqueta: true,
      },
    ]);

    // El aro es ruido filtrado: fuente, filtro, su ganancia y el altavoz, sin
    // la salida de la batería en medio.
    expect(contexto.fuentes).toHaveLength(1);
    const ganancia = contexto.filtros[0]!.salida as GananciaConValor;
    expect(ganancia.destino).toBe(contexto.destination);
  });
});

/**
 * Los dobles se portan como el navegador (adr/0298): con uno que se tragaba un
 * `stop` sin `start`, una capa que hacía justo eso pasaba todas las pruebas y
 * dejaba la canción colgada.
 */
describe('la canción hecha fichero (adr/0300)', () => {
  afterEach(quitarAudioFueraDeTiempo);

  it('sin el contexto fuera de tiempo real, o sin nada que sonar, no hay fichero', async () => {
    await expect(new WebAudioProgressionPlayer().enUnFichero(PROGRESION)).resolves.toBeNull();
    ponerAudioFueraDeTiempo();
    await expect(new WebAudioProgressionPlayer().enUnFichero([])).resolves.toBeNull();
  });

  it('programa lo mismo que al sonar, desde el segundo cero y sin tocar lo que suena', async () => {
    const { creados } = ponerAudioFueraDeTiempo(new Float32Array([0.5, -0.25]));
    const reproductor = new WebAudioProgressionPlayer();

    const hecho = await reproductor.enUnFichero(PROGRESION);

    const [fuera] = creados;
    // Tres segundos de canción y la cola de las capas, a la frecuencia de un disco.
    expect(fuera!.canales).toBe(1);
    expect(fuera!.frecuencia).toBe(44_100);
    expect(fuera!.length).toBe(Math.ceil((3 + FUNDIDO_DE_LA_CAPA_S) * 44_100));
    expect(fuera!.osciladores).toHaveLength(9);
    expect(fuera!.osciladores[0]!.empiezaEn).toBe(0);
    expect(fuera!.osciladores[3]!.empiezaEn).toBe(1);
    // El contexto de lo que suena ni se entera.
    expect(contexto.osciladores).toHaveLength(0);
    expect(hecho).toEqual({ muestras: new Float32Array([0.5, -0.25]), sampleRate: 44_100 });
  });

  it('lleva la mezcla y las capas que se le dicen, no las de lo que suena', async () => {
    const { creados } = ponerAudioFueraDeTiempo();
    const reproductor = new WebAudioProgressionPlayer();
    reproductor.mezclar({ acordes: 1 });

    await reproductor.enUnFichero(PROGRESION, {
      niveles: { acordes: 0.25 },
      capas: [
        { id: 'a', samples: new Float32Array(100), sampleRate: 48_000, entraMs: 500, nivel: 1 },
      ],
    });

    const [fuera] = creados;
    // La salida de los acordes, a su volumen; y la capa, en su sitio.
    expect(fuera!.salidas.some((salida) => salida.gain.value === 0.25)).toBe(true);
    expect(fuera!.fuentes).toHaveLength(1);
    expect(fuera!.fuentes[0]!.empiezaEn).toBe(0.5);
  });

  it('si la suma se pasa del tope, baja entera en vez de recortar', async () => {
    ponerAudioFueraDeTiempo(new Float32Array([2, -1, 0.5]));

    const hecho = await new WebAudioProgressionPlayer().enUnFichero(PROGRESION);

    expect([...hecho!.muestras]).toEqual([1, -0.5, 0.25]);
  });
});

describe('los dobles de audio', () => {
  it('parar lo que no ha empezado lanza, como en el navegador', () => {
    expect(() => new FuenteFalsa().stop(1)).toThrow(/stop sin start/);
    expect(() => new OsciladorFalso().stop(1)).toThrow(/stop sin start/);
  });
});
