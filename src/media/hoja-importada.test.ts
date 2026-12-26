// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * alphaTab no corre aquí: pinta con medidas de un navegador de verdad, y jsdom
 * no las da. Lo que se prueba es lo que esta pieza le pide y cómo traduce lo que
 * él contesta, con un doble que habla como él. Que alphaTab pinta y sigue al
 * vídeo se mira en el navegador (`.claude/skills/arrancar/`).
 */

type Oyente = (dato: never) => void;

function emisor() {
  const oyentes = new Set<Oyente>();
  return {
    on: (oyente: Oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    dispara: (dato: unknown) => {
      for (const oyente of [...oyentes]) {
        oyente(dato as never);
      }
    },
  };
}

const PARTITURA = {
  title: 'La de prueba',
  artist: 'Nadie',
  tracks: [
    {
      index: 0,
      name: 'Guitarra',
      staves: [{ stringTuning: { tunings: [64, 59, 55, 50, 45, 40] } }],
    },
    { index: 1, name: 'Bajo', staves: [{ stringTuning: { tunings: [43, 38, 33, 28] } }] },
    // Como llega un MusicXML de solo pentagrama: una pauta sin cuerdas.
    { index: 2, name: 'Flauta', staves: [{ stringTuning: { tunings: [] } }] },
    // Como llega la batería de un Guitar Pro: con afinación y sin tablatura.
    {
      index: 3,
      name: 'Batería',
      staves: [{ isPercussion: true, stringTuning: { tunings: [64, 59, 55, 50, 45, 40] } }],
    },
  ],
  masterBars: new Array(32).fill(null),
};

interface Doble {
  elemento: HTMLElement;
  ajustes: Record<string, Record<string, unknown>>;
  salida: {
    handler: Record<string, unknown> | undefined;
    updatePosition: ReturnType<typeof vi.fn>;
  };
  conSalida: boolean;
  velocidad: number;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  renderTracks: ReturnType<typeof vi.fn>;
  updateSettings: ReturnType<typeof vi.fn>;
  render: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  midiLoaded: ReturnType<typeof emisor>;
  playerPositionChanged: ReturnType<typeof emisor>;
  playedBeatChanged: ReturnType<typeof emisor>;
  scoreLoaded: ReturnType<typeof emisor>;
  error: ReturnType<typeof emisor>;
}

const estado = vi.hoisted(() => ({
  ultimo: null as unknown,
  alCargar: 'bien' as 'bien' | 'mal',
  conSalida: true,
  exportado: null as unknown,
  pasos: null as unknown,
  tex: null as string | null,
}));

vi.mock('@coderline/alphatab', () => {
  class AlphaTabApi {
    settings = { display: { resources: {} as Record<string, unknown> } };
    midiLoaded = emisor();
    playerPositionChanged = emisor();
    playedBeatChanged = emisor();
    scoreLoaded = emisor();
    error = emisor();
    salida = { handler: undefined as Record<string, unknown> | undefined, updatePosition: vi.fn() };
    conSalida = estado.conSalida;
    tickCache = estado.pasos;
    velocidad = 1;
    play = vi.fn();
    pause = vi.fn();
    renderTracks = vi.fn();
    updateSettings = vi.fn();
    render = vi.fn();
    destroy = vi.fn();
    load = vi.fn(() => {
      if (estado.alCargar === 'bien') {
        this.scoreLoaded.dispara(PARTITURA);
      } else {
        this.error.dispara(new Error('no es una tablatura'));
      }
    });

    constructor(
      public elemento: HTMLElement,
      public ajustes: unknown,
    ) {
      estado.ultimo = this;
    }

    get player() {
      return this.conSalida ? { output: this.salida } : null;
    }

    get playbackSpeed() {
      return this.velocidad;
    }

    // Como el de verdad: cambiar la velocidad se lo dice a quien suena.
    set playbackSpeed(nueva: number) {
      this.velocidad = nueva;
      if (this.salida.handler !== undefined) {
        this.salida.handler['playbackRate'] = nueva;
      }
    }
  }

  return {
    AlphaTabApi,
    Settings: class {},
    model: { Color: { fromJson: (color: string) => `color(${color})` } },
    importer: {
      // Como el de verdad: se le da el texto y devuelve una partitura sin título.
      AlphaTexImporter: class {
        initFromString(tex: string) {
          estado.tex = tex;
        }
        readScore() {
          return { title: '', tracks: [{ index: 0, name: 'Acordes' }] };
        }
      },
      ScoreLoader: {
        loadScoreFromBytes: (bytes: Uint8Array) => {
          if (bytes.length === 0) {
            throw new Error('vacío');
          }
          return { ...PARTITURA, tracks: PARTITURA.tracks.map((pista) => ({ ...pista })) };
        },
      },
    },
    exporter: {
      Gp7Exporter: class {
        export(partitura: { tracks: unknown[] }) {
          estado.exportado = { ...partitura, tracks: [...partitura.tracks] };
          // Tres bytes por pista: así se puede probar lo que cabe.
          return new Uint8Array(3 * partitura.tracks.length).fill(7);
        }
      },
    },
  };
});

const { abrirLaHoja, hojaDeAcordes, MARGEN_DE_LA_MARCA, mirarElFichero, quedarseConLasQueCaben } =
  await import('./hoja-importada');

const COLORES = { cifras: '#111111', lineas: '#222222', barras: '#333333', apagado: '#444444' };
const FICHERO = new Uint8Array([1, 2, 3]);

let lienzo: HTMLElement;
let ventana: HTMLElement;
const medio = { irA: vi.fn(), ponerVelocidad: vi.fn() };

function doble(): Doble {
  return estado.ultimo as Doble;
}

function abrir(pista = 0) {
  return abrirLaHoja({ lienzo, ventana, fichero: FICHERO, pista, colores: COLORES, medio });
}

beforeEach(() => {
  estado.alCargar = 'bien';
  estado.conSalida = true;
  estado.exportado = null;
  estado.pasos = null;
  estado.tex = null;
  medio.irA.mockReset();
  medio.ponerVelocidad.mockReset();
  ventana = document.createElement('div');
  lienzo = document.createElement('div');
  ventana.append(lienzo);
});

describe('abrir una tablatura', () => {
  it('la pide como una tira de tablatura, sin sonido propio y sin hilos', async () => {
    await abrir();
    const { ajustes } = doble();

    expect(ajustes['core']?.['useWorkers']).toBe(false);
    expect(ajustes['display']).toMatchObject({ layoutMode: 'Horizontal', staveProfile: 'Tab' });
    expect(ajustes['player']).toMatchObject({
      playerMode: 'EnabledExternalMedia',
      scrollMode: 'Smooth',
      scrollElement: ventana,
      scrollOffsetX: -MARGEN_DE_LA_MARCA,
    });
    expect(ajustes['display']?.['resources']).toMatchObject({ mainGlyphColor: '#111111' });
  });

  it('carga el fichero con la pista pedida y cuenta lo que trae', async () => {
    const hoja = await abrir(1);

    expect(doble().load).toHaveBeenCalledWith(FICHERO, [1]);
    expect(hoja.titulo).toBe('La de prueba');
    expect(hoja.artista).toBe('Nadie');
    expect(hoja.compases).toBe(32);
    expect(hoja.pistas).toEqual([
      { indice: 0, nombre: 'Guitarra' },
      { indice: 1, nombre: 'Bajo' },
      { indice: 2, nombre: 'Flauta' },
      { indice: 3, nombre: 'Batería' },
    ]);
  });

  it('a una pista sin cuerdas se le pinta su pentagrama, que tablatura no tiene', async () => {
    await abrir(2);

    expect(doble().ajustes['display']).toMatchObject({ staveProfile: 'Score' });
  });

  it('a la batería también: trae afinación, pero tablatura no', async () => {
    await abrir(3);

    expect(doble().ajustes['display']).toMatchObject({ staveProfile: 'Score' });
  });

  it('una pista que no existe se deja a alphaTab, que es quien lo dice', async () => {
    await abrir(9);

    expect(doble().ajustes['display']).toMatchObject({ staveProfile: 'Tab' });
    expect(doble().load).toHaveBeenCalledWith(FICHERO, [9]);
  });

  it('pinta en una caja suya, y al cerrarse se la lleva', async () => {
    const hoja = await abrir();

    expect(lienzo.children).toHaveLength(1);
    expect(doble().elemento).toBe(lienzo.firstElementChild);

    hoja.destruir();

    expect(doble().destroy).toHaveBeenCalled();
    expect(lienzo.children).toHaveLength(0);
  });

  it('si el fichero no se deja leer, rechaza y no deja nada puesto', async () => {
    estado.alCargar = 'mal';

    await expect(abrir()).rejects.toThrow('no es una tablatura');
    expect(doble().destroy).toHaveBeenCalled();
    expect(lienzo.children).toHaveLength(0);
  });
});

describe('seguir al medio', () => {
  it('la duración es la que dice alphaTab al leer la música', async () => {
    const hoja = await abrir();
    expect(hoja.duracionMs()).toBe(0);

    doble().midiLoaded.dispara({ endTime: 64_000 });

    expect(hoja.duracionMs()).toBe(64_000);
    expect(doble().salida.handler?.['backingTrackDuration']).toBe(64_000);
  });

  it('seguir le dice a alphaTab que se mueva o se quede, sin arrancar ni parar a nadie', async () => {
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });

    hoja.seguir(true);
    hoja.seguir(false);
    const manos = doble().salida.handler as { play: () => void; pause: () => void };
    manos.play();
    manos.pause();

    expect(doble().play).toHaveBeenCalledTimes(1);
    expect(doble().pause).toHaveBeenCalledTimes(1);
    expect(medio.irA).not.toHaveBeenCalled();
  });

  it('la posición se le pasa tal cual a velocidad normal', async () => {
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });

    hoja.ponerEn(12_000);

    expect(doble().salida.updatePosition).toHaveBeenCalledWith(12_000);
  });

  it('a media velocidad, alphaTab cuenta el doble y aquí se le traduce', async () => {
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });

    hoja.ponerVelocidad(0.5);
    hoja.ponerEn(12_000);

    expect(medio.ponerVelocidad).toHaveBeenCalledWith(0.5);
    expect(doble().salida.updatePosition).toHaveBeenCalledWith(24_000);
    expect(doble().salida.handler?.['playbackRate']).toBe(0.5);
    expect(doble().salida.handler?.['backingTrackDuration']).toBe(128_000);
  });

  it('cuando alphaTab pide ir a un sitio —un clic en la tablatura—, se le pide al medio en su tiempo', async () => {
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });
    hoja.ponerVelocidad(0.5);

    (doble().salida.handler as { seekTo: (ms: number) => void }).seekTo(24_000);

    expect(medio.irA).toHaveBeenCalledWith(12_000);
  });

  it('avisa del compás que suena y de por dónde va', async () => {
    const hoja = await abrir();
    const aviso = vi.fn();
    const dejar = hoja.alMoverse(aviso);

    doble().playerPositionChanged.dispara({ currentTime: 9000 });
    doble().playedBeatChanged.dispara({ voice: { bar: { index: 4 } } });
    dejar();
    doble().playedBeatChanged.dispara({ voice: { bar: { index: 5 } } });

    expect(aviso).toHaveBeenCalledTimes(1);
    expect(aviso).toHaveBeenCalledWith({ compas: 5, ms: 9000 });
  });

  it('si alphaTab no tiene reproductor, poner la posición no rompe', async () => {
    estado.conSalida = false;
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });

    expect(() => hoja.ponerEn(5000)).not.toThrow();
  });
});

