/// <reference types="next/image-types/global" />
/*
 * GENERADO por arte/aprender/build.py. No se edita a mano: se cambia el script y
 * se vuelve a ejecutar (`python3 arte/aprender/build.py`).
 *
 * Las medidas de las imágenes de `_arte/` en píxeles del dibujo, no de pantalla,
 * y el orden de lo que hay en cada hoja. Quien pinta multiplica por la escala, que
 * siempre es entera.
 */

import elemental1 from './_arte/vineta-elemental-1.png';
import elemental2 from './_arte/vineta-elemental-2.png';
import elemental3 from './_arte/vineta-elemental-3.png';
import elemental4 from './_arte/vineta-elemental-4.png';
import profesional1 from './_arte/vineta-profesional-1.png';
import profesional2 from './_arte/vineta-profesional-2.png';
import profesional3 from './_arte/vineta-profesional-3.png';
import profesional4 from './_arte/vineta-profesional-4.png';
import profesional5 from './_arte/vineta-profesional-5.png';
import profesional6 from './_arte/vineta-profesional-6.png';

/**
 * Lo que mide cada viñeta. Hay una por curso y **cada una es su imagen**: se pinta
 * un curso cada vez, y la hoja entera pesaba siete veces más que una.
 */
export const VINETA = { ancho: 160, alto: 64 } as const;

/** La imagen de la viñeta de cada curso, con su huella en el nombre. */
export const IMAGEN_DE_LA_VINETA = {
  'elemental-1': elemental1,
  'elemental-2': elemental2,
  'elemental-3': elemental3,
  'elemental-4': elemental4,
  'profesional-1': profesional1,
  'profesional-2': profesional2,
  'profesional-3': profesional3,
  'profesional-4': profesional4,
  'profesional-5': profesional5,
  'profesional-6': profesional6,
} as const;

export type CursoConVineta = keyof typeof IMAGEN_DE_LA_VINETA;

/**
 * Una insignia por medalla, una al lado de otra en este orden; arriba la ganada y
 * abajo la que falta (`_arte/insignias.png`).
 */
export const INSIGNIA = { lado: 16 } as const;

export const MEDALLAS_CON_INSIGNIA = [
  'primer-paso',
  'primera-escala',
  'cinco-escalas',
  'sin-fallar',
  'curso-completo',
  'elemental-superado',
  'profesional-superado',
  'primera-cancion',
  'de-oido',
  'a-tu-manera',
  'ensayo-entero',
  'ensayo-limpio',
  'racha-siete',
  'repaso-al-dia',
  'meta-diaria',
] as const;

/**
 * La sala de la celebración, en fotogramas de izquierda a derecha
 * (`_arte/celebracion.png`). El último es todo encendido, y es el que se queda.
 * `mascota` es dónde va la esquina del profesor, que no está en la hoja.
 */
export const CELEBRACION = {
  ancho: 112,
  alto: 72,
  fotogramas: 6,
  mascota: { x: 40, y: 4, lado: 32 },
} as const;
