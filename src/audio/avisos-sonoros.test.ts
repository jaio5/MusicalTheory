import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  notasDelAviso,
  TARDE_MS,
  VOLUMEN_DE_LOS_AVISOS,
  WebAudioAvisosSonoros,
  type NotaDeAviso,
} from './avisos-sonoros';
import { ponerAudioFalso, quitarAudioFalso, type ContextoDeAudioFalso } from './para-tests';

/**
 * Los avisos de la lección.
 *
 * Lo que se fija es lo que no se oye en un test: **qué notas son** —que el
 * acierto sea una tercera mayor y no otra cosa—, que todo quede programado de una
 * vez contra el reloj del audio, que haya un solo contexto, y sobre todo **que
 * con el micro abierto no suene nada**, porque entraría por él y se leería como
 * una nota.
 */

let contexto: ContextoDeAudioFalso;
let microAbierto: boolean;

beforeEach(() => {
  contexto = ponerAudioFalso();
  microAbierto = false;
});

afterEach(() => {
  quitarAudioFalso();
});

function aparato(ahora?: () => number): WebAudioAvisosSonoros {
  return new WebAudioAvisosSonoros({ microAbierto: () => microAbierto, ahora });
}

/** Los acordes de un aviso: las alturas que entran a la vez, por orden. */
function acordes(notas: readonly NotaDeAviso[]): number[][] {
  const porEntrada = new Map<number, number[]>();
  let ultima = -1;
  for (const nota of notas) {
    // Un rasgueo separa las cuerdas unos milisegundos: es el mismo acorde.
    if (ultima < 0 || nota.desde - ultima > 0.05) {
      ultima = nota.desde;
      porEntrada.set(ultima, []);
    }
    porEntrada.get(ultima)!.push(nota.midi);
  }
  return [...porEntrada.values()];
}

describe('qué suena', () => {
  it('el acierto es una tercera mayor ascendente desde la tónica', () => {
    const notas = notasDelAviso('acierto');

    expect(notas.map((n) => n.midi)).toEqual([60, 64]);
    expect(notas[1]!.desde).toBeGreaterThan(notas[0]!.desde);
  });

  it('la lección hecha es V–I', () => {
    expect(acordes(notasDelAviso('leccion-hecha'))).toEqual([
      [55, 59, 62],
      [60, 64, 67],
    ]);
  });

  it('la unidad cerrada es I–IV–V–I', () => {
    expect(acordes(notasDelAviso('unidad-cerrada'))).toEqual([
      [60, 64, 67],
      [60, 65, 69],
      [59, 62, 67],
      [60, 64, 67, 72],
    ]);
  });

  it('en otra tonalidad se transporta, sin pasar del Fa sostenido central', () => {
    // Re: un tono por encima de Do.
    expect(notasDelAviso('acierto', 2).map((n) => n.midi)).toEqual([62, 66]);
    // Sol cae por debajo del Do central, no a la quinta de arriba.
    expect(notasDelAviso('acierto', 7).map((n) => n.midi)).toEqual([55, 59]);
  });

  it('ninguno dura más de dos segundos', () => {
    for (const aviso of ['acierto', 'leccion-hecha', 'unidad-cerrada'] as const) {
      const fin = Math.max(...notasDelAviso(aviso).map((n) => n.desde + n.dura));
      expect(fin).toBeLessThan(2);
    }
  });

  it('el peso del acorde se reparte entre sus cuerdas', () => {
    const notas = notasDelAviso('unidad-cerrada');

    expect(notas[0]!.peso).toBeCloseTo(1 / 3);
    expect(notas.at(-1)!.peso).toBeCloseTo(1 / 4);
  });
});

describe('sonar', () => {
  it('suena: una cuerda por nota, todas programadas de una vez', async () => {
    const sono = await aparato().unidadCerrada();

    expect(sono).toBe(true);
    expect(contexto.fuentes).toHaveLength(13);
    expect(contexto.fuentes.map((f) => f.empiezaEn)).toEqual(
      notasDelAviso('unidad-cerrada').map((n) => n.desde),
    );
  });

  it('cada nota es una cuerda que se oye, a la frecuencia de muestreo del contexto', async () => {
    await aparato().acierto();

    const [primera] = contexto.fuentes;
    expect(primera!.buffer!.sampleRate).toBe(contexto.sampleRate);
    expect(primera!.buffer!.length).toBe(Math.round(0.5 * contexto.sampleRate));
    expect(primera!.pico).toBeGreaterThan(0.1);
  });

  it('todo pasa por una sola salida, al volumen de los avisos', async () => {
    const avisos = aparato();
    await avisos.acierto();
    await avisos.leccionHecha(4);

    expect(contexto.salidas).toHaveLength(1);
    expect(contexto.salidas[0]!.gain.value).toBe(VOLUMEN_DE_LOS_AVISOS);
    expect(contexto.fuentes.every((f) => f.salida === contexto.salidas[0])).toBe(true);
  });

  it('entra en el instante del reloj del audio, no en el cero', async () => {
    contexto.avanzar(10);

    await aparato().acierto();

    expect(contexto.fuentes.map((f) => f.empiezaEn)).toEqual([10, 10.12]);
  });

  it('despierta un contexto suspendido', async () => {
    contexto.state = 'suspended';

    await aparato().acierto();

    expect(contexto.reanudaciones).toBe(1);
    expect(contexto.fuentes).toHaveLength(2);
  });
});

describe('cuándo calla', () => {
  it('con el micro abierto no suena ni crea el contexto', async () => {
    microAbierto = true;

    const sono = await aparato().acierto();

    expect(sono).toBe(false);
    expect(contexto.fuentes).toHaveLength(0);
    expect(contexto.salidas).toHaveLength(0);
  });

  it('si el micro se abre mientras se despierta el contexto, tampoco', async () => {
    contexto.state = 'suspended';
    contexto.resume = async () => {
      microAbierto = true;
      contexto.state = 'running';
    };

    expect(await aparato().leccionHecha()).toBe(false);
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('si el navegador tardó en dejar sonar, el momento ya pasó', async () => {
    let reloj = 0;
    contexto.state = 'suspended';
    contexto.resume = async () => {
      // La pulsación siguiente, mucho después del acierto.
      reloj += TARDE_MS + 1;
      contexto.state = 'running';
    };

    expect(await aparato(() => reloj).acierto()).toBe(false);
    expect(contexto.fuentes).toHaveLength(0);
  });

  it('sin AudioContext, como en el servidor, no revienta', async () => {
    quitarAudioFalso();

    await expect(aparato().acierto()).resolves.toBe(false);
  });
});

describe('soltar', () => {
  it('cierra el contexto, y el siguiente aviso abre otro', async () => {
    const avisos = aparato();
    await avisos.acierto();

    await avisos.dispose();
    expect(contexto.cierres).toBe(1);

    const otro = ponerAudioFalso();
    await avisos.acierto();
    expect(otro.fuentes).toHaveLength(2);
  });

  it('soltar sin haber sonado no hace nada', async () => {
    await aparato().dispose();

    expect(contexto.cierres).toBe(0);
  });
});
