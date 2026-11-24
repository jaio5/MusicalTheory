// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { AccountProvider } from '@state/account';

import { AccountScreen } from './AccountScreen';

const refrescar = vi.hoisted(() => vi.fn());
const salir = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refrescar, push: () => {} }),
  usePathname: () => '/cuenta',
}));

const DENTRO: Account = {
  email: 'javier@example.com',
  name: 'Javier',
  plan: 'medio',
  aiModel: 'claude-opus-5',
  aiLeftToday: 12,
  aiLeftMonth: 90,
};

// La librería de sesión, que `state/account` descarga al cerrar la sesión.
vi.mock('next-auth/react', () => ({ signOut: salir, signIn: vi.fn() }));

function pintar(account: Account, accounts = true, correoDelTitular: string | null = null) {
  return render(
    <AccountProvider account={account} accounts={accounts}>
      <AccountScreen correoDelTitular={correoDelTitular} />
    </AccountProvider>,
  );
}

describe('La ventana de usuario', () => {
  /**
   * Entrar aquí es casi siempre mirar —cuánto llevo, qué plan tengo— y solo de
   * vez en cuando cambiar algo, así que la ficha va antes que los formularios.
   */
  it('empieza por quién eres: nombre, correo y plan', () => {
    pintar(DENTRO);

    expect(screen.getByText('Javier')).toBeInTheDocument();
    expect(screen.getByText('javier@example.com')).toBeInTheDocument();
    expect(screen.getByText(/plan medio/i)).toBeInTheDocument();
  });

  it('enseña lo que llevas hecho en números', () => {
    pintar(DENTRO);

    for (const que of ['XP', 'Racha', 'Unidades', 'Medallas']) {
      expect(screen.getByText(que)).toBeInTheDocument();
    }
  });

  // Las cuatro secciones que enlaza el desplegable del avatar tienen que existir
  // con su ancla, o el menú lleva a ninguna parte.
  it('tiene las cuatro secciones a las que apunta el avatar', () => {
    const { container } = pintar(DENTRO);

    for (const ancla of ['perfil', 'suscripcion', 'contrasena', 'privacidad']) {
      expect(container.querySelector(`#${ancla}`), ancla).not.toBeNull();
    }
  });

  // Lo que se guarda, con el detalle a un clic: la política y el aviso legal.
  it('en la privacidad, lo que se cuenta de ti y dónde está el detalle', () => {
    pintar(DENTRO);

    expect(screen.getByText(/con un seudónimo de tu cuenta/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
    expect(screen.getByRole('link', { name: 'aviso legal' })).toHaveAttribute(
      'href',
      '/aviso-legal',
    );
    // Y verlo entero: el derecho de acceso es poder bajarlo, no que te lo cuenten.
    expect(screen.getByRole('link', { name: 'Descargar mis datos' })).toHaveAttribute(
      'href',
      '/api/cuenta/datos',
    );
  });

  // Sin sesión esto no son los ajustes de nadie: lo único que se puede hacer es
  // entrar, y se ofrece eso en vez de cuatro secciones vacías.
  it('sin haber entrado ofrece entrar y no la ficha', () => {
    pintar(ANONYMOUS);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Entrar');
    expect(screen.queryByText('Medallas')).not.toBeInTheDocument();
    expect(screen.getByText(/Sin cuenta todo funciona/)).toBeInTheDocument();
  });

  // Sin cuentas en esta copia, el formulario ya dice que no las hay y que el avance
  // se queda en el navegador: la línea de arriba lo repetía.
  it('sin cuentas en esta copia, se dice una vez', () => {
    pintar(ANONYMOUS, false);

    expect(screen.getByText('Aquí no hay cuentas configuradas')).toBeInTheDocument();
    expect(screen.queryByText(/Sin cuenta todo funciona/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/en este navegador/)).toHaveLength(1);
  });
});

describe('la suscripción', () => {
  it('con plan de pago se ofrece cambiarlo, no verlos', () => {
    pintar(DENTRO);

    expect(screen.getByRole('link', { name: 'Cambiar de plan' })).toHaveAttribute(
      'href',
      '/planes',
    );
  });

  it('con el gratis se ofrece verlos, que es lo que hay que hacer primero', () => {
    // «Cambiar de plan» delante de quien no tiene ninguno da a entender que ya
    // paga algo.
    pintar({ ...DENTRO, plan: 'gratis' });

    expect(screen.getByRole('link', { name: 'Ver los planes' })).toBeInTheDocument();
  });

  /**
   * El precio se dice cuando dice algo que el nombre no diga ya.
   *
   * El plan gratis se llama «Gratis» y su precio es «Gratis», así que la
   * pastilla de arriba ponía «Plan Gratis» y debajo «Gratis» otra vez, y la
   * suscripción lo repetía igual. Repetir una palabra no es informar.
   */
  it('el gratis no dice dos veces que es gratis', () => {
    pintar({ ...DENTRO, plan: 'gratis' });

    expect(screen.getByText('Plan Gratis')).toBeInTheDocument();
    // La única vez que aparece suelto es el nombre del plan en la suscripción.
    expect(screen.getAllByText('Gratis')).toHaveLength(1);
  });

  it('y el de pago si dice lo que cuesta', () => {
    pintar({ ...DENTRO, plan: 'basico' });

    expect(screen.getAllByText('4,99 € al mes').length).toBeGreaterThan(0);
  });

  /**
   * **Y lo dice con el verbo delante.** «90 de 100» se lee como noventa
   * gastadas, y noventa es lo que queda: el mismo número sale en componer como
   * «te quedan 90», así que la aplicación decía dos cosas opuestas con la misma
   * cifra. El número solo no basta; hay que poder leerlo en una dirección.
   */
  it('el cupo se cuenta desde lo que queda, y se dice cual es', () => {
    // Lo que hace falta saber antes de pedir otra pregunta es cuántas quedan.
    pintar(DENTRO);

    expect(
      screen.getByText(/Te quedan 90 de \d+ preguntas al profesor este mes/),
    ).toBeInTheDocument();
  });

  it('sin contador todavía leído se dice lo que da el plan', () => {
    // Es lo que pasa en la primera carga antes de que el servidor conteste: un
    // hueco ahí parecería que el plan no incluye nada.
    pintar({ ...DENTRO, aiLeftMonth: null });

    expect(screen.getByText(/^\d+ preguntas al profesor al mes/)).toBeInTheDocument();
  });

  // Medio tiene ideas, y el cupo dice cuándo gastan (adr/0067, adr/0155).
  it('con ideas en el plan, dice cuándo gastan', () => {
    pintar(DENTRO);

    expect(
      screen.getByText(/este mes; las ideas solo gastan una cuando la IA lee lo que escribes$/),
    ).toBeInTheDocument();
  });
});

/**
 * **El correo sin confirmar va lo primero**: es lo que deja la IA cerrada, y
 * quien acaba de registrarse llega aquí. Sin envío se dice que no se puede, en vez
 * de ofrecer un botón que no manda nada.
 */
describe('El correo sin confirmar', () => {
  it('por confirmar, lo dice y ofrece mandar el enlace otra vez', () => {
    pintar({ ...DENTRO, correo: 'por-confirmar' });

    expect(screen.getByText(/Tu correo está sin confirmar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mandarme el enlace otra vez' })).toBeInTheDocument();
  });

  it('sin envío en esta copia, dice que aquí no se puede, sin botón', () => {
    pintar({ ...DENTRO, correo: 'sin-envio' });

    expect(screen.getByText(/no se puede confirmar desde aquí/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mandarme el enlace/ })).not.toBeInTheDocument();
  });

  it('confirmado, no dice nada', () => {
    pintar({ ...DENTRO, correo: 'confirmado' });

    expect(screen.queryByText(/sin confirmar/)).not.toBeInTheDocument();
    expect(screen.queryByText(/no se puede confirmar/)).not.toBeInTheDocument();
  });
});

/**
 * Que es una versión de prueba se dice aquí y en el pie de la portada, y ya no en
 * la barra (adr/0147). Lo apaga `BETA=0`, que lee la página en el servidor.
 */
describe('el aviso de versión de prueba', () => {
  it('sale en una línea, con cuenta y sin ella', () => {
    const { unmount } = render(
      <AccountProvider account={DENTRO} accounts>
        <AccountScreen beta />
      </AccountProvider>,
    );
    expect(screen.getByText(/^Versión de prueba/)).toBeInTheDocument();
    unmount();

    render(
      <AccountProvider account={ANONYMOUS} accounts>
        <AccountScreen beta />
      </AccountProvider>,
    );
    expect(screen.getByText(/^Versión de prueba/)).toBeInTheDocument();
  });

  it('con BETA=0 no está', () => {
    pintar(DENTRO);
    expect(screen.queryByText(/Versión de prueba/)).not.toBeInTheDocument();
  });
});

/**
 * **Desistir no decía que se había hecho.** Bajar a gratis desmonta
 * `MiSuscripcion`, y su aviso de lo hecho se iba con ella: el botón desaparecía
 * sin una palabra. Con la pantalla entera, que es donde se veía.
 */
describe('desistir, con la pantalla entera', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('el plan baja a gratis y se sigue leyendo que se ha hecho', async () => {
    let plan = 'medio';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/suscripcion' && init?.method === 'POST') {
          plan = 'gratis';
          return Response.json({ ok: true, devuelto: 466 });
        }
        if (url === '/api/suscripcion') {
          return Response.json({
            estado: 'viva',
            seCancelaEl: null,
            renuevaEl: '2026-12-17T09:00:00.000Z',
            desistirHasta: '2026-12-01T09:00:00.000Z',
          });
        }
        return Response.json({ account: { ...DENTRO, plan } });
      }),
    );
    pintar(DENTRO);

    await userEvent.click(await screen.findByRole('button', { name: 'Desistir del contrato' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, desistir del contrato' }));

    expect(await screen.findByRole('link', { name: 'Ver los planes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Desistir/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Has desistido/);
  });

  /**
   * **Borrada con la devolución a mano** (adr/0183), el flujo entero: se borra, la
   * sesión se cierra sin irse a la portada, el servidor vuelve a pintar sin cuenta
   * y lo que se debe se sigue leyendo, con la cifra y a quién escribir.
   */
  it('al borrarse con una devolución a mano, se lee que se le debe y a quién escribir', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/cuenta' && init?.method === 'DELETE') {
          return Response.json({ borrada: true, devolucionAMano: true, centimosAMano: 415 });
        }
        if (url === '/api/suscripcion') {
          return Response.json({ estado: 'ninguna' });
        }
        return Response.json({ account: DENTRO });
      }),
    );
    const { rerender } = pintar(DENTRO, true, 'titular@example.com');

    await userEvent.click(screen.getByRole('button', { name: 'Quiero borrar mi cuenta' }));
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');
    await userEvent.type(screen.getByLabelText(/Escribe borrar/), 'borrar');
    await userEvent.click(screen.getByRole('button', { name: 'Borrar mi cuenta' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tu cuenta está borrada' }),
    ).toBeInTheDocument();
    // Sin ir a ninguna parte: una navegación completa se llevaba el aviso.
    expect(salir).toHaveBeenCalledWith({ redirect: false });
    expect(refrescar).toHaveBeenCalled();

    // Lo que hace `refresh`: el layout vuelve a pintar, ya sin cuenta.
    rerender(
      <AccountProvider account={ANONYMOUS} accounts>
        <AccountScreen correoDelTitular="titular@example.com" />
      </AccountProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu cuenta está borrada');
    expect(screen.getByText(/Se te deben 4,15 €/)).toBeInTheDocument();
    expect(screen.getByText(/te la devolveremos a mano/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'titular@example.com' })).toHaveAttribute(
      'href',
      'mailto:titular@example.com',
    );
    expect(screen.queryByRole('button', { name: /Entrar/ })).not.toBeInTheDocument();
  });
});
