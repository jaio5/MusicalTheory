/**
 * La canción, convertida en un fichero MIDI.
 *
 * **Es lo único que saca de aquí lo que has compuesto.** Hasta ahora lo único
 * descargable era el audio de lo que tocaste; el montaje —los acordes, sus
 * duraciones y el punteo— vivía dentro de la aplicación y no salía. Se compone
 * para llevárselo a un secuenciador, imprimirlo o mandárselo a alguien, así que
 * sin esto la aplicación es un cuaderno del que no se arrancan hojas.
 *
 * Va en `core/` y es TypeScript puro: escribir bytes no necesita navegador. Lo
 * que sí lo necesita —pedir la descarga— vive en `media/`.
 *
 * Se escribe un **formato 0**: una sola pista con todo dentro. La alternativa
 * era el formato 1, con el acompañamiento y el punteo en pistas separadas, y no
 * se hace porque `soundOf` ya entrega las dos cosas mezcladas contra el mismo
 * reloj —que es justo lo que hace que suenen juntas— y separarlas obligaría a
 * recorrer el montaje otra vez por un camino distinto, que es la forma de que
 * un día dejen de coincidir.
 */
import type { Instrumento, TimedEvent } from './playback';

/**
 * Pulsos de reloj por negra.
 *
 * Cuatrocientos ochenta porque es divisible por 2, 3, 4, 5, 6 y 8: la rejilla
 * del punteo son medias negras y los tresillos, si algún día los hay, caen
 * exactos. Es el valor que usa casi todo secuenciador.
 */
const PULSOS_POR_NEGRA = 480;

/** Un pulso de la aplicación es una negra: lo dice la rejilla del punteo. */
const TICKS = PULSOS_POR_NEGRA;

/** Lo fuerte que entra cada nota. Ni susurro ni tope, que se edita fuera. */
const VELOCIDAD = 80;

/**
 * El canal de cada instrumento, contando desde cero.
 *
 * **La batería va al diez** (el 9 aquí), que es donde la percusión general MIDI
 * la espera: en cualquier otro, un secuenciador la abre como un piano tocando
 * Dos y Rebemoles graves. El bajo, en el suyo, para poder ponerle su sonido.
 * **El punteo, en el tercero** (adr/0197): es lo que se tocó nota a nota, y
 * junto a los acordes no se podía llevar a otro instrumento ni editarlo aparte.
 * El formato sigue siendo una sola pista, y los canales bastan para que un
 * secuenciador la separe en instrumentos al abrirla (adr/0170).
 */
const CANAL: Readonly<Record<Instrumento, number>> = {
  acordes: 0,
  punteo: 2,
  bajo: 1,
  bateria: 9,
};

/** El sonido del bajo en el general MIDI: el bajo eléctrico tocado con dedos. */
const PROGRAMA_DEL_BAJO = 33;

/** El del punteo: la guitarra acústica de acero, que es con lo que se toca aquí. */
const PROGRAMA_DEL_PUNTEO = 25;

/** La fuerza del dominio, de 0 a 1, en la velocidad del MIDI, de 1 a 127. */
function velocidad(fuerza: number | undefined): number {
  if (fuerza === undefined) {
    return VELOCIDAD;
  }
  return Math.min(127, Math.max(1, Math.round(127 * fuerza)));
}

export interface OpcionesMidi {
  /** Lo que va dentro del fichero como nombre de la pista. */
  readonly nombre: string;
  readonly bpm: number;
  readonly beatsPerBar: number;
  /**
   * Dónde entra cada parte, en pulsos, y cómo se llama (adr/0269).
   *
   * Van al fichero como marcas, que es lo que un secuenciador pinta encima de
   * la pista: «Estrofa», «Estribillo». Sin ellas la canción llega como una
   * tira de notas sin forma.
   */
  readonly marcas?: readonly { readonly beat: number; readonly texto: string }[];
}

/**
 * Un número en la codificación de longitud variable del MIDI.
 *
 * Siete bits por byte y el más alto encendido mientras quede algo. Es el
 * formato de las esperas entre eventos, y es propio del MIDI: no hay nada en el
 * dominio que se le parezca.
 */
function variable(valor: number): number[] {
  const bytes = [valor & 0x7f];
  let resto = Math.floor(valor / 128);
  while (resto > 0) {
    bytes.unshift((resto & 0x7f) | 0x80);
    resto = Math.floor(resto / 128);
  }
  return bytes;
}

/** Cuatro bytes, el más significativo primero. */
function cuatro(valor: number): number[] {
  return [(valor >>> 24) & 0xff, (valor >>> 16) & 0xff, (valor >>> 8) & 0xff, valor & 0xff];
}

/** Las letras de una marca de bloque, que en MIDI son ASCII. */
function letras(texto: string): number[] {
  /* v8 ignore start -- recorrer un texto da letras, y una letra siempre tiene punto de código */
  return [...texto].map((letra) => letra.codePointAt(0) ?? 0);
  /* v8 ignore stop */
}

/**
 * El nombre, recortado a lo que cabe en un evento de texto.
 *
 * Ciento veintisiete bytes es donde la longitud deja de caber en un solo byte
 * de la codificación variable, y un nombre más largo que eso no es un nombre.
 * Se cuenta en bytes y no en letras: una `ñ` ocupa dos.
 */
function nombreCorto(nombre: string): number[] {
  // Las tildes se quitan antes de tirar lo que no es ASCII: «Canción» llegaba
  // como «Cancin», y es mejor una letra sin tilde que una palabra sin letra.
  const sinTildes = nombre.normalize('NFD').replace(/\p{M}/gu, '');
  const bytes = letras(sinTildes).filter((codigo) => codigo < 128);
  return bytes.slice(0, 127);
}