describe('lo demás', () => {
  it('cambiar de pista repinta con esa, y una que no existe se ignora', async () => {
    const hoja = await abrir();

    hoja.elegirPista(1);
    hoja.elegirPista(9);

    expect(doble().renderTracks).toHaveBeenCalledTimes(1);
    expect(doble().renderTracks).toHaveBeenCalledWith([PARTITURA.tracks[1]]);
  });

  it('pintar con otros colores los cambia todos y repinta', async () => {
    const hoja = await abrir();

    hoja.pintarCon({ cifras: '#aaaaaa', lineas: '#bbbbbb', barras: '#cccccc', apagado: '#dddddd' });

    expect((doble() as unknown as { settings: unknown }).settings).toEqual({
      display: {
        resources: {
          mainGlyphColor: 'color(#aaaaaa)',
          staffLineColor: 'color(#bbbbbb)',
          barSeparatorColor: 'color(#cccccc)',
          barNumberColor: 'color(#dddddd)',
          secondaryGlyphColor: 'color(#dddddd)',
          scoreInfoColor: 'color(#dddddd)',
        },
      },
    });
    expect(doble().updateSettings).toHaveBeenCalled();
    expect(doble().render).toHaveBeenCalled();
  });
});

describe('lo que alphaTab pide al medio', () => {
  it('el que pide al pararse, para volver al golpe que sonaba, no llega', async () => {
    const hoja = await abrir();
    doble().midiLoaded.dispara({ endTime: 64_000 });
    const manos = doble().salida.handler as { seekTo: (ms: number) => void };
    doble().pause.mockImplementation(() => manos.seekTo(3500));

    hoja.seguir(false);

    expect(medio.irA).not.toHaveBeenCalled();
    manos.seekTo(9000);
    expect(medio.irA).toHaveBeenCalledWith(9000);
  });
});

