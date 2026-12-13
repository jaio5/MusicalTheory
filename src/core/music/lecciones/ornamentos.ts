/**
 * Los ornamentos: apoyatura, mordente, trino y grupeto.
 *
 * Curso: 1.º de Profesional (adr/0176).
 * Asignatura: lenguaje. Destreza: teoria.
 * Fuente: Real Decreto 1577/2006 (anexo I, Lenguaje musical: «Conocimiento y
 * aplicación de ornamentos adecuándolos a la época de la obra interpretada»,
 * https://www.boe.es/buscar/act.php?id=BOE-A-2007-1221) y su concreción en el CPM
 * de Elda para las Enseñanzas Profesionales (2024-25,
 * https://portal.edu.gva.es/conservatorioelda/wp-content/uploads/sites/1677/2024/11/LENGUAJE-MUSICAL-EP.pdf),
 * que pone las notas de adorno en 1.º (apoyatura, mordente de una y dos notas,
 * grupeto de tres y cuatro notas, trino; pág. 19 del PDF) y en 2.º solo
 * «profundizar en la interpretación de mordentes, apoyaturas y grupetos» (pág. 23).
 *
 * Las notas de adorno son las vecinas de la escala, así que se escriben en la
 * tonalidad de quien estudia y por letra (`spelling.ts`). Cómo se toca cada
 * signo cambia con la época —el trino barroco empieza por arriba—, y donde es
 * costumbre y no regla, se dice así.
 */

import { keyName, type KeyMode } from '../keys';
import type { LessonNotes } from '../lessons';
import type { PitchClass } from '../notes';
import { keyScale, spelledName, type SpelledNote } from '../spelling';
import { choices } from './comun';

function serie(notas: readonly SpelledNote[]): string {
  return notas.map(spelledName).join(' · ');
}

const VALORES = [
  'Una semicorchea',
  'Una corchea',
  'Una negra',
  'Una blanca',
  'Una corchea con puntillo',
] as const;

/** Lo que se lleva la apoyatura: la mitad de una nota sin puntillo, dos tercios de una con él. */
const APOYATURAS: readonly {
  principal: string;
  dura: (typeof VALORES)[number];
  porque: string;
}[] = [
  { principal: 'una negra', dura: 'Una corchea', porque: 'la mitad de la negra' },
  { principal: 'una negra con puntillo', dura: 'Una negra', porque: 'dos de sus tres corcheas' },
  { principal: 'una blanca', dura: 'Una negra', porque: 'la mitad de la blanca' },
  { principal: 'una blanca con puntillo', dura: 'Una blanca', porque: 'dos de sus tres negras' },
  { principal: 'una corchea', dura: 'Una semicorchea', porque: 'la mitad de la corchea' },
];

const SIGNOS = {
  trino: 'Las letras tr, con una línea ondulada si dura',
  grupeto: 'Una ese tumbada encima de la nota',
  mordente: 'Un zigzag corto encima de la nota',
  'mordente inferior': 'Un zigzag corto atravesado por una raya vertical',
} as const;

type ConSigno = keyof typeof SIGNOS;

const GRADOS = [2, 4, 1, 5, 3] as const;

