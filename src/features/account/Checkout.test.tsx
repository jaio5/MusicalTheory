// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, PAID_PLANS, planOf, type Account } from '@core/billing';
import type * as Cuenta from '@state/account';
import { AccountProvider } from '@state/account';

import { Checkout } from './Checkout';

const refrescar = vi.fn();
const changePlan = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refrescar, push: () => {} }),
  usePathname: () => '/planes/medio',
}));

vi.mock('@state/account', async (original) => ({
  ...(await original<typeof Cuenta>()),
  changePlan: (...a: unknown[]) => changePlan(...a),
}));

/**
 * La ventana de pago.
 *
 * La decisión que sostiene esta pantalla es **decir la verdad sobre si se cobra**,
 * y decirla antes del botón y no debajo en letra pequeña. Que se cobre o no lo
 * pregunta el servidor al cobrador que haya puesto: si estuviera escrito fijo, el
 * día que se enchufe la pasarela seguiría diciendo que no se cobra mientras se
 * cobra, que es la peor de las dos mentiras posibles. Ese aviso es lo que más se
 * mira aquí.
 *
 * Y no hay campos de tarjeta: unos que no van a ninguna pasarela serían un
 * decorado que se parece demasiado a un cobro de verdad.
 */

const MEDIO = PAID_PLANS.find((p) => p.id === 'medio')!;
const BASICO = PAID_PLANS.find((p) => p.id === 'basico')!;

const CUENTA: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'gratis',
  aiModel: 'claude-opus-5',
  aiLeftToday: 3,
  aiLeftMonth: 20,
};

function pintar(props: { plan?: typeof MEDIO; charges?: boolean } = {}, account = CUENTA) {
  return render(
    <AccountProvider account={account} accounts>
      <Checkout plan={props.plan ?? MEDIO} charges={props.charges ?? false} />
    </AccountProvider>,
  );
}

/** Lo que se declara antes de pagar (adr/0180, 0179): sin las dos, no se pide nada. */
async function declarar(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Sí, 18 o más' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, que empiece ya' }));
}

const DECLARADO = { empezarYa: true, mayorDeEdad: true };

beforeEach(() => {
  refrescar.mockReset();
  changePlan.mockReset();
  changePlan.mockResolvedValue({ kind: 'listo', plan: 'medio' });
});

describe('lo que vas a contratar', () => {
  it('se enseña el plan, su precio y lo que trae', () => {
    pintar();

    expect(screen.getByText(`Plan ${MEDIO.name}`)).toBeInTheDocument();
    expect(screen.getByLabelText('Qué vas a contratar')).toBeInTheDocument();
  });

  it('lo que ya tenias no se marca como nuevo', () => {
    // Marcarlo sería inflar la lista con cosas por las que ya pagabas.
    pintar({ plan: MEDIO }, { ...CUENTA, plan: 'basico' });

    const nuevos = screen.queryAllByText('nuevo').length;
    const todos = screen.getAllByText('✓').length;

    expect(nuevos).toBeLessThan(todos);
  });

  it('al bajar de plan se avisa de que se puede perder algo', async () => {
    pintar({ plan: BASICO }, { ...CUENTA, plan: 'medio' });

    expect(screen.getByText(/Comprueba que no pierdes nada/)).toBeInTheDocument();
    expect(screen.queryByText('nuevo')).not.toBeInTheDocument();
  });
});