describe('cuándo suena cada compás', () => {
  it('antes de que alphaTab lea la música no hay ninguno', async () => {
    const hoja = await abrir();

    expect(hoja.compasesEnMs()).toEqual([]);
  });

  it('salen de las pasadas que cuenta alphaTab, con su tempo', async () => {
    estado.pasos = {
      masterBars: [
        { masterBar: { index: 0 }, start: 0, end: 3840, tempoChanges: [{ tick: 0, tempo: 120 }] },
        { masterBar: { index: 1 }, start: 3840, end: 7680, tempoChanges: [] },
      ],
    };
    const hoja = await abrir();

    const tiempos = hoja.compasesEnMs();

    expect(tiempos).toHaveLength(32);
    expect(tiempos.slice(0, 3)).toEqual([
      { inicioMs: 0, finMs: 2000 },
      { inicioMs: 2000, finMs: 4000 },
      null,
    ]);
  });
});

describe('mirar un fichero sin pintarlo', () => {
  it('dice el título, el artista y las pistas', async () => {
    expect(await mirarElFichero(FICHERO)).toEqual({
      titulo: 'La de prueba',
      artista: 'Nadie',
      pistas: [
        { indice: 0, nombre: 'Guitarra' },
        { indice: 1, nombre: 'Bajo' },
        { indice: 2, nombre: 'Flauta' },
        { indice: 3, nombre: 'Batería' },
      ],
    });
  });

  it('rechaza lo que no es una tablatura', async () => {
    await expect(mirarElFichero(new Uint8Array())).rejects.toThrow();
  });
});