/** Un encendido o un apagado, ya colocado en el tiempo. */
interface Toque {
  readonly tick: number;
  readonly midi: number;
  readonly enciende: boolean;
  readonly canal: number;
  readonly velocidad: number;
}

/**
 * Los eventos del montaje, convertidos en encendidos y apagados ordenados.
 *
 * **Los apagados van antes que los encendidos en el mismo instante.** Dos
 * bloques seguidos con la misma nota —un `C` detrás de otro `C`— comparten el
 * tick de la frontera: encendiendo primero, el apagado del primero mata al
 * segundo y se pierde un acorde entero.
 */
function toques(eventos: readonly TimedEvent[]): Toque[] {
  const lista: Toque[] = [];
  for (const evento of eventos) {
    const empieza = Math.round(evento.startBeat * TICKS);
    // Al menos un tick de duración: una nota que empieza y acaba en el mismo
    // instante no la toca nadie, y redondeando puede pasar.
    const dura = Math.max(1, Math.round(evento.beats * TICKS));
    const canal = CANAL[evento.instrumento ?? 'acordes'];
    const fuerte = velocidad(evento.fuerza);
    for (const midi of evento.midis) {
      lista.push({ tick: empieza, midi, enciende: true, canal, velocidad: fuerte });
      lista.push({ tick: empieza + dura, midi, enciende: false, canal, velocidad: 0 });
    }
  }
  return lista.sort((uno, otro) =>
    uno.tick !== otro.tick ? uno.tick - otro.tick : Number(uno.enciende) - Number(otro.enciende),
  );
}

/**
 * El fichero MIDI de lo que suena.
 *
 * Entra lo que ya entrega `soundOf` —acordes y punteo contra el mismo reloj— y
 * sale el fichero entero, listo para descargar.
 */
export function ficheroMidi(
  eventos: readonly TimedEvent[],
  { nombre, bpm, beatsPerBar, marcas = [] }: OpcionesMidi,
): Uint8Array {
  const pista: number[] = [];

  const meta = (tipo: number, datos: readonly number[]) => {
    pista.push(...variable(0), 0xff, tipo, ...variable(datos.length), ...datos);
  };

  meta(0x03, nombreCorto(nombre));

  // El tempo va en microsegundos por negra, que es como lo guarda el formato.
  const microsegundos = Math.round(60_000_000 / bpm);
  meta(0x51, [(microsegundos >>> 16) & 0xff, (microsegundos >>> 8) & 0xff, microsegundos & 0xff]);

  // El compás. El denominador va como potencia de dos —un 2 quiere decir
  // negra—, y los dos últimos son los valores de siempre: las 24 señales de
  // reloj por negra y las ocho fusas por negra que espera todo el mundo.
  meta(0x58, [beatsPerBar, 2, 24, 8]);

  // El sonido del bajo, antes de su primera nota y solo si la hay: un cambio de
  // programa en un canal vacío no hace nada, pero ensucia el fichero.
  if (eventos.some((evento) => evento.instrumento === 'bajo')) {
    pista.push(...variable(0), 0xc0 | CANAL.bajo, PROGRAMA_DEL_BAJO);
  }
  if (eventos.some((evento) => evento.instrumento === 'punteo')) {
    pista.push(...variable(0), 0xc0 | CANAL.punteo, PROGRAMA_DEL_PUNTEO);
  }

  // Las marcas de las partes, cada una en su sitio y **antes** de lo que suena
  // en ese mismo instante: la marca dice qué empieza, y va delante.
  const pendientes = marcas
    .map((marca) => ({ tick: Math.round(marca.beat * TICKS), texto: marca.texto }))
    .sort((una, otra) => una.tick - otra.tick);
  let anterior = 0;
  const marcarHasta = (tick: number) => {
    while (pendientes[0] !== undefined && pendientes[0].tick <= tick) {
      const marca = pendientes.shift()!;
      const texto = nombreCorto(marca.texto);
      pista.push(
        ...variable(marca.tick - anterior),
        0xff,
        0x06,
        ...variable(texto.length),
        ...texto,
      );
      anterior = marca.tick;
    }
  };
  for (const toque of toques(eventos)) {
    marcarHasta(toque.tick);
    pista.push(...variable(toque.tick - anterior));
    pista.push((toque.enciende ? 0x90 : 0x80) | toque.canal, toque.midi & 0x7f, toque.velocidad);
    anterior = toque.tick;
  }
  // Una marca detrás de la última nota no señala nada que suene: no se escribe.

  meta(0x2f, []);

  return Uint8Array.from([
    ...letras('MThd'),
    ...cuatro(6),
    0x00,
    0x00, // formato 0
    0x00,
    0x01, // una pista
    (PULSOS_POR_NEGRA >>> 8) & 0xff,
    PULSOS_POR_NEGRA & 0xff,
    ...letras('MTrk'),
    ...cuatro(pista.length),
    ...pista,
  ]);
}

/**
 * Un nombre de fichero que no muerda a ningún sistema.
 *
 * Sin acentos, sin espacios y sin lo que Windows no deja: la descarga acaba en
 * el disco de alguien, y un fichero que no se puede guardar no vale de nada.
 *
 * La extensión se pide porque la copia de la canción (`.caos.json`) sale del mismo
 * título, y cambiarle la de MIDI con una expresión era depender de cómo acaba esta.
 */
export function nombreDeFichero(titulo: string, extension = 'mid'): string {
  const limpio = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${limpio === '' ? 'cancion' : limpio}.${extension}`;
}
