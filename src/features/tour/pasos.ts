/**
 * Los pasos del recorrido de la primera visita, **por tramos**: uno de bienvenida y
 * uno por pantalla, que sale al llegar a ella.
 *
 * Es **dato y no componente** a propósito: lo que se dice en cada paso y qué
 * pieza se señala se lee de arriba abajo aquí, sin buscarlo entre efectos. Quien
 * cambie de sitio una pieza de la pantalla tiene que venir aquí, y el test de
 * los pasos le dice si se ha dejado alguno sin pieza que señalar.
 *
 * **Eran veintiún pasos seguidos, en un diálogo modal**, que navegaba solo de
 * pantalla en pantalla y tapaba la aplicación antes de que se hubiera visto
 * nada: «Bienvenida · 1 de 21». Ahora son seis, repartidos donde hacen falta,
 * y ninguno bloquea
 * ([adr/0108](../../../docs/adr/0108-el-recorrido-sale-por-pantallas.md)).
 *
 * Las piezas se buscan por `data-tour`, que es un nombre estable puesto a mano en
 * cada una, y donde la pieza ya lleva un nombre que nadie va a cambiar —la
 * navegación— por ese nombre. **Nunca por su clase ni por su posición**: eso
 * cambia con cada retoque de la pantalla y el recorrido se quedaría señalando el aire.
 */

import type { Tramo } from './tramos';

export type { Tramo };

export interface Paso {
  /** Su nombre, que es lo que se guarda para seguir tras una recarga. */
  readonly id: string;
  readonly tramo: Tramo;
  readonly titulo: string;
  /** Dos frases como mucho, y sin jerga. */
  readonly texto: string;
  /**
   * Dónde está la pieza: selectores separados por comas, y vale **el primero
   * que se vea**. Así un mismo paso señala la lista de acordes cuando ya hay
   * tonalidad y los cuatro botones de salida cuando todavía no. Todos señalan
   * algo: una tarjeta suelta en medio, sin pieza, es la que tapa sin explicar.
   */
  readonly objetivo: string;
  /** Cómo se llama la pieza al anunciarla, para quien no la ve. */
  readonly nombre: string;
  /**
   * Si la pieza tiene algo que flota fuera de su caja —el panel de la rueda— y
   * hay que señalarlo también.
   */
  readonly conLoQueFlota?: boolean;
  /**
   * Si el paso pregunta algo además de contarlo. Hoy solo hay una pregunta, la
   * numeración de las octavas, que se hace al empezar (adr/0177).
   */
  readonly pregunta?: 'numeracion';
}

