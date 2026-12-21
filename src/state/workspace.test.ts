// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { TODAS_LAS_PISTAS } from '@core/music';

import {
  DEFAULT_BANCO,
  DEFAULT_PREFERENCES,
  escalaDeLaTonalidad,
  loadPreferences,
  parsePreferences,
  REPARTOS_DE_FABRICA,
  BANDA_DE_FABRICA,
  VOLUMEN_DE_OIRME_DE_FABRICA,
  VOLUMEN_ENTERO,
  volumenDeLaPista,
} from './workspace';

describe('Preferencias', () => {
  it('recupera estilo, escala y afinación', () => {
    expect(parsePreferences({ styleId: 'blues', scaleId: 'dorian', tuningId: 'dropD' })).toEqual({
      styleId: 'blues',
      scaleId: 'dorian',
      tuningId: 'dropD',
      pinnedKey: null,
      banco: DEFAULT_BANCO,
      microfono: null,
      banda: BANDA_DE_FABRICA,
      entradaDelEstudioOculta: false,
      canalDeEntrada: 'mezcla',
      volumenDeOirme: VOLUMEN_DE_OIRME_DE_FABRICA,
      bpm: 100,
      beatsPerBar: 4,
    });
  });

  it('el tempo y el compás de la canción: los que se pueden poner, o los de fábrica (adr/0243)', () => {
    expect(parsePreferences({ bpm: 140, beatsPerBar: 3 })).toMatchObject({
      bpm: 140,
      beatsPerBar: 3,
    });
    // Un tempo fuera de lo que se puede poner se acota; lo que no es un número, de fábrica.
    expect(parsePreferences({ bpm: 5000 }).bpm).toBe(300);
    for (const raro of ['140', Number.NaN, null]) {
      expect(parsePreferences({ bpm: raro }).bpm).toBe(100);
    }
    for (const raro of [5, 0, '3', null]) {
      expect(parsePreferences({ beatsPerBar: raro }).beatsPerBar).toBe(4);
    }
  });

  it('el volumen de oírse: entre 0 y 1, o el de fábrica (adr/0189)', () => {
    expect(parsePreferences({ volumenDeOirme: 0.4 }).volumenDeOirme).toBe(0.4);
    expect(parsePreferences({ volumenDeOirme: 0 }).volumenDeOirme).toBe(0);
    for (const raro of [1.5, -0.1, Number.NaN, '0.5', null]) {
      expect(parsePreferences({ volumenDeOirme: raro }).volumenDeOirme).toBe(
        VOLUMEN_DE_OIRME_DE_FABRICA,
      );
    }
  });

  it('el canal de la entrada: uno de los tres, o la mezcla', () => {
    expect(parsePreferences({ canalDeEntrada: 'canal-2' }).canalDeEntrada).toBe('canal-2');
    expect(parsePreferences({ canalDeEntrada: 'canal-3' }).canalDeEntrada).toBe('mezcla');
    expect(parsePreferences({ canalDeEntrada: 2 }).canalDeEntrada).toBe('mezcla');
  });

  it('recupera la banda, interruptor a interruptor', () => {
    const banda = {
      encendida: true,
      pistas: { bateria: true, bajo: false, acompanamiento: true },
      volumenes: { bateria: 0.4, bajo: 1, acompanamiento: 0 },
    };

    expect(parsePreferences({ banda }).banda).toEqual(banda);
  });

  it('el volumen de cada pista: entre 0 y 1, o entero (adr/0244)', () => {
    const guardada = (volumenes: unknown) =>
      parsePreferences({ banda: { encendida: true, volumenes } }).banda;

    // Lo guardado antes de que hubiera volúmenes suena entero.
    expect(parsePreferences({ banda: { encendida: true } }).banda.volumenes).toEqual(
      VOLUMEN_ENTERO,
    );
    for (const raro of ['fuerte', [0.5], null]) {
      expect(guardada(raro).volumenes).toEqual(VOLUMEN_ENTERO);
    }
    expect(guardada({ bateria: 1.5, bajo: -1, acompanamiento: '0.5' }).volumenes).toEqual(
      VOLUMEN_ENTERO,
    );
    expect(guardada({ bajo: 0.25 }).volumenes).toEqual({ ...VOLUMEN_ENTERO, bajo: 0.25 });
    expect(volumenDeLaPista(guardada({ bajo: 0.25 }), 'bajo')).toBe(0.25);
    // Una banda escrita sin volúmenes —las de antes— suena entera.
    expect(volumenDeLaPista({ encendida: true, pistas: TODAS_LAS_PISTAS }, 'bateria')).toBe(1);
  });

  it('de la banda, lo que no es un si o un no se queda de fabrica', () => {
    expect(parsePreferences({ banda: 'rock' }).banda).toEqual(BANDA_DE_FABRICA);
    expect(parsePreferences({ banda: [true] }).banda).toEqual(BANDA_DE_FABRICA);
    expect(parsePreferences({ banda: { encendida: 'si', pistas: [false] } }).banda).toEqual(
      BANDA_DE_FABRICA,
    );
    expect(
      parsePreferences({ banda: { encendida: true, pistas: { bajo: 0, bateria: false } } }).banda,
    ).toEqual({
      encendida: true,
      pistas: { bateria: false, bajo: true, acompanamiento: true },
      volumenes: VOLUMEN_ENTERO,
    });
    expect(parsePreferences({ banda: { pistas: null } }).banda).toEqual(BANDA_DE_FABRICA);
  });

  it('la entrada del estudio solo se queda oculta con un sí', () => {
    expect(parsePreferences({ entradaDelEstudioOculta: true }).entradaDelEstudioOculta).toBe(true);
    expect(parsePreferences({ entradaDelEstudioOculta: 'true' }).entradaDelEstudioOculta).toBe(
      false,
    );
  });

  /**
   * El micrófono se guarda por su identificador y su nombre, que no se pueden
   * comprobar al leer: la lista llega después y sin permiso viene vacía. Se mira
   * la forma, y lo que no esté conectado lo resuelve quien abre el micro.
   */
  it('recupera el micrófono elegido, si parece uno', () => {
    expect(
      parsePreferences({ microfono: { id: 'scarlett', nombre: 'Scarlett 2i2' } }).microfono,
    ).toEqual({
      id: 'scarlett',
      nombre: 'Scarlett 2i2',
    });
    // Sin nombre que valga se guarda sin él: se eligió antes de dar permiso.
    expect(parsePreferences({ microfono: { id: 'scarlett', nombre: 7 } }).microfono).toEqual({
      id: 'scarlett',
      nombre: '',
    });
    expect(parsePreferences({ microfono: 'scarlett' }).microfono).toBeNull();
    expect(parsePreferences({ microfono: { id: '' } }).microfono).toBeNull();
    expect(parsePreferences({ microfono: { id: 'x'.repeat(257) } }).microfono).toBeNull();
    expect(parsePreferences({ microfono: [] }).microfono).toBeNull();
  });

  /**
   * Y la tonalidad, que llegó tarde y era la que más falta hacía: sin ella no
   * hay acordes, ni escala que enseñar, ni preguntas que generar, así que las
   * cinco pantallas volvían a pedirla en cada recarga.
   */
  it('recupera la tonalidad que habías dejado puesta', () => {
    expect(parsePreferences({ pinnedKey: { tonic: 7, mode: 'minor' } }).pinnedKey).toEqual({
      tonic: 7,
      mode: 'minor',
    });
  });

  /**
   * La tonalidad se comprueba de verdad, a diferencia del estilo o la escala.
   *
   * Esos son cadenas que, si están mal, dejan un desplegable sin seleccionar y
   * poco más. Una tónica fuera de 0-11 se cuela en `scaleNotes`, en la rueda y en
   * el generador de preguntas, y de ahí sale una pantalla rota con un `NaN` en
   * medio. Lo que no cuadra se descarta y se vuelve a seguir la detección.
   */
  it.each([
    ['una tónica fuera de la octava', { tonic: 12, mode: 'major' }],
    ['una tónica negativa', { tonic: -1, mode: 'major' }],
    ['una tónica con decimales', { tonic: 3.5, mode: 'major' }],
    ['un modo que no existe', { tonic: 0, mode: 'frigio' }],
    ['una tónica que no es número', { tonic: '0', mode: 'major' }],
    ['un objeto vacío', {}],
    ['una lista', [0, 'major']],
    ['texto suelto', 'C mayor'],
  ])('descarta %s y vuelve a la detección', (_que, guardado) => {
    expect(parsePreferences({ pinnedKey: guardado }).pinnedKey).toBeNull();
  });

  /**
   * Bastaba con que fuera texto, y una escala que ya no existe llegaba al
   * mástil y tumbaba `/componer` entera en cada recarga.
   */
  it('un estilo, una escala o una afinación que no existen salen de fábrica', () => {
    const leidas = parsePreferences({ styleId: 'salsa', scaleId: 'enigmatica', tuningId: 'sitar' });

    expect(leidas.styleId).toBe(DEFAULT_PREFERENCES.styleId);
    expect(leidas.scaleId).toBe(DEFAULT_PREFERENCES.scaleId);
    expect(leidas.tuningId).toBe(DEFAULT_PREFERENCES.tuningId);
  });

  /**
   * Los seis estilos que llegaron después se guardan y se leen como los de antes, y
   * lo guardado con uno de los de siempre sigue valiendo: añadir no mueve nada.
   */
  it.each(['funk', 'country', 'reggae', 'bolero', 'flamenco', 'cine', 'rock', 'jazz'])(
    'el estilo %s sobrevive a recargar',
    (styleId) => {
      expect(parsePreferences({ styleId }).styleId).toBe(styleId);
    },
  );

  it('y lo que tiene cualquier objeto tampoco cuenta como escala', () => {
    expect(parsePreferences({ scaleId: 'toString' }).scaleId).toBe(DEFAULT_PREFERENCES.scaleId);
  });

  it('ignora lo que ya no guarda, como la pantalla', () => {
    expect(parsePreferences({ screen: 'banco', styleId: 'blues' })).toEqual({
      ...DEFAULT_PREFERENCES,
      styleId: 'blues',
    });
  });

  it('con basura, se queda con lo de fábrica', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('{}')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences([1, 2, 3])).toEqual(DEFAULT_PREFERENCES);
  });

  /**
   * El reparto se lee medida a medida y no de golpe: si un día se añade un área
   * más, lo guardado por la versión anterior sigue valiendo para las que ya
   * había. Descartarlo entero convertiría cada campo nuevo en un reparto perdido
   * para todo el mundo.
   */
  it('del reparto guardado se queda lo que vale y lo demas sale de fabrica', () => {
    const banco = parsePreferences({
      banco: {
        espacio: 'inventado',
        repartos: { escribir: { izquierda: 26, derecha: 'ancha', plegadas: ['inventada'] } },
      },
    }).banco;

    expect(banco.repartos.escribir.izquierda).toBe(26);
    expect(banco.repartos.escribir.derecha).toBe(REPARTOS_DE_FABRICA.escribir.derecha);
    expect(banco.repartos.escribir.plegadas).toEqual([]);
    expect(banco.espacio).toBe(DEFAULT_BANCO.espacio);
    // Y los espacios que no venían guardados salen de fábrica, no vacíos.
    expect(banco.repartos.tocando).toEqual(REPARTOS_DE_FABRICA.tocando);
  });
});

