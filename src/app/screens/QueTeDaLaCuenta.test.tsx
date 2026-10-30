// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ANONYMOUS, monthlyAiRequests } from '@core/billing';
import { AccountProvider } from '@state/account';

import { QueTeDaLaCuenta } from './QueTeDaLaCuenta';

function pintar(accounts: boolean) {
  return render(
    <AccountProvider account={ANONYMOUS} accounts={accounts}>
      <QueTeDaLaCuenta accounts={accounts} />
    </AccountProvider>,
  );
}

/**
 * Lo que va al lado del formulario de la cuenta.
 *
 * Lo que se prueba es que **no promete lo que aquí no hay**: sin cuentas no dice
 * nada —lo que funciona sin ella lo dice `AccessForm`, en una frase—, y con
 * cuentas no le promete a una cuenta gratis lo que va con un plan.
 */
describe('Lo que va al lado de la cuenta', () => {
  it('con cuentas, dice lo que da sin pagar y enlaza a los planes', () => {
    pintar(true);

    const lado = screen.getByRole('region', { name: 'Qué te da la cuenta' });
    expect(lado).toHaveTextContent(
      `${monthlyAiRequests('gratis', ANONYMOUS.aiModel)} preguntas al profesor al mes`,
    );
    expect(screen.getByRole('link', { name: 'Ver los planes' })).toHaveAttribute('href', '/planes');
  });

  // Guardar el avance en la cuenta va con un plan: se dice entre lo que suma un
  // plan, y no como lo que da una cuenta.
  it('lo de un plan sale de la tabla de permisos, el avance y el repaso incluidos', () => {
    pintar(true);

    const conPlan = screen.getByText(/Con un plan se suman/);
    expect(conPlan).toHaveTextContent(/el avance guardado en tu cuenta/);
    expect(conPlan).toHaveTextContent(/el repaso de lo que fallaste/);
    expect(conPlan).toHaveTextContent(/guardar tus canciones en la cuenta/);
    expect(document.body).not.toHaveTextContent(/Tu avance, en tu cuenta/);
  });

  it('sin cuentas no pinta nada: ni tarjetas ni promesas', () => {
    const { container } = pintar(false);

    expect(container).toBeEmptyDOMElement();
  });
});
