// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, waitFor, within, configure } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pitchClassFromName, RETOS, writtenBlock } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { selectReparto, useBancoStore } from '@state/banco';
import { useClaqueta } from '@state/claqueta';
import { CLAVE_RETOS, olvidarElRecien } from '@state/retos';
import { useSessionStore } from '@state/session-store';
import {
  DEFAULT_BANCO,
  loadPreferences,
  REPARTOS_DE_FABRICA,
  savePreferences,
} from '@state/workspace';

import { ComposeScreen } from './ComposeScreen';

// El lienzo, el ensayo y los paneles de abajo llegan en diferido (adr/0058): el
// primer test del fichero que pide uno paga transformarlo, y con la suite entera
// al lado eso pasa del segundo que `findBy` espera de serie. Es carga, no reloj:
// «Abrir «A dónde ir»» —el panel de Salidas— se cayó así en dos de cuatro pasadas
// con el orden barajado, que es cuando cualquiera puede ser el primero. Lo que
// espera un trozo diferido lleva esto; el resto, el segundo de serie.
const LO_DIFERIDO = { timeout: 5_000 };

// **El lienzo de verdad solo lo carga su propio test.** Vitest reutiliza cada
// proceso para varios ficheros, y si en uno caían dos que cargaban
// `ArrangeCanvas.tsx`, V8 tenía dos copias del mismo módulo y al juntar la
// cobertura se quedaba con las cuentas de una: las ramas bajaban al 90 % una
// pasada de cada dos, con todos los tests en verde. Aquí basta con que llegue.
vi.mock('@features/arrange/ArrangeCanvas', async () => {
  const { createElement } = await import('react');
  return {
    // Con lo que la pantalla le pone al pie de su transporte (adr/0202), que es
    // lo único del lienzo que es de aquí.
    ArrangeCanvas: ({ pie }: { pie?: ReactNode }) =>
      createElement(
        'div',
        { 'data-transporte': '' },
        createElement('button', { type: 'button' }, 'Escuchar la canción'),
        pie,
      ),
  };
});

// Ideas también, por lo mismo: la pantalla de verdad la prueba `Ideas.test.tsx`, y
// aquí lo que se mira es dónde se monta y qué se quita al entrar (adr/0153).
// Solo la copia: el aviso de que no se guarda la baja, y en jsdom no hay descargas.
const descargarLaCopia = vi.hoisted(() => vi.fn(() => true));
vi.mock('@state/descargar-la-cancion', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  descargarLaCopia,
}));

vi.mock('./componer/diferidos', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Ideas: ({ origenes = [] }: { origenes?: readonly { nombre: string }[] }) =>
    `Aquí van las ideas${origenes.map((origen) => `, ${origen.nombre}`).join('')}`,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => '/componer',
}));

/**
 * Se limpia el almacenamiento, no solo el estado.
 *
 * Desde que la tonalidad se recuerda, `reset()` no basta: la pantalla llama a
 * `loadWorkspace` al montarse y volvería a poner la que dejó puesta el test
 * anterior. Es el mismo motivo por el que existe la persistencia, visto desde el
 * otro lado.
 */
/** El reparto de fábrica de antes de adr/0109: escribiendo, el acorde abierto. */
const REPARTOS_ANTERIORES = {
  ...REPARTOS_DE_FABRICA,
  // Y tocando con la rueda abierta, como venía antes de adr/0190.
  tocando: { ...REPARTOS_DE_FABRICA.tocando, plegadas: ['derecha', 'camino'] as const },
  escribir: { ...REPARTOS_DE_FABRICA.escribir, plegadas: ['izquierda', 'camino'] as const },
};

/** Los ocho retos, para quitar de en medio la franja del reto (adr/0195). */
const LOS_OCHO_RETOS = JSON.stringify({
  conseguidos: RETOS.map((reto) => reto.id),
  logros: ['afinado', 'ensayado'],
});

configure({ defaultHidden: true });

beforeEach(() => {
  localStorage.clear();
  // La franja del reto tiene su prueba (`RetoDeAhora.test.tsx`); aquí, con los
  // ocho conseguidos, no pinta nada que se cruce con lo que se mira.
  localStorage.setItem(CLAVE_RETOS, LOS_OCHO_RETOS);
  olvidarElRecien();
  useSessionStore.getState().actions.reset();
  // Y el reparto, que vive fuera de `localStorage` una vez cargado: sin esto
  // una prueba abre un editor y la siguiente se lo encuentra abierto.
  //
  // **Guardado como lo dejaba la versión de antes**: entrando por tocando y con
  // el acorde abierto al escribir. Casi todas se escribieron así y lo que miran
  // es el banco, no por dónde se entra; eso lo dice «Las areas del banco», que
  // parte de nada guardado. De paso prueba que lo guardado se respeta.
  const banco = { espacio: 'tocando' as const, repartos: REPARTOS_ANTERIORES };
  savePreferences({ ...loadPreferences(), banco });
  useBancoStore.setState(banco);
});

/**
 * Lo que se prueba aquí es **qué se sacrifica en el móvil**, que es una decisión y
 * no un detalle de estilo. jsdom no tiene ancho de pantalla de verdad, así que se
 * comprueba la regla escrita: qué lleva `sm:`/`lg:` y qué no.
 */
describe('Componer en una pantalla estrecha', () => {
  /**
   * **Grabar dejó de ser una herramienta y pasó a ser un papel de la toma.**
   *
   * Primero fue una franja fija arriba, con vídeo; al quedarse en solo sonido bajó
   * a una pastilla de la fila de abajo
   * ([adr/0023](../../../docs/adr/0023-grabar-solo-el-sonido.md)). Y ahí hacía lo
   * mismo que «Tocando» menos transcribir —su reproductor, su descarga y **su
   * propio micrófono**—, así que lo único suyo, no escribir en la canción, se ha
   * ido donde vive lo demás: al papel de la toma
   * ([adr/0056](../../../docs/adr/0056-grabar-es-un-papel-de-la-toma.md)).
   *
   * Lo que se prueba aquí es que **ya no está con lo que se abre abajo** —hoy el
   * raíl (adr/0150)—, que es lo que libera un sitio de una lista que en un móvil
   * no cabía.
   */
  it('grabar ya no es una pastilla de la fila de abajo', () => {
    render(<ComposeScreen />);

    const abajo = screen.getByRole('region', { name: 'Qué se ve' });
    expect(within(abajo).queryByRole('button', { name: 'Grabar' })).not.toBeInTheDocument();
  });

  /**
   * Y está donde se toca, en cualquier ancho: es el tercer papel de la toma.
   *
   * Con tonalidad puesta, porque `/componer` la pide antes que nada: sin ella la
   * pantalla entera es la rueda. Eso es lo único del grabador suelto que **no** se
   * ha podido conservar, y está dicho en
   * [adr/0056](../../../docs/adr/0056-grabar-es-un-papel-de-la-toma.md).
   */
  it('grabar sin escribir es un papel de la toma', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    expect(
      await screen.findByRole('button', { name: 'Solo grabar' }, LO_DIFERIDO),
    ).toBeInTheDocument();
  });

  /**
   * La rueda ocupa media pantalla de teléfono y se toca una vez, al elegir tono.
   * Plegada deja a la vista lo que se mira todo el rato: el acorde y a dónde ir.
   */
  it('la tonalidad se pliega en móvil y se despliega en pantalla ancha', () => {
    const { container } = render(<ComposeScreen />);

    const plegable = container.querySelector('.lg\\:hidden details');
    expect(plegable, 'falta el plegable de tonalidad del móvil').not.toBeNull();

    const columna = screen.getByLabelText('Tonalidad');
    expect(columna.className, 'la columna de la rueda es solo de pantalla ancha').toContain(
      'lg:flex',
    );
    expect(columna.className).toContain('hidden');
  });

  /**
   * **El metrónomo va en el transporte, abajo, y no en la fila del título**
   * (adr/0202). Compartía fila con el título para no gastar una franja; ahora
   * la franja de abajo existe de todos modos —es donde se escucha y se deshace—
   * y el tempo es de ahí. En Tocando y Ensayar, que no tienen lienzo, va en el
   * mismo sitio.
   */
  it('el metrónomo va en el transporte, no en el encabezado', () => {
    const { container } = render(<ComposeScreen />);

    const encabezado = container.querySelector('h1')?.parentElement;
    expect(encabezado?.textContent).not.toContain('bpm');
    expect(container.querySelector('[data-transporte]')?.textContent).toContain('bpm');
  });
});

/**
 * El banco de trabajo.
 *
 * Lo que se prueba aquí es **que no hay que elegir**: antes eran dos caras con un
 * conmutador, y ver el acorde mientras escribías la canción costaba un salto y
 * volver a encontrar dónde estabas
 * ([adr/0031](../../../docs/adr/0031-componer-es-un-banco-de-trabajo.md)).
 */