describe('decir la verdad sobre si se cobra', () => {
  it('sin pasarela puesta se dice que aqui no se cobra nada', () => {
    pintar({ charges: false });

    expect(screen.getByText(/todavía no se cobra nada/)).toBeInTheDocument();
    // Ni cancelar «al final de lo pagado» ni devolver lo pagado: no se paga nada.
    expect(screen.queryByText(/final de lo pagado/)).not.toBeInTheDocument();
    expect(screen.queryByText(/días para desistir/)).not.toBeInTheDocument();
  });

  it('con pasarela puesta se dice que se sale a pagar', () => {
    pintar({ charges: true });

    expect(screen.getByText(/Al confirmar se sale a pagar/)).toBeInTheDocument();
    expect(screen.getByText(/no pasan por aquí/)).toBeInTheDocument();
  });

  it('no hay campos de tarjeta en ninguno de los dos casos', () => {
    // Unos campos que no van a ninguna pasarela serían un decorado que se parece
    // demasiado a un cobro de verdad.
    for (const cobra of [true, false]) {
      const { unmount } = pintar({ charges: cobra });

      expect(screen.queryByLabelText(/tarjeta/i), String(cobra)).not.toBeInTheDocument();
      unmount();
    }
  });
});

describe('confirmar', () => {
  it('sin cuenta no se confirma: primero se entra, y sin salir de aqui', () => {
    render(
      <AccountProvider account={ANONYMOUS} accounts>
        <Checkout plan={MEDIO} />
      </AccountProvider>,
    );

    expect(screen.getByLabelText('Entrar para continuar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Activar el plan/ })).not.toBeInTheDocument();
  });

  /**
   * **Y no se dice que todo lo que no es IA funciona.** Lo decía, y el repaso y
   * guardar las canciones también van con plan: sin cuentas, tampoco están. Lo
   * que falta sale de la tabla de permisos, con las palabras de las tarjetas.
   */
  it('sin cuentas configuradas se dice, y que lo del plan tampoco esta', () => {
    render(
      <AccountProvider account={ANONYMOUS} accounts={false}>
        <Checkout plan={MEDIO} />
      </AccountProvider>,
    );

    const aviso = screen.getByText(/no tiene cuentas configuradas/);
    expect(aviso).toHaveTextContent(/el repaso de lo que fallaste/);
    expect(aviso).toHaveTextContent(/guardar tus canciones en la cuenta/);
    expect(aviso).not.toHaveTextContent(/todo lo que no es IA/i);
  });

  // Con la letra grande el precio no cabía al lado del nombre y la caja lo
  // recortaba: la fila se parte en vez de comérselo.
  it('el precio baja de linea antes que cortarse', () => {
    pintar();

    const precio = screen.getByText(/€ al mes/);
    expect(precio.parentElement).toHaveClass('flex-wrap');
    expect(precio).not.toHaveClass('shrink-0');
  });

  // Mientras activa, el botón no se apaga: apagado soltaba el foco al `<body>`.
  it('mientras activa, el boton no suelta el foco', async () => {
    changePlan.mockReturnValue(new Promise(() => {}));
    pintar();

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: /Activar el plan/ }));
    const boton = await screen.findByRole('button', { name: /Un momento/ });

    expect(boton).toHaveFocus();
    expect(boton).toHaveAttribute('aria-disabled', 'true');
  });

  it('al activarlo se refresca el servidor, que es quien lee el plan', async () => {
    // Sin esto, el resto de la aplicación seguiría con el plan de antes.
    pintar();

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: /Activar el plan/ }));

    await waitFor(() => expect(refrescar).toHaveBeenCalled());
    expect(screen.getByText(/Plan activado/)).toBeInTheDocument();
  });

  it('el que ya tienes no se vuelve a contratar', () => {
    pintar({ plan: MEDIO }, { ...CUENTA, plan: 'medio' });

    expect(screen.getByText(/Ya lo tienes/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Activar/ })).not.toBeInTheDocument();
    // Y con el Profesional dentro, se dice dónde está lo que acaba de abrirse.
    expect(screen.getByText(/El Grado Profesional está abierto/)).toBeInTheDocument();
  });

  it('si no se puede, se dice y no se canta victoria', async () => {
    changePlan.mockResolvedValue({ kind: 'error', message: 'No hemos podido.' });
    pintar();

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: /Activar el plan/ }));

    expect(await screen.findByText('No hemos podido.')).toBeInTheDocument();
    expect(screen.queryByText(/Plan activado/)).not.toBeInTheDocument();
  });

  it('con pasarela, se sale a su dominio y no se navega por dentro', async () => {
    // `assign` y no `router.push`: es otra web, no una ruta de esta aplicación.
    const irA = vi.fn();
    vi.stubGlobal('location', { assign: irA });
    changePlan.mockResolvedValue({ kind: 'ir-a-pagar', url: 'https://pago' });
    pintar({ charges: true });

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: 'Contratar con obligación de pago' }));

    await waitFor(() => expect(irA).toHaveBeenCalledWith('https://pago'));
    expect(refrescar).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('el plan que se pide', () => {
  it('es el de la pantalla, no uno del cuerpo', async () => {
    pintar({ plan: BASICO });

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: /Activar el plan/ }));

    await waitFor(() =>
      expect(changePlan).toHaveBeenCalledWith(planOf('basico').id, 'mensual', DECLARADO),
    );
  });
});

