import { TUNINGS } from '@core/instrument';
import { describe, expect, it } from 'vitest';

import { offsetMasGrave, pitchClassFromName } from '@core/music';

import { offsetEnElTraste, trasteTecleado, ultimoTraste } from './traste';

const DO = pitchClassFromName('C');

/** Del sitio del mástil a la altura que guarda el punteo (adr/0210). */
describe('La altura de un traste', () => {
  it('el 1 de la segunda es el Do central, y el 3 un tono más', () => {
    expect(offsetEnElTraste(2, 1, DO, 0)).toBe(0);
    expect(offsetEnElTraste(2, 3, DO, 0)).toBe(2);
  });

  it('con el capo, el mismo traste suena lo que sube el capo', () => {
    expect(offsetEnElTraste(2, 1, DO, 2)).toBe(2);
  });

  it('la sexta al aire es la nota más grave que cabe', () => {
    expect(offsetEnElTraste(6, 0, DO, 0)).toBe(offsetMasGrave(DO));
  });

  it('en otra afinación la cuerda suena desde donde está afinada', () => {
    const dropD = TUNINGS.dropD.strings;
    // La sexta en Re: el Mi2 pasa del aire al traste 2, y las demás no se mueven.
    expect(offsetEnElTraste(6, 2, DO, 0, dropD)).toBe(offsetMasGrave(DO));
    expect(offsetEnElTraste(2, 1, DO, 0, dropD)).toBe(0);
    // Y el Re al aire es una nota: el suelo baja hasta la sexta de la afinación.
    expect(offsetEnElTraste(6, 0, DO, 0, dropD)).toBe(-22);
  });

  it('una cuerda que no existe, un traste negativo o a medias no son nota', () => {
    expect(offsetEnElTraste(7, 1, DO, 0)).toBeNull();
    expect(offsetEnElTraste(2, -1, DO, 0)).toBeNull();
    expect(offsetEnElTraste(2, 1.5, DO, 0)).toBeNull();
  });

  it('el mástil acaba en el 22, y antes con el capo', () => {
    expect(ultimoTraste(0)).toBe(22);
    expect(ultimoTraste(2)).toBe(20);
    expect(offsetEnElTraste(3, 22, DO, 0)).not.toBeNull();
    expect(offsetEnElTraste(3, 23, DO, 0)).toBeNull();
    expect(offsetEnElTraste(3, 21, DO, 2)).toBeNull();
  });

  it('lo que el punteo no guarda tampoco: en Do, la prima pasa del techo en el 21', () => {
    expect(offsetEnElTraste(1, 20, DO, 0)).toBe(24);
    expect(offsetEnElTraste(1, 21, DO, 0)).toBeNull();
  });
});

describe('Teclear un traste de dos cifras', () => {
  it('un 1 y luego un 2 es el 12', () => {
    expect(trasteTecleado(2, 1, true, 22)).toBe(12);
  });

  it('si la cifra anterior no se acaba de teclear, la nueva es el traste', () => {
    expect(trasteTecleado(2, 1, false, 22)).toBe(2);
  });

  it('si juntas se salen del mástil, también', () => {
    expect(trasteTecleado(5, 2, true, 22)).toBe(5);
  });

  it('y un cero delante no junta nada', () => {
    expect(trasteTecleado(3, 0, true, 22)).toBe(3);
  });
});
