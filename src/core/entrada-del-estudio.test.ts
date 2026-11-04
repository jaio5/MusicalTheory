import { describe, expect, it } from 'vitest';

import { pareceLaDelPropioEquipo } from './entrada-del-estudio';

/**
 * Lo que se le dice a quien toca por el micro del ordenador depende de esto, y
 * equivocarse hacia el «sí» es lo caro: llamar «micro del ordenador» a la
 * tarjeta de alguien. Por eso hay tantos nombres que deben callar como que
 * deben hablar.
 */
describe('la entrada del propio equipo, por su nombre', () => {
  it.each([
    'Built-in Microphone',
    'MacBook Pro Microphone',
    'Micrófono del MacBook Air',
    'Micrófono integrado',
    'MICROFONO INTEGRADO',
    'Micrófono (Realtek(R) Audio)',
    'Default - Microphone (Realtek High Definition Audio)',
    'Matriz de micrófonos (Tecnología Intel® Smart Sound para micrófonos digitales)',
    'Microphone Array (Intel® Smart Sound Technology for Digital Microphones)',
    'Built-in Audio Analog Stereo',
    'Internal Microphone',
    'Micrófono interno',
    'iMac Microphone',
  ])('«%s» es la del propio equipo', (nombre) => {
    expect(pareceLaDelPropioEquipo(nombre)).toBe(true);
  });

  it.each([
    'Scarlett Solo USB',
    'Realtek USB2.0 Audio',
    'Micrófono (Realtek USB Audio)',
    'Micrófono (2- USB Audio CODEC )',
    'Line 1/2 (Audient iD4)',
    'Interface de audio USB',
    'AirPods Pro',
    'Entrada de instrumento',
    '',
  ])('«%s» no se sabe, y calla', (nombre) => {
    expect(pareceLaDelPropioEquipo(nombre)).toBe(false);
  });

  it('sin nombre no se sabe', () => {
    expect(pareceLaDelPropioEquipo(null)).toBe(false);
  });
});
