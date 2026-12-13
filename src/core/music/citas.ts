/**
 * **Frases de músicos**, como los consejos de los juegos, según el estilo que
 * buscas (adr/0196).
 *
 * Una lista cerrada y curada a mano: **ninguna la escribe la IA** ni se genera.
 * Cada una es de una persona real, con la obra donde se dijo o escribió. Se
 * comprobaron en la sección con fuente de Wikiquote (`comprobada`), que cita esa
 * obra; la obra misma no se ha consultado, y eso lo dice el ADR. Las que se
 * dijeron en inglés van traducidas por nosotros y con el original al lado. **Solo
 * frases dichas en inglés o en español**: de una dicha en otro idioma, el inglés
 * de Wikiquote ya es una traducción de otro, y no se puede enseñar como original.
 *
 * **Nada de letras de canciones**, que son obra protegida entera aunque sea un
 * verso, y nada de lo que Wikiquote pone en «Atribuidas», «Discutidas» o «Mal
 * atribuidas»: una frase famosa sin fuente suele ser de otro. Por eso el cine no
 * tiene frase propia y el bolero o el reggae toman la de Seeger: mejor una que
 * vale para todos que una dudosa. Una entrevista de periodista es segunda mano
 * como un libro: lleva `citada`.
 */

import type { StyleId } from './styles';

export interface Cita {
  readonly id: string;
  /** Lo que se lee, en español. */
  readonly texto: string;
  /** Tal como se dijo, si fue en otro idioma: se enseña al lado de la traducción. */
  readonly original: { readonly texto: string; readonly idioma: string } | null;
  readonly autor: string;
  /** Dónde se dijo o escribió: la obra, el medio, la fecha, la página. */
  readonly fuente: string;
  /**
   * Si la obra es de otro que la recoge —una biografía, un artículo, un libro de
   * citas—, y no del músico o una entrevista suya. Se dice «citado en»: «en»
   * haría creer que el músico lo dijo en esa obra.
   */
  readonly citada: boolean;
  /** Dónde se comprobó que esa obra la recoge. */
  readonly comprobada: string;
  /** Los estilos a los que habla, o todos. */
  readonly estilos: readonly StyleId[] | 'todos';
}

const WIKIQUOTE = 'https://en.wikiquote.org/wiki/';

