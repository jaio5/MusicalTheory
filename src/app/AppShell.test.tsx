// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS } from '@core/billing';
import { AccountProvider } from '@state/account';
import { usePasoQueEscucha } from '@state/micro-de-la-unidad';
import { useSessionStore } from '@state/session-store';
import { pararSiNoHayRed } from '@state/sin-red';

import { AppShell } from './AppShell';

const ruta = vi.fn(() => '/aprender');

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => ruta(),
}));

/**
 * El `Link` de Next, con lo que se le pide de precarga a la vista: en jsdom no
 * precarga nada, y lo que se prueba es cuándo se le pide.
 */
vi.mock('next/link', async () => {
  const { forwardRef } = await import('react');
  return {
    default: forwardRef<HTMLAnchorElement, Record<string, unknown>>(function Enlace(
      { href, prefetch, children, ...resto },
      ref,
    ) {
      return (
        <a ref={ref} href={String(href)} data-precarga={String(prefetch)} {...resto}>
          {children as React.ReactNode}
        </a>
      );
    }),
  };
});

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  SessionProvider: ({ children }: { children: unknown }) => children,
}));

/**
 * El marco de la aplicación.
 *
 * Dos cosas que solo se ven montándolo entero:
 *
 * **La navegación está dos veces** —arriba en pantalla grande, abajo en el móvil,
 * donde llega el pulgar— y cada una va en su propio `nav` con su propio nombre,
 * para que un lector de pantalla no anuncie la misma lista dos veces.
 *
 * **La pantalla actual sigue marcada dentro de sus partes**: comparar la dirección
 * entera dejaría «Aprender» apagado mientras se hace una unidad, que es justo
 * cuando más falta hace saber dónde estás.
 *
 * Y el reconocimiento de acordes se enciende solo en componer: analizar el
 * espectro en el afinador sería gastar batería por gusto.
 */

function pintar(pathname = '/aprender', contenido: ReactNode = <p>El contenido</p>) {
  ruta.mockReturnValue(pathname);
  return render(
    <AccountProvider account={ANONYMOUS} accounts={false}>
      <AppShell>{contenido}</AppShell>
    </AccountProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.setListening('idle');
});

/**
 * Las pantallas se generan en cada petición y Next no las precarga solas: cada
 * clic en la barra esperaba al servidor. Se precargan al ir a pulsarlas, no al
 * verse, que con la barra siempre a la vista era descargar las cuatro.
 */
describe('la precarga de las pantallas', () => {
  it('no precarga al verse, sino al ir a pulsar: puntero, dedo o foco', () => {
    pintar('/afinar');
    const abajo = within(screen.getByRole('navigation', { name: 'Pantallas, abajo' }));
    const enlaces = ['Aprender', 'Profesor', 'Componer'].map((nombre) =>
      abajo.getByRole('link', { name: nombre }),
    );
    expect(enlaces.map((enlace) => enlace.dataset['precarga'])).toEqual([
      'false',
      'false',
      'false',
    ]);

    fireEvent.pointerEnter(enlaces[0]!);
    fireEvent.touchStart(enlaces[1]!);
    fireEvent.focus(enlaces[2]!);

    expect(enlaces.map((enlace) => enlace.dataset['precarga'])).toEqual(['true', 'true', 'true']);
  });
});

