// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  direccionDelMarco,
  mandarElVideo,
  ORIGEN_DE_YOUTUBE,
  type VideoIncrustado,
} from './video-de-youtube';

let marco: HTMLIFrameElement;
let dicho: ReturnType<typeof vi.fn<(...lo: unknown[]) => void>>;
let ahora: number;
let video: VideoIncrustado;

/** Lo que el marco contaría, llegando como llega de verdad. */
function llega(info: unknown, de: { origin?: string; source?: unknown; crudo?: unknown } = {}) {
  window.dispatchEvent(
    new MessageEvent('message', {
      data: 'crudo' in de ? de.crudo : JSON.stringify({ event: 'infoDelivery', info }),
      origin: de.origin ?? ORIGEN_DE_YOUTUBE,
      source: ('source' in de ? de.source : marco.contentWindow) as MessageEventSource,
    }),
  );
}

/** Los mensajes mandados al marco, ya leídos. */
function mandados(): Record<string, unknown>[] {
  return dicho.mock.calls.map(([texto]) => JSON.parse(texto as string) as Record<string, unknown>);
}

beforeEach(() => {
  vi.useFakeTimers();
  marco = document.createElement('iframe');
  document.body.append(marco);
  dicho = vi.fn<(...lo: unknown[]) => void>();
  vi.spyOn(marco.contentWindow!, 'postMessage').mockImplementation((...lo: unknown[]) => {
    dicho(...lo);
  });
  ahora = 1000;
  video = mandarElVideo(marco, () => ahora);
});

afterEach(() => {
  video.destruir();
  marco.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('la dirección del marco', () => {
  it('va al dominio sin cookies, con permiso para mandarlo desde aquí', () => {
    const direccion = new URL(direccionDelMarco('aqz-KE-bpKQ', 'https://caos.example'));

    expect(direccion.origin).toBe('https://www.youtube-nocookie.com');
    expect(direccion.pathname).toBe('/embed/aqz-KE-bpKQ');
    expect(direccion.searchParams.get('enablejsapi')).toBe('1');
    expect(direccion.searchParams.get('origin')).toBe('https://caos.example');
  });
});

describe('hasta que el marco contesta', () => {
  it('le repite que escucha, y solo a YouTube', () => {
    vi.advanceTimersByTime(600);

    expect(mandados().map((m) => m['event'])).toEqual(['listening', 'listening']);
    expect(dicho.mock.calls[0]?.[1]).toBe(ORIGEN_DE_YOUTUBE);
    expect(video.estado().listo).toBe(false);
  });

  it('se lo dice también en cuanto carga', () => {
    marco.dispatchEvent(new Event('load'));

    expect(mandados()).toHaveLength(1);
  });

  it('cuando contesta, deja de repetirlo', () => {
    llega({});
    dicho.mockClear();
    vi.advanceTimersByTime(1000);
    marco.dispatchEvent(new Event('load'));

    expect(dicho).not.toHaveBeenCalled();
    expect(video.estado().listo).toBe(true);
  });
});

describe('lo que cuenta el marco', () => {
  it('se apunta: si suena, cuánto dura y por dónde va', () => {
    llega({ playerState: 1, duration: 200, currentTime: 12.5 });

    expect(video.estado()).toEqual({ listo: true, sonando: true, duracionMs: 200_000 });
    expect(video.ahoraMs()).toBe(12_500);
  });

  it('entre aviso y aviso, la hora se estima con el reloj y la velocidad', () => {
    llega({ playerState: 1, currentTime: 10, playbackRate: 0.5 });
    ahora += 400;

    expect(video.ahoraMs()).toBe(10_200);
  });

  it('parado, la hora no corre', () => {
    llega({ playerState: 2, currentTime: 10 });
    ahora += 400;

    expect(video.ahoraMs()).toBe(10_000);
  });

  it('al pararse sin decir la hora, se queda en la estimada hasta ese momento', () => {
    llega({ playerState: 1, currentTime: 10 });
    ahora += 300;
    llega({ playerState: 2 });
    ahora += 5000;

    expect(video.ahoraMs()).toBe(10_300);
  });

  it('al cambiar de velocidad sin decir la hora, la cuenta sigue desde donde iba', () => {
    llega({ playerState: 1, currentTime: 10 });
    ahora += 1000;
    llega({ playbackRate: 0.5 });
    ahora += 1000;

    expect(video.ahoraMs()).toBe(11_500);
  });

  it('avisa a quien escucha solo cuando cambia algo que se enseña', () => {
    const aviso = vi.fn();
    const dejar = video.alCambiar(aviso);

    llega({ playerState: 1, duration: 100, currentTime: 1 });
    llega({ currentTime: 2 });
    llega({ playerState: 2 });
    dejar();
    llega({ playerState: 1 });

    expect(aviso).toHaveBeenCalledTimes(2);
    expect(aviso).toHaveBeenLastCalledWith({ listo: true, sonando: false, duracionMs: 100_000 });
  });

  it.each([
    ['otro origen', { origin: 'https://evil.example' }],
    ['otra ventana', { source: null }],
    ['algo que no es texto', { crudo: { info: { playerState: 1 } } }],
    ['texto que no es JSON', { crudo: 'hola' }],
    ['un JSON que no es un objeto', { crudo: '7' }],
  ])('no se cree lo que llega de %s', (_, de) => {
    llega({ playerState: 1, currentTime: 50 }, de);

    expect(video.estado().listo).toBe(false);
    expect(video.ahoraMs()).toBe(0);
  });

  it('un mensaje suyo sin nada dentro vale para saber que está', () => {
    llega(undefined, { crudo: JSON.stringify({ event: 'onReady' }) });
    llega({ currentTime: 'pronto', duration: Number.NaN });

    expect(video.estado()).toEqual({ listo: true, sonando: false, duracionMs: 0 });
  });
});

describe('lo que se le manda', () => {
  beforeEach(() => {
    llega({});
    dicho.mockClear();
  });

  it('tocar, parar, ir a un momento y cambiar la velocidad', () => {
    video.play();
    video.pause();
    video.irA(42_500);
    video.ponerVelocidad(0.75);

    expect(mandados().map((m) => [m['func'], m['args']])).toEqual([
      ['playVideo', []],
      ['pauseVideo', []],
      ['seekTo', [42.5, true]],
      ['setPlaybackRate', [0.75]],
    ]);
    expect(mandados().every((m) => m['event'] === 'command')).toBe(true);
  });

  it('al mandarlo a un momento, la hora ya es esa sin esperar a que lo confirme', () => {
    video.irA(42_500);

    expect(video.ahoraMs()).toBe(42_500);
  });

  it('destruido, ni escucha ni repite', () => {
    const aviso = vi.fn();
    video.alCambiar(aviso);
    video.destruir();

    llega({ playerState: 1 });

    expect(aviso).not.toHaveBeenCalled();
    expect(video.estado().sonando).toBe(false);
  });

  it('con el marco ya fuera de la página, mandar no rompe', () => {
    const suelto = mandarElVideo(document.createElement('iframe'));

    expect(() => suelto.play()).not.toThrow();
    suelto.destruir();
  });

  it('sin reloj que le den, usa el del navegador', () => {
    const otro = document.createElement('iframe');
    document.body.append(otro);
    const conSuReloj = mandarElVideo(otro);

    expect(conSuReloj.ahoraMs()).toBe(0);
    conSuReloj.destruir();
    otro.remove();
  });
});
