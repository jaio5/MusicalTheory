// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { earExercises, type Ejercicio, type Paso } from '@core/music';

import { PasoDeLeccion } from './PasoDeLeccion';

/**
 * El despachador: cada tipo con su pieza y el enunciado de título, en la
 * notación elegida. Lo usan la lección y las sesiones del repaso y la práctica.
 */
const oido = earExercises('rhythm', 0, 'major')[0]!;

const EJERCICIOS: readonly Ejercicio[] = [
  { tipo: 'ordenar', enunciado: 'Ordena desde C', fichas: ['C', 'D'], porque: '' },
  {
    tipo: 'emparejar',
    enunciado: 'Une los grados',
    parejas: [{ izquierda: 'I', derecha: 'C' }],
    porque: '',
  },
  {
    tipo: 'dictado-ritmico',
    enunciado: 'Escribe el compás',
    oido,
    ritmo: ['blanca', 'blanca'],
    fichas: ['blanca'],
    compuesto: false,
    porque: '',
  },
  { tipo: 'marcar-mastil', enunciado: 'Marca las notas', notas: [0], nombres: ['C'], porque: '' },
];

function pintar(paso: Paso) {
  render(
    <PasoDeLeccion
      paso={paso}
      corregido={false}
      onResponder={vi.fn()}
      notacion="latina"
      tonalidad={{ tonic: 0, mode: 'major' }}
      onOir={vi.fn()}
      onResuelto={vi.fn()}
    />,
  );
}

describe('un paso de cualquier tipo', () => {
  it.each(EJERCICIOS)('$tipo lleva su enunciado de título, en la notación elegida', (ejercicio) => {
    pintar({ clase: 'ejercicio', id: ejercicio.tipo, origen: null, ejercicio });
    const titulo = screen.getByRole('heading', { level: 2 });
    expect(titulo).toHaveAttribute('tabindex', '-1');
    expect(titulo.textContent).not.toMatch(/\bC\b/);
  });

  it('una idea va en su tarjeta, sin cuerpo si es una frase', () => {
    pintar({ clase: 'tarjeta', id: 't', texto: 'Subir y bajar la escala de C' });
    expect(screen.getByRole('heading', { name: 'Subir y bajar la escala de Do' })).toBeVisible();
  });
});
