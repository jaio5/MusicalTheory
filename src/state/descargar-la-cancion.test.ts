import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EMPTY_ARRANGEMENT,
  leerCopia,
  writtenBlock,
  type Arrangement,
  type Song,
} from '@core/music';

import { useArrangementStore } from './arrangement-store';
import {
  cancionConPunteo,
  descargarElSonido,
  descargarLaCancion,
  descargarLaCopia,
  descargarLaPartitura,
  descargarLaTab,
  descargarLaTabDe,
  hayPunteo,
  textoDeLaTab,
  tituloDeLaCancion,
} from './descargar-la-cancion';
import { useSessionStore } from './session-store';

const descargarBytes = vi.hoisted(() => vi.fn());
vi.mock('@media/descargar', () => ({
  TIPO_MIDI: 'audio/midi',
  TIPO_MUSICXML: 'application/vnd.recordare.musicxml+xml',
  TIPO_TEXTO: 'text/plain;charset=utf-8',
  TIPO_WAV: 'audio/wav',
  descargarBytes,
}));

function parte(id: string, name: string, conAcordes: boolean): Arrangement['parts'][number] {
  return {
    id,
    name,
    blocks: conAcordes ? [writtenBlock(`${id}-b`, 'I', 4)] : [],
    notes: [],
    bars: 1,
  };
}

beforeEach(() => {
  descargarBytes.mockClear();
  useSessionStore.setState({ pinnedKey: { tonic: 0, mode: 'major' }, bpm: 100, beatsPerBar: 4 });
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
});

afterEach(() => {
  useSessionStore.setState({
    pinnedKey: null,
    banda: { encendida: false, pistas: { bateria: true, bajo: true, acompanamiento: true } },
  });
});

describe('el título de la canción', () => {
  // El lienzo y Canciones la titulaban cada uno a su manera, y la misma canción
  // bajaba con dos nombres.
  it('es la primera parte con acordes, aunque haya otra vacía antes', () => {
    expect(
      tituloDeLaCancion({ parts: [parte('a', 'Intro', false), parte('b', 'Estribillo', true)] }),
    ).toBe('Estribillo');
  });

  it('sin acordes en ninguna, la primera; sin partes, ninguno', () => {
    expect(tituloDeLaCancion({ parts: [parte('a', 'Intro', false)] })).toBe('Intro');
    expect(tituloDeLaCancion(EMPTY_ARRANGEMENT)).toBeNull();
  });
});

describe('descargar la canción en MIDI', () => {
  it('baja el MIDI con el nombre de la canción', () => {
    useArrangementStore.setState({
      arrangement: { parts: [parte('a', 'Intro', false), parte('b', 'Estribillo', true)] },
    });

    expect(descargarLaCancion()).toBe(true);

    expect(descargarBytes).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      'estribillo.mid',
      'audio/midi',
    );
  });

  it('sin tonalidad o sin partes no baja nada, y lo dice', () => {
    expect(descargarLaCancion()).toBe(false);

    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });
    useSessionStore.setState({ pinnedKey: null, keyCandidates: [] });
    expect(descargarLaCancion()).toBe(false);

    expect(descargarBytes).not.toHaveBeenCalled();
  });
});

describe('descargar el sonido (adr/0300)', () => {
  it('baja un WAV con el nombre de la canción', () => {
    useArrangementStore.setState({ arrangement: { parts: [parte('b', 'Estribillo', true)] } });

    descargarElSonido({ muestras: new Float32Array([0, 0.5]), sampleRate: 44_100 });

    const [bytes, nombre, tipo] = descargarBytes.mock.calls[0]!;
    expect(nombre).toBe('estribillo.wav');
    expect(tipo).toBe('audio/wav');
    // La cabecera de un WAV y dos muestras de dieciséis bits.
    expect(new TextDecoder().decode((bytes as Uint8Array).slice(0, 4))).toBe('RIFF');
    expect((bytes as Uint8Array).length).toBe(44 + 4);
  });

  it('sin título se llama como cualquier canción', () => {
    descargarElSonido({ muestras: new Float32Array(1), sampleRate: 44_100 });
    expect(descargarBytes.mock.calls[0]![1]).toBe('cancion.wav');
  });
});