describe('Las areas del banco', () => {
  /**
   * Con tonalidad y **en `Escribir`**: se entra por `Tocando`, que es donde se
   * empieza una canción, y allí el centro es el micro y no el arreglo.
   */
  function conTonalidad(): void {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
  }

  /**
   * En estrecho, la barra de la tonalidad **flota sobre la pantalla y se abre
   * sola** mientras no hay ninguna puesta, así que en un teléfono el estado
   * vacío de componer —con sus cuatro tonalidades y el micro— quedaba entero
   * detrás del panel: los atajos para quien no sabe cuál elegir eran justo lo
   * inalcanzable. Van dentro de la barra, y se turnan con los ajustes porque el
   * estilo y la escala no deciden nada hasta que hay tonalidad.
   */
  // Dos: el de la barra de estrecho y el del estado vacío del centro, que es el
  // de ancho. Conviven en el árbol y el CSS enseña uno; lo que importa aquí es
  // que el de la barra exista, porque es el que estaba tapado. En estrecho, el
  // otro se apaga mientras el panel lo tapa —más abajo se comprueba—, así que no
  // hay dos juegos vivos a la vez.
  it('sin tonalidad, la barra de estrecho ofrece cuatro con las que empezar', () => {
    useBancoStore.getState().actions.espacio('escribir');
    render(<ComposeScreen />);

    expect(screen.getAllByRole('group', { name: 'Tonalidades para empezar' })).toHaveLength(2);
  });

  // Y se van en cuanto hay una: entonces el sitio es de los ajustes, que ya
  // deciden sobre algo.
  it('y con tonalidad puesta se quitan de en medio', () => {
    conTonalidad();

    render(<ComposeScreen />);

    expect(screen.queryAllByRole('group', { name: 'Tonalidades para empezar' })).toHaveLength(0);
  });

  /**
   * **Por donde se entra, sin nada guardado: tocando, sin elegir nada.**
   * Se entraba escribiendo (adr/0109), y escribir pide saber qué es una
   * tonalidad: quien no sabe música se quedaba en la puerta. Ahora lo primero es
   * el botón de tocar, y la tonalidad sale de lo tocado (adr/0190).
   */
  it('se entra tocando, sin tonalidad y sin rueda', () => {
    localStorage.clear();
    useBancoStore.setState({ espacio: DEFAULT_BANCO.espacio, repartos: DEFAULT_BANCO.repartos });

    render(<ComposeScreen />);

    const tocando = screen.getByRole('region', { name: 'Tocando' });
    expect(within(tocando).getByRole('button', { name: /^Tocar$/ })).toBeInTheDocument();
    expect(screen.queryByText(/Empieza eligiendo la tonalidad/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Arreglo' })).not.toBeInTheDocument();
    expect(selectReparto(useBancoStore.getState()).plegadas).toEqual([
      'izquierda',
      'derecha',
      'camino',
    ]);
  });

  /**
   * **Con la canción en blanco, lo que aún no sirve espera** (adr/0191): Ideas y
   * Ensayar, y el mástil, las canciones y las sesiones de «Más». Escondidos y no
   * quitados, para que al llegar la canción guardada no se mueva nada; y vuelven
   * en cuanto hay un acorde. La prueba de sonido sale sobre «Tocar».
   */
  it('con la cancion en blanco, Ideas, Ensayar y los editores esperan', () => {
    render(<ComposeScreen />);

    const espacio = (nombre: string) =>
      within(document.querySelector('[data-tour="componer-espacios"]') as HTMLElement).getByRole(
        'button',
        { name: nombre },
      );
    expect(espacio('Ideas')).toHaveClass('invisible');
    expect(espacio('Ensayar')).toHaveClass('invisible');
    // Y lo marca para el recorrido, que entonces señala la fila entera.
    const marca = () => document.querySelector('[data-tour="componer-ideas"]')!;
    expect(marca()).toHaveAttribute('data-escondido');
    expect(espacio('Escribir')).not.toHaveClass('invisible');
    const rail = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    expect(within(rail).getByRole('button', { name: 'Mástil' }).parentElement).toHaveAttribute(
      'hidden',
    );
    expect(screen.getByRole('button', { name: 'Probar el sonido' })).toBeInTheDocument();
    // En ancho la lista no se queda vacía: tiene la tonalidad y «Áreas como venían».
    const loQueSaldra = () => within(rail).queryByText(/aquí salen el mástil/);
    expect(loQueSaldra()).not.toBeInTheDocument();

    act(() => {
      const acciones = useArrangementStore.getState().actions;
      acciones.addBlock(acciones.addPart('Estrofa'), 'I', 4, null);
    });

    expect(loQueSaldra()).not.toBeInTheDocument();

    expect(espacio('Ideas')).not.toHaveClass('invisible');
    expect(espacio('Ensayar')).not.toHaveClass('invisible');
    expect(marca()).not.toHaveAttribute('data-escondido');
    expect(within(rail).getByRole('button', { name: 'Mástil' }).parentElement).not.toHaveAttribute(
      'hidden',
    );
  });

  // Fuera de Tocando, los editores se ven: es donde se usan.
  it('escribiendo, los editores se ven aunque la cancion este en blanco', () => {
    useBancoStore.getState().actions.espacio('escribir');
    render(<ComposeScreen />);

    const rail = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    expect(within(rail).getByRole('button', { name: 'Mástil' }).parentElement).not.toHaveClass(
      'invisible',
    );
  });

  // Los demás espacios escriben sobre la tonalidad, y sin ella siguen diciendo
  // por dónde empezar.
  it('escribiendo sin tonalidad, sigue ofreciendo por donde empezar', () => {
    useBancoStore.getState().actions.espacio('escribir');

    render(<ComposeScreen />);

    expect(screen.getAllByText(/Empieza eligiendo la tonalidad/).length).toBeGreaterThan(0);
  });

  // Tocar sigue a un clic, y con lo guardado se vuelve a donde se estaba.
  it('con tocando guardado, se vuelve a tocando', () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });

    render(<ComposeScreen />);

    // Por región y no por etiqueta: «Tocando» es a la vez el área y la pastilla
    // que la abre, y las dos tienen ese nombre a propósito.
    expect(screen.getByRole('region', { name: 'Tocando' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Arreglo' })).not.toBeInTheDocument();
  });

  it('y de ahi se pasa a escribir, que es la misma cancion por bloques', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Escribir' }));

    expect(screen.getByLabelText('Arreglo')).toBeInTheDocument();
  });

  it('la cancion y el acorde se ven a la vez', () => {
    conTonalidad();

    render(<ComposeScreen />);

    expect(screen.getByLabelText('Arreglo')).toBeInTheDocument();
    expect(screen.getByLabelText('Acorde')).toBeInTheDocument();
    // La tonalidad viene plegada en este espacio: el tono se elige una vez, y
    // se vuelve a abrir de un clic desde el raíl, que dice cuál es (adr/0150).
    expect(screen.getByRole('button', { name: 'Tonalidad: C mayor' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  /**
   * «A dónde ir» también viene plegada, y ésa no es por sitio: **el lienzo ya
   * lleva su propia lista de acordes**. Abiertas las dos, «Para empezar» y «Por
   * dónde empezar» son la misma lista dos veces en la misma pantalla
   * ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
   */
  it('a donde ir viene plegada, y el raíl la devuelve', async () => {
    conTonalidad();

    render(<ComposeScreen />);

    // Plegada no deja tira: ni región ni nada con su nombre fuera del raíl.
    expect(screen.queryByRole('region', { name: 'A dónde ir' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'A dónde ir' }));

    expect(screen.getByLabelText('A dónde ir')).toBeInTheDocument();
  });

  // Ya no hay conmutador: es lo que se retira, y si volviera sin querer este
  // test lo diría.
  it('no queda conmutador entre dos caras', () => {
    conTonalidad();

    render(<ComposeScreen />);

    expect(screen.queryByRole('group', { name: 'Cómo componer' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Espacio de trabajo' })).toBeInTheDocument();
  });

  /**
   * Cada área lleva su cabecera con su nombre: es lo que sustituye a los rótulos
   * sueltos encima de cada bloque, y lo que hace que los mandos de una cosa vivan
   * en esa cosa.
   */
  it('cada area lleva su cabecera con su nombre', async () => {
    conTonalidad();

    render(<ComposeScreen />);
    // «A dónde ir» viene plegada en este espacio: hay que abrirla para mirarle
    // la cabecera.
    await userEvent.click(screen.getByRole('button', { name: 'A dónde ir' }));

    for (const nombre of ['Arreglo', 'Acorde', 'A dónde ir']) {
      expect(
        within(screen.getByRole('region', { name: nombre })).getByRole('heading', {
          name: nombre,
        }),
      ).toBeInTheDocument();
    }
  });

  /**
   * Sin tonalidad no hay nada que inspeccionar, así que la pantalla dice **una
   * sola cosa**. Tres paneles repitiendo cada uno su versión de «elige una
   * tonalidad» se leen como una pantalla rota, no como una que espera.
   */
  it('sin tonalidad, solo se dice por donde empezar', () => {
    useSessionStore.getState().actions.reset();
    useBancoStore.getState().actions.espacio('escribir');

    render(<ComposeScreen />);

    expect(screen.getByLabelText('Arreglo')).toBeInTheDocument();
    expect(screen.queryByLabelText('Acorde')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('A dónde ir')).not.toBeInTheDocument();
  });
});

/**
 * Los divisores.
 *
 * Se prueba el teclado y no el arrastre: jsdom no tiene punteros de verdad, y lo
 * que de verdad se olvida al escribir un divisor es que se pueda mover sin
 * ratón. Un editor que solo se reparte arrastrando es un editor a medias.
 */
/**
 * Lo que la rueda tapa deja de existir para el teclado y para un lector.
 *
 * Por debajo de `lg` la barra de tonalidad flota y se abre ella sola mientras no
 * hay tonalidad: ocupa de la barra al final de la pantalla, y detrás quedan el
 * estado vacío del centro y la barra de herramientas de abajo. No se ven, pero
 * seguían recibiendo el foco —doce paradas seguidas del tabulador sobre
 * controles invisibles, medido en un teléfono de verdad— y anunciándose, con lo
 * que se leían dos veces las mismas cuatro tonalidades.
 *
 * jsdom no tiene ancho, así que el `matchMedia` se dobla para contestar que no
 * hay banco, que es lo que pasa en un teléfono.
 */
/**
 * Las pestañas de estrecho, que enseñan un área cada una.
 *
 * El arreglo y «a dónde ir» viven en la **misma caja**, y esa caja miraba solo a
 * la pestaña del arreglo: al elegir «A dónde ir» se escondía entera y con ella el
 * área que se acababa de pedir. En un teléfono, la pestaña dejaba una pantalla en
 * negro —la región existía, con su lista dentro, en una caja de 0×0—.
 */
describe('Las pestañas de una pantalla estrecha', () => {
  function enEstrecho() {
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Las áreas que no son la canción se eligen en «Más» (adr/0150). */
  const elegirEnMas = (nombre: string) =>
    fireEvent.click(
      within(screen.getByRole('region', { hidden: true, name: 'Qué se ve' })).getByRole('button', {
        hidden: true,
        name: nombre,
      }),
    );

  /**
   * En un teléfono, sin tonalidad y con la canción en blanco, la lista de «Más»
   * no tenía nada: se abría una caja vacía sobre el velo.
   */
  it('«Mas» no se abre vacio: sin nada que ensenar, dice que saldra', () => {
    enEstrecho();
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    useBancoStore.getState().actions.espacio('tocando');
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    const loQueSaldra = () => within(lista).queryByText(/aquí salen el mástil/);
    expect(loQueSaldra()).toBeInTheDocument();

    act(() => {
      const acciones = useArrangementStore.getState().actions;
      acciones.addBlock(acciones.addPart('Estrofa'), 'I', 4, null);
    });
    expect(loQueSaldra()).not.toBeInTheDocument();
  });

  it('la de «a donde ir» ensena lo suyo, y no una pantalla vacia', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });

    render(<ComposeScreen />);
    elegirEnMas('A dónde ir');

    const area = screen.getByLabelText('A dónde ir');

    expect(area).toBeInTheDocument();
    // Y lo que hay dentro es la lista, no una caja vacía: el buscador es lo
    // primero que se ve al abrirla.
    expect(within(area).getByRole('combobox', { name: 'Buscar un acorde' })).toBeInTheDocument();
    // La caja que las guarda a las dos no puede estar escondida. En estrecho se
    // esconde con `max-lg:hidden`, para que la primera pintura no espere a
    // saber el ancho.
    expect(area.closest('.hidden, .max-lg\\:hidden')).toBeNull();
  });

  it('y con la del arreglo puesta, el arreglo es el que se ve', async () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    // La pestaña del arreglo se llama como el espacio en el que estés.
    useBancoStore.getState().actions.espacio('escribir');

    render(<ComposeScreen />);
    elegirEnMas('A dónde ir');
    // El espacio es también la pestaña de su área: no hay una «Arreglo» aparte
    // que repita lo que ya dice «Escribir».
    await userEvent.click(screen.getByRole('button', { name: 'Escribir' }));

    expect(screen.getByLabelText('Arreglo').closest('.hidden, .max-lg\\:hidden')).toBeNull();
  });
});

/**
 * **En un teléfono el mástil es una hoja, no una franja.** Abajo, en su área,
 * le tocaba el ancho de la pantalla y su proporción lo dejaba en 102 px de alto
 * a 390 —dianas de 9 px y letras de 6—. Como hoja flota encima de todo, con el
 * mismo `popover` que «Más» (adr/0065), y dentro el dibujo va a tamaño de
 * lectura y se arrastra de lado.
 */
describe('El mástil en una pantalla estrecha', () => {
  function enEstrecho() {
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
  });

  it('no vuelve a abrir una hoja que ya está abierta (el doble efecto de desarrollo)', () => {
    enEstrecho();
    const abrir = vi.fn();
    HTMLElement.prototype.showPopover = abrir;
    // Solo se finge el estado abierto; el resto de selectores sigue siendo el
    // de verdad, que es el que usa Testing Library para buscar por papel.
    const deVerdad = Element.prototype.matches;
    const abierta = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':popover-open' || deVerdad.call(this, selector);
    });
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Mástil' }));

    expect(document.querySelector('[data-hoja-del-mastil]')).not.toBeNull();
    abierta.mockRestore();
    expect(abrir).not.toHaveBeenCalled();
  });

  it('se abre como hoja flotante, con su escala y su cierre dentro', async () => {
    enEstrecho();
    // Abrirla de verdad: jsdom no trae la API, y desde la 30.1 no deja enfocar
    // nada dentro de un `popover` cerrado —el `display: none` de su hoja de
    // estilos—, igual que el navegador. Sin esto el foco no podría entrar.
    const abrir = vi.fn(function (this: HTMLElement) {
      this.style.display = 'block';
    });
    HTMLElement.prototype.showPopover = abrir;
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Mástil' }));

    const hoja = document.querySelector<HTMLElement>('[data-hoja-del-mastil]')!;
    expect(hoja).toHaveAttribute('popover', 'auto');
    expect(abrir).toHaveBeenCalled();
    const area = await within(hoja).findByRole(
      'region',
      { hidden: true, name: 'Mástil' },
      LO_DIFERIDO,
    );
    // Los rótulos llegan en diferido con el panel (adr/0058).
    expect(
      await within(area).findByRole('combobox', { hidden: true, name: 'Escala' }, LO_DIFERIDO),
    ).toBeInTheDocument();
    expect(
      within(area).getByRole('button', { hidden: true, name: 'Cerrar Mástil' }),
    ).toBeInTheDocument();
    // Y el dibujo va a tamaño de lectura y se arrastra de lado, en vez de
    // encogerse al ancho del teléfono.
    const dibujo = await within(area).findByRole('img', { hidden: true, name: /mástil de/i });
    const hueco = dibujo.parentElement!.parentElement!;
    expect(hueco.style.height).toBe('18rem');
    expect(hueco.parentElement).toHaveClass('overflow-x-auto', 'hay-mas-al-lado');
    // Sin clase de `display`: una pisaría el `display: none` del popover cerrado.
    expect([...hoja.classList].some((clase) => /^(flex|block|grid|inline)/.test(clase))).toBe(
      false,
    );
    // El foco entra con la hoja (adr/0084).
    expect(hoja.contains(document.activeElement)).toBe(true);
  });

  it('cerrarla por su cuenta cierra el area, y cerrar el area la quita', async () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Mástil' }));
    const hoja = document.querySelector<HTMLElement>('[data-hoja-del-mastil]')!;

    // Escape o un toque fuera: el navegador la cierra y lo dice con `toggle`.
    fireEvent(hoja, Object.assign(new Event('toggle', { bubbles: false }), { newState: 'closed' }));

    expect(selectReparto(useBancoStore.getState()).abajo).toBeNull();
    expect(document.querySelector('[data-hoja-del-mastil]')).toBeNull();

    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Mástil' }));
    const hoja2 = document.querySelector<HTMLElement>('[data-hoja-del-mastil]')!;
    // Abrirse, sin cerrarse, no toca el reparto.
    fireEvent(hoja2, Object.assign(new Event('toggle'), { newState: 'open' }));
    expect(selectReparto(useBancoStore.getState()).abajo).toBe('mastil');
    await userEvent.click(
      within(hoja2).getByRole('button', { hidden: true, name: 'Cerrar Mástil' }),
    );
    expect(document.querySelector('[data-hoja-del-mastil]')).toBeNull();
    // En un teléfono no hay raíl: el foco vuelve a «Más», que es de donde se abre.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Más' })).toHaveFocus());
  });

  // Lo demás de la bandeja es texto, y el texto se lee en una franja de abajo.
  it('las sesiones siguen abriendose abajo, en su area', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });

    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Sesiones' }));

    expect(document.querySelector('[data-hoja-del-mastil]')).toBeNull();
    expect(screen.getByRole('region', { name: 'Sesiones' })).toBeInTheDocument();
  });
});

