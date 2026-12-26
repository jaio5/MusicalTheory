/**
 * Una tablatura abierta desde un fichero de fuera —Guitar Pro o MusicXML— y
 * pintada como una tira que corre.
 *
 * Quien lee el fichero y quien lo pinta es **alphaTab** (MPL-2.0, adr/0207), que
 * pesa más de un megabyte: por eso se pide con `import()` aquí dentro y no
 * arriba del fichero, y solo lo paga quien abre una canción.
 *
 * alphaTab trae un sintetizador y no se usa: aquí lo que suena es el vídeo.
 * Se le pone en su modo de «medio externo», en el que él no hace sonar nada y
 * solo pregunta por dónde va quien suena. Ese alguien es `MedioQueSuena`, y
 * habla **en el tiempo de la tablatura**: traducir de la hora del vídeo a la de
 * la tablatura es cosa de quien monta las dos piezas, no de esta.
 *
 * Sin hilos (`useWorkers: false`): los hilos de alphaTab se cargan desde un
 * `blob:` y la política de contenido de esta aplicación no deja, ni falta que
 * hace para una pista de tablatura.
 */

import type { AlphaTabApi, json, synth } from '@coderline/alphatab';

import { tiemposDeLosCompases, type TiempoDeCompas } from '@core/tutorial';

/** Dónde está la fuente de los signos, servida desde aquí (`public/`). */
const FUENTE_DE_SIGNOS = '/alphatab/font/Bravura.woff2';

/** A qué distancia del borde izquierdo se queda la marca, en píxeles. */
export const MARGEN_DE_LA_MARCA = 96;

export interface PistaDeLaHoja {
  readonly indice: number;
  readonly nombre: string;
}

/** Quien suena mientras la tablatura pasa. Todo en milisegundos de la tablatura. */
export interface MedioQueSuena {
  irA(ms: number): void;
  ponerVelocidad(velocidad: number): void;
}

export interface ColoresDeLaHoja {
  readonly cifras: string;
  readonly lineas: string;
  readonly barras: string;
  readonly apagado: string;
}

export interface PorDondeVa {
  /** El compás que suena, contando desde uno. */
  readonly compas: number;
  readonly ms: number;
}

export interface HojaImportada {
  readonly titulo: string;
  readonly artista: string;
  readonly pistas: readonly PistaDeLaHoja[];
  readonly compases: number;
  /** Lo que dura la tablatura a su tempo, en milisegundos. */
  duracionMs(): number;
  /**
   * Cuándo empieza y acaba cada compás, en milisegundos de la tablatura. Vacío
   * hasta que alphaTab ha leído la música, y nulo el compás que no suena nunca.
   */
  compasesEnMs(): readonly (TiempoDeCompas | null)[];
  elegirPista(indice: number): void;
  /**
   * Que la marca siga al medio, o deje de seguirlo. **No arranca ni para nada**:
   * quien suena manda, y esto solo le dice a alphaTab que se mueva con él.
   */
  seguir(suena: boolean): void;
  /** El medio dice por dónde va. Se llama en cada fotograma mientras suena. */
  ponerEn(ms: number): void;
  ponerVelocidad(velocidad: number): void;
  pintarCon(colores: ColoresDeLaHoja): void;
  alMoverse(aviso: (donde: PorDondeVa) => void): () => void;
  destruir(): void;
}

export interface ParaAbrirLaHoja {
  /** Donde se pinta. */
  readonly lienzo: HTMLElement;
  /** Quien se desplaza: el padre del lienzo con `overflow-x`. */
  readonly ventana: HTMLElement;
  readonly fichero: Uint8Array;
  readonly pista: number;
  readonly colores: ColoresDeLaHoja;
  readonly medio: MedioQueSuena;
}

function ajustes(para: ParaAbrirLaHoja, conTablatura: boolean): json.SettingsJson {
  return {
    core: {
      useWorkers: false,
      smuflFontSources: new Map([['woff2', FUENTE_DE_SIGNOS]]),
    },
    display: {
      layoutMode: 'Horizontal',
      staveProfile: conTablatura ? 'Tab' : 'Score',
      scale: 1.25,
      resources: {
        mainGlyphColor: para.colores.cifras,
        staffLineColor: para.colores.lineas,
        barSeparatorColor: para.colores.barras,
        barNumberColor: para.colores.apagado,
        secondaryGlyphColor: para.colores.apagado,
        scoreInfoColor: para.colores.apagado,
      },
    },
    notation: {
      // El título ya lo dice la pantalla, y en una tira ocuparía el principio.
      elements: new Map([
        ['ScoreTitle', false],
        ['ScoreSubTitle', false],
        ['ScoreArtist', false],
        ['ScoreAlbum', false],
        ['ScoreWords', false],
        ['ScoreMusic', false],
        ['ScoreWordsAndMusic', false],
        ['ScoreCopyright', false],
        ['GuitarTuning', false],
        ['TrackNames', false],
        ['ChordDiagrams', false],
        // Los matices van debajo del pentagrama y en una tira se cortan; aquí se sigue el vídeo.
        ['EffectDynamics', false],
      ]),
    },
    player: {
      playerMode: 'EnabledExternalMedia',
      enableCursor: true,
      enableAnimatedBeatCursor: true,
      enableUserInteraction: true,
      scrollMode: 'Smooth',
      scrollElement: para.ventana,
      scrollOffsetX: -MARGEN_DE_LA_MARCA,
      nativeBrowserSmoothScroll: false,
    },
  };
}

