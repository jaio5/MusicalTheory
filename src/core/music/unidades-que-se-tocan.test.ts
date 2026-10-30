import { describe, expect, it } from 'vitest';

import { COURSES } from './curriculum';
import { seTocaLaUnidad } from './unidades-que-se-tocan';

/**
 * La lista escrita a mano y el temario dicen lo mismo.
 *
 * Va escrita para que la barra no se traiga el temario a todas las rutas; esto es
 * lo que impide que una unidad de tocar nueva se quede sin micro, o que una que
 * deja de tocarse lo siga enseñando.
 */
describe('las unidades que se tocan', () => {
  const todas = COURSES.flatMap((course) => course.units);

  it.each(todas.map((unit) => [unit.id, unit.kind] as const))(
    '%s (%s) abre el micro solo si se toca',
    (id, kind) => {
      expect(seTocaLaUnidad(id)).toBe(kind === 'play');
    },
  );

  it('una dirección que no es una unidad no abre nada', () => {
    expect(seTocaLaUnidad('no-existe')).toBe(false);
  });
});
