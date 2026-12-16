/**
 * Un vídeo de YouTube incrustado, mandado desde fuera de su marco.
 *
 * **No se carga ningún guion de YouTube en esta página.** Lo habitual es pedir
 * `iframe_api`, que es código suyo corriendo en nuestro origen, con acceso a
 * todo lo que la página tiene. Aquí solo existe su `<iframe>`, aislado, y se le
 * habla con `postMessage`: el mismo protocolo que usa ese guion por debajo
 * —«escucho», «haz esto», «te cuento cómo voy»—. Así la política de contenido
 * se abre a un marco y a nada más (adr/0207).
 *
 * El marco va a `youtube-nocookie.com`, que no deja cookies hasta que se pulsa
 * el vídeo. Y el marco no existe hasta que quien usa la aplicación lo pide:
 * eso lo decide quien monta esta pieza, no ella.
 *
 * **La hora que da YouTube llega a saltos**, unas cuantas veces por segundo.
 * Una tablatura que avanzase a esos saltos iría a tirones, así que entre aviso
 * y aviso la hora se estima con el reloj del navegador y la velocidad a la que
 * va el vídeo.
 */

/** De dónde viene el marco, y el único origen al que se le habla y se le escucha. */
export const ORIGEN_DE_YOUTUBE = 'https://www.youtube-nocookie.com';

/** El estado «sonando» en la numeración de YouTube. */
const SONANDO = 1;

/** Cada cuánto se le repite «escucho» hasta que contesta: el marco tarda en estar. */
const REINTENTO_MS = 250;

export interface EstadoDelVideo {
  /** Si ya ha contestado: antes de eso no obedece. */
  readonly listo: boolean;
  readonly sonando: boolean;
  /** Lo que dura, en milisegundos. Cero hasta que lo dice. */
  readonly duracionMs: number;
  /**
   * Si el medio no se deja reproducir. Solo lo dice un fichero del equipo: el
   * marco de YouTube enseña su propio aviso dentro y aquí no llega.
   */
  readonly fallo?: boolean;
}

export interface VideoIncrustado {
  play(): void;
  pause(): void;
  irA(ms: number): void;
  ponerVelocidad(velocidad: number): void;
  /** Por dónde va ahora mismo, estimado entre aviso y aviso. */
  ahoraMs(): number;
  estado(): EstadoDelVideo;
  /** Avisa cuando cambia `estado()`. Devuelve cómo dejar de escuchar. */
  alCambiar(aviso: (estado: EstadoDelVideo) => void): () => void;
  destruir(): void;
}

/** La dirección del marco para un vídeo, con el permiso de mandarlo desde `origen`. */
export function direccionDelMarco(video: string, origen: string): string {
  const consulta = new URLSearchParams({
    enablejsapi: '1',
    origin: origen,
    playsinline: '1',
    rel: '0',
  });
  return `${ORIGEN_DE_YOUTUBE}/embed/${encodeURIComponent(video)}?${consulta.toString()}`;
}

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

/** Lo que cuenta el marco, ya leído. Nulo si el mensaje no es de los suyos. */
function leer(dato: unknown): Record<string, unknown> | null {
  if (typeof dato !== 'string') {
    return null;
  }
  try {
    const mensaje: unknown = JSON.parse(dato);
    if (typeof mensaje !== 'object' || mensaje === null) {
      return null;
    }
    const info = (mensaje as Record<string, unknown>)['info'];
    return typeof info === 'object' && info !== null ? (info as Record<string, unknown>) : {};
  } catch {
    return null;
  }
}

/**
 * Se hace cargo de un `<iframe>` que ya apunta a `direccionDelMarco`.
 *
 * `reloj` es el del navegador (`performance.now`); se pasa para que la
 * estimación se pueda probar sin esperar de verdad.
 */
export function mandarElVideo(
  marco: HTMLIFrameElement,
  reloj: () => number = () => performance.now(),
): VideoIncrustado {
  let listo = false;
  let sonando = false;
  let duracionMs = 0;
  let velocidad = 1;
  // La última hora que dijo el marco, y cuándo la dijo.
  let dichoMs = 0;
  let dichoEn = reloj();
  const avisos = new Set<(estado: EstadoDelVideo) => void>();

  const estado = (): EstadoDelVideo => ({ listo, sonando, duracionMs });

  const decir = (mensaje: Record<string, unknown>): void => {
    marco.contentWindow?.postMessage(
      JSON.stringify({ ...mensaje, id: 1, channel: 'widget' }),
      ORIGEN_DE_YOUTUBE,
    );
  };
  const mandar = (func: string, ...args: readonly unknown[]): void => {
    decir({ event: 'command', func, args });
  };

  const ahoraMs = (): number => (sonando ? dichoMs + (reloj() - dichoEn) * velocidad : dichoMs);

  const alLlegar = (evento: MessageEvent): void => {
    if (evento.origin !== ORIGEN_DE_YOUTUBE || evento.source !== marco.contentWindow) {
      return;
    }
    const info = leer(evento.data);
    if (info === null) {
      return;
    }
    const antes = estado();
    listo = true;

    // El orden importa: la hora nueva se apunta antes de cambiar la velocidad o
    // el «sonando», que son los que deciden cómo se estima desde ella.
    const hora = numero(info['currentTime']);
    if (hora !== null) {
      dichoMs = hora * 1000;
      dichoEn = reloj();
    } else if (info['playerState'] !== undefined || info['playbackRate'] !== undefined) {
      dichoMs = ahoraMs();
      dichoEn = reloj();
    }
    const dura = numero(info['duration']);
    if (dura !== null) {
      duracionMs = dura * 1000;
    }
    const va = numero(info['playbackRate']);
    if (va !== null) {
      velocidad = va;
    }
    const como = numero(info['playerState']);
    if (como !== null) {
      sonando = como === SONANDO;
    }

    const ahora = estado();
    if (
      antes.listo !== ahora.listo ||
      antes.sonando !== ahora.sonando ||
      antes.duracionMs !== ahora.duracionMs
    ) {
      for (const aviso of avisos) {
        aviso(ahora);
      }
    }
  };

  window.addEventListener('message', alLlegar);
  // Hasta que contesta no se sabe si el marco ha cargado: se le repite.
  const escucho = (): void => {
    if (listo) {
      clearInterval(reintento);
      return;
    }
    decir({ event: 'listening' });
  };
  const reintento = setInterval(escucho, REINTENTO_MS);
  marco.addEventListener('load', escucho);

  return {
    play: () => mandar('playVideo'),
    pause: () => mandar('pauseVideo'),
    irA: (ms) => {
      dichoMs = ms;
      dichoEn = reloj();
      mandar('seekTo', ms / 1000, true);
    },
    ponerVelocidad: (nueva) => mandar('setPlaybackRate', nueva),
    ahoraMs,
    estado,
    alCambiar: (aviso) => {
      avisos.add(aviso);
      return () => {
        avisos.delete(aviso);
      };
    },
    destruir: () => {
      clearInterval(reintento);
      marco.removeEventListener('load', escucho);
      window.removeEventListener('message', alLlegar);
      avisos.clear();
    },
  };
}