/**
 * Abre el fichero y lo deja pintado. Rechaza si no es una tablatura que
 * alphaTab sepa leer.
 */
export async function abrirLaHoja(para: ParaAbrirLaHoja): Promise<HojaImportada> {
  const alphaTab = await import('@coderline/alphatab');
  /*
    alphaTab se queda con el elemento que se le da y al destruirse lo vacía. Con
    dos hojas abriéndose a la vez sobre el mismo —lo que hace React al montar dos
    veces en desarrollo, o quien cambia de pista deprisa—, la que se cierra se
    llevaba por delante lo pintado por la otra. Cada una pinta en una caja suya.
  */
  /*
    Una pista sin cuerdas —un MusicXML de solo pentagrama, una batería— no tiene
    tablatura que pintar: pedírsela a alphaTab deja la tira en blanco y un error
    en la consola. Se mira antes, y a esa pista se le pinta su pentagrama. Leer el
    fichero dos veces cuesta poco al lado de pintarlo.
  */
  const pista = alphaTab.importer.ScoreLoader.loadScoreFromBytes(para.fichero).tracks[para.pista];
  // La batería de un Guitar Pro trae afinación y no por eso tiene tablatura.
  const conTablatura =
    pista === undefined ||
    pista.staves.some((pauta) => !pauta.isPercussion && pauta.stringTuning.tunings.length > 0);
  const caja = document.createElement('div');
  para.lienzo.append(caja);
  const api: AlphaTabApi = new alphaTab.AlphaTabApi(caja, ajustes(para, conTablatura));
  const cerrar = (): void => {
    api.destroy();
    caja.remove();
  };
  const avisos = new Set<(donde: PorDondeVa) => void>();
  let duracion = 0;
  let ms = 0;
  /*
    alphaTab cuenta su tiempo «a la velocidad a la que va»: a media velocidad, su
    segundo cuatro es el segundo dos de la tablatura. Con puntos de sincronía
    hace él la cuenta; sin ellos —nuestro caso— no, así que se hace aquí, en las
    dos direcciones, y fuera de esta pieza todo es tiempo de la tablatura.
  */
  let velocidad = 1;
  /*
    Al pararse, alphaTab se recoloca en el golpe que sonaba y **le pide al medio
    que vaya ahí**. Con un vídeo eso deshace cualquier salto: YouTube se para un
    instante a cargar después de cada uno, alphaTab lo oye como una pausa y lo
    devuelve a donde estaba —repetir un trozo no volvía nunca al principio—. Lo
    que pide mientras se le para no se le pasa a nadie: manda el vídeo.
  */
  let parando = false;

  const salida = (): synth.IExternalMediaSynthOutput | null =>
    (api.player?.output as synth.IExternalMediaSynthOutput | undefined) ?? null;

  const enganchar = (): void => {
    const sale = salida();
    if (sale === null) {
      return;
    }
    sale.handler = {
      get backingTrackDuration() {
        return duracion / velocidad;
      },
      get playbackRate() {
        return velocidad;
      },
      set playbackRate(nueva: number) {
        velocidad = nueva;
        para.medio.ponerVelocidad(nueva);
      },
      // El volumen lo lleva el propio vídeo, con su mando.
      masterVolume: 1,
      seekTo: (hasta: number) => {
        if (!parando) {
          para.medio.irA(hasta * velocidad);
        }
      },
      /*
        alphaTab pide arrancar y parar por su cuenta —al llegar al final de la
        tablatura, por ejemplo— y aquí no se le hace caso: el vídeo tiene su
        final, sus pausas para cargar y su propio botón, y una tablatura que lo
        parase al acabarse cortaría el último acorde que aún suena.
      */
      play: () => {},
      pause: () => {},
    };
  };

  api.midiLoaded.on((e) => {
    duracion = e.endTime;
    enganchar();
  });
  api.playerPositionChanged.on((e) => {
    ms = e.currentTime * velocidad;
  });
  api.playedBeatChanged.on((tiempo) => {
    const donde = { compas: tiempo.voice.bar.index + 1, ms };
    for (const aviso of avisos) {
      aviso(donde);
    }
  });

  const partitura = await new Promise<NonNullable<AlphaTabApi['score']>>((vale, falla) => {
    const quitar = api.scoreLoaded.on((leida) => {
      quitar();
      vale(leida);
    });
    api.error.on((error) => falla(error));
    api.load(para.fichero, [para.pista]);
  }).catch((error: unknown) => {
    cerrar();
    throw error;
  });

  return {
    titulo: partitura.title,
    artista: partitura.artist,
    pistas: partitura.tracks.map((pista) => ({ indice: pista.index, nombre: pista.name })),
    compases: partitura.masterBars.length,
    duracionMs: () => duracion,
    compasesEnMs: () =>
      tiemposDeLosCompases(
        (api.tickCache?.masterBars ?? []).map((paso) => ({
          compas: paso.masterBar.index,
          inicioTick: paso.start,
          finTick: paso.end,
          tempos: paso.tempoChanges.map((cambio) => ({ tick: cambio.tick, bpm: cambio.tempo })),
        })),
        api.tickCache === null ? 0 : partitura.masterBars.length,
      ),
    elegirPista: (indice) => {
      const pista = partitura.tracks[indice];
      if (pista !== undefined) {
        api.renderTracks([pista]);
      }
    },
    seguir: (suena) => {
      if (suena) {
        api.play();
      } else {
        parando = true;
        api.pause();
        parando = false;
      }
    },
    ponerEn: (hasta) => salida()?.updatePosition(hasta / velocidad),
    ponerVelocidad: (nueva) => {
      api.playbackSpeed = nueva;
    },
    pintarCon: (colores) => {
      const recursos = api.settings.display.resources;
      recursos.mainGlyphColor = alphaTab.model.Color.fromJson(colores.cifras)!;
      recursos.staffLineColor = alphaTab.model.Color.fromJson(colores.lineas)!;
      recursos.barSeparatorColor = alphaTab.model.Color.fromJson(colores.barras)!;
      recursos.barNumberColor = alphaTab.model.Color.fromJson(colores.apagado)!;
      recursos.secondaryGlyphColor = alphaTab.model.Color.fromJson(colores.apagado)!;
      recursos.scoreInfoColor = alphaTab.model.Color.fromJson(colores.apagado)!;
      api.updateSettings();
      api.render();
    },
    alMoverse: (aviso) => {
      avisos.add(aviso);
      return () => {
        avisos.delete(aviso);
      };
    },
    destruir: () => {
      avisos.clear();
      cerrar();
    },
  };
}

