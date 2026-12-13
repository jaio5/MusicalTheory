// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  can,
  dailyAiRequests,
  MESES_GRATIS_AL_AÑO,
  monthlyAiRequests,
  PAID_PLANS,
  PLANS,
  priceLabel,
  type Account,
} from '@core/billing';
import { AccountProvider } from '@state/account';

import { loQueSuma } from './lo-que-va-con-plan';
import { cupoRedondo, ETIQUETAS, PlanCards } from './PlanCards';

function pintar(account: Account, accounts = true) {
  render(
    <AccountProvider account={account} accounts={accounts}>
      <PlanCards />
    </AccountProvider>,
  );
}

const ANONIMO: Account = {
  email: null,
  name: null,
  plan: 'gratis',
  aiModel: 'claude-opus-5',
  aiLeftToday: null,
  aiLeftMonth: null,
};
const EN_MEDIO: Account = {
  email: 'javier@example.com',
  name: null,
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 100,
  aiLeftMonth: 100,
};
const EN_GRATIS: Account = { ...EN_MEDIO, plan: 'gratis' };

/** La tarjeta de un plan, para no confundir su precio con su nombre. */
function tarjeta(name: string): HTMLElement {
  return screen.getByRole('heading', { name }).closest('article')!;
}

/** Las filas de lo que trae una tarjeta, sin la marca. */
function filas(nombre: string): string[] {
  return within(tarjeta(nombre))
    .getAllByRole('listitem')
    .map((fila) => fila.textContent!.replace(/^✓/, ''));
}

