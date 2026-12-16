// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mandarElMedio } from './medio-propio';

/**
 * jsdom tiene el elemento y no lo hace sonar: aquí se le ponen a mano la hora, la
 * duración y la pausa, y se dispara lo que dispararía un navegador. Que un
 * fichero de verdad suena y la tablatura le sigue se mira en el navegador.
 */
let elemento: HTMLVideoElement;
let pausado: boolean;
let acabado: boolean;
let duracion: number;
let roto: MediaError | null;
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

function dispara(nombre: string) {
  elemento.dispatchEvent(new Event(nombre));
}

beforeEach(() => {
  elemento = document.createElement('video');
  pausado = true;
  acabado = false;
  duracion = Number.NaN;
  roto = null;
  play.mockClear();
  play.mockImplementation(() => Promise.resolve());
  pause.mockClear();
  Object.defineProperties(elemento, {
    paused: { get: () => pausado },
    ended: { get: () => acabado },
    duration: { get: () => duracion },
    error: { get: () => roto },
    play: { value: play },
    pause: { value: pause },
  });
});

describe('un vídeo o un sonido del propio equipo', () => {
  it('no está listo ni dura nada hasta que el navegador sabe lo que es', () => {
    const medio = mandarElMedio(elemento);
    expect(medio.estado()).toEqual({ listo: false, sonando: false, duracionMs: 0, fallo: false });

    duracion = 180;
    expect(medio.estado()).toEqual({
      listo: true,
      sonando: false,
      duracionMs: 180_000,
      fallo: false,
    });
  });

  it('avisa de cada cambio, y deja de avisar a quien se va', () => {
    const medio = mandarElMedio(elemento);
    const aviso = vi.fn();
    const dejar = medio.alCambiar(aviso);

    duracion = 60;
    dispara('loadedmetadata');
    expect(aviso).toHaveBeenLastCalledWith({
      listo: true,
      sonando: false,
      duracionMs: 60_000,
      fallo: false,
    });

    pausado = false;
    dispara('playing');
    expect(aviso).toHaveBeenLastCalledWith({
      listo: true,
      sonando: true,
      duracionMs: 60_000,
      fallo: false,
    });

    dejar();
    dispara('pause');
    expect(aviso).toHaveBeenCalledTimes(2);
  });

  it('parado a cargar no suena, y al volver sí', () => {
    const medio = mandarElMedio(elemento);
    duracion = 60;
    pausado = false;
    dispara('playing');

    dispara('waiting');
    expect(medio.estado().sonando).toBe(false);

    dispara('playing');
    expect(medio.estado().sonando).toBe(true);
  });

  it('al acabarse deja de sonar', () => {
    const medio = mandarElMedio(elemento);
    duracion = 60;
    pausado = false;
    dispara('playing');

    acabado = true;
    dispara('ended');

    expect(medio.estado().sonando).toBe(false);
  });

  it('la hora se le pregunta al elemento, y un salto se le pone', () => {
    const medio = mandarElMedio(elemento);

    medio.irA(12_500);

    expect(elemento.currentTime).toBe(12.5);
    expect(medio.ahoraMs()).toBe(12_500);
  });

  it('tocar, parar y la velocidad se le piden tal cual', () => {
    const medio = mandarElMedio(elemento);

    medio.play();
    medio.pause();
    medio.ponerVelocidad(0.75);

    expect(play).toHaveBeenCalledTimes(1);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(elemento.playbackRate).toBe(0.75);
  });

  it('si el navegador se niega a sonar no revienta nada', async () => {
    play.mockImplementation(() => Promise.reject(new Error('sin gesto')));
    const medio = mandarElMedio(elemento);

    medio.play();
    await Promise.resolve();

    expect(medio.estado().sonando).toBe(false);
  });

  it('si el navegador no sabe reproducirlo, lo dice', () => {
    const medio = mandarElMedio(elemento);
    const aviso = vi.fn();
    medio.alCambiar(aviso);

    roto = { code: 4 } as MediaError;
    dispara('error');

    expect(aviso).toHaveBeenLastCalledWith(expect.objectContaining({ fallo: true, listo: false }));
  });

  it('al destruirse lo para y deja de escucharle', () => {
    const medio = mandarElMedio(elemento);
    const aviso = vi.fn();
    medio.alCambiar(aviso);

    medio.destruir();
    dispara('playing');

    expect(pause).toHaveBeenCalledTimes(1);
    expect(aviso).not.toHaveBeenCalled();
  });
});