export interface LoQueTraeElFichero {
  readonly titulo: string;
  readonly artista: string;
  readonly pistas: readonly PistaDeLaHoja[];
}

/**
 * Qué hay dentro de un fichero, sin pintarlo: para elegir la pista antes de
 * abrir nada. Rechaza si alphaTab no lo sabe leer.
 */
export async function mirarElFichero(fichero: Uint8Array): Promise<LoQueTraeElFichero> {
  const alphaTab = await import('@coderline/alphatab');
  const partitura = alphaTab.importer.ScoreLoader.loadScoreFromBytes(fichero);
  return {
    titulo: partitura.title,
    artista: partitura.artist,
    pistas: partitura.tracks.map((pista) => ({ indice: pista.index, nombre: pista.name })),
  };
}

export interface ParaEscribirAcordes {
  readonly titulo: string;
  readonly bpm: number;
  readonly pulsosPorCompas: number;
  /**
   * El pulso es una negra con puntillo y el compás se cifra en corcheas: con dos
   * pulsos, un seis por ocho (adr/0306). `bpm` cuenta esos pulsos y tiene que ser
   * par: el fichero guarda negras enteras, y cada pulso es negra y media.
   */
  readonly compuesto?: boolean;
  /** Cuántos pulsos lleva el compás corto del principio, si lo oído entra a mitad de compás (adr/0289). */
  readonly anacrusa?: number;
  /** Un pulso cada uno: los trastes de la sexta a la primera —nulo, la muda— o nulo si es silencio. */
  readonly pulsos: readonly {
    readonly trastes: readonly (number | null)[] | null;
    readonly cifrado?: string;
  }[];
}

