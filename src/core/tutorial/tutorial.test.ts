import { describe, expect, it } from 'vitest';

import {
  aBase64,
  comoReloj,
  deBase64,
  enElVideo,
  enLaTablatura,
  estirar,
  idDeYouTube,
  MAX_FICHERO,
  MAX_TITULO,
  moverElInicio,
  parseResumen,
  parseTutorial,
  SIN_AJUSTAR,
  SIN_VIDEO,
  tiemposDeLosCompases,
} from './index';

const VIDEO = 'aqz-KE-bpKQ';

describe('el identificador de un vídeo', () => {
  it.each([
    [VIDEO],
    [`  ${VIDEO}  `],
    [`https://www.youtube.com/watch?v=${VIDEO}`],
    [`https://www.youtube.com/watch?t=12&v=${VIDEO}&list=abc`],
    [`https://youtu.be/${VIDEO}?si=xyz`],
    [`youtu.be/${VIDEO}`],
    [`https://m.youtube.com/watch?v=${VIDEO}`],
    [`https://music.youtube.com/watch?v=${VIDEO}`],
    [`https://www.youtube.com/shorts/${VIDEO}`],
    [`https://www.youtube.com/embed/${VIDEO}`],
    [`https://www.youtube.com/live/${VIDEO}`],
    [`https://www.youtube-nocookie.com/embed/${VIDEO}`],
  ])('se saca de %s', (pegado) => {
    expect(idDeYouTube(pegado)).toBe(VIDEO);
  });

  it.each([
    [''],
    ['una canción'],
    ['https://vimeo.com/123456789'],
    [`https://evil.example/watch?v=${VIDEO}`],
    [`https://youtube.com.evil.example/watch?v=${VIDEO}`],
    ['https://www.youtube.com/watch?v=corto'],
    ['https://www.youtube.com/watch'],
    ['https://www.youtube.com/channel/abc'],
    ['https://www.youtube.com/shorts'],
    ['https://youtu.be/'],
    ['http://['],
  ])('no se saca de %s', (pegado) => {
    expect(idDeYouTube(pegado)).toBeNull();
  });
});

describe('hacer que coincidan', () => {
  const sincronia = { inicioMs: 12_000, ritmo: 1.02 };

  it('sin ajustar, la tablatura y el vídeo van a la par', () => {
    expect(enLaTablatura(5_000, SIN_AJUSTAR)).toBe(5_000);
    expect(enElVideo(5_000, SIN_AJUSTAR)).toBe(5_000);
  });

  it('lo primero de la tablatura suena donde dice el inicio', () => {
    expect(enLaTablatura(12_000, sincronia)).toBe(0);
    expect(enElVideo(0, sincronia)).toBe(12_000);
  });

  it('ir y volver deja en el mismo sitio', () => {
    expect(enLaTablatura(enElVideo(60_000, sincronia), sincronia)).toBeCloseTo(60_000);
  });

  it('antes de que empiece, la tablatura va en negativo', () => {
    expect(enLaTablatura(0, sincronia)).toBeLessThan(0);
  });

  it('el inicio se mueve a pasos y no baja de cero', () => {
    expect(moverElInicio(sincronia, 2).inicioMs).toBe(12_100);
    expect(moverElInicio(sincronia, -1).inicioMs).toBe(11_950);
    expect(moverElInicio(SIN_AJUSTAR, -3).inicioMs).toBe(0);
  });

  it('el ritmo se estira a pasos, sin arrastrar decimales', () => {
    let estirada = SIN_AJUSTAR;
    for (let i = 0; i < 20; i += 1) {
      estirada = estirar(estirada, 1);
    }
    expect(estirada.ritmo).toBe(1.04);
    expect(estirar(SIN_AJUSTAR, -1).ritmo).toBe(0.998);
  });

  it('y tiene suelo y techo', () => {
    expect(estirar(SIN_AJUSTAR, 10_000).ritmo).toBe(2);
    expect(estirar(SIN_AJUSTAR, -10_000).ritmo).toBe(0.5);
  });
});