/**
 * La fila de arriba, en los tres anchos que la cambian.
 */
describe('La fila de mandos de arriba', () => {
  function enEstrecho() {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * **En un teléfono, los espacios dicen su nombre.** Iban solo con icono para
   * que asomaran las pestañas, y lo que asomaba eran tres dibujos que nadie
   * sabía nombrar: el de en medio es el mismo que «Componer» en la barra de
   * abajo. Son el concepto central (adr/0034); el icono es lo que se esconde.
   */
  it('los espacios llevan el nombre a la vista en todos los anchos, y el icono desde sm', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    const grupo = screen.getByRole('group', { name: 'Espacio de trabajo' });

    for (const nombre of ['Tocando', 'Escribir', 'Ideas', 'Ensayar']) {
      const boton = within(grupo).getByRole('button', { name: nombre });
      const texto = [...boton.childNodes].find((nodo) => nodo.nodeType === Node.TEXT_NODE);
      expect(texto?.textContent).toBe(nombre);
      expect(boton.querySelector('svg')!.closest('.max-md\\:hidden')).not.toBeNull();
      expect(boton).toHaveClass('max-sm:px-2');
    }
  });

  /**
   * **Entre `sm` y `lg`, una fila y nada que arrastrar.** Iban dos, con un salto
   * forzado: a 700 la cabecera medía 119 px y el metrónomo quedaba solo debajo
   * de las pestañas. Sin los iconos de los espacios por debajo de `md` cabe en
   * una desde 640; lo mide la sonda de `arrancar`, aquí que el salto no vuelva.
   */
  it('entre sm y lg va en una fila, y en un telefono se desplaza', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    const { container } = render(<ComposeScreen />);
    const fila = container.querySelector<HTMLElement>('.hay-mas-al-lado')!;

    expect(fila).toHaveClass('max-sm:overflow-x-auto', 'sm:max-lg:flex-wrap');
    expect(fila).not.toHaveClass('max-lg:overflow-x-auto');
    expect(container.querySelector('[data-salto]')).toBeNull();
    // Sin raya: lo que separaba, el metrónomo, se fue al transporte (adr/0202).
    expect(fila.querySelector('[data-separador]')).toBeNull();
  });

  /**
   * **«Más», quieto y a la vista, y la tonalidad dentro.** Iban los dos fuera
   * de la tira que se desplaza, y la pastilla de la tonalidad se comía el sitio
   * de las pestañas: a 390 «Escribir» salía cortada (adr/0150). Lo que mide
   * cuánto se ve es la sonda de `arrancar`; aquí, que «Más» no vuelva a la tira
   * y que la tonalidad no vuelva a la fila.
   */
  it('en un telefono, «Más» va fuera de la tira, y la tonalidad dentro de «Más»', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    const { container } = render(<ComposeScreen />);
    const tira = container.querySelector<HTMLElement>('.hay-mas-al-lado')!;
    const mas = screen.getByRole('button', { name: 'Más' });
    const panel = document.getElementById(mas.getAttribute('popovertarget')!)!;

    expect(tira).not.toContainElement(mas);
    expect(mas.parentElement).toHaveClass('shrink-0');
    expect(within(tira).queryByRole('button', { name: /C mayor/ })).not.toBeInTheDocument();
    expect(
      within(panel).getByRole('button', { hidden: true, name: 'Tonalidad: C mayor' }),
    ).toBeInTheDocument();
    // Y deja sitio a la sombra del borde al traer una pestaña a la vista.
    expect(tira).toHaveClass('max-sm:scroll-px-8');
  });

  /**
   * **Lo tapado por la rueda se ve tapado.** `inert` quitaba el foco y la voz y
   * nada a la vista: los atajos de tonalidad seguían a todo color detrás de la
   * rueda. Va con la variante `inert:`, que es la misma clase con y sin velo:
   * la primera pintura no cambia al hidratar (adr/0083).
   */
  it('lo inerte detras de la rueda va atenuado con una clase que no cambia', () => {
    enEstrecho();
    useBancoStore.getState().actions.espacio('escribir');
    const { container } = render(<ComposeScreen />);

    const inertes = container.querySelectorAll('[inert]');
    expect(inertes.length).toBeGreaterThan(0);
    for (const caja of inertes) {
      expect(caja).toHaveClass('inert:opacity-50', 'inert:saturate-50');
    }
  });
});