describe('un reparto guardado con la forma cambiada', () => {
  /**
   * Lo guardado puede venir de una versión vieja o de alguien que lo editó a
   * mano. Se acota al leer y no solo al escribir: un ancho de nueve mil deja un
   * área que tapa la pantalla y ningún divisor a mano para arreglarlo.
   */
  function leer(banco: unknown) {
    localStorage.setItem('caos-ordenado:workspace', JSON.stringify({ banco }));
    return loadPreferences().banco;
  }

  it('unos repartos que no son un objeto se leen de fabrica', () => {
    expect(leer({ espacio: 'escribir', repartos: ['uno'] }).repartos).toEqual(
      DEFAULT_BANCO.repartos,
    );
    expect(leer({ espacio: 'escribir', repartos: 'ninguno' }).repartos).toEqual(
      DEFAULT_BANCO.repartos,
    );
  });

  it('y un espacio que no existe, el de siempre', () => {
    expect(leer({ espacio: 'inventado', repartos: {} }).espacio).toBe(DEFAULT_BANCO.espacio);
  });

  // Los cuatro que existen se recuerdan, también el último en llegar (adr/0153).
  it('cada uno de los cuatro espacios se recuerda', () => {
    for (const espacio of ['tocando', 'escribir', 'ideas', 'ensayar'] as const) {
      expect(leer({ espacio, repartos: {} }).espacio).toBe(espacio);
    }
  });

  // Un área plegada que no existe se cae; el resto se queda.
  it('un area plegada inventada se cae', () => {
    const reparto = leer({
      espacio: 'escribir',
      repartos: { escribir: { plegadas: ['izquierda', 'inventada', 'izquierda'] } },
    }).repartos.escribir;

    expect(reparto.plegadas).toEqual(['izquierda']);
  });

  // Y unas plegadas que no son una lista dejan las de fábrica.
  it('unas plegadas que no son lista dejan las de fabrica', () => {
    const reparto = leer({
      espacio: 'escribir',
      repartos: { escribir: { plegadas: 'todas', abajo: '' } },
    }).repartos.escribir;

    expect(reparto.plegadas).toEqual(REPARTOS_DE_FABRICA.escribir.plegadas);
    // Y un editor abierto sin nombre es ninguno.
    expect(reparto.abajo).toBeNull();
  });

  // Lo que no es ni un objeto se lee entero de fábrica.
  it('lo que no es ni un objeto se lee de fabrica', () => {
    expect(leer('el banco').repartos).toEqual(DEFAULT_BANCO.repartos);
  });
});