describe('Las tarjetas de los planes', () => {
  // El gratis va como tarjeta: contado aparte en prosa era lo que más se repetía
  // de la pantalla (adr/0148).
  it('enseña los tres, el gratis el primero', () => {
    pintar(ANONIMO);

    expect(screen.getAllByRole('article')).toHaveLength(PLANS.length);
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(
      PLANS.map((plan) => plan.name),
    );
  });

  /**
   * El cupo que se enseña sale del modelo de coste, no de la tabla de planes: es el
   * mismo número que el servidor va a hacer cumplir, redondeado **hacia abajo**.
   */
  it('cada uno de pago con su precio, el anual y el cupo que da con el modelo puesto', () => {
    pintar(ANONIMO);

    for (const plan of PAID_PLANS) {
      const texto = tarjeta(plan.name).textContent ?? '';
      expect(texto).toContain(priceLabel(plan.id));
      expect(texto).toContain(
        `o ${priceLabel(plan.id, 'anual')}, con ${MESES_GRATIS_AL_AÑO} meses gratis`,
      );
      const { cifra } = cupoRedondo(monthlyAiRequests(plan.id, ANONIMO.aiModel));
      expect(texto).toMatch(new RegExp(`(Unas )?${cifra} preguntas al profesor al mes`));
      expect(cifra).toBeLessThanOrEqual(monthlyAiRequests(plan.id, ANONIMO.aiModel));
    }
  });

  // Ni el tope del día ni la cifra entera: «1922, hasta 310 en un mismo día»
  // sonaba a inventado justo por exacto.
  it('no enseña el tope del día', () => {
    pintar({ ...ANONIMO, aiModel: 'claude-haiku-4-5' });

    expect(document.body).not.toHaveTextContent(/en un mismo día/);
    expect(document.body).not.toHaveTextContent(
      new RegExp(`\\b${dailyAiRequests('medio', 'claude-haiku-4-5')}\\b`),
    );
  });

  it('el gratis dice lo que tiene, sin precio anual, y que el profesor va con cuenta', () => {
    pintar(ANONIMO);

    const gratis = tarjeta('Gratis');
    expect(gratis).toHaveTextContent('0 € sin pagar nada');
    expect(gratis).not.toHaveTextContent(/al año/);
    expect(filas('Gratis')).toContain('Los cuatro cursos del Grado Elemental');
    expect(filas('Gratis')).toContain('Preguntar al profesor');
    expect(gratis).toHaveTextContent(
      `${monthlyAiRequests('gratis', ANONIMO.aiModel)} preguntas al profesor al mes, con una cuenta y el correo confirmado`,
    );
  });

  /**
   * **Cada tarjeta de pago dice lo que añade a la de su izquierda**, y lo dice con
   * la tabla de permisos: Medio no repite la lista de Básico.
   */
  it('cada plan de pago enseña solo lo que añade al anterior', () => {
    pintar(ANONIMO);

    expect(tarjeta('Básico')).toHaveTextContent('Todo lo de Gratis, y:');
    expect(filas('Básico')).toEqual(loQueSuma('basico', 'gratis'));
    expect(tarjeta('Medio')).toHaveTextContent('Todo lo de Básico, y:');
    expect(filas('Medio')).toEqual(loQueSuma('medio', 'basico'));
    expect(filas('Medio')).toEqual(['Ideas para tu canción', 'Un profesor que sabe por dónde vas']);
    expect(document.body).not.toHaveTextContent(/nuevo/);
  });

  it('entre las tres está todo lo que se vende, y cada cosa una vez', () => {
    pintar(ANONIMO);

    const todas = PLANS.flatMap((plan) => filas(plan.name));
    for (const { label } of ETIQUETAS) {
      expect(todas.filter((fila) => fila === label)).toHaveLength(1);
    }
  });

  // El cupo se cuenta en preguntas, y las ideas solo gastan cuando la IA lee lo
  // que escribes: lo dice donde hay ideas, y solo ahí (adr/0067, adr/0155).
  it('donde hay ideas dice cuándo gastan', () => {
    pintar(ANONIMO);

    expect(tarjeta('Básico').textContent).not.toContain('las ideas solo gastan');
    expect(can('medio', 'salidas')).toBe(true);
    expect(tarjeta('Medio').textContent).toContain(
      'las ideas solo gastan una cuando la IA lee lo que escribes',
    );
  });

  it('un modelo más barato enseña un cupo más grande', () => {
    pintar({ ...ANONIMO, aiModel: 'claude-haiku-4-5' });

    const conHaiku = cupoRedondo(monthlyAiRequests('basico', 'claude-haiku-4-5')).cifra;
    expect(tarjeta('Básico').textContent).toContain(`${conHaiku} preguntas al profesor al mes`);
    expect(conHaiku).toBeGreaterThan(monthlyAiRequests('basico', 'claude-opus-5'));
  });

  it('el precio va en la letra de los títulos, y el anual con sus meses gratis', () => {
    pintar(ANONIMO);

    const cifra = within(tarjeta('Básico')).getByText(priceLabel('basico').replace(' al mes', ''));
    expect(cifra).toHaveClass('titular', 'tabular-nums');
    expect(cifra).not.toHaveClass('font-mono');
    expect(cifra.nextElementSibling).toHaveTextContent(/^al mes, IVA incluido$/);
    expect(within(tarjeta('Básico')).getByText(`${MESES_GRATIS_AL_AÑO} meses gratis`)).toHaveClass(
      'text-brass-bright',
    );
  });

  it('cada tarjeta de pago lleva a su ventana, y no cobra desde aquí', () => {
    pintar(ANONIMO);

    for (const plan of PAID_PLANS) {
      expect(
        within(tarjeta(plan.name)).getByRole('link', { name: `Elegir ${plan.name}` }),
      ).toHaveAttribute('href', `/planes/${plan.id}`);
    }
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sin haber entrado, el gratis lleva a crear la cuenta', () => {
    pintar(ANONIMO);

    expect(
      within(tarjeta('Gratis')).getByRole('link', { name: 'Crear una cuenta' }),
    ).toHaveAttribute('href', '/registro');
    expect(tarjeta('Gratis')).toHaveAttribute('aria-current', 'false');
  });

  it('con el gratis puesto, es el tuyo y no ofrece nada', () => {
    pintar(EN_GRATIS);

    expect(within(tarjeta('Gratis')).getByText('Es el que tienes')).toBeInTheDocument();
    expect(tarjeta('Gratis')).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByRole('link', { name: 'Crear una cuenta' })).not.toBeInTheDocument();
  });

  // Sin cuentas en esta copia no hay cuenta que crear: el gratis es lo que hay.
  it('en una copia sin cuentas, el gratis es el de todos', () => {
    pintar(ANONIMO, false);

    expect(within(tarjeta('Gratis')).getByText('Es el que tienes')).toBeInTheDocument();
    // Y no promete el profesor: sin cuentas, `spendAi` contesta `sin-cuenta`.
    expect(within(tarjeta('Gratis')).queryByText('Preguntar al profesor')).not.toBeInTheDocument();
    expect(
      within(tarjeta('Gratis')).getByText('Esta copia no tiene cuentas, y el profesor las pide.'),
    ).toBeInTheDocument();
  });

  it('marca el que ya tienes y no ofrece comprarlo otra vez', () => {
    pintar(EN_MEDIO);

    expect(within(tarjeta('Medio')).getByText('Es el que tienes')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Elegir Medio' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Elegir Básico' })).toBeInTheDocument();
    expect(within(tarjeta('Gratis')).queryByText('Es el que tienes')).not.toBeInTheDocument();
  });

  // Los planes se llamaron Estudiante y Conservatorio antes de ser tres, y Pro se
  // fundió en Medio: quien lo tenga guardado ve el suyo.
  it('reconoce el nombre viejo del plan que tienes guardado', () => {
    pintar({ ...EN_MEDIO, plan: 'estudiante' as Account['plan'] });

    expect(within(tarjeta('Básico')).getByText('Es el que tienes')).toBeInTheDocument();
  });

  it('quien tenía Pro tiene Medio', () => {
    pintar({ ...EN_MEDIO, plan: 'pro' as Account['plan'] });

    expect(within(tarjeta('Medio')).getByText('Es el que tienes')).toBeInTheDocument();
  });

  /**
   * Se recomienda uno, y **por lo que hace**: no se ha vendido ni uno, así que
   * «el más elegido» sería un dato inventado. Y el sello va en contorno: el latón
   * relleno es la acción (adr/0142).
   */
  it('recomienda un plan, y solo uno, con un sello en contorno', () => {
    render(<PlanCards />);

    const marcas = screen.getAllByText('El que recomendamos');
    expect(marcas).toHaveLength(1);
    expect(within(marcas[0]!.closest('article')!).getByRole('heading')).toHaveTextContent('Medio');
    expect(marcas[0]).toHaveClass('border-brass');
    expect(marcas[0]).not.toHaveClass('bg-brass');
  });

  it('el recomendado se ve: tarjeta encendida y el único botón lleno', () => {
    pintar(ANONIMO);

    expect(tarjeta('Medio')).toHaveClass('superficie-viva');
    expect(tarjeta('Básico')).toHaveClass('superficie');
    expect(tarjeta('Gratis')).toHaveClass('superficie');
    expect(screen.getByRole('link', { name: 'Elegir Medio' })).toHaveClass('bg-brass');
    expect(screen.getByRole('link', { name: 'Elegir Básico' })).not.toHaveClass('bg-brass');
    expect(screen.getByRole('link', { name: 'Elegir Básico' })).toHaveClass('border');
  });

  // A 390, apiladas por precio, «Elegir Medio» quedaba bajo el pliegue.
  it('en estrecho el recomendado sube el primero, sin cambiar el orden que se lee', () => {
    pintar(ANONIMO);

    const items = screen.getAllByRole('article').map((articulo) => articulo.closest('li')!);
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Gratis'),
      expect.stringContaining('Básico'),
      expect.stringContaining('Medio'),
    ]);
    expect(tarjeta('Medio').closest('li')).toHaveClass('max-lg:order-first');
    expect(tarjeta('Básico').closest('li')!.className).toBe('');
  });

  it('quien ya paga no ve su orden cambiado', () => {
    pintar({ ...EN_MEDIO, plan: 'basico' });

    expect(tarjeta('Medio').closest('li')!.className).toBe('');
  });

  // Quien ya paga ya eligió: encendida va la suya, y solo la suya.
  it('con un plan de pago, la encendida es la tuya y no la recomendada', () => {
    pintar({ ...EN_MEDIO, plan: 'basico' });

    expect(tarjeta('Básico')).toHaveClass('superficie-viva');
    expect(tarjeta('Medio')).not.toHaveClass('superficie-viva');
  });
});

describe('El cupo, redondeado', () => {
  it('por debajo de cien se dice entero', () => {
    expect(cupoRedondo(15)).toEqual({ cifra: 15, exacto: true });
    expect(cupoRedondo(96)).toEqual({ cifra: 96, exacto: true });
  });

  it('desde cien, dos cifras y hacia abajo: nunca promete de más', () => {
    expect(cupoRedondo(193)).toEqual({ cifra: 190, exacto: false });
    expect(cupoRedondo(1922)).toEqual({ cifra: 1900, exacto: false });
    expect(cupoRedondo(200)).toEqual({ cifra: 200, exacto: true });
  });
});
