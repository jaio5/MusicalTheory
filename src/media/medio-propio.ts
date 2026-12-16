/**
 * Un vídeo o un sonido **del propio equipo**, mandado como el de YouTube.
 *
 * Es la otra manera de tocar una canción en `/tocar`: quien no quiere YouTube, o
 * tiene la grabación de su grupo, elige el fichero y suena desde aquí. **No sube
 * a ningún sitio**: el navegador lo lee del disco con una dirección `blob:` que
 * solo existe en esta pestaña (adr/0219).
 *
 * Habla la misma interfaz que `video-de-youtube.ts`, así que quien une el medio
 * con la tablatura no sabe cuál de los dos tiene delante. La diferencia está
 * dentro: aquí la hora no llega a saltos por mensajes, se le pregunta al
 * elemento y contesta al momento, sin estimar nada.
 */

import type { EstadoDelVideo, VideoIncrustado } from './video-de-youtube';

/** Lo que cambia el estado: con cualquiera de estos se vuelve a mirar. */
const AVISOS_DEL_ELEMENTO = [
  'loadedmetadata',
  'durationchange',
  'playing',
  'pause',
  'waiting',
  'ended',
  'error',
] as const;

/** Se hace cargo de un `<video>` o un `<audio>` que ya tiene su fichero puesto. */
export function mandarElMedio(elemento: HTMLMediaElement): VideoIncrustado {
  const avisos = new Set<(estado: EstadoDelVideo) => void>();
  // Parado a cargar no es sonar: la tablatura no avanza sobre un silencio.
  let cargando = false;

  const estado = (): EstadoDelVideo => ({
    // Con la duración ya sabe lo que es y obedece; antes, un salto se pierde.
    listo: Number.isFinite(elemento.duration),
    sonando: !elemento.paused && !elemento.ended && !cargando,
    duracionMs: Number.isFinite(elemento.duration) ? elemento.duration * 1000 : 0,
    // Un códec que este navegador no trae, o un fichero que no era lo que decía.
    fallo: elemento.error !== null,
  });

  const alCambiar = (evento: Event): void => {
    if (evento.type === 'waiting') {
      cargando = true;
    } else if (evento.type === 'playing') {
      cargando = false;
    }
    const ahora = estado();
    for (const aviso of avisos) {
      aviso(ahora);
    }
  };
  for (const nombre of AVISOS_DEL_ELEMENTO) {
    elemento.addEventListener(nombre, alCambiar);
  }

  return {
    // El navegador puede negarse a sonar —sin gesto, sin códec—: no es un error
    // que haya que tirar, el estado sigue diciendo que no suena.
    play: () => void elemento.play().catch(() => {}),
    pause: () => elemento.pause(),
    irA: (ms) => {
      elemento.currentTime = ms / 1000;
    },
    ponerVelocidad: (velocidad) => {
      elemento.playbackRate = velocidad;
    },
    ahoraMs: () => elemento.currentTime * 1000,
    estado,
    alCambiar: (aviso) => {
      avisos.add(aviso);
      return () => {
        avisos.delete(aviso);
      };
    },
    destruir: () => {
      for (const nombre of AVISOS_DEL_ELEMENTO) {
        elemento.removeEventListener(nombre, alCambiar);
      }
      avisos.clear();
      elemento.pause();
    },
  };
}
