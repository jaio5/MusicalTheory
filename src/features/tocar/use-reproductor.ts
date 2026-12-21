'use client';

/**
 * Lo que une el vídeo y la tablatura: quién manda y quién sigue.
 *
 * **Manda el vídeo.** Es el que suena, el que se para a cargar y el que tiene
 * su propio botón dentro del marco, que no se puede quitar. Así que aquí no se
 * lleva la cuenta de «debería estar sonando»: se le pregunta a él por dónde va,
 * fotograma a fotograma, y la tablatura se pone ahí. Darle a «Tocar» es pedirle
 * que arranque; lo que pase después lo dice él.
 *
 * El marco de YouTube **no existe hasta que se pide**: abrir la pantalla no
 * conecta con nadie (adr/0207).
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { enElVideo, enLaTablatura, type Sincronia } from '@core/tutorial';
import {
  abrirLaHoja,
  type ColoresDeLaHoja,
  type HojaImportada,
  type PistaDeLaHoja,
} from '@media/hoja-importada';
import { mandarElMedio } from '@media/medio-propio';
import { mandarElVideo, type VideoIncrustado } from '@media/video-de-youtube';
import { suscribirseAlTema } from '@state/theme';

/** Cada cuánto se pone al día el reloj que se lee: cuatro veces por segundo sobra. */
const REFRESCO_DEL_RELOJ_MS = 250;

/** El trozo que se repite, en compases contando desde uno. Los dos entran. */
export interface Trozo {
  readonly desde: number;
  readonly hasta: number;
}

/** Lo mismo en milisegundos de la tablatura, que es lo que mira cada fotograma. */
interface Vuelta {
  readonly desdeMs: number;
  readonly hastaMs: number;
}

export type FaseDeLaHoja = 'abriendo' | 'abierta' | 'no-se-lee';

function coloresDelTema(): ColoresDeLaHoja {
  const estilo = getComputedStyle(document.documentElement);
  const color = (nombre: string): string => estilo.getPropertyValue(nombre).trim();
  return {
    cifras: color('--texto'),
    lineas: color('--borde'),
    barras: color('--borde-fuerte'),
    apagado: color('--texto-suave'),
  };
}

export interface ParaElReproductor {
  /**
   * Donde se pinta la tablatura, y quien la desplaza. Nulos hasta que están en
   * la página: quien los pinta los guarda en su estado, y al llegar se abre.
   */
  readonly lienzo: HTMLDivElement | null;
  readonly ventana: HTMLDivElement | null;
  readonly fichero: Uint8Array;
  readonly pista: number;
  readonly sincronia: Sincronia;
}