describe('leer una canción para seguir', () => {
  const buena = { titulo: ' Mi canción ', video: VIDEO, inicioMs: 1500, ritmo: 1, fichero: 'QUJD' };

  it('lee una entera, con el identificador y la fecha de quien llama', () => {
    expect(parseTutorial(buena, 'abc', 7)).toEqual({
      id: 'abc',
      titulo: 'Mi canción',
      video: VIDEO,
      inicioMs: 1500,
      ritmo: 1,
      updatedAt: 7,
      fichero: 'QUJD',
    });
  });

  it('el resumen no lleva la tablatura', () => {
    expect(parseResumen(buena, 'abc')).toEqual({
      id: 'abc',
      titulo: 'Mi canción',
      video: VIDEO,
      inicioMs: 1500,
      ritmo: 1,
      updatedAt: 0,
    });
  });

  it('sin vídeo es una que se toca con un fichero del equipo, y se lee', () => {
    expect(parseResumen({ ...buena, video: SIN_VIDEO }, 'abc')?.video).toBe(SIN_VIDEO);
  });

  it('recorta un título largo', () => {
    expect(parseResumen({ ...buena, titulo: 'a'.repeat(200) }, 'x')?.titulo).toHaveLength(
      MAX_TITULO,
    );
  });

  it.each([
    ['sin título', { ...buena, titulo: '   ' }],
    ['con un título que no es texto', { ...buena, titulo: 3 }],
    ['con un vídeo que no lo es', { ...buena, video: 'https://example.com' }],
    ['con un vídeo que no es texto', { ...buena, video: 7 }],
    ['sin el campo del vídeo', { ...buena, video: undefined }],
    ['con el inicio en negativo', { ...buena, inicioMs: -1 }],
    ['con el inicio sin número', { ...buena, inicioMs: Number.NaN }],
    ['con un ritmo imposible', { ...buena, ritmo: 9 }],
    ['sin tablatura', { ...buena, fichero: '' }],
    ['con una tablatura que no es texto', { ...buena, fichero: 4 }],
    ['con una tablatura que no es base64', { ...buena, fichero: '<script>' }],
    ['con una tablatura que pesa de más', { ...buena, fichero: 'A'.repeat(MAX_FICHERO + 4) }],
    ['con nada', null],
  ])('no lee una %s', (_, dato) => {
    expect(parseTutorial(dato, 'x')).toBeNull();
  });
});

describe('los bytes como texto', () => {
  it('van y vuelven iguales, también los que no caben en una llamada', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 251);
    expect(deBase64(aBase64(bytes))).toEqual(bytes);
  });

  it('lo que no es base64 no se lee', () => {
    expect(deBase64('¡no!')).toBeNull();
  });
});

describe('un momento como reloj', () => {
  it.each([
    [0, '0:00'],
    [64_000, '1:04'],
    [222_900, '3:42'],
    [-500, '0:00'],
  ])('%i ms es %s', (ms, reloj) => {
    expect(comoReloj(ms)).toBe(reloj);
  });
});

describe('cuándo suena cada compás', () => {
  // Un 4/4 son 3840 divisiones: a 120 dura dos segundos, y a 60, cuatro.
  const paso = (compas: number, n: number, tempos: { tick: number; bpm: number }[] = []) => ({
    compas,
    inicioTick: n * 3840,
    finTick: (n + 1) * 3840,
    tempos,
  });

  it('a tempo fijo, cada compás dura lo mismo', () => {
    const tiempos = tiemposDeLosCompases(
      [paso(0, 0, [{ tick: 0, bpm: 120 }]), paso(1, 1), paso(2, 2)],
      3,
    );

    expect(tiempos).toEqual([
      { inicioMs: 0, finMs: 2000 },
      { inicioMs: 2000, finMs: 4000 },
      { inicioMs: 4000, finMs: 6000 },
    ]);
  });

  it('sin tempo escrito va a 120', () => {
    expect(tiemposDeLosCompases([paso(0, 0)], 1)).toEqual([{ inicioMs: 0, finMs: 2000 }]);
    expect(tiemposDeLosCompases([], 2)).toEqual([null, null]);
  });

  it('un cambio de tempo a mitad de compás cuenta desde donde cae', () => {
    const tiempos = tiemposDeLosCompases(
      [
        paso(0, 0, [{ tick: 0, bpm: 120 }]),
        paso(1, 1, [{ tick: 3840 + 1920, bpm: 60 }]),
        paso(2, 2),
      ],
      3,
    );

    expect(tiempos[1]).toEqual({ inicioMs: 2000, finMs: 5000 });
    expect(tiempos[2]).toEqual({ inicioMs: 5000, finMs: 9000 });
  });

  it('un cambio apuntado fuera del compás se cuenta dentro', () => {
    const tiempos = tiemposDeLosCompases(
      [
        paso(0, 0, [{ tick: 0, bpm: 120 }]),
        paso(1, 1, [
          { tick: 0, bpm: 60 },
          { tick: 99_999, bpm: 120 },
        ]),
      ],
      2,
    );

    expect(tiempos[1]).toEqual({ inicioMs: 2000, finMs: 6000 });
  });

  it('de un compás que se repite vale la primera pasada, y el que se salta queda nulo', () => {
    const tiempos = tiemposDeLosCompases(
      [paso(0, 0, [{ tick: 0, bpm: 120 }]), paso(1, 1), paso(0, 2), paso(3, 3), paso(9, 4)],
      4,
    );

    expect(tiempos).toEqual([
      { inicioMs: 0, finMs: 2000 },
      { inicioMs: 2000, finMs: 4000 },
      null,
      { inicioMs: 6000, finMs: 8000 },
    ]);
  });
});