/**
 * Al mes o al año (adr/0106). Lo que cambia es el precio, y se dice al lado del
 * precio; lo que se abre y el cupo son los mismos.
 */
describe('cada cuánto se paga', () => {
  it('al mes por defecto, y se ofrece el año con sus meses gratis', () => {
    pintar({ plan: BASICO });

    expect(screen.getByRole('button', { name: 'Al mes', pressed: true })).toBeInTheDocument();
    expect(screen.getByText('4,99 € al mes')).toBeInTheDocument();
    expect(screen.getByText('O 49,90 € al año: 2 meses gratis.')).toBeInTheDocument();
  });

  it('al elegir el año cambia el precio, la frase de cobro y lo que se pide', async () => {
    pintar({ plan: BASICO, charges: true });

    await userEvent.click(screen.getByRole('button', { name: 'Al año' }));

    expect(screen.getByText('49,90 € al año')).toBeInTheDocument();
    expect(screen.getByText('Pagas 10 meses y tienes 12: 2 gratis.')).toBeInTheDocument();
    expect(screen.getByText(/se cobra 49,90 € al año, IVA incluido/)).toBeInTheDocument();

    await declarar();
    await userEvent.click(screen.getByRole('button', { name: 'Contratar con obligación de pago' }));

    await waitFor(() => expect(changePlan).toHaveBeenCalledWith('basico', 'anual', DECLARADO));
  });
});

/**
 * **Lo que pide la ley antes de pagar** (TRLGDCU arts. 97, 98.2 y 98.8),
 * provisional hasta que lo revise un abogado.
 */
describe('antes de pagar', () => {
  it('el precio dice que lleva el IVA, y se enlazan las condiciones de contratación', () => {
    pintar({ charges: true });

    expect(screen.getByText('IVA incluido')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'condiciones de contratación' })).toHaveAttribute(
      'href',
      '/contratacion',
    );
    expect(screen.getByText(/cobra Link, de Stripe/)).toBeInTheDocument();
    expect(screen.getByText(/14 días para desistir/)).toBeInTheDocument();
  });

  it('sin decir la edad ni que empiece ya, no se pide nada y se dice qué falta', async () => {
    pintar({ charges: true });

    await userEvent.click(screen.getByRole('button', { name: 'Contratar con obligación de pago' }));

    expect(screen.getByText('Falta decir si eres mayor de edad.')).toBeInTheDocument();
    expect(screen.getByText('Falta decir si quieres que el plan empiece ya.')).toBeInTheDocument();
    expect(changePlan).not.toHaveBeenCalled();
  });

  it('con menos de 18, o sin querer que empiece ya, tampoco, y se dice por qué', async () => {
    pintar({ charges: true });

    await userEvent.click(screen.getByRole('button', { name: 'Tengo menos' }));
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    await userEvent.click(screen.getByRole('button', { name: 'Contratar con obligación de pago' }));

    expect(screen.getByText(/hace falta ser mayor de edad/)).toBeInTheDocument();
    expect(screen.getByText(/aquí no se ofrece esperar/)).toBeInTheDocument();
    expect(changePlan).not.toHaveBeenCalled();
  });
});