describe('descargar la copia', () => {
  // Se baja desde Canciones y desde el aviso de que aquí no se puede guardar
  // (adr/0198): la misma copia, y que se vuelva a abrir con todo.
  it('baja una copia que se vuelve a abrir con la canción, la tonalidad y el tempo', () => {
    const cancion: Arrangement = { parts: [parte('b', 'Estribillo', true)] };
    useArrangementStore.setState({ arrangement: cancion });

    expect(descargarLaCopia()).toBe(true);

    const [bytes, nombre, tipo] = descargarBytes.mock.calls[0]!;
    expect(nombre).toBe('estribillo.caos.json');
    expect(tipo).toBe('application/json');
    expect(leerCopia(new TextDecoder().decode(bytes as Uint8Array))).toMatchObject({
      tonic: 0,
      mode: 'major',
      bpm: 100,
      beatsPerBar: 4,
      arrangement: cancion,
    });
  });

  it('sin tonalidad o sin partes no baja nada, y lo dice', () => {
    expect(descargarLaCopia()).toBe(false);

    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });
    useSessionStore.setState({ pinnedKey: null, keyCandidates: [] });
    expect(descargarLaCopia()).toBe(false);

    expect(descargarBytes).not.toHaveBeenCalled();
  });
});

describe('descargar la partitura en MusicXML', () => {
  it('baja el MusicXML con el nombre de la canción, y con lo que se ve', () => {
    useArrangementStore.setState({ arrangement: { parts: [parte('b', 'Estribillo', true)] } });

    expect(descargarLaPartitura()).toBe(true);

    const [bytes, nombre, tipo] = descargarBytes.mock.calls[0]!;
    expect(nombre).toBe('estribillo.musicxml');
    expect(tipo).toBe('application/vnd.recordare.musicxml+xml');
    const xml = new TextDecoder().decode(bytes as Uint8Array);
    expect(xml).toContain('<work-title>Estribillo</work-title>');
    expect(xml).toContain('<per-minute>100</per-minute>');
    expect(xml).toContain('<root-step>C</root-step>');
  });

  it('sin tonalidad o sin partes no baja nada', () => {
    expect(descargarLaPartitura()).toBe(false);
    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });
    useSessionStore.setState({ pinnedKey: null, keyCandidates: [] });
    expect(descargarLaPartitura()).toBe(false);
    expect(descargarBytes).not.toHaveBeenCalled();
  });
});

describe('descargar con la banda', () => {
  /** Si el fichero lleva notas en el canal de la batería, que es el diez. */
  function llevaBateria(): boolean {
    const fichero = descargarBytes.mock.calls[0]![0] as Uint8Array;
    return fichero.includes(0x99);
  }

  it('con la banda encendida, baja tambien la bateria', () => {
    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });
    useSessionStore.setState({
      banda: { encendida: true, pistas: { bateria: true, bajo: true, acompanamiento: true } },
    });

    descargarLaCancion();

    expect(llevaBateria()).toBe(true);
  });

  it('apagada, lo de siempre', () => {
    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });

    descargarLaCancion();

    expect(llevaBateria()).toBe(false);
  });
});

