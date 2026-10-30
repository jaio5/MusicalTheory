// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ANONYMOUS, PLANS, type Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { PlansScreen } from './PlansScreen';

/**
 * La pantalla de planes.
 *
 * Lo que se prueba es el orden de lectura, que es la decisión de esta pantalla:
 * **lo primero que se lee es que lo que no cuesta dinero es gratis**, en la línea
 * de la cabecera, y **lo primero que se ve son las tres tarjetas** (adr/0122,
 * adr/0148). Las dudas, plegadas: abiertas eran la mitad de las palabras.
 */

function pintar(account: Account = ANONYMOUS) {
  return render(
    <AccountProvider account={account} accounts>
      <PlansScreen />
    </AccountProvider>,
  );
}

describe('Los planes', () => {
  it('lleva la cabecera compacta, y lo primero que se lee es lo que es gratis', () => {
    pintar();

    const texto = document.body.textContent ?? '';
    const gratis = texto.indexOf('es gratis y lo va a seguir siendo');

    expect(screen.getByRole('heading', { level: 1, name: 'Planes' })).toBeInTheDocument();
    expect(gratis).toBeGreaterThanOrEqual(0);
    expect(gratis).toBeLessThan(texto.indexOf(PLANS[0]!.name));
  });

  it('las tres tarjetas van antes que la frase de por qué se paga', () => {
    pintar();

    const texto = document.body.textContent ?? '';
    for (const plan of PLANS) {
      expect(screen.getByRole('heading', { name: plan.name })).toBeInTheDocument();
      expect(texto.indexOf(plan.name)).toBeLessThan(texto.indexOf('Lo que se paga es la IA'));
    }
  });

  it('lo de pago se dice en una frase, y no en dos párrafos', () => {
    pintar();

    expect(screen.getByText(/Lo que se paga es la IA/)).toBeInTheDocument();
    // Con el nombre de la pantalla, «ideas», que es lo que vende la tarjeta de
    // Medio; «salidas» es el de dentro.
    expect(screen.getByText(/Lo que se paga es la IA/)).toHaveTextContent(/pides ideas/);
    expect(screen.getByText(/Lo que se paga es la IA/)).not.toHaveTextContent(/salidas/);
    expect(screen.queryByRole('heading', { name: 'Sin pagar nada' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lo que se paga' })).not.toBeInTheDocument();
  });

  it('cada duda va plegada en su desplegable', () => {
    const { container } = pintar();

    const dudas = container.querySelectorAll('details');
    expect(dudas).toHaveLength(2);
    for (const duda of dudas) {
      expect(duda).not.toHaveAttribute('open');
    }
    expect(screen.getByText('¿Se sube lo que toco?')).toBeInTheDocument();
  });

  // Las «Preguntas» de la portada van a la talla grande: el mismo patrón, a la misma.
  it('las dudas van a la talla de las preguntas de la portada', () => {
    const { container } = pintar();

    for (const resumen of container.querySelectorAll('summary')) {
      expect(resumen.className).toContain('text-fluid-subtitle');
    }
  });

  // Al modelo no le llega solo lo que se toca: también lo que se escribe
  // (CLAUDE.md, regla cuatro). Decir «solo símbolos» callaba la pregunta.
  it('dice lo que llega al modelo entero, la pregunta escrita incluida', () => {
    pintar();

    expect(screen.getByText(/lo que escribas en la pregunta/)).toBeInTheDocument();
  });
});