/** Un pulso en alphaTex: negra —con puntillo en compás compuesto—, con las cuerdas contadas desde la primera. */
function pulsoEnTex(pulso: ParaEscribirAcordes['pulsos'][number], compuesto: boolean): string {
  const notas = (pulso.trastes ?? []).flatMap((traste, cuerda, todas) =>
    traste === null ? [] : [`${traste}.${todas.length - cuerda}`],
  );
  const golpe = notas.length === 0 ? 'r.4' : `(${notas.join(' ')}).4`;
  // Las comillas no caben en un cifrado; se quitan por si acaso, que cerrarían el texto.
  const efectos = [
    ...(compuesto ? ['d'] : []),
    ...(pulso.cifrado === undefined ? [] : [`ch "${pulso.cifrado.replace(/["\\]/g, '')}"`]),
  ];
  return efectos.length === 0 ? golpe : `${golpe} {${efectos.join(' ')}}`;
}

/**
 * Una hoja de acordes escrita aquí —la que sale de oír un fichero propio,
 * adr/0242— como Guitar Pro, para que se abra, se guarde y corra igual que una
 * traída de fuera.
 *
 * Se escribe en alphaTex, que es el texto que alphaTab sabe leer, y él la pasa a
 * Guitar Pro. El título se pone después y no en el texto: es de quien sube el
 * fichero y ahí habría que escaparlo.
 */
export async function hojaDeAcordes(para: ParaEscribirAcordes): Promise<Uint8Array> {
  const alphaTab = await import('@coderline/alphatab');
  const anacrusa = para.anacrusa ?? 0;
  const compuesto = para.compuesto === true;
  const enTex = (pulso: ParaEscribirAcordes['pulsos'][number]): string =>
    pulsoEnTex(pulso, compuesto);
  const compases: string[] = [];
  if (anacrusa > 0) {
    // `\ac` le dice a alphaTab que el primer compás es más corto que lo que marca.
    compases.push(`\\ac ${para.pulsos.slice(0, anacrusa).map(enTex).join(' ')}`);
  }
  for (let i = anacrusa; i < para.pulsos.length; i += para.pulsosPorCompas) {
    compases.push(
      para.pulsos
        .slice(i, i + para.pulsosPorCompas)
        .map(enTex)
        .join(' '),
    );
  }
  const tex = [
    // El tempo del fichero cuenta negras: una negra con puntillo es negra y media.
    `\\tempo ${compuesto ? para.bpm * 1.5 : para.bpm}`,
    `\\track "Acordes" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2)`,
    compuesto ? `\\ts (${para.pulsosPorCompas * 3} 8)` : `\\ts (${para.pulsosPorCompas} 4)`,
    compases.join(' | '),
  ].join('\n');
  const lector = new alphaTab.importer.AlphaTexImporter();
  lector.initFromString(tex, new alphaTab.Settings());
  const partitura = lector.readScore();
  partitura.title = para.titulo;
  return new alphaTab.exporter.Gp7Exporter().export(partitura, new alphaTab.Settings());
}

export interface LoQueCabe {
  /** Un Guitar Pro con las pistas que caben, la elegida la primera. */
  readonly fichero: Uint8Array;
  /** Cuántas pistas lleva, y cuántas traía el fichero. */
  readonly guardadas: number;
  readonly total: number;
}

/**
 * El mismo fichero con **las pistas que caben** en `maxBytes`, la elegida la
 * primera, como Guitar Pro (adr/0240).
 *
 * Es lo que se guarda en la cuenta. Una canción entera con su batería, su bajo y
 * sus tres guitarras puede pesar más de lo que cabe en una petición: van la que
 * se toca y, detrás, las demás en su orden hasta donde quepan, y se sueltan desde
 * el final. La elegida va siempre, quepa o no: quien llama mide y lo dice.
 * Devuelve el fichero tal cual si la pista no existe.
 */
export async function quedarseConLasQueCaben(
  fichero: Uint8Array,
  pista: number,
  maxBytes: number,
): Promise<LoQueCabe> {
  const alphaTab = await import('@coderline/alphatab');
  const partitura = alphaTab.importer.ScoreLoader.loadScoreFromBytes(fichero);
  const todas = partitura.tracks;
  const elegida = todas[pista];
  if (elegida === undefined) {
    return { fichero, guardadas: todas.length, total: todas.length };
  }
  const orden = [elegida, ...todas.filter((una) => una !== elegida)];
  for (let cuantas = orden.length; ; cuantas -= 1) {
    partitura.tracks = orden.slice(0, cuantas);
    partitura.tracks.forEach((una, indice) => {
      una.index = indice;
    });
    const bytes = new alphaTab.exporter.Gp7Exporter().export(partitura, new alphaTab.Settings());
    if (bytes.length <= maxBytes || cuantas === 1) {
      return { fichero: bytes, guardadas: cuantas, total: orden.length };
    }
  }
}