describe('descargar la tablatura en texto', () => {
  const CABECERA = { titulo: 'Mi riff', tonic: 0, mode: 'major', bpm: 92 } as const;

  /** Una parte con un Mi y un Sol: lo que se pide de cuerda no importa aquí. */
  function conPunteo(id: string, name: string, extra: Partial<Arrangement['parts'][number]> = {}) {
    return {
      ...parte(id, name, false),
      notes: [
        { id: `${id}-1`, offset: 4, start: 0, length: 1 },
        { id: `${id}-2`, offset: 7, start: 1, length: 1 },
      ],
      ...extra,
    };
  }

  it('solo las partes con punteo, en su orden, con su nombre y sus vueltas encima', () => {
    const texto = textoDeLaTab(
      {
        parts: [
          conPunteo('a', 'Intro'),
          parte('b', 'Estrofa', true),
          conPunteo('c', 'Solo', { repeats: 2 }),
        ],
      },
      CABECERA,
      4,
    )!;

    // Arriba, de qué canción es y cómo se toca, con el capo dicho aunque no haya.
    expect(texto.startsWith('Mi riff\nC mayor · 92 bpm · Sin capo\n\nIntro\n')).toBe(true);
    expect(texto).not.toContain('Estrofa');
    expect(texto.indexOf('Intro')).toBeLessThan(texto.indexOf('Solo (x2)'));
    // Seis cuerdas por parte, de la primera a la sexta.
    expect(texto.split('\n').filter((linea) => /^[eBGDAE] ?\|/.test(linea))).toHaveLength(12);
    expect(texto.endsWith('\n')).toBe(true);
  });

  it('una parte que sube lo dice junto a su nombre, y sus trastes son los de arriba', () => {
    const base = textoDeLaTab({ parts: [conPunteo('a', 'Estribillo')] }, CABECERA, 4)!;
    const subida = textoDeLaTab(
      { parts: [conPunteo('a', 'Estribillo', { sube: 2, repeats: 2 })] },
      CABECERA,
      4,
    )!;

    expect(subida).toContain('Estribillo (x2) (un tono arriba)');
    // El Mi y el Sol de Do mayor son, un tono arriba, un Fa sostenido y un La.
    expect(subida.replace('Estribillo (x2) (un tono arriba)', 'Estribillo')).not.toBe(base);
    const subidaAMano = textoDeLaTab(
      {
        parts: [
          {
            ...conPunteo('a', 'Estribillo'),
            notes: [
              { id: 'a-1', offset: 6, start: 0, length: 1 },
              { id: 'a-2', offset: 9, start: 1, length: 1 },
            ],
          },
        ],
      },
      CABECERA,
      4,
    )!;
    expect(subida.replace('Estribillo (x2) (un tono arriba)', 'Estribillo')).toBe(subidaAMano);
  });

  it('con otra afinación lo dice en la cabecera y escribe en sus cuerdas', () => {
    // Un Re2 en Do mayor: en la estándar no cabe; en Drop D es la sexta al aire.
    const partes = [
      conPunteo('a', 'Riff', { notes: [{ id: 're', offset: -22, start: 0, length: 1 }] }),
    ];
    const estandar = textoDeLaTab({ parts: partes }, CABECERA, 4)!;
    expect(estandar).not.toContain('Afinación');
    expect(estandar).toContain('Una nota no cabe en la guitarra y no está escrita.');

    const dropD = textoDeLaTab({ parts: partes, afinacion: 'dropD' }, CABECERA, 4)!;
    expect(dropD).toContain('C mayor · 92 bpm · Sin capo · Afinación Drop D\n');
    expect(dropD).not.toContain('no cabe');
    // La sexta se llama como suena al aire, y lleva el cero.
    expect(dropD).toMatch(/\nD\|-0/);
  });

  it('con capo lo dice, y lo que no cabe en la guitarra se avisa, con capo o sin él', () => {
    const una = textoDeLaTab(
      {
        capo: 3,
        parts: [
          conPunteo('a', 'Intro', {
            notes: [
              { id: 'x', offset: 4, start: 0, length: 1 },
              { id: 'y', offset: 60, start: 1, length: 1 },
            ],
          }),
        ],
      },
      CABECERA,
      4,
    )!;
    // El capo una vez, en la cabecera: no debajo de cada parte.
    expect(una.match(/Capo 3/g)).toHaveLength(1);
    expect(una).toContain('C mayor · 92 bpm · Capo 3');
    expect(una).toContain('Una nota no cabe en la guitarra con este capo y no está escrita.');

    const dos = textoDeLaTab(
      {
        parts: [
          conPunteo('a', 'Intro', {
            notes: [
              { id: 'y', offset: 60, start: 0, length: 1 },
              { id: 'z', offset: -40, start: 1, length: 1 },
            ],
          }),
        ],
      },
      CABECERA,
      4,
    )!;
    // Sin capo también puede no caber, y no se culpa a un capo que no está: la
    // cabecera dice «Sin capo».
    expect(dos).toContain('Sin capo');
    expect(dos).toContain('2 notas no caben en la guitarra y no están escritas.');
    expect(dos).not.toContain('con este capo');
  });

  /** En el lienzo el título es el nombre de la primera parte: no se dice dos veces. */
  it('la parte que se llama como la canción no repite el nombre, pero sí sus vueltas', () => {
    const una = textoDeLaTab({ parts: [conPunteo('a', 'Mi riff')] }, CABECERA, 4)!;
    expect(una.startsWith('Mi riff\nC mayor · 92 bpm · Sin capo\n\ne|')).toBe(true);

    const dos = textoDeLaTab({ parts: [conPunteo('a', 'Mi riff', { repeats: 2 })] }, CABECERA, 4)!;
    expect(dos.startsWith('Mi riff\nC mayor · 92 bpm · Sin capo\n\n(x2)\n')).toBe(true);
  });

  it('sin punteo no hay tab', () => {
    const sinPunteo = { parts: [parte('a', 'Intro', true)] };
    expect(hayPunteo(sinPunteo)).toBe(false);
    expect(textoDeLaTab(sinPunteo, CABECERA, 4)).toBeNull();
    expect(hayPunteo({ parts: [conPunteo('a', 'Intro')] })).toBe(true);
  });

  it('baja un .txt con el nombre de la canción', () => {
    useArrangementStore.setState({ arrangement: { parts: [conPunteo('a', 'Intro')] } });

    expect(descargarLaTab()).toBe(true);

    const [bytes, nombre, tipo] = descargarBytes.mock.calls[0]!;
    expect(nombre).toBe('intro.txt');
    expect(tipo).toBe('text/plain;charset=utf-8');
    expect(new TextDecoder().decode(bytes as Uint8Array)).toContain('Intro');
  });

  it('sin tonalidad, sin partes o sin punteo no baja nada', () => {
    expect(descargarLaTab()).toBe(false);

    useArrangementStore.setState({ arrangement: { parts: [parte('a', 'Intro', true)] } });
    expect(descargarLaTab()).toBe(false);

    useArrangementStore.setState({ arrangement: { parts: [conPunteo('a', 'Intro')] } });
    useSessionStore.setState({ pinnedKey: null, keyCandidates: [] });
    expect(descargarLaTab()).toBe(false);

    expect(descargarBytes).not.toHaveBeenCalled();
  });
});

