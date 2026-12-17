import { beforeEach, describe, expect, it } from 'vitest';

import {
  dejarDeOirLoApuntado,
  empezarAOirLoApuntado,
  fotogramasDeLoApuntado,
  FOTOGRAMAS_LIMITE,
  type MotorConFotogramas,
} from './oir-lo-apuntado';

type Oyente = Parameters<NonNullable<MotorConFotogramas['subscribeFrames']>>[0];

/** Un motor que da los análisis que se le piden, y dice si alguien sigue apuntado. */
function motorFalso() {
  let oyente: Oyente | null = null;
  return {
    motor: {
      subscribeFrames(nuevo: Oyente) {
        oyente = nuevo;
        return () => {
          oyente = null;
        };
      },
    } satisfies MotorConFotogramas,
    dar(at: number, frequency: number | null = 440): void {
      oyente?.({ at, frequency, clarity: 0.9, rms: 0.1 });
    },
    apuntado: () => oyente !== null,
  };
}

describe('cada analisis mientras la hoja apunta', () => {
  beforeEach(() => {
    empezarAOirLoApuntado(null);
  });

  it('guarda cada analisis con su altura en MIDI, y el silencio como nulo', () => {
    const { motor, dar } = motorFalso();
    empezarAOirLoApuntado(motor);
    dar(10);
    dar(60, null);

    expect(fotogramasDeLoApuntado(0, 100)).toEqual([
      { at: 10, midi: 69, clarity: 0.9, rms: 0.1 },
      { at: 60, midi: null, clarity: 0.9, rms: 0.1 },
    ]);
  });

  it('solo da lo que cae en el tramo que se pide', () => {
    const { motor, dar } = motorFalso();
    empezarAOirLoApuntado(motor);
    dar(10);
    dar(500);
    dar(900);

    expect(fotogramasDeLoApuntado(100, 600).map((fotograma) => fotograma.at)).toEqual([500]);
  });

  it('al parar deja de guardar y lo guardado se queda', () => {
    const { motor, dar, apuntado } = motorFalso();
    empezarAOirLoApuntado(motor);
    dar(10);
    dejarDeOirLoApuntado();
    dar(20);

    expect(apuntado()).toBe(false);
    expect(fotogramasDeLoApuntado(0, 100)).toHaveLength(1);
  });

  it('empezar otra vez suelta el motor de antes y empieza de cero', () => {
    const primero = motorFalso();
    const segundo = motorFalso();
    empezarAOirLoApuntado(primero.motor);
    primero.dar(10);
    empezarAOirLoApuntado(segundo.motor);
    segundo.dar(30);

    expect(primero.apuntado()).toBe(false);
    expect(fotogramasDeLoApuntado(0, 100).map((fotograma) => fotograma.at)).toEqual([30]);
  });

  it('sin motor, o con uno que no da analisis, no guarda nada', () => {
    empezarAOirLoApuntado(null);
    expect(fotogramasDeLoApuntado(0, 100)).toEqual([]);
    empezarAOirLoApuntado({});
    expect(fotogramasDeLoApuntado(0, 100)).toEqual([]);
  });

  it('pasado el tope suelta los primeros', () => {
    const { motor, dar } = motorFalso();
    empezarAOirLoApuntado(motor);
    for (let i = 0; i <= FOTOGRAMAS_LIMITE; i += 1) {
      dar(i);
    }

    const guardados = fotogramasDeLoApuntado(0, Infinity);
    expect(guardados).toHaveLength(FOTOGRAMAS_LIMITE);
    expect(guardados[0]!.at).toBe(1);
  });
});
