/**
 * Lo que la lección necesita saber de cada tipo de ejercicio para pintarlo, y
 * nada que decida si se acertó: eso es `comprobar`, del dominio.
 *
 * Aquí está lo que es de pantalla: qué se lee como título del paso, cuándo hay
 * algo que comprobar, qué se dice si se pulsa «Comprobar» sin nada, cómo se
 * escribe la buena en la hoja al fallar y con qué frase se celebra el acierto.
 * Una función por pregunta y no un componente: así cada tipo nuevo es una rama
 * más que TypeScript obliga a escribir, y se prueba sin montar nada.
 */

import {
  CELDAS,
  enNotacion,
  nombreConOctava,
  ritmoEscrito,
  type Celda,
  type EarExercise,
  type Ejercicio,
  type LoQuePide,
  octavasEn,
  type Notacion,
  type Numeracion,
  type Paso,
  type Respuesta,
} from '@core/music';

/** Lo que dura un ritmo, en negras: el compás que se escribe en el dictado. */
export function negrasDe(celdas: readonly Celda[]): number {
  return celdas.reduce(
    (total, celda) => total + CELDAS[celda].golpes.reduce((suma, golpe) => suma + golpe.negras, 0),
    0,
  );
}

/**
 * El título de un paso: el enunciado del ejercicio o, en una tarjeta, su primera
 * frase. Es lo que recibe el foco al llegar al paso (ESTILO, el foco va a lo que
 * sustituye a lo pulsado).
 */
export function tituloDelPaso(paso: Paso): string {
  if (paso.clase === 'tarjeta') {
    return partirLaIdea(paso.texto).titulo;
  }
  return paso.ejercicio.tipo === 'escuchar-y-elegir'
    ? paso.ejercicio.oido.prompt
    : paso.ejercicio.enunciado;
}

/**
 * Una idea partida en su titular y lo que sigue: la primera frase arriba, en la
 * letra de los títulos, y el resto al cuerpo.
 *
 * Las ideas de la presentación de una unidad son una frase corta y se quedan en
 * título solo. **Se parte por el punto y seguido, no por los dos puntos**: «Las
 * notas son siete y van en el mismo orden: Do, Re, Mi…» es una frase entera, y
 * partida por los dos puntos dejaba debajo una lista suelta.
 */