describe('lo que hay guardado en el equipo', () => {
  /**
   * Un JSON roto —una pestaña que se cerró a medio escribir, alguien toqueteando
   * el almacenamiento— no puede dejar la aplicación sin arrancar: se vuelve a lo
   * de fábrica y se sigue.
   */
  it('un json roto se lee como si no hubiera nada', () => {
    localStorage.setItem('caos-ordenado:workspace', '{no es json');

    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('y sin nada guardado, tambien', () => {
    localStorage.clear();

    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });
});

/**
 * **La escala, si nadie la eligió, es la de la tonalidad**, y se guarda nula
 * (adr/0109). Lo guardado por la versión de antes se respeta: no se sabe si la
 * pentatónica la eligió alguien o le vino de fábrica.
 */
describe('la escala de partida', () => {
  it('sin escala guardada queda nula, que es seguir a la tonalidad', () => {
    expect(parsePreferences({}).scaleId).toBeNull();
    expect(DEFAULT_PREFERENCES.scaleId).toBeNull();
  });

  it('la que estaba guardada se respeta, aunque fuera la de fábrica de antes', () => {
    expect(parsePreferences({ scaleId: 'minorPentatonic' }).scaleId).toBe('minorPentatonic');
  });

  it('la de la tonalidad: mayor en mayor, menor natural en menor', () => {
    expect(escalaDeLaTonalidad('major')).toBe('major');
    expect(escalaDeLaTonalidad('minor')).toBe('naturalMinor');
    expect(escalaDeLaTonalidad(null)).toBe('major');
  });
});