describe('el papel de una parte en lo que se baja (adr/0269)', () => {
  const nota = { id: 'n', offset: 4, start: 0, length: 1 };

  it('la tab en texto pone el papel delante del nombre, y solo el papel si se llama como la canción', () => {
    const texto = textoDeLaTab(
      {
        parts: [
          { ...parte('a', 'Mi riff', false), role: 'intro', notes: [nota] },
          { ...parte('b', 'La de la playa', false), role: 'estribillo', notes: [nota] },
        ],
      },
      { titulo: 'Mi riff', tonic: 0, mode: 'major', bpm: 92 },
      4,
    )!;

    expect(texto).toContain('\n\nIntro\n');
    expect(texto).toContain('Estribillo: La de la playa\n');
    expect(texto.match(/Mi riff/g)).toHaveLength(1);
  });

  it('el MIDI lleva una marca donde entra cada parte', () => {
    useArrangementStore.setState({
      arrangement: {
        parts: [
          parte('a', 'Estrofa', true),
          { ...parte('b', 'La de la playa', true), role: 'estribillo' },
        ],
      },
    });

    expect(descargarLaCancion()).toBe(true);

    const fichero = descargarBytes.mock.calls[0]![0] as Uint8Array;
    const texto = String.fromCharCode(...fichero);
    expect(texto).toContain('\u00ff\u0006\u0007Estrofa');
    expect(texto).toContain('Estribillo: La de la playa');
  });
});

describe('la tab de una canción guardada', () => {
  const RIFF: Song = {
    id: 'r',
    name: 'Riff de Sol',
    tonic: 7,
    mode: 'major',
    bpm: null,
    capo: 2,
    sections: [
      { name: 'Riff', degrees: [], lead: [[0, 0, 1, 3]] },
      { name: 'Coro', degrees: ['I'] },
    ],
    updatedAt: 1,
  };

  it('baja la que se vería al abrirla, con su nombre, su tonalidad y su capo', () => {
    expect(cancionConPunteo(RIFF)).toBe(true);
    expect(descargarLaTabDe(RIFF)).toBe(true);

    const [bytes, nombre] = descargarBytes.mock.calls[0]!;
    expect(nombre).toBe('riff-de-sol.txt');
    const texto = new TextDecoder().decode(bytes as Uint8Array);
    // Sin tempo decidido, no se dice.
    expect(texto.startsWith('Riff de Sol\nG mayor · Capo 2\n\nRiff\n')).toBe(true);
    expect(texto).not.toContain('Coro');
  });

  it('sin punteo no baja nada', () => {
    const sinPunteo: Song = { ...RIFF, sections: [{ name: 'Coro', degrees: ['I'] }] };
    expect(cancionConPunteo(sinPunteo)).toBe(false);
    expect(descargarLaTabDe(sinPunteo)).toBe(false);
    expect(descargarBytes).not.toHaveBeenCalled();
  });
});