export function partirLaIdea(texto: string): { readonly titulo: string; readonly resto: string } {
  const punto = /\.\s+(?=[A-ZÁÉÍÓÚÑ¿¡«(])/u.exec(texto);
  if (punto === null) {
    return { titulo: texto, resto: '' };
  }
  return {
    titulo: texto.slice(0, punto.index + 1),
    resto: texto.slice(punto.index + punto[0].length),
  };
}

/** Si ya hay una respuesta que se pueda comprobar. Sin ella, «Comprobar» avisa. */
export function estaLista(ejercicio: Ejercicio, respuesta: Respuesta | null): boolean {
  if (respuesta === null) {
    return false;
  }
  switch (respuesta.tipo) {
    case 'orden':
      return ejercicio.tipo === 'ordenar' && respuesta.fichas.length === ejercicio.fichas.length;
    case 'parejas':
      return (
        ejercicio.tipo === 'emparejar' &&
        Object.keys(respuesta.parejas).length === ejercicio.parejas.length
      );
    case 'ritmo':
      return (
        ejercicio.tipo === 'dictado-ritmico' &&
        Math.abs(negrasDe(respuesta.celdas) - negrasDe(ejercicio.ritmo)) < 1e-6
      );
    case 'mastil':
      return respuesta.notas.length > 0;
    case 'notas':
      return (
        ejercicio.tipo === 'dictado-melodico' &&
        respuesta.notas.length === ejercicio.notas.length &&
        respuesta.notas.every((nota) => nota !== null)
      );
    case 'lectura':
      return (
        ejercicio.tipo === 'lectura-rapida' && respuesta.letras.length === ejercicio.notas.length
      );
    default:
      return true;
  }
}

/** Qué falta, dicho al pulsar «Comprobar» antes de tiempo: lo que hay que hacer, no que está mal. */
export function loQueFalta(ejercicio: Ejercicio): string {
  switch (ejercicio.tipo) {
    case 'ordenar':
      return 'Pon todas las fichas arriba, en su orden.';
    case 'emparejar':
      return 'Une todas las parejas primero.';
    case 'dictado-ritmico':
      return 'Llena el compás con las fichas primero.';
    case 'marcar-mastil':
      return 'Marca alguna nota en el mástil primero.';
    case 'leer-ritmo':
      return 'Pulsa «Empezar» y marca el ritmo primero.';
    case 'dictado-melodico':
      return 'Escribe todas las notas primero.';
    case 'lectura-rapida':
      return 'Pulsa «Empezar» y nombra todas las notas primero.';
    default:
      return 'Elige una respuesta primero.';
  }
}

/**
 * Un texto del dominio como se lee: sus octavas en la numeración elegida
 * (adr/0177) y sus notas en la notación elegida (adr/0163). Las dos, siempre
 * juntas y en este orden: `octavasEn` deja la letra, y `enNotacion` la cambia.
 */
export function comoSeLee(texto: string, notacion: Notacion, numeracion: Numeracion): string {
  return enNotacion(octavasEn(texto, numeracion), notacion);
}

/**
 * La respuesta buena, escrita para la hoja al fallar: «La buena era «X».». En la
 * notación y la numeración que se hayan elegido, como todo lo que se lee.
 */
export function laBuena(ejercicio: Ejercicio, notacion: Notacion, numeracion: Numeracion): string {
  const en = (texto: string) => comoSeLee(texto, notacion, numeracion);
  switch (ejercicio.tipo) {
    case 'elegir':
    case 'leer-pentagrama':
      return en(ejercicio.opciones.find((opcion) => opcion.correct)!.text);
    case 'escuchar-y-elegir':
      return en(ejercicio.oido.choices.find((opcion) => opcion.correct)!.text);
    case 'verdadero-o-falso':
      return ejercicio.verdadera ? 'Verdadero' : 'Falso';
    case 'ordenar':
      return ejercicio.fichas.map(en).join(', ');
    case 'emparejar':
      return ejercicio.parejas
        .map((pareja) => `${en(pareja.izquierda)}: ${en(pareja.derecha)}`)
        .join('; ');
    case 'dictado-ritmico':
      return ritmoEscrito(ejercicio.ritmo);
    case 'marcar-mastil':
      return ejercicio.nombres.map(en).join(', ');
    case 'cantar':
      return en(ejercicio.nombre);
    case 'tocar':
      return 'Tocar el tramo entero';
    case 'leer-ritmo':
      return ritmoEscrito(ejercicio.ritmo);
    case 'cantar-melodia':
      return ejercicio.nombres.map(en).join(', ');
    case 'dictado-melodico':
    case 'lectura-rapida':
      return ejercicio.notas
        .map((nota) =>
          en(ejercicio.tipo === 'lectura-rapida' ? nota.letter : nombreConOctava(nota, numeracion)),
        )
        .join(', ');
  }
}

/** El porqué de un ejercicio, si lo trae. Tocar no lo trae: lo que se toca ya suena. */
export function porqueDe(
  ejercicio: Ejercicio,
  notacion: Notacion,
  numeracion: Numeracion,
): string | undefined {
  if (ejercicio.tipo === 'tocar') {
    return undefined;
  }
  const porque = ejercicio.tipo === 'escuchar-y-elegir' ? ejercicio.oido.why : ejercicio.porque;
  return comoSeLee(porque, notacion, numeracion);
}

/**
 * Lo que se dice al acertar, según el tipo y cuántas van seguidas.
 *
 * **Rota**, para que no sea un sello: «Eso es.», «Exacto.», y lo de su tipo —oír,
 * leer, tocar—. A las cinco seguidas, «¡Así!», que es la única exclamación de la
 * lección; a las diez, «Diez sin fallar.» (`aprender-diseno.md`, 3.1).
 */
export function tituloDelAcierto(ejercicio: Ejercicio, seguidas: number): string {
  if (seguidas === 5) {
    return '¡Así!';
  }
  if (seguidas === 10) {
    return 'Diez sin fallar.';
  }
  const propio: Partial<Record<Ejercicio['tipo'], string>> = {
    'escuchar-y-elegir': 'Bien oído.',
    'dictado-ritmico': 'Bien oído.',
    'leer-pentagrama': 'Así se lee.',
    tocar: 'Sonó limpio.',
    cantar: 'Afinado.',
    'cantar-melodia': 'Afinado.',
    'dictado-melodico': 'Bien oído.',
    'leer-ritmo': 'A tiempo.',
    'lectura-rapida': 'Así se lee.',
  };
  const generales = ['Eso es.', 'Exacto.'];
  return propio[ejercicio.tipo] ?? generales[(seguidas + 1) % generales.length]!;
}

/**
 * Si un paso se contesta con el micro —tocar y cantar, una nota o una melodía— y
 * no con «Comprobar»: esos los juzga el motor de tono y avisan solos al terminar.
 */
export function seContestaConElMicro(paso: Paso): boolean {
  return (
    paso.clase === 'ejercicio' &&
    (paso.ejercicio.tipo === 'tocar' ||
      paso.ejercicio.tipo === 'cantar' ||
      paso.ejercicio.tipo === 'cantar-melodia')
  );
}

/** Lo que suena en un paso, si suena algo: lo que vuelve a sonar en la hoja. */
export function oidoDelPaso(paso: Paso): EarExercise | undefined {
  if (paso.clase === 'tarjeta') {
    return undefined;
  }
  const ejercicio = paso.ejercicio;
  switch (ejercicio.tipo) {
    case 'escuchar-y-elegir':
    case 'dictado-ritmico':
    case 'verdadero-o-falso':
    case 'dictado-melodico':
      return ejercicio.oido;
    case 'cantar-melodia':
      return ejercicio.referencia;
    default:
      return undefined;
  }
}

/**
 * Lo que dice el botón de saltar según lo que pide el paso: «Ahora sin
 * guitarra», «Ahora sin sonido». Lo que no pide nada no se salta.
 */
export function textoDeSaltar(pide: LoQuePide): string | undefined {
  const textos: Readonly<Partial<Record<LoQuePide, string>>> = {
    guitarra: 'Ahora sin guitarra',
    micro: 'Ahora no puedo cantar',
    sonido: 'Ahora sin sonido',
  };
  return textos[pide];
}