/**
 * **El arreglo tiene suelo de verdad, también con el mástil abierto.** Cedía
 * hasta ocho rem y, con las cinco áreas abiertas, la canción se quedaba en
 * 128 px de 900 —un 14 %— debajo de un cajón de «a dónde ir» de 384: los dos
 * eran `min-height` y el flex no sabe cuál importa. El que cede es el cajón,
 * que se desplaza por dentro.
 */
describe('El reparto con el area de abajo abierta', () => {
  it('el arreglo conserva su suelo y «a donde ir» pierde el suyo', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
    useBancoStore.getState().actions.plegar('camino');
    render(<ComposeScreen />);
    const arreglo = screen.getByRole('region', { name: 'Arreglo' });
    const camino = screen.getByRole('region', { name: 'A dónde ir' });
    // Los tramos por alto de ventana: `[@media(...)]:min-h-…`.
    expect(camino.className).toMatch(/\]:min-h-/);

    await userEvent.click(screen.getByRole('button', { name: 'Mástil' }));

    expect(screen.getByRole('region', { name: 'Arreglo' })).toHaveClass(
      'lg:min-h-56',
      'xl:min-h-44',
      // En una ventana baja cede él, para que el mástil no baje de sus 14 rem.
      'lg:[@media(max-height:699px)]:min-h-24',
    );
    expect(arreglo).not.toHaveClass('lg:min-h-32');
    // Pierde sus tramos por alto, pero nunca su cabecera.
    expect(screen.getByRole('region', { name: 'A dónde ir' })).toHaveClass(
      'shrink',
      'basis-52',
      'min-h-11',
    );
    expect(screen.getByRole('region', { name: 'A dónde ir' }).className).not.toMatch(/\]:min-h-/);

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar Mástil' }));
    expect(screen.getByRole('region', { name: 'A dónde ir' }).className).toMatch(/\]:min-h-/);
  });
});

describe('Mientras la rueda tapa la pantalla', () => {
  function enEstrecho() {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  }

  // Deshacerlo aquí y no al final de cada test: un test que falla antes de
  // llegar a su última línea deja el doble puesto y **tumba al siguiente**, que
  // es justo lo que pasó al escribir esto.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lo de debajo queda apagado', () => {
    enEstrecho();
    useBancoStore.getState().actions.espacio('escribir');

    const { container } = render(<ComposeScreen />);

    expect(container.querySelectorAll('[inert]').length).toBeGreaterThan(0);
  });

  // Tocando, la barra no se abre sola: taparía el botón de tocar, que es lo que
  // hay que hacer, y la tonalidad saldrá de lo tocado (adr/0190).
  it('tocando sin tonalidad, la barra no tapa la toma', () => {
    enEstrecho();

    const { container } = render(<ComposeScreen />);

    expect(container.querySelector('[inert]')).toBeNull();
    expect(container.querySelector('.lg\\:hidden details')).not.toHaveAttribute('open');
  });

  it('y revive en cuanto hay tonalidad, que es cuando la barra se pliega', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });

    const { container } = render(<ComposeScreen />);

    expect(container.querySelector('[inert]')).toBeNull();
  });

  // En el banco la barra no existe: ahí la rueda vive en su área y no tapa nada.
  it('en el banco no se apaga nada', () => {
    const { container } = render(<ComposeScreen />);

    expect(container.querySelector('[inert]')).toBeNull();
  });
});

describe('Repartir el banco', () => {
  it('los divisores se mueven con el teclado y dicen cuanto miden', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const divisor = screen.getByRole('separator', { name: 'Ancho de la tonalidad' });
    const antes = Number(divisor.getAttribute('aria-valuenow'));

    divisor.focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(selectReparto(useBancoStore.getState()).izquierda).toBe(antes + 1);
  });

  it('y el reparto se recuerda de una vez para otra', async () => {
    render(<ComposeScreen />);

    const divisor = screen.getByRole('separator', { name: 'Ancho de la tonalidad' });
    divisor.focus();
    await userEvent.keyboard('{ArrowLeft}');

    const espacio = useBancoStore.getState().espacio;
    expect(loadPreferences().banco.repartos[espacio].izquierda).toBe(
      selectReparto(useBancoStore.getState()).izquierda,
    );
  });

  // `Inicio` y el doble clic hacen lo mismo: devolver la medida de fábrica.
  it('Inicio devuelve la medida de fabrica', async () => {
    render(<ComposeScreen />);
    const divisor = screen.getByRole('separator', { name: 'Ancho de la tonalidad' });

    divisor.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Home}');

    expect(selectReparto(useBancoStore.getState()).izquierda).toBe(
      REPARTOS_DE_FABRICA.tocando.izquierda,
    );
  });
});

describe('La tonalidad que se está usando', () => {
  it('sin elegir se dice, y se dice qué hacer', () => {
    useSessionStore.getState().actions.reset();
    useBancoStore.getState().actions.espacio('escribir');

    render(<ComposeScreen />);

    expect(screen.getByText('sin elegir')).toBeInTheDocument();
    expect(screen.getAllByText(/Empieza eligiendo la tonalidad/).length).toBeGreaterThan(0);
  });

  it('tocando, se dice de dónde va a salir', () => {
    useSessionStore.getState().actions.reset();

    render(<ComposeScreen />);

    expect(screen.getByText('la saco de lo que toques')).toBeInTheDocument();
    expect(screen.getByText(/Pulsa una tonalidad para empezar/)).toBeInTheDocument();
  });

  /**
   * Y **se pliega sola en cuanto hay tonalidad**.
   *
   * No lo hacía, y era el peor fallo de la pantalla en un teléfono: la barra es
   * `shrink-0` y la rueda abierta medía seiscientos trece píxeles de ochocientos,
   * así que a lo que crece —el acorde, la lista, la canción— le tocaban cero, y
   * no había forma de desplazarse hasta ello. Elegías el tono y la pantalla
   * parecía vaciarse. Se vio midiendo el reparto de alto en un Chromium de
   * verdad; ningún test lo habría visto mirando texto.
   */
  it('la tonalidad se abre sin elegir y se quita al elegir', () => {
    useSessionStore.getState().actions.reset();
    useBancoStore.getState().actions.espacio('escribir');
    const { container, rerender } = render(<ComposeScreen />);

    expect(container.querySelector('details')).toHaveAttribute('open');

    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    rerender(<ComposeScreen />);

    // Elegida, la barra de estrecho se va: se cambia desde «Más» en un
    // teléfono, y desde la columna de la rueda en el banco.
    expect(container.querySelector('details')).toBeNull();
  });

  it('elegida, se lee en las dos: la plegada del móvil y la columna de al lado', () => {
    // Las dos existen a la vez en el HTML —una se esconde con `lg:`— y las dos
    // tienen que decir lo mismo: si no, girar el móvil cambiaría la tonalidad a
    // ojos de quien mira.
    useSessionStore.getState().actions.reset();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });

    render(<ComposeScreen />);

    expect(screen.getAllByText(/A menor/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('sin elegir')).not.toBeInTheDocument();
  });
});