export function ornamentosLesson(tonic: PitchClass, mode: KeyMode): LessonNotes {
  const clave = keyName(tonic, mode);
  const escala = keyScale(tonic, mode);
  const giro = tonic + (mode === 'minor' ? 1 : 0);
  const nota = (indice: number) => escala[(indice + 7) % 7]!;

  const k = GRADOS[giro % GRADOS.length]!;
  const P = nota(k);
  const S = nota(k + 1);
  const Inf = nota(k - 1);
  const p = spelledName(P);

  const invertido = giro % 2 === 1;
  const grupeto = invertido ? [Inf, P, S, P] : [S, P, Inf, P];
  const alReves = invertido ? [S, P, Inf, P] : [Inf, P, S, P];

  const apoyatura = APOYATURAS[giro % APOYATURAS.length]!;
  const otrosValores = VALORES.filter((valor) => valor !== apoyatura.dura);

  const signos = Object.keys(SIGNOS) as ConSigno[];
  const conSigno = signos[giro % signos.length]!;

  return {
    points: [
      'La apoyatura es una nota pequeña que va en el tiempo de la principal y le quita valor: la mitad si la principal no lleva puntillo y dos tercios si lo lleva. La acciacatura, con la plica tachada, se toca muy rápida y apenas quita nada.',
      `El mordente es la principal, su vecina y otra vez la principal, deprisa. En ${clave}, un mordente sobre ${p} suena ${serie([P, S, P])}; el inferior, con una raya que atraviesa el signo, ${serie([P, Inf, P])}.`,
      `El trino, «tr», alterna deprisa la principal con la de arriba durante todo su valor: ${p} con ${spelledName(S)}. En la música barroca se suele empezar por la de arriba; desde el clasicismo, por la principal.`,
      `El grupeto rodea la nota: la de arriba, la principal, la de abajo y la principal, ${serie([S, P, Inf, P])}. El invertido empieza por abajo: ${serie([Inf, P, S, P])}.`,
      'Las vecinas son las de la escala. Si hay que alterarlas, la alteración se escribe pequeña encima del signo, para la de arriba, o debajo, para la de abajo.',
    ],
    exercises: [
      {
        prompt: `En ${clave}, ¿qué notas suenan en un mordente sobre ${p}?`,
        choices: choices(serie([P, S, P]), [
          serie([P, Inf, P]),
          serie([S, P, Inf, P]),
          serie([P, S, P, S, P, S]),
        ]),
        why: `El mordente va de la principal a la de arriba y vuelve: ${serie([P, S, P])}. Con la de abajo sería el inferior, y rodeándola, un grupeto.`,
      },
      {
        prompt: `En ${clave}, ¿en qué orden suena un grupeto ${invertido ? 'invertido ' : ''}sobre ${p}?`,
        choices: choices(serie(grupeto), [serie(alReves), serie([P, S, P]), serie([P, Inf, P])]),
        why: invertido
          ? `El grupeto invertido empieza por la de abajo, ${spelledName(Inf)}, pasa por la principal, sube a ${spelledName(S)} y vuelve: ${serie(grupeto)}.`
          : `El grupeto empieza por la de arriba, ${spelledName(S)}, pasa por la principal, baja a ${spelledName(Inf)} y vuelve: ${serie(grupeto)}.`,
      },
      {
        prompt: `En ${clave}, un trino sobre ${p}: ¿con qué nota alterna?`,
        choices: choices(spelledName(S), [
          spelledName(Inf),
          spelledName(nota(k + 2)),
          spelledName(nota(k + 3)),
        ]),
        why: `El trino alterna la principal con la nota de arriba de la escala: ${p} con ${spelledName(S)}, durante todo su valor.`,
      },
      {
        prompt: `Una apoyatura delante de ${apoyatura.principal}, ¿cuánto dura?`,
        choices: choices(
          apoyatura.dura,
          [0, 1, 2].map((salto) => otrosValores[(giro + salto) % 4]!),
        ),
        why: `Se lleva ${apoyatura.porque}: la mitad si la principal no tiene puntillo, dos tercios si lo tiene. La principal se toca en lo que queda.`,
      },
      {
        prompt: `¿Cómo se escribe el ${conSigno}?`,
        choices: choices(
          SIGNOS[conSigno],
          signos.filter((otro) => otro !== conSigno).map((otro) => SIGNOS[otro]),
        ),
        why: `${SIGNOS[conSigno]}. El trino es «tr»; el grupeto, una ese tumbada; el mordente, un zigzag corto, y el inferior lleva además una raya vertical.`,
      },
      {
        prompt: '¿En qué se distingue la acciacatura de la apoyatura?',
        choices: choices('Se toca muy rápida y apenas quita valor a la principal', [
          'Va después de la nota principal',
          'Dura siempre la mitad de la principal',
          'Suena a la vez que la principal, como un acorde',
        ]),
        why: 'Las dos son notas pequeñas delante de la principal. La apoyatura se lleva la mitad o dos tercios de su valor; la acciacatura, con la plica tachada, pasa casi sin tiempo.',
      },
    ],
  };
}
