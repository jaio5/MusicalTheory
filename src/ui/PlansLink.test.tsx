// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { planOf } from '@core/billing';

import { PlanLock } from './PlanLock';
import { PlansLink, seArreglaConPlan } from './PlansLink';

/**
 * Lo que se prueba aquí es una sola cosa: que decir «te hace falta un plan» y no
 * poder ir a verlos es un callejón. El enlace llevaba a `/cuenta`, que dice quién
 * eres y no qué cuesta cada plan.
 */
describe('El enlace a los planes', () => {
  it('lleva a la pantalla de los planes', () => {
    render(<PlansLink />);
    expect(screen.getByRole('link', { name: /^ver los planes$/i })).toHaveAttribute(
      'href',
      '/planes',
    );
  });
});

describe('La salida de un candado', () => {
  it('es el botón principal y no el apagado: es la única acción de la caja', () => {
    render(<PlansLink />);
    expect(screen.getByRole('link')).toHaveClass('bg-brass', 'text-sm');
  });

  it('en una caja con relleno de 16 a 20 px, y la compacta sigue apretada', () => {
    const { rerender } = render(<PlanLock needed={planOf('medio')} what="Las salidas" signedIn />);
    expect(screen.getByRole('note')).toHaveClass('p-4', 'md:p-5');

    rerender(<PlanLock needed={planOf('medio')} what="Las salidas" signedIn compact />);
    expect(screen.getByRole('note')).toHaveClass('px-2', 'py-1.5');
  });
});

describe('El candado', () => {
  /**
   * **Una acción principal por pantalla** (adr/0204): donde la pantalla ya tiene
   * la suya, el candado sigue siendo un apartado con su botón, pero sin el color
   * de la acción.
   */
  it('secundario, su botón no lleva el color de la acción', () => {
    const { rerender } = render(
      <PlanLock needed={planOf('medio')} what="Un profesor" signedIn secundario />,
    );
    const enlace = () => screen.getByRole('link', { name: 'Ver los planes' });
    expect(enlace()).not.toHaveClass('bg-brass');
    expect(enlace()).toHaveClass('canto', 'min-h-tap');

    rerender(<PlanLock needed={planOf('medio')} what="Un profesor" signedIn />);
    expect(enlace()).toHaveClass('bg-brass');
  });

  it('dice qué plan hace falta y lleva a verlo', () => {
    render(<PlanLock needed={planOf('medio')} what="Las salidas de lo que tocas" signedIn />);

    expect(screen.getByRole('note')).toHaveTextContent(
      /las salidas de lo que tocas entra en el plan medio/i,
    );
    expect(screen.getByRole('link', { name: /^ver los planes$/i })).toHaveAttribute(
      'href',
      '/planes',
    );
  });

  // Sin cuenta también se va a los planes: entrar se hace en la ventana del plan,
  // sin salir a otra pantalla y sin perder por dónde ibas.
  it('sin cuenta lleva al mismo sitio, y avisa de que el plan va con una', () => {
    render(<PlanLock needed={null} what="El repaso" signedIn={false} />);

    expect(screen.getByRole('link', { name: /^ver los planes$/i })).toHaveAttribute(
      'href',
      '/planes',
    );
    expect(screen.getByText(/el plan va con una cuenta/i)).toBeInTheDocument();
  });

  // En la fila compacta no cabe, y a 12 px no la leía nadie.
  it('compacto, sin la línea de la cuenta y con la letra del cuerpo', () => {
    render(<PlanLock needed={null} what="El repaso" signedIn={false} compact />);

    expect(screen.queryByText(/el plan va con una cuenta/i)).not.toBeInTheDocument();
    expect(screen.getByText(/el repaso/i)).not.toHaveClass('text-xs');
    expect(screen.getByRole('link', { name: /ver los planes/i })).not.toHaveClass('text-xs');
  });
});

describe('Cuándo el enlace arregla algo', () => {
  it('siempre que falte plan', () => {
    expect(seArreglaConPlan('plan_required', 'gratis')).toBe(true);
    expect(seArreglaConPlan('plan_required', 'medio')).toBe(true);
  });

  it('con el cupo gastado, solo si queda plan por encima', () => {
    expect(seArreglaConPlan('quota_exhausted', 'basico')).toBe(true);
    expect(seArreglaConPlan('quota_exhausted', 'pro')).toBe(false);
  });

  // Lo que no arregla ningún plan no se ofrece: un enlace que no lleva a la
  // solución hace perder el viaje justo cuando algo ya ha fallado.
  it('nunca con un fallo que no es de plan', () => {
    expect(seArreglaConPlan('model_unavailable', 'gratis')).toBe(false);
    expect(seArreglaConPlan('invalid_request', 'gratis')).toBe(false);
    expect(seArreglaConPlan(null, 'gratis')).toBe(false);
  });
});