export const PASOS: readonly Paso[] = [
  {
    id: 'bienvenida',
    tramo: 'bienvenida',
    titulo: 'Bienvenido a Caos ordenado',
    texto:
      'Aprendes armonía en unidades cortas, escribes tus canciones con ayuda y afinas la guitarra. Te cuento lo justo de cada pantalla al llegar a ella; si lo saltas, lo retomas desde Aprender.',
    objetivo: 'nav[aria-label="Pantallas"], nav[aria-label="Pantallas, abajo"]',
    nombre: 'la navegación entre pantallas',
  },
  {
    // **Lo único que se pregunta al empezar** (adr/0177): sale escrito en el
    // afinador, en las lecciones y en la partitura, y quien viene del
    // conservatorio y lee «A4» donde estudió «La3» cree que la aplicación se
    // equivoca de octava. Señala Aprender, que es donde se cambia luego.
    id: 'bienvenida-octavas',
    tramo: 'bienvenida',
    titulo: '¿Cómo numeras las octavas?',
    texto:
      'El mismo La se escribe La3 o La4 según dónde lo aprendieras, y aquí sale como tú lo cuentes. Si dudas, deja la de conservatorio: se cambia cuando quieras en Aprender.',
    objetivo:
      'nav[aria-label="Pantallas"] a[href="/aprender"], nav[aria-label="Pantallas, abajo"] a[href="/aprender"]',
    nombre: 'Aprender, donde se cambia luego',
    pregunta: 'numeracion',
  },
  {
    id: 'aprender-hoy',
    tramo: 'aprender',
    titulo: 'Por dónde seguir',
    texto:
      'El nodo que brilla es por donde vas, y su botón te lleva a la lección siguiente. Arriba tienes tu día, con la racha y la meta, y en «Ajustes», «Empiezo por», si ya sabes teoría y quieres saltar.',
    // El nodo de «aquí» con su botón; con el temario hecho no lo hay, y se señala
    // la píldora del día, en la cabecera (adr/0165, adr/0203).
    objetivo: '[data-tour="aprender-hoy"], [data-tour="aprender-dia"]',
    nombre: 'el nodo de seguir y la barra del día',
  },
  {
    id: 'componer-empezar',
    tramo: 'componer',
    titulo: 'Toca, y se escribe solo',
    texto:
      'Pulsa «Tocar» y toca con la guitarra: al parar, lo que suena entra en la canción, y si no has elegido tonalidad la saco de lo que tocaste. Lo que dude sale marcado para corregirlo con un toque.',
    // Se entra tocando (adr/0190): el botón de la toma. Escribiendo, la lista de
    // «Qué poner ahora»; sin tonalidad, en un teléfono la barra que flota con las
    // cuatro de salida, y en el banco el estado vacío que las trae.
    objetivo:
      '[data-tour="componer-que-poner"], [data-tour="componer-tocar"], [data-tour="componer-tonalidad"], [data-tour="componer-empezar"]',
    nombre: 'por dónde empezar la canción',
    conLoQueFlota: true,
  },
  {
    id: 'componer-espacios',
    tramo: 'componer',
    titulo: 'Cuatro maneras de llevarla',
    texto:
      'Tocando es por donde se empieza, y a veces duda con los acordes; en Escribir la ves y la cambias acorde a acorde. En cuanto la canción tiene algo salen Ideas, que te propone por dónde seguir, y Ensayar, que te la hace tocar contra el metrónomo.',
    objetivo: '[data-tour="componer-espacios"]',
    nombre: 'los espacios de trabajo',
  },
  {
    // Aparte de los espacios porque es el que no se encuentra solo: estaba en el
    // raíl con el nombre «Salidas» y nadie sabía qué hacía (adr/0153).
    id: 'componer-ideas',
    tramo: 'componer',
    titulo: 'Si te atascas, pide ideas',
    texto:
      'Ideas sale en cuanto la canción tiene algo: le cuentas qué tenías pensado y cómo quieres que suene, y te propone dos o tres maneras de seguir con sus acordes y su tablatura. Las escuchas y te quedas con la que te guste.',
    // Con la canción en blanco la pestaña guarda su sitio pero no se ve
    // (adr/0191), y `checkVisibility` no lo sabe: se señala entonces la fila.
    objetivo: '[data-tour="componer-ideas"]:not([data-escondido]), [data-tour="componer-espacios"]',
    nombre: 'el espacio de ideas',
  },
  {
    id: 'afinar-afinador',
    tramo: 'afinar',
    titulo: 'Afinar, cuerda a cuerda',
    texto:
      'Elige tu afinación, pulsa «Escuchar la guitarra» y toca una cuerda al aire. Te digo si está alta o baja hasta que quede en su sitio.',
    objetivo: '[data-tour="afinar-afinador"]',
    nombre: 'el afinador',
  },
];

/** Los pasos de un tramo, en su orden. */
export function pasosDe(tramo: Tramo): readonly Paso[] {
  return PASOS.filter((paso) => paso.tramo === tramo);
}

/** Por dónde se sigue dentro del tramo: el paso guardado, o el primero. */
export function indiceDe(pasos: readonly Paso[], id: string | null): number {
  const guardado = pasos.findIndex((paso) => paso.id === id);
  return guardado === -1 ? 0 : guardado;
}