export const CITAS: readonly Cita[] = [
  {
    id: 'parker-vivirlo',
    texto: 'Si no lo vives, no saldrá por tu saxo.',
    original: { texto: "If you don't live it, it won't come out of your horn.", idioma: 'en' },
    autor: 'Charlie Parker',
    fuente: 'Robert George Reisner, «Bird: The Legend of Charlie Parker» (1977), p. 27',
    citada: true,
    comprobada: `${WIKIQUOTE}Charlie_Parker`,
    estilos: ['jazz', 'blues'],
  },
  {
    id: 'parker-que-te-toque',
    texto: 'No toques el saxofón. Deja que él te toque a ti.',
    original: { texto: "Don't play the saxophone. Let it play you.", idioma: 'en' },
    autor: 'Charlie Parker',
    fuente: 'William Safire y Leonard Safir (eds.), «Words of Wisdom» (1990), p. 435',
    citada: true,
    comprobada: `${WIKIQUOTE}Charlie_Parker`,
    estilos: ['jazz'],
  },
  {
    id: 'ellington-la-banda',
    texto: 'Mi banda es mi instrumento, más que el piano.',
    original: { texto: 'My band is my instrument more than the piano.', idioma: 'en' },
    autor: 'Duke Ellington',
    fuente: 'Richard O. Boyer, «The Hot Bach», The New Yorker (1 de julio de 1944)',
    citada: true,
    comprobada: `${WIKIQUOTE}Duke_Ellington`,
    estilos: ['jazz', 'funk'],
  },
  {
    id: 'richards-una-y-otra-vez',
    texto: 'Me pasaba horas y horas con la misma pista: atrás otra vez, y atrás otra vez.',
    original: {
      texto: "I'd spend hours and hours on the same track, back again, and back again.",
      idioma: 'en',
    },
    autor: 'Keith Richards',
    fuente: 'Ralph Denyer, «The Guitar Handbook» (2002), p. 66',
    citada: true,
    comprobada: `${WIKIQUOTE}Keith_Richards`,
    estilos: ['rock', 'blues', 'metal'],
  },
  {
    id: 'richards-solista-y-ritmica',
    texto: 'Acabábamos con la diferencia entre la guitarra solista y la rítmica.',
    original: {
      texto: "We'd do away with the differences between lead and rhythm guitar.",
      idioma: 'en',
    },
    autor: 'Keith Richards',
    fuente: 'Ralph Denyer, «The Guitar Handbook» (2002)',
    citada: true,
    comprobada: `${WIKIQUOTE}Keith_Richards`,
    estilos: ['rock', 'metal', 'funk'],
  },
  {
    id: 'mccartney-olfato',
    texto: 'Siempre seguimos nuestro propio olfato; casi siempre, al menos.',
    original: {
      texto: 'We only ever followed our own noses—most of the time, anyway.',
      idioma: 'en',
    },
    autor: 'Paul McCartney',
    fuente: '«The Beatles Anthology» (2000), p. 212',
    citada: false,
    comprobada: `${WIKIQUOTE}Paul_McCartney`,
    estilos: ['pop', 'rock'],
  },
  {
    id: 'dylan-las-rimas',
    texto: 'Primero sacas las rimas, y luego vas hacia atrás.',
    original: { texto: 'You get the rhymes first and work it back.', idioma: 'en' },
    autor: 'Bob Dylan',
    fuente: 'Paul Zollo, «Bob Dylan: The Song Talk Interview» (1991)',
    citada: false,
    comprobada: `${WIKIQUOTE}Bob_Dylan`,
    estilos: ['folk', 'pop'],
  },
  {
    id: 'seeger-eslabones',
    texto: 'Todos los que escriben canciones son eslabones de una cadena.',
    original: { texto: 'All songwriters are links in a chain.', idioma: 'en' },
    autor: 'Pete Seeger',
    fuente: 'Entrevista con Paul Zollo (1988)',
    citada: false,
    comprobada: `${WIKIQUOTE}Pete_Seeger`,
    estilos: ['folk', 'country', 'bolero', 'reggae'],
  },
  {
    id: 'seeger-notas-falsas',
    texto:
      'La forma más fácil de no dar una nota falsa es no abrir nunca la boca para cantar. Qué error sería.',
    original: {
      texto:
        'The easiest way to avoid wrong notes is to never open your mouth and sing. What a mistake that would be.',
      idioma: 'en',
    },
    autor: 'Pete Seeger',
    fuente: 'David King Dunaway, «How Can I Keep from Singing: Pete Seeger» (1981), p. 95',
    citada: true,
    comprobada: `${WIKIQUOTE}Pete_Seeger`,
    estilos: 'todos',
  },
  {
    id: 'seeger-practicar',
    texto: 'No odio practicar. Me resisto a hacerlo.',
    original: { texto: "I don't hate practicing. I resist it.", idioma: 'en' },
    autor: 'Pete Seeger',
    fuente: 'David King Dunaway, «How Can I Keep from Singing: Pete Seeger» (1981), p. 117',
    citada: true,
    comprobada: `${WIKIQUOTE}Pete_Seeger`,
    estilos: ['folk', 'country'],
  },
  {
    id: 'parton-las-unas',
    texto: 'Mis uñas son mi sección rítmica cuando escribo una canción sola.',
    original: {
      texto: "My nails are my rhythm section, when I'm writing a song all alone.",
      idioma: 'en',
    },
    autor: 'Dolly Parton',
    fuente: 'Roger Ebert, «Dolly Parton: Gee, She’s So Nice» (7 de diciembre de 1980)',
    citada: true,
    comprobada: `${WIKIQUOTE}Dolly_Parton`,
    estilos: ['country', 'pop'],
  },
  {
    id: 'nelson-un-regalo',
    texto: 'Es un regalo. Todo sale de alguna parte.',
    original: { texto: "It's a gift. It all comes from somewhere.", idioma: 'en' },
    autor: 'Willie Nelson',
    fuente: 'Michael Hann, The Guardian (17 de mayo de 2012)',
    citada: true,
    comprobada: `${WIKIQUOTE}Willie_Nelson`,
    estilos: ['country'],
  },
  {
    id: 'paco-tradicion',
    texto: 'El corazón me pide tradición y la cabeza, innovación.',
    original: null,
    autor: 'Paco de Lucía',
    fuente: 'El País, «Muere Paco de Lucía» (26 de febrero de 2014)',
    citada: true,
    comprobada: 'https://es.wikiquote.org/wiki/Paco_de_Luc%C3%ADa',
    estilos: ['flamenco'],
  },
  {
    id: 'stravinski-combinar-notas',
    texto: 'Los compositores combinan notas, y ya está.',
    original: { texto: "Composers combine notes, that's all.", idioma: 'en' },
    autor: 'Ígor Stravinski',
    fuente: 'Ígor Stravinski y Robert Craft, «Themes and Conclusions» (1982), p. 52',
    citada: false,
    comprobada: `${WIKIQUOTE}Igor_Stravinsky`,
    estilos: 'todos',
  },
];

/** Las frases para un estilo: las suyas primero, y luego las que valen para todos. */
export function citasDe(estilo: StyleId): readonly Cita[] {
  const suyas = CITAS.filter((cita) => cita.estilos !== 'todos' && cita.estilos.includes(estilo));
  const generales = CITAS.filter((cita) => cita.estilos === 'todos');
  return [...suyas, ...generales];
}

/** La frase número `vuelta` de ese estilo, dando la vuelta al llegar al final. */
export function citaDe(estilo: StyleId, vuelta: number): Cita {
  const lista = citasDe(estilo);
  const indice = ((Math.trunc(vuelta) % lista.length) + lista.length) % lista.length;
  return lista[indice]!;
}
