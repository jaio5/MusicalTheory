/**
 * Un número de cosas en masculino, en letra hasta treinta y en cifra desde ahí.
 *
 * Para los recuentos del temario que se leen en una frase —«diez cursos en dos
 * grados»—. Estaban escritos a mano, y el temario crece: una frase que dice
 * «diez» con once cursos en pantalla miente justo donde se mira para saber qué
 * hay. Saliendo de `COURSES` y `GRADES`, lo que diga es lo que hay.
 *
 * Masculino porque lo que se cuenta aquí son cursos y grados: «un curso» y
 * «veintiún cursos», no «uno». De treinta para arriba en cifra, que en una frase
 * corta se lee mejor «34 cursos» que «treinta y cuatro cursos».
 */
const HASTA_TREINTA = [
  'cero',
  'un',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'once',
  'doce',
  'trece',
  'catorce',
  'quince',
  'dieciséis',
  'diecisiete',
  'dieciocho',
  'diecinueve',
  'veinte',
  'veintiún',
  'veintidós',
  'veintitrés',
  'veinticuatro',
  'veinticinco',
  'veintiséis',
  'veintisiete',
  'veintiocho',
  'veintinueve',
  'treinta',
] as const;

export function enLetra(n: number): string {
  return HASTA_TREINTA[n] ?? String(n);
}

/** Lo mismo con la primera en mayúscula, para cuando abre la frase. */
export function enLetraAlEmpezar(n: number): string {
  const palabra = enLetra(n);
  return palabra.charAt(0).toUpperCase() + palabra.slice(1);
}
