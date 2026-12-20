// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS } from '@core/billing';
import { findUnit, UNIT_ORDER } from '@core/music';
import { AccountProvider } from '@state/account';

/**
 * Las direcciones: qué se abre en cada una.
 *
 * Una página de Next es la pantalla y su título —el marco lo pone el layout de
 * `(marco)`, y se prueba en el suyo— y por eso no tienen test propio cada una. Lo que sí tiene sentido probar, y solo se ve
 * montándolas, es **el mapa**: que cada dirección abre la pantalla que dice su
 * nombre, que cada una lleva su título de pestaña, y que las tres que deciden
 * algo lo deciden bien —una unidad que no existe, un plan que no existe y la
 * contraseña olvidada con vale o sin él—.
 *
 * Sin esto, un `import` cruzado entre dos páginas no lo nota nadie hasta abrir
 * el navegador.
 */

// **El lienzo de verdad solo lo carga su propio test.** Vitest reutiliza cada
// proceso para varios ficheros, y si en uno caían dos que cargaban
// `ArrangeCanvas.tsx`, V8 tenía dos copias del mismo módulo y al juntar la
// cobertura se quedaba con las cuentas de una: las ramas bajaban al 90 % una
// pasada de cada dos, con todos los tests en verde. Aquí basta con que llegue.
vi.mock('@features/arrange/ArrangeCanvas', () => ({ ArrangeCanvas: () => null }));