describe('El area de abajo', () => {
  it('pulsar la que esta abierta la cierra', async () => {
    // El mismo botón para las dos cosas: con el área abierta, lo que se quiere
    // hacer con la pestaña que está puesta es cerrarla.
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Mástil' }));
    expect(screen.getByLabelText('Mástil')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Mástil' }));

    expect(screen.queryByLabelText('Mástil')).not.toBeInTheDocument();
  });

  it('y tambien se cierra desde su propia cabecera', async () => {
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Sesiones' }));

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar Sesiones' }));

    expect(screen.queryByLabelText('Sesiones')).not.toBeInTheDocument();
    // El botón pulsado se ha ido con el área: el foco vuelve a donde se reabre,
    // que es «Más» (adr/0202), y no al principio de la página.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Más' })).toHaveFocus());
  });

  // Qué editor había abierto es reparto, y el reparto se recuerda.
  it('que editor habia abierto se recuerda', async () => {
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Sesiones' }));

    expect(loadPreferences().banco.repartos[useBancoStore.getState().espacio].abajo).toBe(
      'sesiones',
    );
  });
});

/**
 * El aviso de lo ganado sale **por encima del editor de abajo**, no dentro.
 *
 * Estaba anclado a la barra de herramientas y salía hacia arriba desde ella, que
 * es lo correcto con el área de abajo cerrada. Con un editor abierto, «encima de
 * la barra» es **dentro** del editor: al guardar una canción el aviso caía sobre
 * su fila y tapaba «Renombrar» y «Borrar» durante los cuatro segundos en que se
 * está mirando justo eso. Se vio guardando una canción de verdad.
 */
describe('el aviso de lo ganado', () => {
  it('sale desde una caja que envuelve tambien al editor de abajo', () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
    useBancoStore.getState().actions.abrirAbajo('mastil');

    render(<ComposeScreen />);

    const editor = screen.getByRole('region', { name: 'Mástil' });
    // El ancla es la caja `relative` desde la que sale el aviso: tiene que
    // contener al editor y quedar por encima de él, o volverá a caer dentro.
    const ancla = editor.parentElement!;

    expect(ancla).toHaveClass('relative');
    expect(ancla.firstElementChild).not.toBe(editor);
  });
});

describe('Los otros dos divisores, y devolverlo todo', () => {
  function enEscribir(): void {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
  }

  it('el del acorde tambien se mueve, y vuelve con Inicio', async () => {
    enEscribir();
    render(<ComposeScreen />);
    const divisor = screen.getByRole('separator', { name: 'Ancho del acorde' });

    divisor.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(selectReparto(useBancoStore.getState()).derecha).toBe(
      REPARTOS_DE_FABRICA.escribir.derecha + 1,
    );

    await userEvent.keyboard('{Home}');
    expect(selectReparto(useBancoStore.getState()).derecha).toBe(
      REPARTOS_DE_FABRICA.escribir.derecha,
    );
  });

  // El de abajo solo existe con un editor abierto: es lo que reparte.
  it('el de abajo aparece con el editor, y reparte el alto', async () => {
    enEscribir();
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Sesiones' }));

    const divisor = screen.getByRole('separator', { name: 'Alto de Sesiones' });
    divisor.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(selectReparto(useBancoStore.getState()).alto).toBe(
      REPARTOS_DE_FABRICA.escribir.alto + 1,
    );

    await userEvent.keyboard('{Home}');
    expect(selectReparto(useBancoStore.getState()).alto).toBe(REPARTOS_DE_FABRICA.escribir.alto);
  });

  /**
   * El mástil no trae divisor, y es a propósito
   * ([adr/0037](../../../docs/adr/0037-el-mastil-pide-su-alto.md)): su alto
   * sale de su proporción, así que arrastrarlo no repartiría nada. Un mando que
   * no mueve nada es peor que no tenerlo.
   */
  it('el mastil no trae divisor, porque su alto no se reparte', async () => {
    enEscribir();
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Mástil' }));

    expect(screen.getByRole('region', { name: 'Mástil' })).toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: 'Alto de Mástil' })).not.toBeInTheDocument();
  });

  /**
   * Y un botón que lo devuelve todo de golpe: repartir a mano es fácil de dejar
   * inservible, y volver área por área es peor que no haber tocado nada.
   */
  it('un boton devuelve el reparto entero', async () => {
    enEscribir();
    render(<ComposeScreen />);
    // El de la tonalidad no está: en «escribir» viene plegada, y un área
    // plegada no trae divisor que mover.
    const divisor = screen.getByRole('separator', { name: 'Ancho del acorde' });
    divisor.focus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');

    // «Áreas como venían» y no «Reordenar»: no ordena nada, devuelve el de
    // fábrica, y el nombre tiene que decir lo que se pierde. Vive en «Más»: es
    // una salida de emergencia y no un mando de cada día (adr/0150).
    const mas = screen.getByRole('button', { name: 'Más' });
    const panel = document.getElementById(mas.getAttribute('popovertarget')!)!;
    await userEvent.click(
      within(panel).getByRole('button', { hidden: true, name: 'Áreas como venían' }),
    );

    expect(selectReparto(useBancoStore.getState()).derecha).toBe(
      REPARTOS_DE_FABRICA.escribir.derecha,
    );
  });

  // «Más» la devuelve, y la cabecera la vuelve a plegar.
  it('la tonalidad se despliega desde «Más» y se pliega desde su cabecera', async () => {
    enEscribir();
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Tonalidad: C mayor' }));
    expect(selectReparto(useBancoStore.getState()).plegadas).not.toContain('izquierda');

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar Tonalidad' }));
    expect(selectReparto(useBancoStore.getState()).plegadas).toContain('izquierda');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Más' })).toHaveFocus());
  });

  // Y el acorde igual, que es la otra que se pliega desde su cabecera.
  it('el acorde se pliega desde su cabecera', async () => {
    enEscribir();
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar Acorde' }));

    expect(selectReparto(useBancoStore.getState()).plegadas).toContain('derecha');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Más' })).toHaveFocus());
  });
});

describe('Poner un acorde en la cancion desde fuera del lienzo', () => {
  /**
   * «A dónde ir» y el acorde que se oye son los dos sitios desde los que se
   * pone un acorde sin arrastrarlo, y los dos escriben en la misma canción
   * ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
   * Sin partes todavía, el primero crea la primera.
   */
  it('desde «a donde ir», y crea la parte si no habia ninguna', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'A dónde ir' }));

    const panel = within(screen.getByRole('region', { name: 'A dónde ir' }));
    await userEvent.click(panel.getByRole('button', { name: /^C, I\./ }));

    const partes = useArrangementStore.getState().arrangement.parts;
    expect(partes).toHaveLength(1);
    expect(partes[0]!.blocks.map((b) => b.degree)).toEqual(['I']);
  });
});

