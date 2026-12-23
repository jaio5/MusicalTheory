/**
 * Punto de entrada del dominio musical.
 *
 * Las capas de arriba importan de aquí, no de los ficheros sueltos, para que
 * mover una pieza dentro de core/ no rompa a nadie.
 */

export * from './notes';
export * from './scales';
export * from './spelling';
export * from './pentagrama';
export * from './acorde-escrito';
export * from './bajo';
export * from './arpegios';
export * from './lessons';
export { leccionYaPedida, pedirLaLeccion } from './lecciones/a-pedir';
export * from './ear';
export * from './curriculum';
export * from './presentaciones';
export * from './resumenes';
export * from './progress';
export * from './posiciones';
export * from './huellas-del-repaso';
export * from './days';
export * from './review';
export * from './tempo';
export * from './chord-symbols';
export * from './chord-matching';
export * from './chords';
export * from './judgement';
export * from './circle-of-fifths';
export * from './keys';
export * from './styles';
export * from './harmonic-function';
export * from './salidas';
export * from './suggestions';
export * from './transitions';
export * from './progressions';
export { cifrarGrados } from './cifrar-grados';
export * from './song';
export * from './melody';
export * from './melody-suggestions';
export * from './arrangement';
export * from './modular';
export * from './cancion-para-la-ia';
export * from './cancion-para-el-profesor';
export * from './ensayo';
export * from './capture';
export * from './tonalidad-de-lo-oido';
export * from './corregir-un-acorde';
export * from './lo-que-hiciste';
export * from './propuestas-de-teoria';
export * from './retos';
export * from './citas';
export * from './playback';
export * from './banda';
export * from './capas';
export * from './midi';
export * from './copia-de-la-cancion';
export * from './glossary';
export * from './la-unidad-que-lo-explica';
export * from './la-tonalidad-de-la-unidad';
export * from './ejercicios';
export * from './practica-del-dia';
export * from './notacion';
export * from './numeracion';
export * from './simulacro';
