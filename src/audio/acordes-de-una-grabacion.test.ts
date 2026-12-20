import { beforeEach, describe, expect, it, vi } from 'vitest';

import { acordesDeUnaGrabacion } from './acordes-de-una-grabacion';
import { SEMITONOS_DEL_MODELO } from './espectro-por-semitonos';
import { SALIDAS_DEL_MODELO, empaquetarModelo } from './modelo-de-acordes';

const chordsOfRecording = vi.fn();

vi.mock('./offline-chords', () => ({
  chordsOfRecording: (...a: unknown[]) => chordsOfRecording(...a),
}));

const SAMPLE_RATE = 44_100;
const DE_LAS_PLANTILLAS = [{ root: 0, notes: [0, 4, 7], at: 0 }];

/** Una red escrita a mano: el La4 dice «La mayor». */
function pesos(): ArrayBuffer {
  const unica = {
    entradas: SEMITONOS_DEL_MODELO,
    salidas: SALIDAS_DEL_MODELO,
    pesos: new Float32Array(SEMITONOS_DEL_MODELO * SALIDAS_DEL_MODELO),
    sesgos: new Float32Array(SALIDAS_DEL_MODELO),
  };
  unica.pesos[33 * SALIDAS_DEL_MODELO + 9 * 9] = 5;
  return empaquetarModelo({ contexto: 0, capas: [unica] });
}

function la(): Float32Array {
  const x = new Float32Array(SAMPLE_RATE);
  for (let i = 0; i < x.length; i += 1) {
    x[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SAMPLE_RATE);
  }
  return x;
}

beforeEach(() => {
  chordsOfRecording.mockReset();
  chordsOfRecording.mockReturnValue(DE_LAS_PLANTILLAS);
});

describe('acordesDeUnaGrabacion', () => {
  it('con los pesos, lee el modelo y devuelve acordes como los de siempre', () => {
    const acordes = acordesDeUnaGrabacion(la(), { sampleRate: SAMPLE_RATE }, pesos());

    expect(chordsOfRecording).not.toHaveBeenCalled();
    expect(acordes).toHaveLength(1);
    expect(acordes[0]).toMatchObject({ root: 9, notes: [9, 1, 4], at: 0 });
    expect(Object.keys(acordes[0]!).sort()).toEqual(['at', 'margin', 'notes', 'root', 'score']);
  });

  it('sin pesos, las plantillas', () => {
    const opciones = { sampleRate: SAMPLE_RATE };
    const toma = la();

    expect(acordesDeUnaGrabacion(toma, opciones, null)).toBe(DE_LAS_PLANTILLAS);
    expect(chordsOfRecording).toHaveBeenCalledWith(toma, opciones);
  });

  it('si lo que llegó no son pesos, las plantillas', () => {
    expect(acordesDeUnaGrabacion(la(), { sampleRate: SAMPLE_RATE }, new ArrayBuffer(32))).toBe(
      DE_LAS_PLANTILLAS,
    );
  });

  it('una toma que acota las especies —power chords— va por las plantillas', () => {
    const opciones = { sampleRate: SAMPLE_RATE, especies: ['5'] };

    expect(acordesDeUnaGrabacion(la(), opciones, pesos())).toBe(DE_LAS_PLANTILLAS);
  });
});