describe('quedarse con las pistas que caben', () => {
  const exportadas = () => (estado.exportado as typeof PARTITURA).tracks.map((una) => una.name);

  it('si caben todas van todas, la elegida la primera', async () => {
    const cabe = await quedarseConLasQueCaben(FICHERO, 1, 100);

    expect(cabe.guardadas).toBe(cabe.total);
    expect(cabe.fichero).toHaveLength(3 * cabe.total);
    expect(exportadas()[0]).toBe('Bajo');
    expect((estado.exportado as typeof PARTITURA).tracks.map((una) => una.index)).toEqual(
      exportadas().map((_, indice) => indice),
    );
  });

  it('si no caben se sueltan desde el final, y la elegida va aunque no quepa', async () => {
    const dos = await quedarseConLasQueCaben(FICHERO, 0, 6);
    expect(dos.guardadas).toBe(2);
    expect(dos.fichero).toHaveLength(6);

    const una = await quedarseConLasQueCaben(FICHERO, 1, 0);
    expect(una.guardadas).toBe(1);
    expect(exportadas()).toEqual(['Bajo']);
  });

  it('si la pista no existe, devuelve el fichero como vino', async () => {
    const cabe = await quedarseConLasQueCaben(FICHERO, 9, 100);
    expect(cabe.fichero).toBe(FICHERO);
    expect(estado.exportado).toBeNull();
  });
});