describe('El espacio de ensayar', () => {
  it('trae la cancion para tocarla contra el metronomo, con su nombre', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Ensayar' }));

    // El área central se llama como el espacio: es lo único que dice en qué
    // estás, y las tres son la misma canción vista de otra manera.
    expect(screen.getByLabelText('Ensayo')).toBeInTheDocument();
    // Y sin línea que lo repita al lado del título: lo dice la pestaña marcada
    // (adr/0150).
    expect(screen.queryByText(/Tócala contra el metrónomo/)).not.toBeInTheDocument();
  });

  // Y en estrecho, su pestaña también se llama así.
  it('y en estrecho su pestaña tambien', async () => {
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('ensayar');

    render(<ComposeScreen />);
    // Las áreas que no son la canción se eligen en «Más» (adr/0150).
    fireEvent.click(
      within(screen.getByRole('region', { hidden: true, name: 'Qué se ve' })).getByRole('button', {
        hidden: true,
        name: 'Acorde',
      }),
    );

    // Sin banco, el área del acorde va sin cabecera: en un teléfono la pestaña
    // ya dice cuál es, y una cabecera más es un renglón menos de contenido.
    expect(screen.queryByRole('button', { name: 'Cerrar Acorde' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Acorde')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

/**
 * Lo que no se ve al entrar llega después
 * ([adr/0058](../../../docs/adr/0058-componer-se-descarga-por-partes.md)).
 *
 * En jsdom el `import()` se resuelve enseguida, así que lo que se prueba es que
 * lo diferido **acaba llegando** a su sitio y que mientras tanto hay algo que lo
 * dice, no el peso: eso lo mide `peso-de-las-rutas.mjs` del skill `arrancar`.
 */
describe('Lo que llega en diferido', () => {
  function conTonalidad(): void {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
  }

  /**
   * **La toma va en el paquete de entrada**, porque se entra tocando
   * (adr/0190): en diferido, quien llega vería la pantalla vacía, «Abriendo
   * tocando…» y la toma, tres pantallas seguidas.
   */
  it('la toma se pinta a la primera, sin esperar a nada', () => {
    render(<ComposeScreen />);

    expect(screen.getByRole('button', { name: /^Tocar$/ })).toBeInTheDocument();
    expect(screen.queryByText(/Abriendo/)).not.toBeInTheDocument();
  });

  it('el lienzo llega al pasar a escribir', async () => {
    conTonalidad();
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Escribir' }));

    expect(
      await screen.findByRole('button', { name: 'Escuchar la canción' }, LO_DIFERIDO),
    ).toBeInTheDocument();
  });

  /**
   * **«Tocar», en el transporte de Escribir** (adr/0202): la acción principal de
   * la hoja es coger la guitarra, y lleva a Tocando. El tempo va a su lado.
   */
  it('el transporte de escribir lleva el tempo y «Tocar», que pasa a Tocando', async () => {
    conTonalidad();
    useBancoStore.getState().actions.espacio('escribir');
    render(<ComposeScreen />);

    const tocar = await screen.findByRole('button', { name: 'Tocar' }, LO_DIFERIDO);
    const transporte = tocar.closest('[data-transporte]')!;
    expect(transporte).toHaveTextContent('bpm');

    await userEvent.click(tocar);
    expect(useBancoStore.getState().espacio).toBe('tocando');
  });

  it('el ensayo tambien', async () => {
    conTonalidad();
    useBancoStore.getState().actions.espacio('ensayar');
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    render(<ComposeScreen />);

    expect(
      await screen.findByText('Todavía no hay nada que ensayar', undefined, LO_DIFERIDO),
    ).toBeInTheDocument();
  });

  it('y cada panel de abajo, con sus rotulos si los tiene', async () => {
    conTonalidad();
    render(<ComposeScreen />);

    for (const nombre of ['Mástil', 'Canciones', 'Sesiones']) {
      await userEvent.click(
        within(screen.getByRole('region', { name: 'Qué se ve' })).getByRole('button', {
          name: nombre,
        }),
      );
      const area = screen.getByRole('region', { name: nombre });
      await waitFor(
        () => expect(within(area).queryByRole('status')).not.toBeInTheDocument(),
        LO_DIFERIDO,
      );
    }
  });

  // Pasar por encima de los espacios o de la fila de abajo, o llegar con el
  // tabulador, pide el código antes de pulsar. No se puede ver qué se descargó;
  // se comprueba que no rompe nada y que la pantalla sigue ahí.
  it('pasar por encima precarga sin cambiar nada', () => {
    conTonalidad();
    render(<ComposeScreen />);
    const espacios = screen.getByRole('group', { name: 'Espacio de trabajo' });
    const abajo = screen.getByRole('region', { name: 'Qué se ve' }).lastElementChild!;

    fireEvent.pointerOver(espacios);
    fireEvent.focus(espacios);
    fireEvent.pointerOver(abajo);
    fireEvent.focus(abajo);

    expect(useBancoStore.getState().espacio).toBe('tocando');
  });

  /**
   * Y en reposo se piden el lienzo y el ensayo, que son a donde se pasa desde la
   * toma. Con `requestIdleCallback` donde lo hay, y con un plazo donde no.
   */
  it('en reposo se piden el lienzo y el ensayo', () => {
    const pedir = vi.fn((traer: () => void) => {
      traer();
      return 7;
    });
    const cancelar = vi.fn();
    vi.stubGlobal('requestIdleCallback', pedir);
    vi.stubGlobal('cancelIdleCallback', cancelar);

    const { unmount } = render(<ComposeScreen />);
    unmount();

    expect(pedir).toHaveBeenCalled();
    expect(cancelar).toHaveBeenCalledWith(7);
    vi.unstubAllGlobals();
  });

  it('y sin requestIdleCallback, con un plazo que se cancela al salir', () => {
    vi.useFakeTimers();
    try {
      const { unmount } = render(<ComposeScreen />);
      vi.advanceTimersByTime(300);
      unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});

/**
 * Repartir sin arrastrar (WCAG 2.5.7): cada área del banco trae «Estrechar» y
 * «Ensanchar» en su cabecera, y el área de abajo «Bajar» y «Subir».
 */
describe('Repartir sin arrastrar', () => {
  function enEscribir(): void {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
  }

  it('el acorde se ensancha y se estrecha desde su cabecera, y se guarda', async () => {
    enEscribir();
    render(<ComposeScreen />);
    const antes = selectReparto(useBancoStore.getState()).derecha;

    await userEvent.click(screen.getByRole('button', { name: 'Ensanchar Acorde' }));
    expect(selectReparto(useBancoStore.getState()).derecha).toBe(antes + 2);
    expect(loadPreferences().banco.repartos.escribir.derecha).toBe(antes + 2);

    await userEvent.click(screen.getByRole('button', { name: 'Estrechar Acorde' }));
    expect(selectReparto(useBancoStore.getState()).derecha).toBe(antes);
  });

  it('en su tope, el boton se apaga', async () => {
    enEscribir();
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Tonalidad: C mayor' }));
    act(() => useBancoStore.getState().actions.mover('izquierda', 0));

    expect(screen.getByRole('button', { name: 'Estrechar Tonalidad' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ensanchar Tonalidad' })).toBeEnabled();
  });

  it('el area de abajo sube y baja, y el mastil no, que su alto no se reparte', async () => {
    enEscribir();
    render(<ComposeScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Sesiones' }));
    const antes = selectReparto(useBancoStore.getState()).alto;

    await userEvent.click(screen.getByRole('button', { name: 'Subir Sesiones' }));
    expect(selectReparto(useBancoStore.getState()).alto).toBe(antes + 2);

    await userEvent.click(screen.getByRole('button', { name: 'Mástil' }));
    expect(screen.queryByRole('button', { name: 'Subir Mástil' })).not.toBeInTheDocument();
  });

  /**
   * **Arrastrando no se repinta componer.** Cada movimiento iba al almacén, y
   * la pantalla entera lee el reparto: sesenta repintados por segundo para mover
   * una raya. Ahora se mueve la variable CSS de la caja, y el almacén —y lo
   * guardado— se enteran al soltar.
   */
  it('arrastrando un divisor se mueve su variable, y el reparto cambia al soltar', () => {
    enEscribir();
    act(() => useBancoStore.getState().actions.abrirAbajo('sesiones'));
    act(() => useBancoStore.getState().actions.plegar('izquierda'));
    const { container } = render(<ComposeScreen />);
    const caja = container.firstElementChild as HTMLElement;

    for (const [nombre, variable] of [
      ['Ancho de la tonalidad', '--banco-izquierda'],
      ['Ancho del acorde', '--banco-derecha'],
      ['Alto de Sesiones', '--banco-alto'],
    ] as const) {
      const divisor = screen.getByRole('separator', { name: nombre });
      Object.assign(divisor, { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() });
      const repartoAntes = selectReparto(useBancoStore.getState());
      const guardadoAntes = JSON.stringify(loadPreferences().banco);
      const medidaAntes = caja.style.getPropertyValue(variable);

      fireEvent.pointerDown(divisor, { clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(divisor, { clientX: 132, clientY: 132, pointerId: 1 });
      expect(selectReparto(useBancoStore.getState())).toBe(repartoAntes);
      expect(JSON.stringify(loadPreferences().banco)).toBe(guardadoAntes);
      const arrastrada = caja.style.getPropertyValue(variable);
      expect(arrastrada).not.toBe(medidaAntes);

      fireEvent.pointerUp(divisor, { clientX: 132, clientY: 132, pointerId: 1 });
      expect(JSON.stringify(loadPreferences().banco)).not.toBe(guardadoAntes);
      // Lo que queda escrito es lo mismo que se veía al soltar.
      expect(caja.style.getPropertyValue(variable)).toBe(arrastrada);
    }
  });
});

describe('Componer en un telefono', () => {
  /**
   * El panel de la rueda del teléfono. Por su atributo y no por su papel: es un
   * `popover` cerrado, y un elemento escondido se queda sin nombre accesible
   * —así lo dice la especificación—, así que buscarlo por nombre no lo encuentra.
   */
  const laRuedaDelTelefono = () =>
    document.querySelector<HTMLElement>('[role="region"][aria-label="Cambiar la tonalidad"]');

  function enEstrecho() {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * Los espacios son también las pestañas: la fila aparte repetía el espacio
   * elegido con otro nombre, y costaba unos cincuenta píxeles antes de la
   * canción. Y las otras dos áreas no van en la fila, sino en «Más»: ahí
   * tapaban la pestaña marcada (adr/0150).
   */
  it('no hay fila de pestanas aparte: los espacios la hacen', async () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const espacios = within(screen.getByRole('group', { name: 'Espacio de trabajo' }));
    expect(espacios.queryByRole('button', { name: 'Acorde' })).not.toBeInTheDocument();
    expect(espacios.queryByRole('button', { name: 'A dónde ir' })).not.toBeInTheDocument();
    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Acorde' }));

    // Con otra pestaña delante, el espacio no sale marcado: no es lo que se ve.
    expect(espacios.getByRole('button', { name: 'Tocando' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await userEvent.click(espacios.getByRole('button', { name: 'Tocando' }));
    expect(espacios.getByRole('button', { name: 'Tocando' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  /**
   * **El marco, en una fila.** Eran la cabecera de dos filas, la línea de la
   * tonalidad y la bandeja de abajo: 365 píxeles de 844 antes de la canción.
   * Ahora es una sola pastilla de la fila de arriba, «Más», y lo que abre flota
   * en un `popover` que la fila no recorta (adr/0150).
   */
  it('con tonalidad, ni linea de tonalidad ni bandeja: «Más» en la fila', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    // En Escribir: la toma pliega sus opciones en un `<details>` propio, que no
    // es del marco (adr/0191).
    useBancoStore.getState().actions.espacio('escribir');
    const { container } = render(<ComposeScreen />);

    expect(container.querySelector('details')).toBeNull();

    const fila = container.querySelector('h1')!.parentElement!;
    expect(
      within(fila).queryByRole('button', { hidden: false, name: /C mayor/ }),
    ).not.toBeInTheDocument();
    const mas = within(fila).getByRole('button', { name: 'Más' });
    expect(document.getElementById(mas.getAttribute('popovertarget')!)).toContainElement(
      screen.getByRole('region', { hidden: true, name: 'Qué se ve' }),
    );
    expect(laRuedaDelTelefono()).toHaveAttribute('popover', 'auto');
    // Sin la línea, que repetía lo que dice la pestaña marcada.
    expect(fila.querySelector(':scope > p')).toBeNull();
    // Y sin «Áreas como venían», que es del banco.
    expect(screen.queryByRole('button', { name: 'Áreas como venían' })).not.toBeInTheDocument();
  });

  // La tonalidad se cambia desde «Más»: cierra la lista y abre la rueda.
  it('la tonalidad de «Más» cierra la lista y abre la rueda', () => {
    enEstrecho();
    const abrir = vi.fn();
    const cerrar = vi.fn();
    HTMLElement.prototype.showPopover = abrir;
    HTMLElement.prototype.hidePopover = cerrar;
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(
      within(lista).getByRole('button', { hidden: true, name: 'Tonalidad: C mayor' }),
    );

    expect(cerrar).toHaveBeenCalled();
    expect(abrir.mock.contexts).toContain(laRuedaDelTelefono());
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
  });

  // Y sin la API, no revienta: la rueda se queda sin abrir, que es lo que haría
  // un navegador de antes de 2024.
  it('y sin la API de popover, la tonalidad de «Más» no revienta', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(
      within(lista).getByRole('button', { hidden: true, name: 'Tonalidad: C mayor' }),
    );

    expect(laRuedaDelTelefono()).toBeInTheDocument();
  });

  it('elegir en «Mas» abre lo elegido abajo y cierra el panel', async () => {
    enEstrecho();
    const cerrar = vi.fn();
    HTMLElement.prototype.hidePopover = cerrar;
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.pointerOver(lista.lastElementChild!);
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Sesiones' }));

    expect(screen.getByRole('region', { name: 'Sesiones' })).toBeInTheDocument();
    expect(cerrar).toHaveBeenCalled();
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
  });

  /**
   * **Los paneles de la fila parecen modales y no lo son**: llevan velo, y el
   * tabulador salía de ellos por detrás hasta los controles tapados. Salir con
   * el foco los cierra, a los dos.
   */
  it('«Mas» y la tonalidad se cierran cuando el foco sale de ellos', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    const { container } = render(<ComposeScreen />);
    const fila = container.querySelector('h1')!.parentElement!;
    const fuera = within(fila).getByRole('button', { name: 'Tocando' });

    const mas = within(fila).getByRole('button', { name: 'Más' });
    for (const panel of [
      document.getElementById(mas.getAttribute('popovertarget')!)!,
      laRuedaDelTelefono()!,
    ]) {
      const cerrar = vi.fn();
      Object.assign(panel, { hidePopover: cerrar });

      fireEvent.blur(panel.querySelector('button')!, { relatedTarget: fuera });

      expect(cerrar).toHaveBeenCalled();
    }
  });

  /**
   * **Lo que recibe el foco en la fila se trae entero.** El navegador solo lo
   * hace asomar: a 390, «Tempo» enseñaba 13 de sus 82 píxeles.
   */
  it('lo que recibe el foco en la fila que se desplaza se trae a la vista', () => {
    enEstrecho();
    const traido = vi.fn();
    Element.prototype.scrollIntoView = traido;
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    const ensayar = screen.getByRole('button', { name: 'Ensayar' });
    const tira = ensayar.closest<HTMLElement>('.hay-mas-al-lado')!;
    Object.defineProperty(tira, 'scrollWidth', { value: 900, configurable: true });
    Object.defineProperty(tira, 'clientWidth', { value: 390, configurable: true });

    fireEvent.focus(ensayar);

    expect(traido).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  /**
   * **El estado vacío no se centra en un teléfono.** Centrado con `my-auto`,
   * bajaba mientras llegaba el HTML —cada trozo lo hacía crecer y el margen lo
   * recolocaba— y la pantalla saltaba antes de hidratar. Arriba no salta.
   */
  it('sin tonalidad, lo que se ve no se centra en vertical por debajo de lg', () => {
    enEstrecho();
    useBancoStore.getState().actions.espacio('escribir');
    render(<ComposeScreen />);

    const vacio = screen
      .getAllByText(/Empieza eligiendo la tonalidad/)
      .map((nodo) => nodo.closest('.lg\\:my-auto'))
      .find((caja) => caja !== null);
    expect(vacio).toBeTruthy();
    expect(vacio).not.toHaveClass('my-auto');
  });

  // jsdom no trae la API: sin ella se abre igual y no revienta al cerrar.
  it('y sin la API de popover, abre igual', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Canciones' }));

    expect(screen.getByRole('region', { name: 'Canciones' })).toBeInTheDocument();
  });

  // Entre los espacios y el metrónomo había una raya; el metrónomo va ahora en
  // el transporte (adr/0202) y la fila de arriba se queda sin nada que separar.
  it('en la fila de arriba ya no hay raya', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    const { container } = render(<ComposeScreen />);

    const fila = container.querySelector('h1')!.parentElement!;
    expect(fila.querySelector('[data-separador]')).toBeNull();
  });

  /**
   * **El espacio elegido se trae a la vista al cambiar**, cuando la tira se
   * desplaza: con «Ensayar» puesto la pestaña marcada salía a medias contra el
   * borde. Sin desplazamiento no se toca nada, que movería la página.
   */
  it('el espacio elegido se trae a la vista si la tira se desplaza', async () => {
    enEstrecho();
    const traido = vi.fn();
    Element.prototype.scrollIntoView = traido;
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    expect(traido).not.toHaveBeenCalled();

    const ancho = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    await userEvent.click(screen.getByRole('button', { name: 'Ensayar' }));

    expect(traido.mock.contexts).toContain(screen.getByRole('button', { name: 'Ensayar' }));
    ancho.mockRestore();
  });

  /**
   * Sin cabecera, el área sigue teniendo su título para quien navega por
   * títulos: sin él, lo de dentro saltaba del `h1` a un `h3` (axe,
   * `heading-order`).
   */
  it('las areas sin cabecera siguen teniendo su titulo', () => {
    enEstrecho();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);

    expect(
      within(screen.getByRole('region', { name: 'Tocando' })).getByRole('heading', {
        level: 2,
        name: 'Tocando',
      }),
    ).toHaveClass('sr-only');
  });
});

/**
 * Con la canción en blanco manda un solo vacío, el del lienzo: el área del
 * acorde decía además «Elige el primer acorde», y eran tres a la vez.
 */
describe('Un solo vacio que mande', () => {
  it('sin cancion ni acorde probado, el acorde no dice nada; con ellos, si', () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.getState().actions.espacio('escribir');
    useArrangementStore.setState({ arrangement: { parts: [] }, past: [] });
    const { rerender } = render(<ComposeScreen />);

    expect(screen.queryByText('Elige el primer acorde')).not.toBeInTheDocument();

    act(() => {
      const acciones = useArrangementStore.getState().actions;
      acciones.addBlock(acciones.addPart('Estrofa'), 'I', 4, null);
    });
    rerender(<ComposeScreen />);

    expect(screen.getByText('Pulsa un acorde de tu canción')).toBeInTheDocument();
  });
});

/**
 * **Lo que un cambio de modo deja fuera se dice.** Traducir la canción a menor
 * quita los grados que allí no existen, y se quitaban en silencio: la canción
 * tenía un acorde menos sin que nadie supiera por qué.
 */
describe('Lo que se quita al cambiar de modo', () => {
  function seQuito(bloques = [writtenBlock('x', 'V/ii', 4)]) {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'minor' });
    useArrangementStore.setState({ quitadosAlCambiarDeModo: { hacia: 'minor', bloques } });
  }

  afterEach(() => {
    useArrangementStore.setState({ quitadosAlCambiarDeModo: null });
    useClaqueta.setState({ enLaToma: false });
  });

  it('se dice con el cifrado del modo de antes, y se cierra', async () => {
    seQuito();
    render(<ComposeScreen />);

    expect(
      screen.getByText('Al pasar a menor se ha quitado A (V/ii): en menor no tiene sitio.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Vale' }));

    expect(useArrangementStore.getState().quitadosAlCambiarDeModo).toBeNull();
    expect(screen.queryByText(/se ha quitado/)).not.toBeInTheDocument();
  });

  it('varios, en plural y en una lista', () => {
    seQuito([writtenBlock('x', 'V/ii', 4), writtenBlock('y', 'V/vi', 4)]);
    render(<ComposeScreen />);

    expect(
      screen.getByText(
        'Al pasar a menor se han quitado A (V/ii) y E (V/vi): en menor no tienen sitio.',
      ),
    ).toBeInTheDocument();
  });

  // Y al revés, de menor a mayor, se dice igual.
  it('hacia mayor tambien', () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'major' });
    useArrangementStore.setState({
      quitadosAlCambiarDeModo: { hacia: 'major', bloques: [writtenBlock('x', 'V/iv', 4)] },
    });
    render(<ComposeScreen />);

    // El V/iv de La menor es un La mayor: el dominante del Re menor.
    expect(screen.getByText(/Al pasar a mayor se ha quitado A \(V\/iv\)/)).toBeInTheDocument();
  });

  /**
   * **Durante una toma se calla**: la voz del lector sale por el mismo altavoz
   * que el clic, con el micro abierto. La región sigue montada y vacía, para que
   * lo que entre después se anuncie.
   */
  it('durante una toma no sale, y la region sigue montada', () => {
    seQuito();
    useClaqueta.setState({ enLaToma: true });
    const { container } = render(<ComposeScreen />);

    expect(screen.queryByText(/se ha quitado/)).not.toBeInTheDocument();
    expect(container.querySelector('p[aria-live="polite"]:empty')).not.toBeNull();
  });
});

/**
 * La tonalidad elegida, **también en el banco cuando su columna está plegada**,
 * que es como viene Escribir: no había ningún sitio donde leerla. La dice el
 * raíl, en el botón que abre su columna (adr/0150).
 */
describe('La tonalidad en «Más», en el banco', () => {
  beforeEach(() => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('A'), mode: 'minor' });
    useBancoStore.getState().actions.espacio('escribir');
  });

  it('se lee en el botón que abre su columna, que lleva su atajo', () => {
    render(<ComposeScreen />);

    const boton = within(screen.getByRole('region', { name: 'Qué se ve' })).getByRole('button', {
      name: 'Tonalidad: A menor',
    });
    expect(boton).toHaveTextContent('A menor');
    expect(boton).toHaveAttribute('title', 'Tonalidad · [');
  });

  it('sin tonalidad, el botón se llama como el área', () => {
    useSessionStore.getState().actions.reset();
    render(<ComposeScreen />);

    const rail = within(screen.getByRole('region', { name: 'Qué se ve' }));
    expect(rail.getByRole('button', { name: 'Tonalidad' })).toBeInTheDocument();
    // Y sin tonalidad no hay acorde ni camino que abrir.
    expect(rail.queryByRole('button', { name: 'Acorde' })).not.toBeInTheDocument();
  });

  // Lo que el raíl abre se cierra desde el raíl o desde su cabecera, y el
  // botón dice si está abierto.
  it('el acorde y «a dónde ir» se abren y se cierran desde el raíl o su cabecera', async () => {
    render(<ComposeScreen />);
    const rail = within(screen.getByRole('region', { name: 'Qué se ve' }));

    // Guardado como lo dejaba la versión de antes: el acorde, abierto.
    expect(rail.getByRole('button', { name: 'Acorde' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(rail.getByRole('button', { name: 'Acorde' }));
    expect(screen.queryByRole('region', { name: 'Acorde' })).not.toBeInTheDocument();
    await userEvent.click(rail.getByRole('button', { name: 'Acorde' }));
    expect(screen.getByRole('region', { name: 'Acorde' })).toBeInTheDocument();

    await userEvent.click(rail.getByRole('button', { name: 'A dónde ir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar A dónde ir' }));
    expect(screen.queryByRole('region', { name: 'A dónde ir' })).not.toBeInTheDocument();
    expect(rail.getByRole('button', { name: 'A dónde ir' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  // En el banco no hay pastilla de la tonalidad en la cabecera: era el mismo
  // dato en dos sitios.
  it('y no hay pastilla en la cabecera', () => {
    const { container } = render(<ComposeScreen />);

    const fila = container.querySelector('h1')!.parentElement!;
    expect(
      within(fila).queryByRole('button', { hidden: false, name: /A menor/ }),
    ).not.toBeInTheDocument();
  });
});

/**
 * **El arreglo solo no se nombra** (adr/0142): su franja decía «Arreglo»
 * debajo de la pestaña «Escribir», y es como se entra. En cuanto otra área se
 * abre, vuelve su cabecera, que es la que alinea las de al lado.
 */
describe('El arreglo, solo', () => {
  beforeEach(() => {
    localStorage.clear();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useBancoStore.setState({ espacio: DEFAULT_BANCO.espacio, repartos: DEFAULT_BANCO.repartos });
    useBancoStore.getState().actions.espacio('escribir');
  });

  it('sin otra área a la vista, su nombre es solo para quien navega por títulos', () => {
    render(<ComposeScreen />);

    const arreglo = screen.getByRole('region', { name: 'Arreglo' });
    expect(within(arreglo).getByRole('heading', { name: 'Arreglo' })).toHaveClass('sr-only');
  });

  it('con otra abierta, vuelve su cabecera', async () => {
    render(<ComposeScreen />);

    await userEvent.click(screen.getByRole('button', { name: 'Sesiones' }));

    const arreglo = screen.getByRole('region', { name: 'Arreglo' });
    expect(within(arreglo).getByRole('heading', { name: 'Arreglo' })).not.toHaveClass('sr-only');
  });
});

/**
 * Un solo campo para escribir un acorde por su nombre a la vista: escribiendo,
 * el del lienzo; «A dónde ir» lleva el suyo solo donde no hay lienzo.
 */
describe('Un solo buscador de acordes', () => {
  beforeEach(() => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
  });

  it('escribiendo, «a donde ir» no trae el suyo', () => {
    useBancoStore.getState().actions.espacio('escribir');
    act(() => useBancoStore.getState().actions.plegar('camino'));
    render(<ComposeScreen />);

    const camino = screen.getByRole('region', { name: 'A dónde ir' });
    expect(within(camino).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('tocando, donde no hay lienzo, sí', () => {
    act(() => useBancoStore.getState().actions.plegar('camino'));
    render(<ComposeScreen />);

    const camino = screen.getByRole('region', { name: 'A dónde ir' });
    expect(within(camino).getByLabelText('Buscar un acorde')).toBeInTheDocument();
  });
});

/**
 * **Ideas es el cuarto espacio** (adr/0153): una columna de lectura, sin raíl ni
 * áreas, y «Salidas» ya no está entre lo que se abre abajo.
 */
describe('El espacio de ideas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('va entre escribir y ensayar, con su atajo, y lleva su marca para el recorrido', () => {
    render(<ComposeScreen />);
    const grupo = screen.getByRole('group', { name: 'Espacio de trabajo' });

    const nombres = within(grupo)
      .getAllByRole('button')
      .map((boton) => boton.getAttribute('aria-label'));
    expect(nombres).toEqual(['Tocando', 'Escribir', 'Ideas', 'Ensayar']);
    const ideas = within(grupo).getByRole('button', { name: 'Ideas' });
    expect(ideas).toHaveAttribute('aria-keyshortcuts', '3');
    expect(ideas.closest('[data-tour="componer-ideas"]')).not.toBeNull();
  });

  it('se abre sin áreas, y salidas ya no está entre lo de «Más»', async () => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    render(<ComposeScreen />);
    expect(
      within(screen.getByRole('region', { name: 'Qué se ve' })).queryByRole('button', {
        name: 'Salidas',
      }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ideas' }));

    // Con lo escrito, lo que se graba y lo que se sube (adr/0154).
    expect(screen.getByText('Aquí van las ideas, Grabarla, Subir un audio')).toBeVisible();
    // «Más» sigue en su sitio —es por donde se vuelve a un área, y hacerlo saca
    // de Ideas—; lo que no hay es ninguna abierta, ni el lienzo.
    expect(screen.queryByRole('region', { name: 'Arreglo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escuchar la canción' })).not.toBeInTheDocument();
  });

  /**
   * En un teléfono «Más» abre áreas, y Ideas no las pinta: lo que se pide desde
   * ahí se ve en Escribir. Sin esto el toque cambiaba un estado invisible.
   */
  it('en un telefono, lo que se abre desde «Más» lleva a escribir', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    act(() => useBancoStore.getState().actions.espacio('ideas'));
    render(<ComposeScreen />);

    const lista = screen.getByRole('region', { hidden: true, name: 'Qué se ve' });
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Acorde' }));
    expect(useBancoStore.getState().espacio).toBe('escribir');
    expect(useBancoStore.getState().areaEnElMovil).toBe('acorde');

    act(() => useBancoStore.getState().actions.espacio('ideas'));
    fireEvent.click(within(lista).getByRole('button', { hidden: true, name: 'Canciones' }));
    expect(useBancoStore.getState().espacio).toBe('escribir');
    expect(selectReparto(useBancoStore.getState()).abajo).toBe('canciones');
  });
});

/**
 * **La canción cambiada en otra pestaña se dice.** Llega con su deshacer, y el
 * aviso ofrece volver a la de esta pestaña.
 */
describe('Lo que llega de otra pestaña', () => {
  const aviso = /se ha cambiado en otra pestaña/;

  beforeEach(() => {
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useArrangementStore.setState({
      arrangement: { parts: [] },
      past: [],
      llegoDeOtraPestana: false,
    });
  });

  // Y se deja como estaba al salir, como hace «Lo que se quita al cambiar de
  // modo»: «durante una toma se calla» termina con el aviso puesto, y con el
  // orden barajado el test que venía detrás encontraba dos «Vale» en pantalla.
  afterEach(() => {
    useArrangementStore.setState({ llegoDeOtraPestana: false });
    useClaqueta.setState({ enLaToma: false });
  });

  it('se dice, y «Vale» lo cierra', async () => {
    render(<ComposeScreen />);
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();

    act(() =>
      useArrangementStore.getState().actions.traerDeOtraPestana({
        parts: [
          { id: 'p', name: 'Otra', blocks: [writtenBlock('b', 'IV', 4)], notes: [], bars: 1 },
        ],
      }),
    );
    expect(screen.getByText(aviso)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Vale' }));
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(1);
  });

  it('«Volver a la de aquí» deshace lo que llegó', async () => {
    render(<ComposeScreen />);
    act(() =>
      useArrangementStore.getState().actions.traerDeOtraPestana({
        parts: [
          { id: 'p', name: 'Otra', blocks: [writtenBlock('b', 'IV', 4)], notes: [], bars: 1 },
        ],
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Volver a la de aquí' }));

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();
  });

  it('durante una toma se calla', () => {
    useClaqueta.getState().acciones.marcarToma(true);
    useArrangementStore.setState({ llegoDeOtraPestana: true });
    render(<ComposeScreen />);

    expect(screen.queryByText(aviso)).not.toBeInTheDocument();
    useClaqueta.getState().acciones.marcarToma(false);
  });
});

/**
 * **Que el navegador no deje guardar se dice** (adr/0198), con la copia, que es
 * lo único que salva la canción.
 */
describe('Si el navegador no deja guardar', () => {
  const aviso = /no deja guardar la canción/;

  beforeEach(() => {
    descargarLaCopia.mockClear();
    useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
    useArrangementStore.setState({ noSeGuarda: false });
  });

  afterEach(() => {
    useArrangementStore.setState({ noSeGuarda: false });
    useClaqueta.setState({ enLaToma: false });
  });

  it('se dice, baja la copia y «Vale» lo cierra', async () => {
    render(<ComposeScreen />);
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();

    act(() => useArrangementStore.setState({ noSeGuarda: true }));
    expect(screen.getByText(aviso)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Descargar una copia' }));
    expect(descargarLaCopia).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Vale' }));
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();
  });

  it('sin tonalidad no ofrece la copia, que no se podría bajar', () => {
    useArrangementStore.setState({ noSeGuarda: true });
    render(<ComposeScreen />);
    // Después de pintar: al montarse, la pantalla repone la tonalidad guardada.
    act(() => useSessionStore.setState({ pinnedKey: null, keyCandidates: [] }));

    expect(screen.getByText(aviso)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Descargar una copia' })).not.toBeInTheDocument();
  });

  it('durante una toma se calla', () => {
    useClaqueta.getState().acciones.marcarToma(true);
    useArrangementStore.setState({ noSeGuarda: true });
    render(<ComposeScreen />);

    expect(screen.queryByText(aviso)).not.toBeInTheDocument();
  });
});

describe('El reto de ahora', () => {
  it('sale encima de la canción mientras quedan retos', () => {
    localStorage.removeItem(CLAVE_RETOS);
    render(<ComposeScreen />);
    expect(
      within(screen.getByRole('region', { name: 'El reto de ahora' })).getByRole('button', {
        name: 'Reto 1 de 8: Afina la guitarra',
      }),
    ).toBeInTheDocument();
  });
});
