import { describe, expect, it } from 'vitest';

import type { AiErrorCode } from '@core/ai-errors';

import { inspiracionDeTexto } from '@core/music';

import type { PorQueNoLoLeyoLaIA, SalidaStepOut } from './contract';
import {
  cabeceraDeLasIdeas,
  cambioDe,
  compasesQueNoViajan,
  loQueHaFallado,
  NO_CABEN_LAS_PARTES,
  porQueNoLoLeyoLaIA,
} from './textos';

/** Lo que dice la pantalla de Ideas, en llano y sin jerga (adr/0153). */

describe('la cabecera de lo que llega', () => {
  it('cuenta las ideas con letra y nombra la parte', () => {
    expect(cabeceraDeLasIdeas(1, 'Estrofa')).toBe('Una idea para «Estrofa»');
    expect(cabeceraDeLasIdeas(3, 'Puente')).toBe('Tres ideas para «Puente»');
  });
});

describe('por qué la IA no ha leído lo que escribiste', () => {
  it('una frase por motivo, ninguna habla de modelos ni dominios, y todas dicen qué hacer', () => {
    const motivos: PorQueNoLoLeyoLaIA[] = ['sin-modelo', 'sin-cupo', 'tope'];
    const frases = motivos.map(porQueNoLoLeyoLaIA);
    expect(new Set(frases).size).toBe(3);
    for (const frase of frases) {
      expect(frase).toMatch(/Elige cómo quieres que suene/);
      expect(frase).not.toMatch(/modelo|dominio/);
    }
    expect(porQueNoLoLeyoLaIA('sin-cupo')).toMatch(/Hoy ya no te quedan/);
  });

  // Las palabras que pone de ejemplo las lee el diccionario sin IA: si no, la
  // frase pediría algo que tampoco funciona.
  it('las palabras de ejemplo se entienden sin IA', () => {
    expect(inspiracionDeTexto('triste')).not.toBeNull();
    expect(inspiracionDeTexto('rock')).not.toBeNull();
  });
});

describe('lo que ha fallado', () => {
  it('cada código tiene su frase, y la de una petición que no vale es la del servidor', () => {
    const codigos: AiErrorCode[] = [
      'account_required',
      'email_unverified',
      'plan_required',
      'quota_exhausted',
      'rate_limited',
      'unparseable_response',
      'model_unavailable',
    ];
    const frases = codigos.map((code) => loQueHaFallado(code, 'del servidor'));
    expect(new Set(frases).size).toBe(codigos.length);
    expect(frases.join(' ')).not.toMatch(/salida|del servidor/);
    expect(loQueHaFallado('invalid_request', 'Con un acorde no llego.')).toBe(
      'Con un acorde no llego.',
    );
    expect(loQueHaFallado(null, '')).toBe(loQueHaFallado('model_unavailable', ''));
  });
});

describe('lo que no cabe', () => {
  it('dice cuántas partes hay y qué hacer', () => {
    expect(NO_CABEN_LAS_PARTES).toMatch(/12 partes/);
  });

  it('dice cuántos compases se quedan fuera', () => {
    expect(compasesQueNoViajan(40)).toBe(
      'Se mandan los primeros 32 compases de 40: los otros 8 se quedan fuera.',
    );
  });
});

describe('qué cambia en un compás', () => {
  const base: SalidaStepOut = {
    degree: 'I',
    beats: 4,
    symbol: 'C',
    from: 'I',
    fromSymbol: 'C',
    fromBeats: 4,
    move: null,
  };

  it('nuevo, igual, o cambia de grado, de especie, de duración o por un movimiento', () => {
    expect(cambioDe({ ...base, from: null })).toBe('nuevo');
    expect(cambioDe(base)).toBe('igual');
    expect(cambioDe({ ...base, fromSymbol: undefined, fromBeats: undefined })).toBe('igual');
    expect(cambioDe({ ...base, from: 'vi' })).toBe('cambia');
    expect(cambioDe({ ...base, symbol: 'Cmaj7' })).toBe('cambia');
    expect(cambioDe({ ...base, beats: 2 })).toBe('cambia');
    expect(cambioDe({ ...base, move: 'ii-v' })).toBe('cambia');
  });
});