export function useReproductor({ lienzo, ventana, fichero, pista, sincronia }: ParaElReproductor) {
  const hoja = useRef<HojaImportada | null>(null);
  const video = useRef<VideoIncrustado | null>(null);
  // Si ha sonado alguna vez: antes de eso, mover el vídeo lo arrancaría.
  const haSonado = useRef(false);
  const quiereSonar = useRef(false);
  const coincide = useRef(sincronia);
  const repite = useRef<Vuelta | null>(null);

  // Las dos piezas van y vienen —la tablatura tarda en abrirse, el marco no
  // existe hasta que se pide—, así que todo lo que se les dice pasa por aquí.
  const conElVideo = useCallback((hacer: (mandado: VideoIncrustado) => void) => {
    if (video.current !== null) {
      hacer(video.current);
    }
  }, []);
  const conLaHoja = useCallback((hacer: (abierta: HojaImportada) => void) => {
    if (hoja.current !== null) {
      hacer(hoja.current);
    }
  }, []);

  const [fase, setFase] = useState<FaseDeLaHoja>('abriendo');
  const [compases, setCompases] = useState(0);
  const [compas, setCompas] = useState(1);
  const [pedido, setPedido] = useState(false);
  const [listo, setListo] = useState(false);
  const [sonando, setSonando] = useState(false);
  const [noSuena, setNoSuena] = useState(false);
  const [duracionMs, setDuracionMs] = useState(0);
  const [videoMs, setVideoMs] = useState(0);
  const [velocidad, setVelocidad] = useState(1);
  const [trozo, setTrozo] = useState<Trozo | null>(null);
  // Las pistas del fichero abierto: con más de una se puede cambiar (adr/0240).
  const [pistas, setPistas] = useState<readonly PistaDeLaHoja[]>([]);

  useEffect(() => {
    coincide.current = sincronia;
  }, [sincronia]);

  // La tablatura: se abre con el fichero y se cierra con él. Quien cambia de
  // canción monta otro reproductor (`key`), así que la fase parte siempre de «abriendo».
  useEffect(() => {
    if (lienzo === null || ventana === null) {
      return;
    }
    let vigente = true;
    let abierta: HojaImportada | null = null;
    let dejarDeOir = (): void => {};

    void abrirLaHoja({
      lienzo,
      ventana,
      fichero,
      pista,
      colores: coloresDelTema(),
      medio: {
        irA: (ms) => {
          if (haSonado.current) {
            conElVideo((mandado) => mandado.irA(enElVideo(ms, coincide.current)));
          }
        },
        ponerVelocidad: (nueva) => conElVideo((mandado) => mandado.ponerVelocidad(nueva)),
      },
    }).then(
      (nueva) => {
        if (!vigente) {
          nueva.destruir();
          return;
        }
        abierta = nueva;
        hoja.current = nueva;
        dejarDeOir = nueva.alMoverse((donde) => setCompas(donde.compas));
        setCompases(nueva.compases);
        setPistas(nueva.pistas);
        setFase('abierta');
      },
      () => {
        if (vigente) {
          setFase('no-se-lee');
        }
      },
    );

    const dejarElTema = suscribirseAlTema(() => abierta?.pintarCon(coloresDelTema()));
    return () => {
      vigente = false;
      dejarElTema();
      dejarDeOir();
      abierta?.destruir();
      hoja.current = null;
    };
  }, [lienzo, ventana, fichero, pista, conElVideo]);

  // Lo que suena, sea el marco de YouTube o un fichero del equipo: los dos hablan
  // igual, y de aquí para abajo nadie sabe cuál es.
  const seguirAlMedio = useCallback(
    (mandado: VideoIncrustado) => {
      video.current = mandado;
      let cuadro = 0;
      let ultimoRefresco = 0;

      const dejarDeOir = mandado.alCambiar((estado) => {
        setListo(estado.listo);
        setDuracionMs(estado.duracionMs);
        setSonando(estado.sonando);
        setNoSuena(estado.fallo === true);
        conLaHoja((abierta) => abierta.seguir(estado.sonando));
        if (estado.sonando) {
          haSonado.current = true;
        } else if (estado.listo && quiereSonar.current && !haSonado.current) {
          // Se pidió tocar antes de que el marco estuviera: ahora que está, se le pide.
          mandado.play();
        }
      });

      const paso = (ahora: number): void => {
        cuadro = requestAnimationFrame(paso);
        if (!mandado.estado().sonando) {
          return;
        }
        const tab = enLaTablatura(mandado.ahoraMs(), coincide.current);
        const vuelta = repite.current;
        if (vuelta !== null && tab >= vuelta.hastaMs) {
          mandado.irA(enElVideo(vuelta.desdeMs, coincide.current));
          return;
        }
        conLaHoja((abierta) => abierta.ponerEn(Math.max(0, tab)));
        if (ahora - ultimoRefresco >= REFRESCO_DEL_RELOJ_MS) {
          ultimoRefresco = ahora;
          setVideoMs(mandado.ahoraMs());
        }
      };
      cuadro = requestAnimationFrame(paso);

      return () => {
        cancelAnimationFrame(cuadro);
        dejarDeOir();
        mandado.destruir();
        video.current = null;
        haSonado.current = false;
      };
    },
    [conLaHoja],
  );

  // El vídeo: quien monta el marco llama a esto con él.
  const alMontarElMarco = useCallback(
    (marco: HTMLIFrameElement | null) => {
      /* v8 ignore next 3 -- con una limpieza devuelta, React 19 no llama a la referencia con nulo */
      if (marco === null) {
        return;
      }
      return seguirAlMedio(mandarElVideo(marco));
    },
    [seguirAlMedio],
  );

  // Y el fichero propio, que está en la página desde el principio (adr/0219).
  const alMontarElPropio = useCallback(
    (elemento: HTMLVideoElement | null) => {
      /* v8 ignore next 3 -- con una limpieza devuelta, React 19 no llama a la referencia con nulo */
      if (elemento === null) {
        return;
      }
      return seguirAlMedio(mandarElMedio(elemento));
    },
    [seguirAlMedio],
  );

  const tocar = useCallback(() => {
    quiereSonar.current = true;
    setPedido(true);
    conElVideo((mandado) => mandado.play());
  }, [conElVideo]);

  const parar = useCallback(() => {
    quiereSonar.current = false;
    conElVideo((mandado) => mandado.pause());
  }, [conElVideo]);

  const irAlVideo = useCallback(
    (ms: number) => {
      conElVideo((mandado) => mandado.irA(ms));
      setVideoMs(ms);
    },
    [conElVideo],
  );

  const cambiarVelocidad = useCallback(
    (nueva: number) => {
      setVelocidad(nueva);
      // La hoja se lo dice al vídeo. Sin hoja no hay nada que tocar, y al abrirse
      // otra se vuelve a montar esta pieza con la velocidad de partida.
      conLaHoja((abierta) => abierta.ponerVelocidad(nueva));
    },
    [conLaHoja],
  );

  /** Por dónde va el vídeo ahora mismo: para «aquí empieza». Cero si aún no hay vídeo. */
  const ahoraEnElVideo = useCallback((): number => {
    let ms = 0;
    conElVideo((mandado) => {
      ms = mandado.ahoraMs();
    });
    return ms;
  }, [conElVideo]);

  /**
   * Cuándo empieza un compás en la tablatura, contando desde uno: para clavarlo
   * a un momento del vídeo (adr/0221). Nulo si no existe o no suena nunca.
   */
  const inicioDelCompas = useCallback(
    (numero: number): number | null => {
      let ms: number | null = null;
      conLaHoja((abierta) => {
        ms = abierta.compasesEnMs()[numero - 1]?.inicioMs ?? null;
      });
      return ms;
    },
    [conLaHoja],
  );

  /**
   * Repite de un compás a otro, los dos dentro. Lo que no es un trozo —un compás
   * que no existe, que no suena nunca, o un final antes del principio— se deja
   * como estaba.
   */
  const repetirCompases = useCallback(
    (desde: number, hasta: number) => {
      conLaHoja((abierta) => {
        const tiempos = abierta.compasesEnMs();
        const primero = tiempos[desde - 1] ?? null;
        const ultimo = tiempos[hasta - 1] ?? null;
        if (primero === null || ultimo === null || ultimo.finMs <= primero.inicioMs) {
          return;
        }
        repite.current = { desdeMs: primero.inicioMs, hastaMs: ultimo.finMs };
        setTrozo({ desde, hasta });
      });
    },
    [conLaHoja],
  );

  const quitarRepeticion = useCallback(() => {
    repite.current = null;
    setTrozo(null);
  }, []);

  return {
    alMontarElMarco,
    alMontarElPropio,
    fase,
    compas,
    compases,
    pistas,
    pedido,
    listo,
    sonando,
    noSuena,
    duracionMs,
    videoMs,
    velocidad,
    trozo,
    tocar,
    parar,
    irAlVideo,
    cambiarVelocidad,
    ahoraEnElVideo,
    inicioDelCompas,
    repetirCompases,
    quitarRepeticion,
  };
}
