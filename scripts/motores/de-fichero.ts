/**
 * El motor que no escucha: **lee los acordes que otro programa escribió** para la
 * misma grabación y los pasa por el banco, con la misma regla que el de aquí.
 *
 *     ACORDES_DE=otro pnpm medir:tomas <carpeta> --motor scripts/motores/de-fichero.ts
 *
 * Al lado de cada canción —`mi-cancion.mp3` y su anotación `mi-cancion.lab`— va lo
 * que escribió el otro programa, en el mismo formato y con su nombre en medio:
 * `mi-cancion.otro.lab`. Es la manera limpia de compararse con un programa que no
 * publica su acierto: mismas canciones, mismas anotaciones, misma cuenta
 * (`docs/MEDIR.md`).
 *
 * Una canción sin su fichero es un error y no un cero: medir a medias da una
 * cifra que parece una medida.
 */
import { existsSync, readFileSync } from 'node:fs';

import { segmentosDelLab } from '@core/music/lab';
import type { MotorDeAcordes } from '@core/music/medir-por-tiempo';

export const motor: MotorDeAcordes = async (_muestras, _frecuencia, pistas) => {
  const programa = process.env['ACORDES_DE'];
  if (programa === undefined || programa === '') {
    throw new Error('Falta ACORDES_DE=<programa>: el nombre que llevan sus ficheros .lab.');
  }
  const ruta = pistas?.ruta;
  if (ruta === undefined) {
    throw new Error('El banco no ha dicho de qué fichero es la toma.');
  }
  const suyo = `${ruta.replace(/\.[^./]+$/u, '')}.${programa}.lab`;
  if (!existsSync(suyo)) {
    throw new Error(`Falta ${suyo}: los acordes de «${programa}» para esa canción.`);
  }
  return segmentosDelLab(readFileSync(suyo, 'utf8'));
};