vi.mock('next/navigation', async () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

// `server/` lo abre solo `app/`, y una de estas páginas le pregunta al cobrador
// y otra al correo. En un test no hay ni base de datos ni proveedor.
vi.mock('@server/auth', () => ({ authAvailable: () => authDisponible() }));
vi.mock('@server/mail', () => ({ mailer: () => ({ sends: mandaCorreo() }) }));
vi.mock('@server/billing', () => ({ billing: () => ({ charges: false }) }));

const authDisponible = vi.fn(() => true);
const mandaCorreo = vi.fn(() => true);

function pintar(elemento: React.ReactElement) {
  return render(
    <AccountProvider account={ANONYMOUS} accounts={false}>
      {elemento}
    </AccountProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  authDisponible.mockReturnValue(true);
  mandaCorreo.mockReturnValue(true);
});

describe('las pantallas de trabajo', () => {
  const DIRECCIONES = [
    // La portada entraba en esta lista la última, y por no estar se coló un 500
    // en ella con los cinco comandos en verde. Montarla aquí no caza el fallo
    // que fue —un `ref` en un componente de servidor solo revienta sirviendo la
    // página de verdad—, pero sí que la portada siga montándose.
    ['/', () => import('./page'), 'Caos ordenado'],
    ['/afinar', () => import('./(marco)/afinar/page'), 'Herramientas'],
    ['/tocar', () => import('./(marco)/tocar/page'), 'Tocar canciones'],
    ['/aprender', () => import('./(marco)/aprender/page'), 'Aprender'],
    ['/componer', () => import('./(marco)/componer/page'), 'Componer'],
    ['/profesor', () => import('./(marco)/profesor/page'), 'Profesor'],
    ['/planes', () => import('./(marco)/planes/page'), 'Planes'],
    ['/registro', () => import('./(marco)/registro/page'), 'Crear tu cuenta'],
    ['/cuenta', () => import('./(marco)/cuenta/page'), 'Tu cuenta'],
    ['/aprender/repaso', () => import('./(marco)/aprender/repaso/page'), 'Repaso'],
  ] as const;

  /**
   * Con más tiempo del de fábrica, y no por lento: **el primero paga por todos**.
   *
   * Cada caso importa una página de verdad, y la primera importación arrastra el
   * árbol entero de la aplicación —los motores de audio, el dominio, la interfaz—.
   * Los veinte juntos tardan dos segundos y medio con la máquina libre, pero con
   * ella cargada el primero se pasaba de los cinco de fábrica y fallaba **solo el
   * primero de la lista**, que hoy es `/afinar`. Un test que falla según lo
   * ocupado que esté el equipo no dice nada de la aplicación: enseña a no mirar
   * los rojos.
   *
   * Quince segundos no esconden una regresión: si esto tarda quince, lo que hay
   * roto se nota mucho antes en `pnpm build`.
   */
  it.each(DIRECCIONES)(
    '%s abre su pantalla y lleva su titulo',
    async (_ruta, importar) => {
      const modulo = (await importar()) as {
        default: () => React.ReactElement;
        metadata?: { title?: string };
      };

      pintar(modulo.default());

      // El nombre de la aplicación lo pone la plantilla del layout raíz.
      expect(modulo.metadata?.title).not.toMatch(/ · Caos ordenado$/);
      expect(document.querySelectorAll('h1').length).toBeGreaterThan(0);
    },
    15_000,
  );
});

describe('una unidad por direccion', () => {
  it('la que existe se abre con su titulo de pestaña', async () => {
    const {
      default: Unidad,
      generateMetadata,
      generateStaticParams,
    } = await import('./(marco)/aprender/[unidad]/page');
    const unidad = UNIT_ORDER[0]!;

    pintar(await Unidad({ params: Promise.resolve({ unidad }) }));

    const meta = await generateMetadata({ params: Promise.resolve({ unidad }) });
    expect(meta.title).toBe(findUnit(unidad)!.unit.title);
    // Las unidades del temario se conocen de antemano: son fijas.
    expect(generateStaticParams()).toHaveLength(UNIT_ORDER.length);
  });

  it('la que no existe es un 404, no una pagina buena que dice que no existe', async () => {
    // Si se puede entrar lo decide la pantalla —el avance y el plan—, pero si la
    // unidad existe lo sabe el temario, y una que no está contestaba 200.
    const { default: Unidad, generateMetadata } = await import('./(marco)/aprender/[unidad]/page');

    await expect(Unidad({ params: Promise.resolve({ unidad: 'inventada' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
    expect(
      (await generateMetadata({ params: Promise.resolve({ unidad: 'inventada' }) })).title,
    ).toMatch(/no encontrada/);
  });
});

describe('la ventana de pago de un plan', () => {
  it('los dos de pago tienen la suya', async () => {
    const { default: Plan, generateStaticParams } = await import('./(marco)/planes/[plan]/page');

    pintar(await Plan({ params: Promise.resolve({ plan: 'medio' }) }));

    expect(screen.getByRole('heading', { name: /Plan Medio/ })).toBeInTheDocument();
    expect(generateStaticParams()).toHaveLength(2);
  });

  // Y el título de la pestaña lleva el plan: es lo que se ve al compartirla.
  it('el titulo de la pestaña lleva el nombre del plan', async () => {
    const { generateMetadata } = await import('./(marco)/planes/[plan]/page');

    const meta = await generateMetadata({ params: Promise.resolve({ plan: 'medio' }) });

    expect(meta.title).toMatch(/Plan Medio/);
    expect(meta.description).toMatch(/Medio,/);
  });

  it('un nombre viejo sigue llevando a su plan, no a un 404', async () => {
    // Un renombrado no puede romper un enlace guardado.
    const { default: Plan } = await import('./(marco)/planes/[plan]/page');

    pintar(await Plan({ params: Promise.resolve({ plan: 'estudiante' }) }));

    expect(screen.getByRole('heading', { name: /^Plan / })).toBeInTheDocument();
  });

  it('el gratis no es una compra: esa direccion no existe', async () => {
    // Una ventana de pago para el plan gratis sería una pantalla que no puede
    // terminar en nada.
    const { default: Plan, generateMetadata } = await import('./(marco)/planes/[plan]/page');

    await expect(Plan({ params: Promise.resolve({ plan: 'gratis' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
    expect((await generateMetadata({ params: Promise.resolve({ plan: 'gratis' }) })).title).toMatch(
      /no encontrado/,
    );
  });
});

describe('la contraseña olvidada', () => {
  it('sin vale pide el correo', async () => {
    const { default: Olvidada } = await import('./(marco)/olvidada/page');

    pintar(await Olvidada({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole('heading', { name: 'Contraseña olvidada' })).toBeInTheDocument();
    expect(screen.getByText(/Te mandamos un enlace al correo/)).toBeInTheDocument();
  });

  it('con vale pide la contraseña nueva: quien vuelve del buzon esta terminando', async () => {
    const { default: Olvidada } = await import('./(marco)/olvidada/page');

    pintar(await Olvidada({ searchParams: Promise.resolve({ vale: 'abc' }) }));

    expect(screen.getByRole('heading', { name: 'Contraseña nueva' })).toBeInTheDocument();
  });

  it('si esta copia no manda correo, se dice en vez de prometerlo', async () => {
    // Un formulario que no puede terminar en nada deja a alguien esperando
    // delante de un buzón vacío.
    mandaCorreo.mockReturnValue(false);
    const { default: Olvidada } = await import('./(marco)/olvidada/page');

    pintar(await Olvidada({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText(/no manda correo/)).toBeInTheDocument();
    // La entradilla de arriba prometía un enlace al correo que no va a llegar.
    expect(screen.queryByText(/Te mandamos un enlace/)).not.toBeInTheDocument();
  });

  it('y sin cuentas configuradas, tampoco', async () => {
    authDisponible.mockReturnValue(false);
    const { default: Olvidada } = await import('./(marco)/olvidada/page');

    pintar(await Olvidada({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText(/no manda correo/)).toBeInTheDocument();
  });
});

describe('confirmar el correo', () => {
  it('con vale, el botón de confirmar: gastarlo no es abrir la página', async () => {
    const { default: Verificar, metadata } = await import('./(marco)/verificar/page');

    pintar(await Verificar({ searchParams: Promise.resolve({ vale: 'abc' }) }));

    expect(metadata.title).toBe('Confirmar tu correo');
    expect(screen.getByRole('heading', { name: 'Confirmar tu correo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar mi correo' })).toBeInTheDocument();
  });

  it('sin vale, de dónde sale el enlace y cómo pedir otro', async () => {
    const { default: Verificar } = await import('./(marco)/verificar/page');

    pintar(await Verificar({ searchParams: Promise.resolve({ vale: '' }) }));

    expect(screen.getByText(/pide otro desde/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar mi correo' })).not.toBeInTheDocument();
  });

  it('sin cuentas configuradas, no hay nada que confirmar', async () => {
    authDisponible.mockReturnValue(false);
    const { default: Verificar } = await import('./(marco)/verificar/page');

    pintar(await Verificar({ searchParams: Promise.resolve({ vale: 'abc' }) }));

    expect(screen.getByText(/no tiene cuentas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar mi correo' })).not.toBeInTheDocument();
  });
});

/**
 * Que es una versión de prueba se dice en dos sitios, el pie de la portada y la
 * cuenta, y ya no en la barra (adr/0147). La página lo lee en el servidor.
 */
describe('la cuenta', () => {
  it('dice que es una versión de prueba, salvo con BETA=0', async () => {
    const { default: Cuenta } = await import('./(marco)/cuenta/page');

    vi.stubEnv('BETA', '');
    const { unmount } = pintar(Cuenta());
    expect(screen.getByText(/^Versión de prueba/)).toBeInTheDocument();
    unmount();

    vi.stubEnv('BETA', '0');
    pintar(Cuenta());
    expect(screen.queryByText(/Versión de prueba/)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});

describe('la portada', () => {
  it('dice de qué va esto y lleva a las pantallas', async () => {
    const { default: Portada, metadata } = await import('./page');

    pintar(Portada());

    expect(metadata.title).toMatch(/aprende música y compón/i);
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
  });

  it('dice que es una versión de prueba, salvo con BETA=0', async () => {
    const { default: Portada } = await import('./page');

    vi.stubEnv('BETA', '');
    const { unmount } = pintar(Portada());
    expect(screen.getByText(/Versión de prueba/)).toBeInTheDocument();
    unmount();

    vi.stubEnv('BETA', '0');
    pintar(Portada());
    expect(screen.queryByText(/Versión de prueba/)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('promete que el audio no sale del equipo, que es la regla del proyecto', async () => {
    const { default: Portada } = await import('./page');

    pintar(Portada());

    expect(screen.getByText(/Tu audio no sale de aquí/)).toBeInTheDocument();
    expect(screen.getByText('¿Mi audio sale de aquí?')).toBeInTheDocument();
  });

  /**
   * Decía «en tres planes desde 4,99 €» y «unas preguntas al profesor al día»:
   * los de pago son dos, y lo gratis son quince al mes y como mucho tres al día.
   * Las cifras se sacan de `core/billing` para que, si cambian allí, esto falle.
   */
  it('cuenta lo que cuesta con las cifras de verdad', async () => {
    const { default: Portada } = await import('./page');
    const { FREE_MONTHLY_ALLOWANCE, PAID_PLANS, dailyAiRequests, priceLabel } =
      await import('@core/billing');

    pintar(Portada());

    const respuesta = screen.getByText(/Se pagan la IA/).textContent ?? '';
    expect(PAID_PLANS).toHaveLength(2);
    expect(respuesta).toContain('dos planes');
    expect(respuesta).toContain(`desde ${priceLabel(PAID_PLANS[0]!.id)}`);
    expect(respuesta).toContain(`${FREE_MONTHLY_ALLOWANCE} preguntas al profesor al mes`);
    expect(respuesta).toContain(`${dailyAiRequests('gratis', undefined)} al día`);
  });

  it('lleva a las cinco pantallas con la tarjeta entera, y el botón es el de la casa', async () => {
    const { default: Portada } = await import('./page');

    pintar(Portada());

    for (const [nombre, destino] of [
      [/^Aprender/, '/aprender'],
      [/^Profesor/, '/profesor'],
      [/^Componer/, '/componer'],
      [/^Tocar/, '/tocar'],
      [/^Herramientas/, '/afinar'],
    ] as const) {
      const tarjeta = screen
        .getAllByRole('link', { name: nombre })
        .find((enlace) => enlace.classList.contains('tarjeta-pulsable'));
      expect(tarjeta, String(nombre)).toHaveAttribute('href', destino);
    }
    expect(screen.getByRole('link', { name: 'Empezar una canción' })).toHaveClass('canto-acento');
    expect(screen.getAllByRole('link', { name: 'Empezar una canción' })).toHaveLength(1);
  });
});

describe('una direccion que no lleva a ninguna parte', () => {
  /**
   * Sin `not-found.tsx` contesta la de Next: «This page could not be found», en
   * inglés, sin barra de navegación y sin una salida. Se llega ahí por un enlace
   * viejo o una letra de más, y eso no es motivo para echar a nadie de la
   * aplicación.
   */
  it('se queda dentro de la aplicacion y dice por donde seguir', async () => {
    const { default: NoEncontrada, metadata } = await import('./not-found');

    pintar(NoEncontrada());

    expect(screen.getByRole('heading', { name: /no existe/ })).toBeInTheDocument();
    expect(metadata.title).toMatch(/Caos ordenado/);
    expect(screen.getByRole('link', { name: 'Ir al camino' })).toHaveAttribute('href', '/aprender');
    // **Sin marco**: cuelga del layout raíz, y con la barra dentro, la barra, el
    // micro y la cuenta viajaban en el paquete de todas las rutas.
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  /** Lo que no casa con nada se queda en el marco, con su barra puesta. */
  it('una direccion inventada la contesta el marco con un 404', async () => {
    const { default: DireccionQueNoExiste } = await import('./(marco)/[...resto]/page');

    expect(() => DireccionQueNoExiste()).toThrow('NEXT_NOT_FOUND');
  });

  /**
   * Y la de dentro del marco **no trae marco**: la pinta el layout de `(marco)`,
   * que ya lo puso. Con la de la raíz, una unidad o un plan que no existen salían
   * con dos cabeceras y dos barras de abajo.
   */
  it('dentro del marco dice lo mismo, sin un segundo marco', async () => {
    const { default: NoEncontrada, metadata } = await import('./(marco)/not-found');

    pintar(NoEncontrada());

    expect(screen.getByRole('heading', { name: /no existe/ })).toBeInTheDocument();
    // El nombre de la aplicación lo pone la plantilla del layout raíz.
    expect(metadata.title).toBe('Esta dirección no existe');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Escuchar la guitarra/ })).not.toBeInTheDocument();
  });
});

describe('el simulacro de acceso', () => {
  it('es una página propia, gratis, que no lee nada de la dirección', async () => {
    const { default: Simulacro, metadata } = await import('./(marco)/aprender/simulacro/page');

    expect(metadata.title).toBe('Simulacro de acceso');
    pintar(Simulacro());
    expect(
      screen.getByRole('heading', { name: 'Así es la prueba de acceso a 1.º de Profesional' }),
    ).toBeInTheDocument();
  });
});

describe('la práctica del día', () => {
  it('con un curso del temario es el repaso de ese curso; con otro, la de siempre', async () => {
    const { default: Practica, metadata } = await import('./(marco)/aprender/practica/page');
    const conCurso = (curso?: string | string[]) =>
      Practica({ searchParams: Promise.resolve(curso === undefined ? {} : { curso }) });

    expect(metadata.title).toBe('Práctica del día');
    expect((await conCurso('elemental-1')).props).toEqual({
      cursoId: 'elemental-1',
      soloOido: false,
    });
    // Un curso que no existe no es un 404: la práctica del día sí existe.
    expect((await conCurso('no-existe')).props).toEqual({ cursoId: null, soloOido: false });
    expect((await conCurso(['elemental-1', 'elemental-2'])).props).toEqual({
      cursoId: null,
      soloOido: false,
    });
    expect((await conCurso()).props).toEqual({ cursoId: null, soloOido: false });
    // Y con `?solo=oido`, solo escuchar (adr/0217); otra cosa ahí, la de siempre.
    const solo = (valor: string) => Practica({ searchParams: Promise.resolve({ solo: valor }) });
    expect((await solo('oido')).props).toEqual({ cursoId: null, soloOido: true });
    expect((await solo('otra')).props).toEqual({ cursoId: null, soloOido: false });

    pintar(await conCurso());
    expect(document.querySelectorAll('h1').length).toBeGreaterThan(0);
  });
});