describe('escribir una hoja de acordes', () => {
  const DO = [null, 3, 2, 0, 1, 0];

  it('la escribe en alphaTex, pulso a pulso, y la devuelve como Guitar Pro con su título', async () => {
    const bytes = await hojaDeAcordes({
      titulo: 'Mi "ensayo"',
      bpm: 96,
      pulsosPorCompas: 4,
      pulsos: [
        { trastes: null },
        { trastes: DO, cifrado: 'C' },
        { trastes: DO },
        { trastes: DO },
        { trastes: null, cifrado: 'Am"\\?' },
      ],
    });

    expect(estado.tex).toBe(
      [
        '\\tempo 96',
        '\\track "Acordes" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2)',
        '\\ts (4 4)',
        // La sexta es la cuerda 6 y la primera la 1; la muda no se escribe.
        'r.4 (3.5 2.4 0.3 1.2 0.1).4 {ch "C"} (3.5 2.4 0.3 1.2 0.1).4 (3.5 2.4 0.3 1.2 0.1).4 | r.4 {ch "Am?"}',
      ].join('\n'),
    );
    // El título no va en el texto: se pone en la partitura, sin escapar nada.
    expect((estado.exportado as { title: string }).title).toBe('Mi "ensayo"');
    expect(bytes).toHaveLength(3);
  });

  it('abre con un compás corto si lo oído entra a mitad de compás', async () => {
    await hojaDeAcordes({
      titulo: 'Con anacrusa',
      bpm: 120,
      pulsosPorCompas: 4,
      anacrusa: 2,
      pulsos: [
        { trastes: DO, cifrado: 'C' },
        { trastes: DO },
        { trastes: null },
        { trastes: null },
        { trastes: null },
        { trastes: null },
      ],
    });

    expect(String(estado.tex).split('\n')[3]).toBe(
      '\\ac (3.5 2.4 0.3 1.2 0.1).4 {ch "C"} (3.5 2.4 0.3 1.2 0.1).4 | r.4 r.4 r.4 r.4',
    );
  });

  it('a tres por cuatro pone su cifra y parte cada tres pulsos', async () => {
    await hojaDeAcordes({
      titulo: 'Un vals',
      bpm: 120,
      pulsosPorCompas: 3,
      pulsos: [{ trastes: null }, { trastes: null }, { trastes: null }, { trastes: null }],
    });

    const lineas = String(estado.tex).split('\n');
    expect(lineas[2]).toBe('\\ts (3 4)');
    expect(lineas[3]).toBe('r.4 r.4 r.4 | r.4');
  });

  it('a seis por ocho pone su cifra, el tempo en negras y cada pulso con puntillo (adr/0306)', async () => {
    await hojaDeAcordes({
      titulo: 'Una balada',
      bpm: 80,
      pulsosPorCompas: 2,
      compuesto: true,
      anacrusa: 1,
      pulsos: [{ trastes: null }, { trastes: DO, cifrado: 'C' }, { trastes: DO }],
    });

    const lineas = String(estado.tex).split('\n');
    expect(lineas[0]).toBe('\\tempo 120');
    expect(lineas[2]).toBe('\\ts (6 8)');
    expect(lineas[3]).toBe(
      '\\ac r.4 {d} | (3.5 2.4 0.3 1.2 0.1).4 {d ch "C"} (3.5 2.4 0.3 1.2 0.1).4 {d}',
    );
  });
});