describe('el marco', () => {
  it('pinta lo que le metan dentro', () => {
    pintar();

    expect(screen.getByText('El contenido')).toBeInTheDocument();
  });

  it('tiene el boton de escuchar, el tema y la vuelta a la portada', () => {
    pintar('/componer');

    expect(screen.getByRole('button', { name: /Escuchar la guitarra/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cambiar al tema/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Caos ordenado' })).toHaveAttribute('href', '/');
  });

  /**
   * A 390 con la cuenta configurada la barra se pasaba por trece píxeles, y el
   * marco recorta: el botón de la cuenta dejaba de existir. Sin base de datos
   * no se pinta, así que se cuenta aquí: por debajo de `sm` la marca va sin
   * margen y con la letra a 14, los huecos a 6, y el nombre se calla a 22,5 rem
   * de caja —lo que pide esa cuenta— y no a 22,25. Y si aun así no cabe —la
   * letra del navegador al doble—, la barra envuelve en vez de recortar.
   */
  it('a 390 deja sitio al boton de la cuenta, y si no cabe envuelve', () => {
    pintar('/componer');

    const nombre = screen.getByText('Caos ordenado');
    const marca = nombre.closest('a')!;
    expect(nombre).toHaveClass('text-sm', 'sm:text-base', '@max-[22.5rem]:sr-only');
    expect(marca).toHaveClass('gap-1.5', 'sm:gap-2', 'sm:mr-1');
    expect(marca).not.toHaveClass('mr-1');
    expect(screen.getByRole('button', { name: /Cambiar al tema/ }).parentElement).toHaveClass(
      'gap-1.5',
      'sm:gap-3',
    );
    expect(nombre.closest('header')).toHaveClass('flex-wrap');
  });
});

/**
 * La barra con el micro abierto.
 *
 * A 390, durante una toma, la pastilla del micro se metía debajo del botón del
 * tema. Lo que cabe lo mide la sonda del skill `arrancar` en un navegador; aquí se
 * fija la regla, que jsdom no sabe medir: **el nombre de la marca se calla cuando
 * la barra lleva la pastilla dentro**, y lo pregunta a la pastilla y no a un
 * estado copiado.
 */
/**
 * **El micro, solo donde se escucha** (adr/0147): componer, afinar y las
 * unidades que se tocan. En el resto era un botón que encendía algo que nadie iba
 * a usar.
 */
describe('el micro en la barra', () => {
  const micro = () => screen.queryByRole('button', { name: /Escuchar la guitarra/ });

  it.each(['/componer', '/afinar'])('sale en %s', (donde) => {
    pintar(donde);
    expect(micro()).toBeInTheDocument();
  });

  /** Lo que pinta un paso de tocar o de cantar en pantalla. */
  function PasoQueEscucha() {
    usePasoQueEscucha(true);
    return <p>Toca estas cuatro notas</p>;
  }

  // La barra no sabe qué paso hay —sería traerse el temario—: lo dice el paso al
  // pintarse (adr/0161).
  it('en una lección, solo en el paso que escucha', () => {
    const { unmount } = pintar('/aprender/e1-escala', <PasoQueEscucha />);
    expect(micro()).toBeInTheDocument();
    unmount();

    pintar('/aprender/e1-escala', <p>Pon en orden las notas</p>);
    expect(micro()).not.toBeInTheDocument();
  });

  it('un paso que se va no lo deja en otra pantalla', () => {
    pintar('/aprender', <PasoQueEscucha />);
    expect(micro()).not.toBeInTheDocument();
  });

  // Las de oído suenan, pero se contestan pulsando: no abren el micro.
  it.each([
    '/aprender',
    '/aprender/e1-grados',
    '/aprender/e1-oido-ritmo',
    '/aprender/no-existe',
    '/aprender/repaso',
    '/aprender/practica',
    '/aprender/simulacro',
    '/profesor',
    '/planes',
    '/cuenta',
    '/privacidad',
  ])('no sale en %s', (donde) => {
    pintar(donde);
    expect(micro()).not.toBeInTheDocument();
  });

  /**
   * El micro es uno y sobrevive a navegar (adr/0079): abierto en componer y
   * con la vista en los planes, sigue escuchando, y tiene que poder cerrarse.
   */
  it.each(['listening', 'requesting'] as const)(
    'mientras está %s, sale en cualquier pantalla',
    (estado) => {
      useSessionStore.getState().actions.setListening(estado);
      pintar('/planes');
      expect(
        screen.getByRole('button', { name: /dejar de escuchar|escuchar la guitarra/i }),
      ).toBeInTheDocument();
    },
  );

  // Que es una versión de prueba se dice en el pie de la portada y en la cuenta.
  it('y la barra ya no dice que es una versión de prueba', () => {
    pintar('/componer');
    expect(screen.queryByText(/Versión de prueba/)).not.toBeInTheDocument();
  });
});

describe('la barra con el micro abierto', () => {
  it('el nombre de la marca se calla mientras hay pastilla, y se sigue leyendo', () => {
    pintar('/componer');

    const nombre = screen.getByText('Caos ordenado');
    const barra = nombre.closest('header');
    expect(barra).toHaveClass('group/barra', '@container');
    expect(nombre).toHaveClass('@max-[67rem]:group-has-data-lectura/barra:sr-only');
    // Callado a la vista: el enlace sigue llamándose así para quien no ve.
    expect(screen.getByRole('link', { name: 'Caos ordenado' })).toBeInTheDocument();
  });

  /**
   * Con el nombre callado queda el muñeco, de 32 px, y el enlace medía eso: la
   * auditoría de componer lo daba en 32 × 44 en cada estado del teléfono.
   */
  it('callado el nombre, el muñeco sigue siendo una diana de dedo', () => {
    pintar('/componer');

    expect(screen.getByRole('link', { name: 'Caos ordenado' })).toHaveClass(
      'min-h-tap',
      'min-w-tap',
    );
  });
});

describe('la navegacion', () => {
  it('esta dos veces, y cada una se anuncia distinto', () => {
    pintar();

    expect(screen.getByRole('navigation', { name: 'Pantallas' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Pantallas, abajo' })).toBeInTheDocument();
  });

  it('lleva las cinco pantallas, en las dos', () => {
    pintar();

    for (const nav of screen.getAllByRole('navigation')) {
      const nombres = within(nav)
        .getAllByRole('link')
        .map((enlace) => enlace.textContent);
      expect(nombres).toEqual(['Aprender', 'Profesor', 'Componer', 'Tocar', 'Herramientas']);
    }
  });

  it('marca en cual estas', () => {
    pintar('/aprender');

    const arriba = within(screen.getByRole('navigation', { name: 'Pantallas' }));
    expect(arriba.getByRole('link', { name: 'Aprender' })).toHaveAttribute('aria-current', 'page');
    expect(arriba.getByRole('link', { name: 'Componer' })).not.toHaveAttribute('aria-current');
  });

  /**
   * **En componer la navegación se recoge en un menú** (adr/0202): la hoja
   * necesita el alto, y a otra pantalla se va un par de veces por sesión. Las
   * cuatro siguen ahí, con la de ahora marcada, y la fila de abajo del teléfono
   * no se pinta: su sitio es del transporte.
   */
  it('en componer las pantallas van en un menú, y no hay fila de abajo', () => {
    pintar('/componer');

    const arriba = screen.getByRole('navigation', { name: 'Pantallas' });
    const boton = within(arriba).getByRole('button', { name: 'Ir a otra pantalla' });
    const menu = document.getElementById(boton.getAttribute('popovertarget')!)!;
    expect(menu).toHaveAttribute('popover', 'auto');

    const enlaces = within(menu).getAllByRole('link', { hidden: true });
    const nombres = enlaces.map((enlace) => enlace.getAttribute('aria-label'));
    expect([...nombres].sort()).toEqual([
      'Aprender',
      'Componer',
      'Herramientas',
      'Profesor',
      'Tocar',
    ]);
    expect(enlaces[nombres.indexOf('Componer')]).toHaveAttribute('aria-current', 'page');
    expect(enlaces[nombres.indexOf('Aprender')]).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('navigation', { name: 'Pantallas, abajo' })).not.toBeInTheDocument();
  });

  it('y sigue marcada dentro de sus partes', () => {
    // Mientras se hace una unidad es cuando más falta hace saber dónde estás.
    // Dentro de una lección las pantallas van en el menú, como en componer, y
    // la fila de abajo no se pinta: la lección ocupa la pantalla (adr/0236).
    pintar('/aprender/e1-grados');

    const arriba = within(screen.getByRole('navigation', { name: 'Pantallas' }));
    expect(arriba.getByRole('button', { name: 'Ir a otra pantalla' })).toBeInTheDocument();
    expect(arriba.getByRole('link', { name: 'Aprender', hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('navigation', { name: 'Pantallas, abajo' })).not.toBeInTheDocument();
  });

  it('el camino conserva sus enlaces y su fila de abajo', () => {
    pintar('/aprender');

    expect(screen.getByRole('navigation', { name: 'Pantallas, abajo' })).toBeInTheDocument();
  });

  it('una direccion que solo empieza igual no cuenta', () => {
    // `/aprendera-tocar` no está dentro de `/aprender`.
    pintar('/aprendermas');

    const arriba = within(screen.getByRole('navigation', { name: 'Pantallas' }));
    expect(arriba.getByRole('link', { name: 'Aprender' })).not.toHaveAttribute('aria-current');
  });

  it('en la portada no hay ninguna marcada', () => {
    pintar('/');

    for (const enlace of screen.getAllByRole('link')) {
      expect(enlace).not.toHaveAttribute('aria-current');
    }
  });
});

/**
 * Sin red, ir a otra pantalla acababa en la página de error del navegador: las
 * pantallas se piden al servidor, y sin él Next navega entero. Lo que hubiera en
 * pantalla se perdía. La barra para el clic y lo dice.
 */
describe('sin red', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    // El aviso vive fuera del marco (`state/sin-red.ts`): con red, preguntar lo quita.
    act(() => {
      pararSiNoHayRed();
    });
  });

  const AVISO = 'Sin red no se puede abrir otra pantalla. Lo que tienes en esta sigue aquí.';

  function quedarseSinRed() {
    const red = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    return red;
  }

  it('con red, el enlace navega y no se dice nada', () => {
    pintar('/afinar');
    const abajo = within(screen.getByRole('navigation', { name: 'Pantallas, abajo' }));

    expect(fireEvent.click(abajo.getByRole('link', { name: 'Profesor' }))).toBe(true);
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
  });

  it('para el clic y dice que lo de la pantalla sigue ahí', () => {
    pintar('/afinar');
    quedarseSinRed();
    const abajo = within(screen.getByRole('navigation', { name: 'Pantallas, abajo' }));

    // `false`: alguien llamó a `preventDefault`, y Next no navega.
    expect(fireEvent.click(abajo.getByRole('link', { name: 'Profesor' }))).toBe(false);
    expect(screen.getByText(AVISO)).toHaveAttribute('aria-live', 'polite');
  });

  it('la región del aviso está antes de que haya nada que decir', () => {
    const { container } = pintar('/afinar');
    expect(container.querySelector('header + p[aria-live="polite"]')).toBeEmptyDOMElement();
  });

  it('tampoco deja ir a la portada', () => {
    pintar('/afinar');
    quedarseSinRed();

    expect(fireEvent.click(screen.getByTitle('Volver a la portada'))).toBe(false);
    expect(screen.getByText(AVISO)).toBeInTheDocument();
  });

  it('vale para los enlaces que trae cada pantalla, se pulse donde se pulse de ellos', () => {
    pintar(
      '/aprender',
      <Link href="/aprender/intervalos">
        <span>Los intervalos</span>
      </Link>,
    );
    quedarseSinRed();

    expect(fireEvent.click(screen.getByText('Los intervalos'))).toBe(false);
    expect(screen.getByText(AVISO)).toBeInTheDocument();
  });

  it('lo que no es un enlace no se toca', () => {
    pintar('/aprender', <button type="button">Comprobar</button>);
    quedarseSinRed();

    expect(fireEvent.click(screen.getByRole('button', { name: 'Comprobar' }))).toBe(true);
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
  });

  it.each([
    ['salta dentro de la página', { href: '#abajo' }],
    ['descarga', { href: '/copia.json', download: 'copia.json' }],
    ['abre otra pestaña', { href: '/copia.json', target: '_blank', rel: 'noreferrer' }],
    ['va a otro sitio', { href: 'https://example.org/' }],
  ])('no para el que %s', (_caso, atributos) => {
    pintar('/aprender', <a {...atributos}>Enlace</a>);
    quedarseSinRed();

    expect(fireEvent.click(screen.getByRole('link', { name: 'Enlace' }))).toBe(true);
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
  });

  it('sí para el que va a la misma pantalla con otra consulta, y el que lleva `_self`', () => {
    pintar(
      '/aprender',
      <>
        <a href="?curso=2#arriba">Otro curso</a>
        <a href="/copia.json" target="_self">
          Planes
        </a>
      </>,
    );
    quedarseSinRed();

    expect(fireEvent.click(screen.getByRole('link', { name: 'Otro curso' }))).toBe(false);
    expect(fireEvent.click(screen.getByRole('link', { name: 'Planes' }))).toBe(false);
  });

  it('al volver la red el aviso se va, y el siguiente clic navega', () => {
    pintar('/afinar');
    const red = quedarseSinRed();
    const arriba = within(screen.getByRole('navigation', { name: 'Pantallas' }));
    fireEvent.click(arriba.getByRole('link', { name: 'Profesor' }));
    expect(screen.getByText(AVISO)).toBeInTheDocument();

    red.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
    expect(fireEvent.click(arriba.getByRole('link', { name: 'Profesor' }))).toBe(true);
  });

  it('en componer cierra el menú, que con su velo taparía el aviso', () => {
    pintar('/componer');
    quedarseSinRed();
    const menu = document.querySelector('[popover]') as HTMLElement;
    const cerrar = vi.fn();
    Object.assign(menu, { hidePopover: cerrar });

    expect(
      fireEvent.click(within(menu).getByRole('link', { name: 'Profesor', hidden: true })),
    ).toBe(false);
    expect(cerrar).toHaveBeenCalledOnce();
    expect(screen.getByText(AVISO)).toBeInTheDocument();
  });

  it('y donde el navegador no sabe cerrarlo, el aviso sale igual', () => {
    pintar('/componer');
    quedarseSinRed();
    const menu = document.querySelector('[popover]') as HTMLElement;

    fireEvent.click(within(menu).getByRole('link', { name: 'Profesor', hidden: true }));
    expect(screen.getByText(AVISO)).toBeInTheDocument();
  });
});
