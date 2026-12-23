// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  HARMONIC_ROLES,
  NOTE_LENGTHS,
  EMPTY_ARRANGEMENT,
  MAX_BARS,
  MAX_PART_BLOCKS,
  midiOf,
  pitchClassFromName,
  writtenBlock,
  type CapturedChord,
  type Part,
  type PitchClass,
} from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useBancoStore } from '@state/banco';
import { empezarAOirLoApuntado } from '@state/oir-lo-apuntado';
import { useSessionStore } from '@state/session-store';
import { CLAVE_VISTA_DE_LA_HOJA } from '@state/vista-de-la-hoja';

import { ArrangeCanvas } from './ArrangeCanvas';

const C = pitchClassFromName('C');

/**
 * **Aquí se busca también en lo oculto.** La vista, la banda, el capo y las
 * descargas viven en el menú «Hoja» del transporte, que es un `popover`
 * (adr/0202), y la hoja de estilos de jsdom da por oculto un `popover` cerrado:
 * `getByRole` no ve nada de dentro. Los tests de la pantalla lo piden uno a uno
 * con `hidden: true`; aquí serían cientos de consultas, y lo que este fichero
 * prueba es lo que hace cada mando, no desde dónde se abre. Lo que **sí** tiene
 * que estar a la vista o recogido se comprueba aparte, con `toBeVisible`.
 */
configure({ defaultHidden: true });

beforeEach(() => {
  // jsdom no trae `scrollIntoView`, y poner un acorde lo pide un fotograma
  // después para traer la canción a la vista: sin esto, cada test que pone uno
  // deja un error suelto que tumba el fichero entero con los tests en verde.
  Element.prototype.scrollIntoView = () => {};
  // Y tampoco `elementFromPoint`, que es con lo que se mira antes si algo la tapa.
  document.elementFromPoint = () => null;
  useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
  useSessionStore.getState().actions.reset();
  // La vista de la hoja se recuerda en el aparato (adr/0193): sin esto, el test que
  // pasa a «Tab» deja a los siguientes sin pentagrama. **Y se parte de la
  // partitura con su tab**, aunque ya no sea la de partida (adr/0202): casi todo
  // este fichero escribe y lee sobre el pentagrama. La de partida se prueba
  // aparte, borrando esto.
  localStorage.clear();
  localStorage.setItem(CLAVE_VISTA_DE_LA_HOJA, 'partitura-tab');
});

/**
 * Las propuestas de acorde, por su lista y no por su sitio en el panel.
 *
 * Se pedían con `getAllByRole('button')` sobre el panel entero y el índice, así
 * que en cuanto el panel gana algo arriba —la barra de lo elegido, por ejemplo—
 * el `[0]` pasa a ser otro botón y media docena de pruebas se rompen sin que
 * nada esté mal.
 */
function propuestas() {
  return within(screen.getByRole('list', { name: 'Acordes que pueden seguir' })).getAllByRole(
    'button',
  );
}

/**
 * Las frases que se han pintado por debajo del cuerpo: el texto de cada
 * elemento a `text-xs` o `text-sm` que tiene seis palabras o un punto que cierra.
 */
function frasesPequenas(raiz: HTMLElement): string[] {
  return [...raiz.querySelectorAll<HTMLElement>('.text-xs, .text-sm')]
    .map((elemento) => elemento.textContent!.trim())
    .filter((texto) => texto.split(/\s+/).length >= 6 || /\p{L}{2,}\.(?:\s|$)/u.test(texto));
}

function conTonalidad() {
  useSessionStore.getState().actions.pinKey({ tonic: C, mode: 'major' });
}

/**
 * Pasa a la tira de bloques.
 *
 * La partitura es lo que se ve por defecto, y hay gestos que solo existen ahí
 * —arrastrar un bloque, estirarlo por el borde, el teclado sobre él—. Estas
 * pruebas van de eso, así que cambian de vista primero.
 */
async function enBloques() {
  await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));
}

/** Los bloques de una parte, en la tira. */
function tiraDe(parte: string) {
  return within(screen.getByRole('list', { name: `Acordes de ${parte}` })).getAllByRole('button');
}

/**
 * Los cifrados de una parte, en orden y **se vean como se vean**.
 *
 * Los mismos acordes se dibujan como una tira de bloques o como cifrados encima
 * de un pentagrama, y una prueba sobre poner acordes no debería tener que saber
 * cuál de las dos está puesta. Lo que las dos comparten es la etiqueta de cada
 * acorde, así que se busca por ahí.
 */
function acordesDe(parte: string): string[] {
  const seccion = screen.getByRole('region', { name: parte });
  return within(seccion)
    .queryAllByLabelText(/, grado /)
    .map((nodo) => nodo.getAttribute('aria-label')?.split(',')[0] ?? '');
}

describe('sin tonalidad', () => {
  it('no enseña el lienzo, dice qué falta', () => {
    render(<ArrangeCanvas />);
    expect(screen.getByText(/Empieza eligiendo la tonalidad/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Escuchar la canción/ })).not.toBeInTheDocument();
  });
});

describe('montar', () => {
  /**
   * Cada propuesta se dice entera, y de una pieza.
   *
   * Los tres trozos —cifrado, grado y porqué— van pegados en el marcado, así
   * que un lector de pantalla leía «CICasa.» de corrido. Es el mismo rótulo que
   * ya lleva la lista de «a dónde ir».
   */
  it('cada propuesta se anuncia con su cifrado, su grado y su porque', () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(propuestas()[0]!).toHaveAccessibleName('C, I. Casa.');
  });

  it('el primer acorde crea la primera parte', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByText(/La canción está en blanco/)).toBeInTheDocument();
    await userEvent.click(propuestas()[0]!);

    expect(acordesDe('Estrofa')).toEqual(['C']);
  });

  /**
   * **El vacío señala la lista y la lista señala su primera entrada.** Decía
   * «pulsa un acorde de la lista» con la lista a la derecha o debajo según el
   * ancho, y las seis cajas eran iguales: ninguna decía «empieza por aquí».
   */
  it('con la cancion en blanco, el vacio nombra «Para empezar» y el primero lleva el acento', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByText(/Pulsa un acorde de «Para empezar»/)).toBeInTheDocument();
    expect(propuestas()[0]).toHaveClass('bg-brass/20');
    expect(propuestas()[1]).not.toHaveClass('bg-brass/20');

    await userEvent.click(propuestas()[0]!);

    // Con algo escrito ya no hay primero que señalar.
    expect(propuestas()[0]).not.toHaveClass('bg-brass/20');
  });

  /**
   * El porqué de cada sugerencia iba a 12 px en un `span` dentro del botón, y la
   * regla del cuerpo (`coherencia.test.ts`) lee ficheros: lo que sale de una
   * variable no lo ve. Esto mide lo pintado.
   */
  it('el porqué de cada sugerencia se lee al cuerpo, no a 12 px', () => {
    conTonalidad();
    const { container } = render(<ArrangeCanvas />);

    expect(propuestas()[0]).toHaveTextContent('Casa.');
    expect(frasesPequenas(container)).toEqual([]);
  });

  /**
   * **Filas y no tarjetas** (adr/0142): «Para empezar» es una lista, y una lista
   * no es un montón de cajas con borde. Tampoco lleva la frase de «pulsa o
   * arrastra»: una fila que se pulsa no necesita instrucciones.
   */
  it('las propuestas son filas sin borde, y sin instrucciones encima', () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    for (const propuesta of propuestas()) {
      expect(propuesta).not.toHaveClass('border');
      expect(propuesta).toHaveClass('min-h-tap');
    }
    expect(screen.queryByText(/arrástralo/)).not.toBeInTheDocument();
  });

  /**
   * **Con la canción en blanco, la barra no enseña lo que no se puede hacer**
   * (adr/0142). «Escuchar», «MIDI» y «sin nada todavía» eran tres cosas sin nada
   * que hacer delante del primer acorde. Esconder no es apagar: lo que no se ve
   * no promete nada. Con el primer acorde salen, y «Escuchar» en latón.
   */
  it('en blanco no hay «Escuchar» ni «MIDI», y salen con el primer acorde', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    expect(screen.queryByRole('button', { name: 'Escuchar la canción' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'MIDI' })).not.toBeInTheDocument();
    expect(screen.queryByText('sin nada todavía')).not.toBeInTheDocument();

    await userEvent.click(propuestas()[0]!);
    expect(screen.getByRole('button', { name: 'Escuchar la canción' })).toHaveClass('bg-brass');
    expect(screen.getByRole('button', { name: 'MIDI' })).toBeEnabled();
  });

  /**
   * **Las letras de los bloques llevan su leyenda al lado.** T, S y D solo se
   * traducían dentro de «A dónde ir», que en Escribir viene plegada.
   */
  it('en bloques, la leyenda de los papeles va encima de las partes', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    expect(screen.queryByText('reposo')).not.toBeInTheDocument();

    await userEvent.click(propuestas()[0]!);

    expect(screen.getByText('reposo')).toBeInTheDocument();
    expect(screen.getByText(HARMONIC_ROLES.subdominant.word)).toBeInTheDocument();
    expect(screen.queryByText('salida')).not.toBeInTheDocument();
    expect(screen.getByText('tensión')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Partitura' }));
    expect(screen.queryByText('reposo')).not.toBeInTheDocument();
  });

  /**
   * El hueco del final dice que la canción sigue.
   *
   * Con una sola parte quedaban quinientos píxeles de negro debajo del
   * pentagrama, y ese vacío no decía ni que una canción se hace de partes ni que
   * se pueden añadir. El botón existía, pero arriba en la barra y entre otros
   * seis. Con la canción en blanco no sale: entonces lo que falta es el primer
   * acorde, no la segunda parte, y ya lo dice el estado vacío.
   */
  it('con la canción empezada, se puede añadir otra parte desde el final', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.queryByRole('button', { name: /añadir otra parte/i })).not.toBeInTheDocument();

    await userEvent.click(propuestas()[0]!);
    await userEvent.click(screen.getByRole('button', { name: /añadir otra parte/i }));

    // La parte nueva sale con su nombre, y pasa a ser la de destino.
    expect(screen.getByRole('button', { name: 'Parte 2' })).toBeInTheDocument();
  });

  // Es lo que hace que se pueda encadenar sin elegir parte antes de cada acorde.
  it('los acordes siguientes van a la misma parte', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(propuestas()[0]!);
    }
    expect(acordesDe('Estrofa')).toHaveLength(3);
  });

  // Se crea una parte para meter cosas en ella. Sin esto, los acordes seguían
  // cayendo en la anterior y la nueva se quedaba vacía.
  it('una parte nueva se lleva los acordes que se pulsen después', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.click(propuestas()[0]!);
    await userEvent.click(screen.getByRole('button', { name: '+ Parte' }));
    await userEvent.click(propuestas()[0]!);

    expect(acordesDe('Estrofa')).toHaveLength(1);
    expect(acordesDe('Parte 2')).toHaveLength(1);
  });

  it('lo que se propone sale del último acorde puesto', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByRole('heading', { name: /Para empezar/ })).toBeInTheDocument();
    await userEvent.click(propuestas()[0]!);
    expect(screen.getByRole('heading', { name: /Después de Estrofa/ })).toBeInTheDocument();
  });
});

/**
 * **El empujón a Ideas**: con cuatro compases ya hay una frase que seguir, y es
 * ahí donde uno se atasca. Antes, no; y no es latón (adr/0153).
 */
describe('¿atascado?', () => {
  it('sale con cuatro compases, no antes, y lleva a Ideas', async () => {
    conTonalidad();
    useBancoStore.setState({ espacio: 'escribir' });
    render(<ArrangeCanvas />);

    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(propuestas()[0]!);
    }
    expect(screen.queryByRole('button', { name: 'Pide ideas' })).not.toBeInTheDocument();

    await userEvent.click(propuestas()[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Pide ideas' }));
    expect(useBancoStore.getState().espacio).toBe('ideas');
  });
});

describe('el teclado, que es lo que un arrastre no da', () => {
  async function conDosAcordes() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[1]!);
    await enBloques();
  }

  it('las flechas mueven el bloque de sitio', async () => {
    await conDosAcordes();
    const antes = acordesDe('Estrofa');

    const primero = tiraDe('Estrofa')[0]!;
    primero.focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(acordesDe('Estrofa')).toEqual([antes[1], antes[0]]);
  });

  it('con Shift, las flechas estiran', async () => {
    await conDosAcordes();
    const primero = tiraDe('Estrofa')[0]!;
    primero.focus();
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');

    expect(tiraDe('Estrofa')[0]!.getAttribute('aria-label')).toMatch(/5 pulsos/);
  });

  it('Supr quita el bloque', async () => {
    await conDosAcordes();
    const primero = tiraDe('Estrofa')[0]!;
    primero.focus();
    await userEvent.keyboard('{Delete}');

    expect(acordesDe('Estrofa')).toHaveLength(1);
  });

  // Y el foco no se pierde: va al bloque de al lado, o al nombre de la parte
  // si ya no queda ninguno.
  it('tras Supr el foco va al vecino, y sin vecinos a la parte', async () => {
    await conDosAcordes();
    const segundo = tiraDe('Estrofa')[1]!;
    segundo.focus();
    await userEvent.keyboard('{Delete}');

    expect(tiraDe('Estrofa')[0]!).toHaveFocus();

    await userEvent.keyboard('{Backspace}');
    expect(screen.getByRole('button', { name: 'Estrofa' })).toHaveFocus();
  });

  // Mover saca el nodo de su sitio, y sacarlo soltaba el foco.
  it('al moverlo con las flechas no suelta el foco', async () => {
    await conDosAcordes();
    const primero = tiraDe('Estrofa')[0]!;
    const suId = primero.getAttribute('data-bloque');
    primero.focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(document.activeElement?.getAttribute('data-bloque')).toBe(suId);
  });
});

describe('deshacer', () => {
  /**
   * Sin canción no está, y aparece con lo primero que se hace.
   *
   * Estaba siempre, apagado, al lado de las siete figuras: ocho mandos que no
   * servían para nada compitiendo con el estado vacío, que es lo único que tiene
   * algo que decir a quien acaba de llegar.
   */
  it('sin cancion no esta, y aparece al hacer algo', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Duración de la nota' })).not.toBeInTheDocument();
    await userEvent.click(propuestas()[0]!);
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
  });

  // Con una parte vacía está, apagado: ya hay canción y habrá algo que deshacer.
  it('con una parte sin nada, esta pero apagado', () => {
    conTonalidad();
    useArrangementStore.getState().actions.addPart('Estrofa');
    useArrangementStore.setState({ past: [] });
    render(<ArrangeCanvas />);

    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeDisabled();
  });

  // Y quitar la última parte deja la canción vacía, que es justo cuando más falta
  // hace volver atrás: ahí sigue.
  it('borrada la ultima parte, sigue para poder volver', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Quitar Estrofa' }));

    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
  });

  it('quita el último acorde puesto', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[0]!);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(acordesDe('Estrofa')).toHaveLength(1);
  });
});

describe('lo grabado', () => {
  it('no se ofrece si no se ha grabado nada', () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    expect(screen.queryByRole('button', { name: 'Traer rítmica' })).not.toBeInTheDocument();
  });

  /**
   * El puente que faltaba: el motor ya medía cuánto duraba cada acorde y eso solo
   * servía para pedirle salidas a la IA. Aquí cae como una parte más, y **con sus
   * duraciones**, que es lo que `capturedDegrees` tiraba para poder guardar.
   */
  it('entra como una parte, con los compases que ocupaba de verdad', async () => {
    conTonalidad();
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    acciones.startCapture(0);
    // Do dos compases y Sol uno, a 120 bpm: 500 ms el pulso.
    acciones.replaceCapture([
      { root: C, notes: [0, 4, 7], at: 0 },
      { root: 7, notes: [7, 11, 2], at: 4000 },
    ]);
    acciones.stopCapture(6000);

    render(<ArrangeCanvas />);
    // «Solo grabar» no escribe nada: ofrecerlo era una frase rota que no hacía nada.
    expect(screen.getByRole('button', { name: 'Traer punteo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Traer solo/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    await enBloques();

    const bloques = tiraDe('Lo que has tocado');
    expect(bloques[0]).toHaveAttribute('aria-label', expect.stringContaining('8 pulsos'));
    expect(bloques[1]).toHaveAttribute('aria-label', expect.stringContaining('4 pulsos'));
  });
});

describe('La fila de una parte', () => {
  /**
   * **Una parte de solo punteo se puede oír sola.** El botón miraba si había
   * acordes, así que lo traído como punteo salía con «Escuchar» apagado aunque
   * tuviera ocho compases de notas.
   */
  it('con solo punteo, escucharla sola se puede', () => {
    conTonalidad();
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Punteo',
            blocks: [],
            notes: [{ id: 'n', start: 0, length: 2, offset: 0 }],
            bars: 1,
          },
        ],
      },
      past: [],
    });
    render(<ArrangeCanvas />);

    expect(screen.getByRole('button', { name: 'Escuchar Punteo' })).toBeEnabled();
  });

  it('vacia, no', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: '+ Parte' }));

    expect(screen.getByRole('button', { name: 'Escuchar Parte 1' })).toBeDisabled();
  });

  /**
   * **Nada de la fila se encoge: si no cabe, se parte.** Con el nombre largo de
   * lo traído —«Lo que has tocado»— y el lienzo a 1280, el selector del papel
   * cedía su ancho y se leía «Una ide», y el nombre se partía en dos renglones
   * dentro de su pastilla.
   */
  it('no encoge a nadie para caber, se envuelve', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);

    const papel = screen.getByRole('combobox', { name: 'Sección de Estrofa' });
    const fila = papel.closest('.hay-mas-al-lado')!;
    expect(fila).toHaveClass('sm:flex-wrap', 'sm:[&>*]:shrink-0', 'max-sm:[&>*]:shrink-0');
  });
});

describe('escribir un acorde', () => {
  it('lo que se teclea se convierte en el grado que le toca', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'G');
    await userEvent.click(screen.getByRole('button', { name: 'G' }));

    expect(acordesDe('Estrofa')).toEqual(['G']);
  });

  /**
   * **Intro pone el primero que cabe.** Escribir «Am» y pulsar Intro no hacía
   * nada, y es lo primero que prueba quien teclea un acorde: había que soltar el
   * teclado e ir a por el botón de debajo.
   */
  it('Intro pone el primero que cabe y deja el campo listo para otro', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    const campo = screen.getByLabelText('Escribe un acorde');

    await userEvent.type(campo, 'Am{Enter}');

    expect(acordesDe('Estrofa')).toEqual(['Am']);
    expect(campo).toHaveValue('');
    // Y se encadena sin salir del campo.
    await userEvent.type(campo, 'F{Enter}');
    expect(acordesDe('Estrofa')).toEqual(['Am', 'F']);
  });

  // Lo apagado no entra por Intro: el aviso de debajo ya dice por qué.
  it('con nada que quepa, Intro no pone nada', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    const campo = screen.getByLabelText('Escribe un acorde');

    await userEvent.type(campo, 'F#{Enter}');
    await userEvent.clear(campo);
    await userEvent.type(campo, '{Enter}');

    expect(screen.getByText(/La canción está en blanco/)).toBeInTheDocument();
  });

  /**
   * Una cuatríada entra como cuatríada, y la tríada sigue estando al lado.
   *
   * Antes no: el bloque solo sabía guardar el grado, un grado es una tríada, y
   * las cuatro especies de la misma fundamental se agrupaban en un botón que
   * ponía «Am». Escribir `Am7` metía un `Am` y la séptima se caía sin decirlo.
   * Ahora el bloque guarda además la especie, así que las dos son cosas
   * distintas que se pueden poner.
   */
  it('una cuatríada entra como cuatríada', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'Am7');
    await userEvent.click(screen.getByRole('button', { name: 'Am7' }));

    expect(acordesDe('Estrofa')).toEqual(['Am7']);
  });

  /**
   * Y un acorde de quinta también entra, que es lo que no podía.
   *
   * El buscador lo ofrecía **apagado** mientras la lista de al lado ya lo
   * escribía: un `C5` tiene grado —el de su fundamental— y no tiene tríada
   * ([adr/0035](../../../docs/adr/0035-un-bloque-sabe-que-no-lleva-tercera.md)).
   */
  it('un acorde de quinta entra, y no sale apagado', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'C5');
    const boton = screen.getByRole('button', { name: 'C5' });

    expect(boton).toBeEnabled();
    await userEvent.click(boton);

    expect(acordesDe('Estrofa')).toEqual(['C5']);
  });

  /** Y la tríada sigue siendo otra cosa que se puede poner, con el mismo grado. */
  it('la tríada del mismo grado entra aparte', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'Am');
    await userEvent.click(screen.getByRole('button', { name: 'Am' }));

    expect(acordesDe('Estrofa')).toEqual(['Am']);
  });

  /**
   * **Lo que no se localiza por su calidad entra por su fundamental.**
   *
   * Una suspendida no tiene tercera con la que buscar el grado; una disminuida,
   * una aumentada y un menor sobre el I la tienen, pero el catálogo de grados no
   * guarda esa calidad ahí. Los cuatro salían apagados en el buscador. Ahora la
   * tonalidad pone el grado por la fundamental y la especie dice lo que es, que
   * es el trato que ya tenía la quinta
   * ([adr/0042](../../../docs/adr/0042-la-especie-dice-lo-que-el-grado-no-sabe.md)).
   */
  it.each([
    ['Csus4', 'Csus4'],
    ['Cdim', 'Cdim'],
    ['Caug', 'Caug'],
    ['Cm', 'Cm'],
  ])('%s entra, y no sale apagado', async (escrito, puesto) => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), escrito);
    const boton = screen.getByRole('button', { name: puesto });

    expect(boton).toBeEnabled();
    await userEvent.click(boton);

    expect(acordesDe('Estrofa')).toEqual([puesto]);
  });

  /**
   * Y una suspendida lo es **tenga las notas que tenga encima**: un `A7sus4` son
   * cuatro y no encaja exacto con ninguna forma de tres. La séptima se pierde al
   * guardarlo, y se ve antes de pulsar porque el botón enseña el cifrado que va
   * a quedar, no el que se tecleó.
   */
  it('una suspendida con septima entra como suspendida', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'A7sus4');
    await userEvent.click(screen.getByRole('button', { name: 'Asus4' }));

    expect(acordesDe('Estrofa')).toEqual(['Asus4']);
  });

  /**
   * Lo que sigue sin caber son las novenas con su séptima —un `Cm9` son cinco
   * notas—: no son ni tríada, ni séptima, ni ninguna de las formas que un bloque
   * guarda. Se dicen. La sexta sí cabe desde adr/0238, y en Do mayor un `Cm6`
   * entra por su fundamental, como el `Cm`.
   */
  it('lo que no es ni triada ni septima ni sexta se dice, con el resto puesto', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'Cm');

    expect(screen.getByRole('button', { name: 'Cm' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cm6' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cm9' })).toBeDisabled();
    expect(screen.getByText(/Sin grado en C mayor/)).toBeInTheDocument();
  });

  /**
   * La sexta y la novena añadida se eligen donde se elige la séptima: se teclea
   * el cifrado y el bloque lo guarda con su especie, no como la tríada (adr/0238).
   */
  it.each(['C6', 'Cadd9', 'Dm6'])('un %s se escribe y queda con su cifrado', async (escrito) => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), escrito);
    await userEvent.click(screen.getByRole('button', { name: escrito }));

    expect(acordesDe('Estrofa')).toEqual([escrito]);
  });

  /**
   * Un acorde que no es ninguno de los grados del modo no se puede guardar, y se
   * dice en vez de dejarlo escrito en un campo que no hace nada.
   *
   * Se prueba con Fa sostenido y no con Do sostenido, que era lo primero que se
   * escribió: **el Do sostenido sí cabe en Do mayor**, porque el catálogo de
   * grados tiene el napolitano y `bII` es justo ese. Con la fundamental en Fa
   * sostenido no hay ningún grado, ni mayor ni menor.
   */
  it('lo que no cabe en la tonalidad no se puede poner', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'F#');

    expect(screen.getByRole('button', { name: 'F#' })).toBeDisabled();
    // El aviso lo parte React en varios nodos, así que se busca por el trozo
    // que va entero en uno.
    expect(screen.getByText(/Ninguno de esos es un grado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'F#' })).toHaveAttribute(
      'title',
      expect.stringContaining('no es un grado de C mayor'),
    );
  });
});

describe('el punteo', () => {
  async function conAcordes() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
  }

  // La partitura con su tab es lo que se ve al entrar: es donde se escribe, y esconderla
  // detrás de un conmutador la convertía en un extra.
  it('la tab sola es lo primero que se ve, y la partitura con su tab se elige', async () => {
    localStorage.clear();
    await conAcordes();
    expect(
      screen.queryByRole('group', { name: /Partitura y tablatura de Estrofa/ }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Partitura + tab' }));
    expect(
      screen.getByRole('group', { name: /Partitura y tablatura de Estrofa/ }),
    ).toBeInTheDocument();
  });

  // En partitura los acordes se leen encima del pentagrama. Una tira de cajas
  // repitiendo lo mismo justo encima sería decirlo dos veces.
  it('en partitura no hay además una tira de bloques', async () => {
    await conAcordes();
    expect(screen.queryByRole('list', { name: 'Acordes de Estrofa' })).not.toBeInTheDocument();
  });

  it('en bloques se ve la rejilla y los acordes siguen en su tira', async () => {
    await conAcordes();
    await enBloques();

    expect(screen.getByRole('list', { name: 'Acordes de Estrofa' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Escribir / }).length).toBeGreaterThan(0);
  });

  /**
   * La casilla de «solo la escala» es la que separa la interfaz de quien sabe de
   * la de quien no: encendida, no hay una sola casilla que suene mal.
   */
  it('solo la escala ofrece menos filas que las doce', async () => {
    await conAcordes();
    await enBloques();

    const conEscala = screen.getAllByRole('button', { name: /^Escribir / }).length;
    await userEvent.click(screen.getByRole('button', { name: 'Solo la escala' }));
    const cromatico = screen.getAllByRole('button', { name: /^Escribir / }).length;

    expect(cromatico).toBeGreaterThan(conEscala);
  });

  it('pulsar una casilla escribe la nota', async () => {
    await conAcordes();
    await enBloques();
    await userEvent.click(screen.getAllByRole('button', { name: /^Escribir / })[0]!);

    expect(screen.getAllByRole('button', { name: /en el pulso/ }).length).toBe(1);
  });

  /**
   * La vista «Tab» (adr/0193): la hoja en tablatura, sin pentagrama ni tira de
   * bloques. No se escribe a mano, así que las figuras para escribir se van, y
   * la vista se recuerda al volver.
   */
  it('en «Tab» la hoja es la tablatura, sin figuras, y se recuerda', async () => {
    await conAcordes();
    await userEvent.click(screen.getByRole('button', { name: 'Tab' }));

    expect(
      screen.getByRole('group', { name: /^Tablatura de Estrofa: 1 acorde/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Partitura/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Acordes de Estrofa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Duración de la nota' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tab' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('caos-ordenado:vista-de-la-hoja')).toBe('tab');
  });
});

describe('las dos vistas del punteo enseñan lo mismo', () => {
  /**
   * Con «solo la escala» puesta, una nota alterada no tiene fila donde
   * dibujarse. Se queda donde está —quitarla sería borrar trabajo por haber
   * cambiado de vista— y se avisa: escribir una nota y no verla parece que se ha
   * perdido.
   */
  it('avisa de las notas que no caben en la rejilla', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);

    // Una nota de la escala y otra alterada, escritas por debajo de la interfaz.
    const parte = useArrangementStore.getState().arrangement.parts[0]!;
    const acciones = useArrangementStore.getState().actions;
    acciones.addNote(parte.id, 0, 0, 1);
    acciones.addNote(parte.id, 1, 1, 1);

    await enBloques();
    expect(screen.getByText(/no es de la escala/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Solo la escala' }));
    expect(screen.queryByText(/no es de la escala/)).not.toBeInTheDocument();
  });
});

/**
 * **El selector de duración: una figura por duración, y ninguna repetida.**
 *
 * Recorre `NOTE_LENGTHS`, así que cuando la rejilla bajó a la semicorchea
 * ([adr/0049](../../../docs/adr/0049-la-rejilla-llega-a-la-semicorchea.md)) le
 * apareció un séptimo botón. Y salía mal: el nombre era «0.25 pulsos» y el dibujo
 * llevaba un corchete, igual que la corchea, porque la figura se dibujaba en dos
 * sitios y solo se arregló uno.
 */
describe('las duraciones que se pueden elegir', () => {
  it('hay una por duracion, con nombre de figura y sin repetir', () => {
    conTonalidad();
    useArrangementStore.getState().actions.addPart('Estrofa');
    render(<ArrangeCanvas />);

    const botones = within(screen.getByRole('group', { name: 'Duración de la nota' })).getAllByRole(
      'button',
    );
    const nombres = botones.map((boton) => boton.getAttribute('aria-label'));

    // Las de la rejilla y la corchea de tresillo (adr/0291).
    expect(botones).toHaveLength(NOTE_LENGTHS.length + 1);
    expect(nombres).toContain('corchea de tresillo');
    expect(new Set(nombres).size, `hay nombres repetidos: ${nombres.join(', ')}`).toBe(
      nombres.length,
    );
    // Ninguno se llama por su número: eso es lo que salía sin nombre de figura.
    expect(nombres.some((nombre) => nombre?.includes('pulsos'))).toBe(false);
    expect(nombres).toContain('semicorchea');
  });
});

describe('lo que se oyó, y lo que no', () => {
  /** Deja en el estado una grabación con un acorde dudoso y otro de fuera. */
  function grabacion(chords: readonly CapturedChord[]) {
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    acciones.startCapture(0);
    acciones.replaceCapture(chords);
    acciones.stopCapture(8000);
  }

  const triada = (root: number, tercera: number) =>
    [root, (root + tercera) % 12, (root + 7) % 12] as never;

  /**
   * Lo dudoso llega marcado hasta el bloque, que es lo que permite preguntarlo.
   * Antes el margen se calculaba, se emitía y se tiraba en el estado de sesión.
   */
  it('un acorde oído con poco margen sale marcado', async () => {
    conTonalidad();
    grabacion([
      { root: 0, notes: triada(0, 4), at: 0, margin: 0.01, alternatives: [] },
      { root: 7, notes: triada(7, 4), at: 4000, margin: 0.5, alternatives: [] },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    await enBloques();

    const bloques = tiraDe('Lo que has tocado');
    expect(bloques[0]).toHaveAttribute('aria-label', expect.stringContaining('dudoso'));
    expect(bloques[1]).not.toHaveAttribute('aria-label', expect.stringContaining('dudoso'));
  });

  /**
   * Un acorde que no cabe en la tonalidad es casi siempre que la tonalidad
   * detectada está mal. Antes era un contador que nadie veía y el compás
   * desaparecía sin más.
   */
  it('lo que no cabe en la tonalidad se cuenta, con su cifrado', async () => {
    conTonalidad();
    grabacion([
      { root: 0, notes: triada(0, 4), at: 0, margin: 0.5, alternatives: [] },
      // Fa sostenido menor: no es ningún grado de Do mayor.
      { root: 6, notes: triada(6, 3), at: 4000, margin: 0.5, alternatives: [] },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));

    expect(screen.getByText(/no cabe en C mayor: F#m/)).toBeInTheDocument();
    expect(screen.getByText(/cambiar la tonalidad/)).toBeInTheDocument();
  });

  // Corregir es elegir entre lo que el motor de verdad consideró, no entre los
  // doce acordes de la tonalidad.
  it('un bloque dudoso ofrece lo que también pudo ser', async () => {
    conTonalidad();
    grabacion([
      {
        root: 0,
        notes: triada(0, 4),
        at: 0,
        margin: 0.01,
        alternatives: [{ root: 9, notes: triada(9, 3) }],
      },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Lo que has tocado' })).getAllByLabelText(
        /, grado /,
      )[0]!,
    );

    expect(screen.getByRole('heading', { name: /No lo oí claro/ })).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Corregir el acorde' })).getByRole('button', {
        name: /^Am/,
      }),
    );

    expect(acordesDe('Lo que has tocado')).toEqual(['Am']);
    expect(screen.queryByRole('heading', { name: /No lo oí claro/ })).not.toBeInTheDocument();
  });

  /**
   * **Y no hay que ir a buscarlos.** Aquí solo se preguntaba del bloque que
   * tuvieras elegido, así que había que dar con los dudosos pulsándolos uno a uno:
   * quien no supiera que están marcados no los arreglaba nunca. Ahora la pregunta
   * sale sola, **una y con la cuenta de las que quedan**, que no es lo mismo que
   * abrirlas todas —eso llenaría la columna de preguntas—.
   */
  it('pregunta sin que haya que elegir el bloque, y dice cuantas quedan', async () => {
    conTonalidad();
    grabacion([
      {
        root: 0,
        notes: triada(0, 4),
        at: 0,
        margin: 0.01,
        alternatives: [{ root: 9, notes: triada(9, 3) }],
      },
      {
        root: 5,
        notes: triada(5, 4),
        at: 4000,
        margin: 0.01,
        alternatives: [{ root: 2, notes: triada(2, 3) }],
      },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));

    // Sin pulsar ningún bloque, ya pregunta, y dice que son dos.
    expect(screen.getByRole('heading', { name: /No lo oí claro/ })).toBeInTheDocument();
    expect(screen.getByText(/quedan 2/)).toBeInTheDocument();

    // Se resuelve una y aparece la siguiente, ya sin cuenta porque queda una.
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Corregir el acorde' })).getByRole('button', {
        name: /^Am/,
      }),
    );
    expect(screen.getByRole('heading', { name: /No lo oí claro/ })).toBeInTheDocument();
    expect(screen.queryByText(/quedan/)).not.toBeInTheDocument();
  });

  /**
   * **Y dice de cuál habla.** «Apunté C» no bastaba con varios C en la canción:
   * la tarjeta nombra la parte y el compás, y ese acorde va recuadrado en las
   * dos vistas. Al resolverlo, el recuadro pasa al siguiente.
   */
  /**
   * Con el panel recogido, lo que hay en duda no se vería: lo dice una pastilla
   * junto a «Siguiente acorde», con su cuenta, y pulsarla abre el panel
   * (adr/0202).
   */
  it.each([
    [1, '1 cosa por revisar'],
    [2, '2 cosas por revisar'],
  ])('con el panel recogido dice cuánto queda por revisar: %i', async (cuantos, rotulo) => {
    conTonalidad();
    grabacion(
      (
        [
          {
            root: 0,
            notes: triada(0, 4),
            at: 0,
            margin: 0.01,
            alternatives: [{ root: 9, notes: triada(9, 3) }],
          },
          {
            root: 5,
            notes: triada(5, 4),
            at: 4000,
            margin: 0.01,
            alternatives: [{ root: 2, notes: triada(2, 3) }],
          },
        ] as CapturedChord[]
      ).slice(0, cuantos),
    );
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    // Por su etiqueta y no por su papel: recogido lleva `hidden`, y a lo oculto
    // no se le calcula el nombre.
    const panel = document.querySelector<HTMLElement>('section[aria-label="Qué poner ahora"]')!;
    const cerrar = within(panel).queryByRole('button', { name: 'Cerrar' });
    if (!panel.hasAttribute('hidden') && cerrar !== null) {
      await userEvent.click(cerrar);
    }

    expect(panel).toHaveAttribute('hidden');
    await userEvent.click(screen.getByRole('button', { name: rotulo }));
    expect(panel).not.toHaveAttribute('hidden');
    expect(screen.getByRole('region', { name: 'Corregir el acorde' })).toBeInTheDocument();
  });

  it('dice de cual habla y lo recuadra, en las dos vistas', async () => {
    conTonalidad();
    grabacion([
      {
        root: 0,
        notes: triada(0, 4),
        at: 0,
        margin: 0.01,
        alternatives: [{ root: 9, notes: triada(9, 3) }],
      },
      {
        root: 5,
        notes: triada(5, 4),
        at: 4000,
        margin: 0.01,
        alternatives: [{ root: 2, notes: triada(2, 3) }],
      },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    const tarjeta = screen.getByRole('region', { name: 'Corregir el acorde' });

    expect(tarjeta).toHaveTextContent(/Apunté C en Lo que has tocado, compás 1, el recuadrado/);
    const recuadrado = () =>
      document
        .querySelector('[data-corrigiendo]')!
        .closest('[data-bloque]')!
        .getAttribute('aria-label');
    expect(recuadrado()).toMatch(/^C, /);
    expect(document.querySelectorAll('[data-corrigiendo]')).toHaveLength(1);

    await userEvent.click(within(tarjeta).getByRole('button', { name: /^Am/ }));
    expect(recuadrado()).toMatch(/^F, /);
    expect(screen.getByRole('region', { name: 'Corregir el acorde' })).toHaveTextContent(
      /Apunté F en Lo que has tocado, compás \d+/,
    );

    await enBloques();
    const [primero, segundo] = tiraDe('Lo que has tocado');
    expect(primero).not.toHaveClass('outline-dashed');
    expect(segundo).toHaveClass('outline-dashed');
  });

  // Y cuando no queda ninguna, la pregunta desaparece.
  it('sin nada dudoso no pregunta nada', async () => {
    conTonalidad();
    grabacion([{ root: 0, notes: triada(0, 4), at: 0, margin: 0.5, alternatives: [] }]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));

    expect(screen.queryByRole('heading', { name: /No lo oí claro/ })).not.toBeInTheDocument();
  });

  // Si el motor dudó y acertó, decírselo tiene que dejar de preguntar.
  it('se puede dar por bueno lo que se oyó', async () => {
    conTonalidad();
    grabacion([
      {
        root: 0,
        notes: triada(0, 4),
        at: 0,
        margin: 0.01,
        alternatives: [{ root: 9, notes: triada(9, 3) }],
      },
    ]);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Lo que has tocado' })).getAllByLabelText(
        /, grado /,
      )[0]!,
    );
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Corregir el acorde' })).getByRole('button', {
        name: 'Estaba bien',
      }),
    );

    expect(acordesDe('Lo que has tocado')).toEqual(['C']);
    expect(screen.queryByRole('heading', { name: /No lo oí claro/ })).not.toBeInTheDocument();
  });
});

describe('apuntar lo que se toca', () => {
  /**
   * Apuntar acordes lo hace el motor de croma en el propio equipo: no cuesta IA
   * ni gasta cupo. Estaba solo en el panel de Salidas, que va con plan de pago, y eso
   * dejaba «Traer lo grabado» sin nada que traer para quien no paga.
   */
  it('se puede apuntar sin cuenta y sin plan', async () => {
    conTonalidad();
    useSessionStore.getState().actions.setListening('listening');
    render(<ArrangeCanvas />);

    await userEvent.click(screen.getByRole('button', { name: 'Apuntar lo que toco' }));
    expect(useSessionStore.getState().capturing).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Parar de apuntar' }));
    expect(useSessionStore.getState().capturing).toBe(false);
  });

  // Sin el micro abierto no llega un acorde, y el botón sería una promesa que no
  // se puede cumplir.
  it('no se ofrece con el micro cerrado', () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    expect(screen.queryByRole('button', { name: /Apuntar lo que toco/ })).not.toBeInTheDocument();
  });
});

describe('escribir un acorde donde estás', () => {
  /**
   * Con una partitura delante, elegir un compás y escribir un acorde solo puede
   * significar «aquí». Meterlo al final obligaría a escribirlo y arrastrarlo
   * después, que son dos gestos para una cosa.
   */
  it('el acorde entra detrás del que esté elegido', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.click(propuestas()[0]!); // C
    await userEvent.click(propuestas()[0]!); // el siguiente
    const dos = acordesDe('Estrofa');

    // Se elige el primero y se escribe: tiene que quedar en medio.
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Estrofa' })).getAllByLabelText(/, grado /)[0]!,
    );
    await userEvent.type(screen.getByLabelText('Escribe un acorde'), 'G');
    await userEvent.click(screen.getByRole('button', { name: 'G' }));

    expect(acordesDe('Estrofa')).toEqual([dos[0], 'G', dos[1]]);
  });

  // Escribiendo seguido, cada acorde queda elegido y el siguiente entra detrás:
  // se encadena sin tener que apuntar a nada.
  it('escribiendo seguido, se encadenan en orden', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(propuestas()[0]!);
    }
    expect(acordesDe('Estrofa')).toHaveLength(3);
  });
});

describe('el refuerzo de qué nota puede seguir', () => {
  async function conUnAcorde() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
  }

  it('se ofrece siempre que hay una parte, sin cambiar de vista', async () => {
    await conUnAcorde();
    expect(screen.getByRole('region', { name: 'Qué nota puede seguir' })).toBeInTheDocument();
  });

  it('pulsar una nota la escribe en la partitura', async () => {
    await conUnAcorde();
    const notas = within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));
    await userEvent.click(notas.getAllByRole('button')[0]!);

    expect(
      within(screen.getByRole('region', { name: 'Estrofa' })).getAllByLabelText(/en el pulso/),
    ).toHaveLength(1);
  });

  /**
   * Lo que puede seguir no depende solo de la escala, sino sobre todo del acorde
   * que hay debajo. Sin eso, la propuesta sería la misma en toda la canción.
   */
  it('lo que se ofrece cambia con la nota anterior', async () => {
    await conUnAcorde();
    const region = () => within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));

    const antes = region()
      .getAllByRole('button')
      .map((b) => b.textContent);
    await userEvent.click(region().getAllByRole('button')[0]!);
    const despues = region()
      .getAllByRole('button')
      .map((b) => b.textContent);

    expect(despues).not.toEqual(antes);
  });

  // El vocabulario de la aplicación, también aquí: cada nota dice qué hace.
  it('cada nota lleva su porqué', async () => {
    await conUnAcorde();
    const primera = within(
      screen.getByRole('region', { name: 'Qué nota puede seguir' }),
    ).getAllByRole('button')[0]!;
    expect(primera.getAttribute('aria-label')).toMatch(/acorde|paso|escala/i);
  });
});

describe('el punteo grabado', () => {
  /**
   * La otra mitad de grabar: los acordes ya caían en el lienzo y las notas
   * sueltas no, aunque el motor de tono las viniera midiendo desde el principio.
   */
  it('lo punteado entra en la partitura como notas', async () => {
    conTonalidad();
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    acciones.setListening('listening');
    acciones.startCapture(0);
    // Do, re y mi, una negra cada una a 120 bpm.
    for (const [i, midi] of [60, 62, 64].entries()) {
      acciones.setPitch(440 * 2 ** ((midi - 69) / 12), 0.9, i * 500);
    }
    acciones.stopCapture(1500);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer punteo' }));

    const notas = within(
      screen.getByRole('region', { name: 'Lo que has tocado' }),
    ).getAllByLabelText(/en el pulso/);
    expect(notas).toHaveLength(3);
    // El Do central y su Mi, en la numeración de conservatorio, la de partida (adr/0177).
    expect(notas[0]?.getAttribute('aria-label')).toMatch(/^C3/);
    expect(notas[2]?.getAttribute('aria-label')).toMatch(/^E3/);
  });

  /**
   * **Sin decir qué era, sale de lo oído** (adr/0228): «Traer lo tocado» lo lee
   * solo y dice como qué; los otros botones siguen al lado por si no acierta.
   */
  it('traer lo tocado lee solo un punteo y dice como que lo ha leido', async () => {
    conTonalidad();
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    let oyente:
      ((f: { at: number; frequency: number | null; clarity: number; rms: number }) => void) | null =
      null;
    empezarAOirLoApuntado({
      subscribeFrames(o) {
        oyente = o;
        return () => undefined;
      },
    });
    acciones.startCapture(0);
    // Do y Mi, una negra cada una a 120, con un análisis cada 50 ms.
    for (let i = 0; i < 20; i += 1) {
      oyente!({ at: 40 + i * 50, frequency: i < 10 ? 261.63 : 329.63, clarity: 0.98, rms: 0.05 });
    }
    acciones.setPitch(261.63, 0.98, 0);
    acciones.stopCapture(1000);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer lo tocado' }));

    expect(screen.getByText(/Lo he leído como punteo\. He apuntado 2 notas/)).toBeInTheDocument();
    empezarAOirLoApuntado(null);
  });

  it('traer lo tocado sin analisis lo lee como acordes, y si no sale nada no dice como que', async () => {
    conTonalidad();
    const sesion = useSessionStore.getState().actions;
    sesion.setTempo(120, 4);
    sesion.startCapture(0);
    sesion.replaceCapture([
      { root: 0, notes: [0, 4, 7] as never, at: 0, margin: 0.5, alternatives: [] },
      { root: 7, notes: [7, 11, 2] as never, at: 4000, margin: 0.5, alternatives: [] },
    ]);
    sesion.stopCapture(8000);
    const { unmount } = render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer lo tocado' }));
    expect(screen.getByText(/Lo he leído como acordes\./)).toBeInTheDocument();
    unmount();

    const acciones = useSessionStore.getState().actions;
    acciones.startCapture(0);
    acciones.stopCapture(1000);
    useSessionStore.setState({
      capturedNotes: [{ pitchClass: C, midi: 60, at: 900, clarity: 0.9 }],
    });
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer lo tocado' }));
    expect(screen.getByText(/No he podido leer/)).toBeInTheDocument();
    expect(screen.queryByText(/Lo he leído como/)).not.toBeInTheDocument();
  });

  it('lo dice al traerlo', async () => {
    conTonalidad();
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    acciones.startCapture(0);
    acciones.setPitch(440, 0.9, 0);
    acciones.stopCapture(1000);

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Traer punteo' }));
    expect(screen.getByText(/He apuntado 1 nota de punteo/)).toBeInTheDocument();
  });
});

describe('la longitud de la partitura', () => {
  async function conUnaParte() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: '+ Parte' }));
  }

  /**
   * Antes, la única manera de hacer sitio para escribir en el compás cuatro era
   * rellenar antes los tres primeros: al revés de como se escribe música, donde
   * primero hay papel y luego se llena.
   */
  /** El campo donde se leen y se escriben los compases de una parte. */
  function compases(parte = 'Parte 1'): HTMLInputElement {
    return screen.getByRole('spinbutton', { name: `Compases de ${parte}` });
  }

  it('una parte nueva ya trae compases donde escribir', async () => {
    await conUnaParte();
    expect(
      screen.getByRole('group', { name: /Partitura y tablatura de Parte 1/ }),
    ).toBeInTheDocument();
    expect(compases()).toHaveValue(4);
    // Sin las flechas del navegador, que en 56 px dejaban «12» en «1⁝».
    expect(compases()).toHaveClass('[appearance:textfield]');
  });

  it('el más y el menos van de uno en uno', async () => {
    // De dos en dos el número saltaba distinto según lo que hubiera escrito
    // dentro, porque el tope de abajo recortaba el salto a la mitad.
    await conUnaParte();

    await userEvent.click(screen.getByRole('button', { name: 'Alargar Parte 1' }));
    expect(compases()).toHaveValue(5);

    await userEvent.click(screen.getByRole('button', { name: 'Alargar Parte 1' }));
    expect(compases()).toHaveValue(6);

    await userEvent.click(screen.getByRole('button', { name: 'Acortar Parte 1' }));
    expect(compases()).toHaveValue(5);
  });

  it('y el número se escribe, para no pulsar doce veces', async () => {
    await conUnaParte();

    await userEvent.clear(compases());
    await userEvent.type(compases(), '10');
    await userEvent.tab();

    expect(compases()).toHaveValue(10);
  });

  it('lo que se teclea se acota al salir, no a cada tecla', async () => {
    // Acotando a cada tecla, borrar el campo para escribir «10» lo dejaba en el
    // mínimo al primer dígito y el segundo ya no entraba.
    await conUnaParte();

    await userEvent.clear(compases());
    await userEvent.type(compases(), '99');
    await userEvent.tab();

    expect(compases()).toHaveValue(MAX_BARS);
  });

  // Un botón que borra compases con acordes dentro borra trabajo sin decirlo.
  it('el menos se apaga al llegar a lo que hay escrito, y dice por qué', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    // Cinco acordes de un compás: la parte ocupa cinco y no se puede bajar.
    for (let i = 0; i < 5; i += 1) {
      await userEvent.click(propuestas()[0]!);
    }

    const menos = screen.getByRole('button', { name: 'Acortar Estrofa' });
    expect(menos).toBeDisabled();
    expect(menos).toHaveAttribute('title', expect.stringContaining('sin borrar'));
  });
});

describe('quitar lo que has puesto', () => {
  async function conAcordeYNota() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Qué nota puede seguir' })).getAllByRole(
        'button',
      )[0]!,
    );
  }

  const quitar = async () =>
    userEvent.click(
      within(screen.getByRole('region', { name: 'Lo elegido' })).getByRole('button', {
        name: /^Quitar/,
      }),
    );

  const notasDe = (parte: string) =>
    within(screen.getByRole('region', { name: parte })).queryAllByLabelText(/en el pulso/);

  /**
   * Borrar se podía **solo con el teclado** —`Supr` sobre el elemento enfocado—
   * y en un teléfono no hay teclado que valga: lo que se ponía no se podía
   * quitar. Es medio editor.
   */
  it('una nota se quita pulsando, sin teclado', async () => {
    await conAcordeYNota();
    expect(notasDe('Estrofa')).toHaveLength(1);

    await quitar();
    expect(notasDe('Estrofa')).toHaveLength(0);
  });

  it('un acorde también', async () => {
    await conAcordeYNota();
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Estrofa' })).getAllByLabelText(/, grado /)[0]!,
    );

    await quitar();
    expect(acordesDe('Estrofa')).toHaveLength(0);
  });

  /**
   * Uno y solo uno. Eran dos estados sueltos y podían estar los dos puestos a la
   * vez, así que «quitar lo elegido» no tenía respuesta.
   */
  it('elegir un acorde suelta la nota que hubiera elegida', async () => {
    await conAcordeYNota();
    // Con la nota recién puesta, lo elegido es la nota.
    expect(screen.getByRole('region', { name: 'Lo elegido' }).textContent).toMatch(/pulso/);

    await userEvent.click(
      within(screen.getByRole('region', { name: 'Estrofa' })).getAllByLabelText(/, grado /)[0]!,
    );
    expect(screen.getByRole('region', { name: 'Lo elegido' }).textContent).toMatch(/compás/);
  });

  it('sin nada elegido no hay nada que quitar', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    expect(screen.queryByRole('region', { name: 'Lo elegido' })).not.toBeInTheDocument();
  });

  // Quitar es un cambio como otro cualquiera: se deshace.
  it('lo quitado se puede deshacer', async () => {
    await conAcordeYNota();
    await quitar();
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));

    expect(notasDe('Estrofa')).toHaveLength(1);
  });
});

/**
 * Los gestos del lienzo, que son los que no deja ver un `click`.
 *
 * Arrastrar un bloque, estirarlo por el borde, soltar un acorde de la lista
 * sobre un compás concreto, elegir la figura con la que se escribe. jsdom no da
 * tamaño a nada, así que las cajas se dictan a mano: es la única forma de que la
 * aritmética del gesto —qué mitad del bloque, qué compás— se resuelva de verdad.
 */
describe('Los gestos sobre el lienzo', () => {
  function arrastrarHasta(x: number, y: number) {
    // Dentro de `act`: el movimiento llega desde el `window` y no desde React,
    // así que sin esto el fantasma que se arrastra no se llega a pintar.
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX: x, clientY: y, cancelable: true }),
      );
    });
  }
  function soltarPuntero() {
    window.dispatchEvent(new PointerEvent('pointerup', {}));
  }

  /**
   * Una caja para cada hueco de la tira, en fila y de cien en cien.
   *
   * Se miden los elementos con `data-parte`, que son los que lee `medir`: son
   * las posiciones de verdad, con el desplazamiento de la fila ya aplicado.
   */
  function medirLaTira(parte: string) {
    const bloques = within(screen.getByRole('list', { name: `Acordes de ${parte}` })).getAllByRole(
      'button',
    );
    document.querySelectorAll<HTMLElement>('[data-parte]').forEach((n, i) => {
      n.getBoundingClientRect = () =>
        ({
          left: i * 100,
          right: (i + 1) * 100,
          top: 0,
          bottom: 50,
          width: 100,
          height: 50,
        }) as DOMRect;
    });
    bloques.forEach((b, i) => {
      b.getBoundingClientRect = () =>
        ({
          left: i * 100,
          right: (i + 1) * 100,
          top: 0,
          bottom: 50,
          width: 100,
          height: 50,
        }) as DOMRect;
    });
    return bloques;
  }

  async function conDosAcordes() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[0]!);
  }

  /**
   * La franja de estirar son los últimos píxeles del bloque: por ahí se cambia
   * lo que dura, y por el resto se mueve. Una manija propia sería un control de
   * catorce píxeles donde nada de lo que se pulsa baja de cuarenta y cuatro.
   */
  it('cogido por el borde derecho, el bloque se estira', async () => {
    await conDosAcordes();
    const [primero] = medirLaTira('Estrofa');
    const pulsosAntes = useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats;

    fireEvent.pointerDown(primero!, { button: 0, clientX: 98 });
    arrastrarHasta(300, 10);
    soltarPuntero();

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats).not.toBe(
      pulsosAntes,
    );
  });

  it('y cogido por el cuerpo, se mueve', async () => {
    await conDosAcordes();
    const bloques = medirLaTira('Estrofa');
    const antes = useArrangementStore
      .getState()
      .arrangement.parts[0]!.blocks.map((b) => b.degree)
      .join(' ');

    fireEvent.pointerDown(bloques[0]!, { button: 0, clientX: 10, clientY: 10 });
    // Primero se pasa el umbral, que es cuando se toman las medidas, y después
    // se va a la segunda mitad del segundo bloque.
    arrastrarHasta(40, 10);
    arrastrarHasta(190, 25);
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 190, clientY: 25 }));

    const despues = useArrangementStore
      .getState()
      .arrangement.parts[0]!.blocks.map((b) => b.degree)
      .join(' ');
    expect(despues).not.toBe(antes);
  });

  // Con el botón derecho no se estira: ese abre el menú del sistema.
  it('el boton derecho no estira nada', async () => {
    await conDosAcordes();
    const [primero] = medirLaTira('Estrofa');
    const antes = useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats;

    fireEvent.pointerDown(primero!, { button: 2, clientX: 98 });
    arrastrarHasta(300, 10);

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats).toBe(antes);
  });
});

describe('Escribir un tresillo (adr/0291)', () => {
  const notas = () => useArrangementStore.getState().arrangement.parts[0]!.notes;

  it('desde el pentagrama cae en el tercio de pulso más cercano a donde se pulsa', async () => {
    conTonalidad();
    useArrangementStore.getState().actions.addPart('Estrofa');
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Partitura' }));
    await userEvent.click(screen.getByRole('button', { name: 'corchea de tresillo' }));

    const hoja = screen.getByLabelText(/^Partitura de Estrofa/);
    fireEvent.click(hoja, { clientX: 200, clientY: 60 });

    expect(notas()).toHaveLength(1);
    expect(notas()[0]!.length).toBeCloseTo(1 / 3);
    // En un tercio: tres veces el inicio es un entero.
    expect(notas()[0]!.start * 3).toBeCloseTo(Math.round(notas()[0]!.start * 3));
  });

  it('desde el carril de bloques, que no da el sitio exacto, entra en el de la casilla', async () => {
    conTonalidad();
    useArrangementStore.getState().actions.addPart('Estrofa');
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));
    await userEvent.click(screen.getByRole('button', { name: 'corchea de tresillo' }));
    await userEvent.click(screen.getAllByRole('button', { name: /^Escribir / })[0]!);

    expect(notas()[0]!.length).toBeCloseTo(1 / 3);
  });
});

describe('La figura con la que se escribe', () => {
  it('se elige, y se dice cual esta puesta', async () => {
    conTonalidad();
    useArrangementStore.getState().actions.addPart('Estrofa');
    render(<ArrangeCanvas />);

    const blanca = screen.getByRole('button', { name: 'blanca' });
    await userEvent.click(blanca);

    expect(blanca).toHaveAttribute('aria-pressed', 'true');
  });

  /**
   * Y con una nota elegida, cambiar de figura **la cambia a ella**: es lo que
   * convierte la fila de figuras en un editor y no en un ajuste.
   */
  it('con una nota elegida, le cambia la duracion', async () => {
    conTonalidad();
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Estrofa',
            blocks: [],
            notes: [{ id: 'n1', start: 0, length: 1, offset: 0 }],
            bars: 1,
          },
        ],
      },
      past: [],
    });
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));

    // Se elige la nota desde la rejilla y después la figura.
    const nota = screen
      .getAllByRole('button')
      .find((b) => (b.getAttribute('aria-label') ?? '').includes('en el pulso 0'));
    if (nota !== undefined) {
      await userEvent.click(nota);
      await userEvent.click(screen.getByRole('button', { name: 'blanca' }));

      expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.length).toBe(2);
    }
  });
});

describe('El aviso de lo que acaba de pasar', () => {
  it('se puede cerrar', async () => {
    conTonalidad();
    useSessionStore.setState({
      capturedNotes: [{ pitchClass: C, midi: 60, at: 0, clarity: 0.9 }],
      captureStartedAt: 0,
      captureEndedAt: 1000,
    });
    render(<ArrangeCanvas />);

    const traer = screen.queryByRole('button', { name: /Traer rítmica/ });
    if (traer !== null) {
      await userEvent.click(traer);
      const vale = screen.queryByRole('button', { name: 'Vale' });
      if (vale !== null) {
        await userEvent.click(vale);
        expect(screen.queryByRole('button', { name: 'Vale' })).not.toBeInTheDocument();
      }
    }
  });
});

/**
 * Lo que se puede hacer con una parte, que es la unidad de la canción.
 *
 * Son los botones de su fila: escucharla, alargarla, acortarla, cambiarle el
 * papel, renombrarla y quitarla. Se prueban aquí y no en `PartRow` porque lo que
 * importa es que el lienzo los enchufe a la acción correcta: media docena de
 * estas recibe `(parte, bloque, sitio)` y la acción espera otro orden.
 */
describe('Lo que se hace con una parte', () => {
  async function conUnaParte() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));
    await userEvent.click(propuestas()[0]!);
  }

  it('se le cambia el nombre', async () => {
    await conUnaParte();

    // El nombre es un rótulo hasta que se pulsa: así no hay catorce campos de
    // texto en pantalla compitiendo por el foco.
    await userEvent.click(screen.getByRole('button', { name: 'Estrofa' }));
    // Dentro de su fila: en la pantalla hay más campos de texto —el buscador de
    // acordes, sin ir más lejos—.
    const campo = within(screen.getByRole('region', { name: 'Estrofa' })).getByRole('textbox');
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Puente');
    fireEvent.blur(campo);

    expect(useArrangementStore.getState().arrangement.parts[0]!.name).toBe('Puente');
  });

  it('y el papel que hace', async () => {
    await conUnaParte();

    const papel = screen.getByRole('combobox', { name: /Sección de/ });
    await userEvent.selectOptions(papel, 'estribillo');

    expect(useArrangementStore.getState().arrangement.parts[0]!.role).toBe('estribillo');
  });

  it('se alarga y se acorta por compases', async () => {
    await conUnaParte();
    const antes = useArrangementStore.getState().arrangement.parts[0]!.bars;

    await userEvent.click(screen.getByRole('button', { name: /^Alargar/ }));

    expect(useArrangementStore.getState().arrangement.parts[0]!.bars).toBe(antes + 1);

    await userEvent.click(screen.getByRole('button', { name: /^Acortar/ }));

    expect(useArrangementStore.getState().arrangement.parts[0]!.bars).toBe(antes);
  });

  it('se escucha ella sola', async () => {
    await conUnaParte();

    await userEvent.click(screen.getByRole('button', { name: /^Escuchar Estrofa/ }));

    expect(screen.getByRole('button', { name: /^Parar Estrofa/ })).toBeInTheDocument();
  });

  it('y se quita entera', async () => {
    await conUnaParte();

    await userEvent.click(screen.getByRole('button', { name: /^Quitar Estrofa/ }));

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
  });

  // La canción entera también suena, y el mismo botón la calla.
  it('la cancion entera suena y se calla con el mismo boton', async () => {
    await conUnaParte();

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar la canción' }));
    expect(screen.getByRole('button', { name: 'Parar' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(screen.getByRole('button', { name: 'Escuchar la canción' })).toBeInTheDocument();
  });
});

/**
 * El teclado sobre la nota elegida.
 *
 * Es lo que hace que el punteo se pueda editar sin ratón, y lo que permite las
 * alteradas: las flechas la mueven por la rejilla y las teclas de más y menos la
 * suben o la bajan **un semitono**, sin cambiarla de escalón.
 */
describe('La nota elegida, con el teclado', () => {
  async function conUnaNota() {
    conTonalidad();
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Estrofa',
            blocks: [],
            notes: [{ id: 'n1', start: 1, length: 1, offset: 0 }],
            bars: 2,
          },
        ],
      },
      past: [],
    });
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));
    const nota = screen
      .getAllByRole('button')
      .find((b) => (b.getAttribute('aria-label') ?? '').includes('en el pulso 1'));
    await userEvent.click(nota!);
    return nota!;
  }

  function teclear(key: string, shiftKey = false) {
    const caja = document.querySelector('[role="presentation"]');
    fireEvent.keyDown(caja ?? document.body, { key, shiftKey });
  }

  it('las flechas la mueven por la rejilla', async () => {
    await conUnaNota();

    teclear('ArrowRight');

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.start).toBeGreaterThan(1);
  });

  it('una de tresillo se mueve de tercio en tercio de pulso (adr/0291)', async () => {
    await conUnaNota();
    useArrangementStore.getState().actions.resizeNote('n1', 1 / 3);

    teclear('ArrowRight');
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.start).toBeCloseTo(4 / 3);

    teclear('ArrowLeft');
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.start).toBeCloseTo(1);
  });

  it('con Mayusculas, la estiran', async () => {
    await conUnaNota();
    const antes = useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.length;

    teclear('ArrowRight', true);

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.length).not.toBe(antes);
  });

  it('mas y menos la suben y la bajan un semitono', async () => {
    await conUnaNota();

    teclear('+');

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.offset).toBe(1);

    teclear('-');

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.offset).toBe(0);
  });

  it('Supr la quita', async () => {
    await conUnaNota();

    teclear('Delete');

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(0);
  });

  it('y cualquier otra tecla la deja donde esta', async () => {
    await conUnaNota();
    const antes = JSON.stringify(useArrangementStore.getState().arrangement.parts[0]!.notes[0]);

    teclear('a');

    expect(JSON.stringify(useArrangementStore.getState().arrangement.parts[0]!.notes[0])).toBe(
      antes,
    );
  });

  // Sin nota elegida, las mismas teclas no tocan nada.
  it('sin nota elegida no pasa nada', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));

    teclear('Delete');

    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(0);
  });
});

describe('Arrastrar una propuesta hasta la canción', () => {
  /**
   * jsdom no pinta nada, así que no sabe qué hay debajo del puntero: hay que
   * decírselo. Es lo único que `huecoBajo` mira para decidir dónde cae el
   * acorde, y sin esto todo arrastre acabaría en el vacío.
   */
  function bajoElPuntero(elemento: Element | null): void {
    document.elementFromPoint = () => elemento;
  }

  /** El grado que lleva una propuesta, leído de su propio rótulo. */
  function gradoDe(boton: HTMLElement): string {
    return (boton.getAttribute('aria-label') ?? '').split(',')[1]?.trim().split('.')[0] ?? '';
  }

  function grados(): string[] {
    return useArrangementStore.getState().arrangement.parts[0]!.blocks.map((b) => b.degree);
  }

  /** Dos acordes puestos y la tira delante, que es donde hay compases medibles. */
  async function conDosAcordes() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[0]!);
  }

  /** El hueco `indice` de la tira, con una caja de cien píxeles a su nombre. */
  function compas(indice: number): HTMLElement {
    const hueco = document.querySelectorAll<HTMLElement>('[data-indice]')[indice]!;
    hueco.getBoundingClientRect = () =>
      ({ left: 100, right: 200, top: 0, bottom: 50, width: 100, height: 50 }) as DOMRect;
    return hueco;
  }

  function arrastrarPropuestaHasta(boton: HTMLElement, x: number, y: number): void {
    fireEvent.pointerDown(boton, { button: 0, clientX: 0, clientY: 0 });
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }));
    window.dispatchEvent(new PointerEvent('pointerup', {}));
  }

  it('soltado en la primera mitad de un compas, el acorde se mete delante', async () => {
    await conDosAcordes();
    const propuesta = propuestas()[1]!;
    const grado = gradoDe(propuesta);
    const antes = grados();
    bajoElPuntero(compas(1));

    arrastrarPropuestaHasta(propuesta, 120, 10);

    expect(grados()).toEqual([antes[0], grado, antes[1]]);
  });

  // Y pasada la mitad va detrás: la misma regla que el arrastre de bloques.
  it('y en la segunda mitad, detras', async () => {
    await conDosAcordes();
    const propuesta = propuestas()[1]!;
    const grado = gradoDe(propuesta);
    const antes = grados();
    bajoElPuntero(compas(1));

    arrastrarPropuestaHasta(propuesta, 180, 10);

    expect(grados()).toEqual([...antes, grado]);
  });

  /**
   * Encima de la parte pero no de un compás concreto: al final, que es donde
   * sigue una canción cuando no se apunta a ningún sitio.
   */
  it('soltado en la parte pero no sobre un compas, va al final', async () => {
    await conDosAcordes();
    const propuesta = propuestas()[1]!;
    const grado = gradoDe(propuesta);
    const antes = grados();
    bajoElPuntero(screen.getByRole('region', { name: 'Estrofa' }));

    arrastrarPropuestaHasta(propuesta, 400, 10);

    expect(grados()).toEqual([...antes, grado]);
  });

  it('soltado fuera de la cancion, no pone nada', async () => {
    await conDosAcordes();
    const antes = grados();
    bajoElPuntero(document.body);

    arrastrarPropuestaHasta(propuestas()[1]!, 400, 10);

    expect(grados()).toEqual(antes);
  });

  /**
   * Un temblor no es un arrastre. Mientras no se pase el umbral no hay destino,
   * y al soltar no cae nada: lo que queda es la pulsación de siempre.
   */
  it('un temblor no cuenta como arrastre', async () => {
    await conDosAcordes();
    const antes = grados();
    bajoElPuntero(compas(1));

    arrastrarPropuestaHasta(propuestas()[1]!, 2, 2);

    expect(grados()).toEqual(antes);
  });

  // Con el botón derecho no se arrastra: ese abre el menú del sistema.
  it('el boton derecho no arrastra', async () => {
    await conDosAcordes();
    const antes = grados();
    bajoElPuntero(compas(1));

    fireEvent.pointerDown(propuestas()[1]!, { button: 2, clientX: 0, clientY: 0 });
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 150, clientY: 10 }));
    window.dispatchEvent(new PointerEvent('pointerup', {}));

    expect(grados()).toEqual(antes);
  });

  /**
   * Tras soltar, el navegador manda además el `click` de vuelta. Sin la guarda,
   * arrastrar un acorde metía dos: el que se soltó y el del clic.
   */
  it('tras arrastrar, el clic de vuelta no mete un acorde de mas', async () => {
    await conDosAcordes();
    const propuesta = propuestas()[1]!;
    const grado = gradoDe(propuesta);
    const antes = grados();
    bajoElPuntero(compas(1));

    arrastrarPropuestaHasta(propuesta, 180, 10);
    fireEvent.click(propuesta);

    expect(grados()).toEqual([...antes, grado]);
  });
});

describe('Lo que mide el carril', () => {
  /**
   * El ancho no se calcula, se mide: un compás de dos pulsos y uno de cuatro
   * tienen que verse distintos, y eso depende de lo que quepa. Quien lo mide es
   * un `ResizeObserver`, que jsdom no trae.
   */
  it('lo que mide la caja llega al carril, y al desmontar se deja de mirar', () => {
    let avisar: ((entradas: ReadonlyArray<{ contentRect: { width: number } }>) => void) | null =
      null;
    const desconectar = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entradas: ReadonlyArray<{ contentRect: { width: number } }>) => void) {
          avisar = cb;
        }
        observe(): void {}
        disconnect(): void {
          desconectar();
        }
      },
    );

    conTonalidad();
    const { unmount } = render(<ArrangeCanvas />);

    expect(avisar).not.toBeNull();
    // Con medida y sin ella: cuando el observador no trae entradas, cero.
    act(() => avisar!([{ contentRect: { width: 800 } }]));
    act(() => avisar!([]));
    unmount();

    expect(desconectar).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('Lo que se hace con un acorde de la partitura', () => {
  function grados(): string[] {
    return useArrangementStore.getState().arrangement.parts[0]!.blocks.map((b) => b.degree);
  }

  /** Los cifrados de la parte, que en la partitura son grupos de SVG. */
  function cifrados() {
    return within(screen.getByRole('region', { name: 'Estrofa' })).queryAllByLabelText(/, grado /);
  }

  async function conDosAcordes() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[0]!);
  }

  it('con Supr se quita', async () => {
    await conDosAcordes();
    const antes = grados();

    fireEvent.keyDown(cifrados()[1]!, { key: 'Delete' });

    expect(grados()).toEqual([antes[0]]);
  });

  /**
   * **Las flechas también, que es lo que el panel promete.** «Con el teclado:
   * flechas, moverlo» salía con un cifrado elegido en la partitura, y en esta
   * vista —la que se ve al entrar— las flechas no movían nada: solo se
   * escuchaba `Supr`.
   */
  it('las flechas lo mueven, y el foco se va con el', async () => {
    await conDosAcordes();
    const antes = grados();
    const primero = cifrados()[0]!;
    const suId = primero.getAttribute('data-bloque');
    primero.focus();

    fireEvent.keyDown(primero, { key: 'ArrowRight' });

    expect(grados()).toEqual([antes[1], antes[0]]);
    expect(document.activeElement?.getAttribute('data-bloque')).toBe(suId);

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(grados()).toEqual(antes);
  });

  it('con Shift las flechas lo estiran', async () => {
    await conDosAcordes();

    fireEvent.keyDown(cifrados()[0]!, { key: 'ArrowRight', shiftKey: true });

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats).toBe(5);
  });

  // Otra tecla cualquiera no hace nada, y sigue su camino.
  it('otra tecla no lo toca', async () => {
    await conDosAcordes();
    const antes = useArrangementStore.getState().arrangement;

    fireEvent.keyDown(cifrados()[0]!, { key: 'a' });

    expect(useArrangementStore.getState().arrangement).toBe(antes);
  });

  /**
   * **Después de `Supr`, el foco va al vecino.** Caía en el `<body>`, y el
   * siguiente tabulador empezaba otra vez por arriba de la página.
   */
  it('al quitarlo con Supr el foco pasa al de al lado', async () => {
    await conDosAcordes();
    const segundo = cifrados()[1]!;
    const suId = segundo.getAttribute('data-bloque');
    cifrados()[0]!.focus();

    fireEvent.keyDown(cifrados()[0]!, { key: 'Delete' });

    expect(cifrados()).toHaveLength(1);
    expect(document.activeElement?.getAttribute('data-bloque')).toBe(suId);
  });

  /**
   * Un acorde que atiende la tecla no la deja subir: la lista escucha las del
   * punteo, y con una nota elegida `Supr` sobre el acorde se llevaba también la
   * nota.
   */
  it('Supr sobre un acorde no quita la nota que haya elegida', async () => {
    await conDosAcordes();
    const notas = within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));
    await userEvent.click(notas.getAllByRole('button')[0]!);

    fireEvent.keyDown(cifrados()[0]!, { key: 'Delete' });

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(1);
  });

  /**
   * Y se mueve arrastrándolo por la partitura: era lo único que había que ir a
   * hacer a la otra vista, y en una partitura los acordes están ahí escritos.
   */
  it('y arrastrandolo cambia de sitio', async () => {
    await conDosAcordes();
    const antes = grados();

    fireEvent.pointerDown(cifrados()[1]!, { button: 0, clientX: 300, clientY: 10 });
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 10 }));
    window.dispatchEvent(new PointerEvent('pointerup', {}));

    expect(grados()).toEqual([antes[1], antes[0]]);
  });
});

describe('El foco, despues de quitar una nota', () => {
  /** Las notas de la partitura, que dicen en qué pulso empiezan. */
  function notasDeLaPartitura() {
    return within(screen.getByRole('region', { name: 'Estrofa' })).queryAllByLabelText(
      /en el pulso/,
    );
  }

  /**
   * Lo mismo que con los acordes: la nota enfocada desaparece y el foco caía en
   * el `<body>`. Va a la de al lado, y sin ninguna, al nombre de la parte.
   */
  it('va a la nota de al lado, y sin ninguna a la parte', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    const notas = within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));
    await userEvent.click(notas.getAllByRole('button')[0]!);
    await userEvent.click(notas.getAllByRole('button')[0]!);
    expect(notasDeLaPartitura()).toHaveLength(2);

    const [primera, segunda] = notasDeLaPartitura();
    const suId = segunda!.getAttribute('data-nota');
    fireEvent.click(primera!);
    primera!.focus();
    fireEvent.keyDown(primera!, { key: 'Delete' });

    expect(notasDeLaPartitura()).toHaveLength(1);
    expect(document.activeElement?.getAttribute('data-nota')).toBe(suId);

    fireEvent.click(document.activeElement!);
    fireEvent.keyDown(document.activeElement!, { key: 'Delete' });
    expect(notasDeLaPartitura()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Estrofa' })).toHaveFocus();
  });
});

describe('Una nota que ya no esta', () => {
  /**
   * Deshacer quita la nota pero no la deja de tener elegida: el teclado seguía
   * mandando órdenes sobre algo que ya no existe. No pasa nada, y esto lo fija.
   */
  it('el teclado no hace nada con ella', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    const nota = within(screen.getByRole('region', { name: 'Qué nota puede seguir' })).getAllByRole(
      'button',
    )[0]!;
    await userEvent.click(nota);
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(1);

    act(() => useArrangementStore.getState().actions.undo());
    fireEvent.keyDown(screen.getByRole('region', { name: 'Estrofa' }), { key: 'Delete' });

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(0);
  });
});

describe('La canción, traída a la vista', () => {
  /**
   * En un teléfono la lista de acordes va encima y la canción debajo, fuera de
   * pantalla: ponías tu primer acorde y no lo veías. Solo se mueve la vista si
   * de verdad ha quedado por encima del borde.
   */
  it('si el primer acorde cae por encima del borde, se baja a verlo', async () => {
    const mirar = vi.fn();
    Element.prototype.scrollIntoView = mirar;
    const caja = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = () => ({ top: -200, left: 0, width: 390 }) as DOMRect;
    // Nada la tapa: se baja por haberse salido, y sin reservar hueco arriba.
    const donde = vi.spyOn(document, 'elementFromPoint').mockReturnValue(null);
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.click(propuestas()[0]!);
    await waitFor(() => expect(mirar).toHaveBeenCalled());

    Element.prototype.getBoundingClientRect = caja;
    donde.mockRestore();
  });

  /**
   * **Y estar dentro de la pantalla no es verse.**
   *
   * Encima de la canción flotan la barra de tonalidad y las tiras de área, así que
   * la parte puede estar en el píxel 116 —dentro— y debajo del cromo. Medido con
   * capturas en un móvil: escribías cuatro acordes y veías «Añadir otra parte» y
   * las sugerencias, con la canción escondida detrás.
   */
  it('si algo la tapa, tambien se baja, dejando hueco para lo que tapa', async () => {
    const mirar = vi.fn();
    Element.prototype.scrollIntoView = mirar;
    const caja = Element.prototype.getBoundingClientRect;
    // Dentro de la pantalla: con la regla vieja no se movía nada.
    Element.prototype.getBoundingClientRect = () =>
      ({ top: 116, left: 0, width: 390, bottom: 320 }) as DOMRect;

    const barra = document.createElement('div');
    document.body.append(barra);
    const donde = vi.spyOn(document, 'elementFromPoint').mockReturnValue(barra);

    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await waitFor(() => expect(mirar).toHaveBeenCalled());

    Element.prototype.getBoundingClientRect = caja;
    donde.mockRestore();
    barra.remove();
  });

  /**
   * Y lo que hay en su borde **puede ser ella misma**: la propia canción, o una de
   * sus partes. Eso no es que la tapen, así que tampoco se mueve nada.
   */
  it('si en su borde esta ella misma, no se mueve', async () => {
    const mirar = vi.fn();
    Element.prototype.scrollIntoView = mirar;
    const caja = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = () => ({ top: 200, left: 0, width: 390 }) as DOMRect;
    const donde = vi
      .spyOn(document, 'elementFromPoint')
      .mockImplementation(() => document.querySelector('[aria-label="Estrofa"]'));

    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await new Promise((listo) => requestAnimationFrame(() => setTimeout(listo, 0)));

    expect(mirar).not.toHaveBeenCalled();

    Element.prototype.getBoundingClientRect = caja;
    donde.mockRestore();
  });

  // Y si se ve entera y nada la tapa, no se le mueve la vista a nadie.
  it('si ya se ve, no se toca la vista', async () => {
    const mirar = vi.fn();
    Element.prototype.scrollIntoView = mirar;
    const caja = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = () => ({ top: 400, left: 0, width: 390 }) as DOMRect;
    const donde = vi.spyOn(document, 'elementFromPoint').mockReturnValue(null);

    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    await new Promise((listo) => requestAnimationFrame(() => setTimeout(listo, 0)));

    expect(mirar).not.toHaveBeenCalled();

    Element.prototype.getBoundingClientRect = caja;
    donde.mockRestore();
  });
});

describe('Lo que se ve mientras se arrastra', () => {
  /** El bloque pegado al puntero: va `aria-hidden`, así que se busca por clase. */
  function fantasma(): HTMLElement | null {
    return document.querySelector('.superficie-viva');
  }

  async function conUnAcorde() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
  }

  /**
   * Una propuesta arrastrada lleva su cifrado pegado al puntero, y **dice si
   * caería en algún sitio**: apagado mientras no hay destino, encendido cuando
   * lo hay. Sin eso, arrastrar a ciegas acaba en un acorde que aparece donde no
   * se quería.
   */
  it('la propuesta va pegada al puntero, apagada si no cae en ningun sitio', async () => {
    await conUnAcorde();
    document.elementFromPoint = () => document.body;

    fireEvent.pointerDown(propuestas()[1]!, { button: 0, clientX: 0, clientY: 0 });
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 40 }));
    });

    expect(fantasma()).toHaveClass('opacity-70');
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', {}));
    });
  });

  it('y encendida cuando cae en una parte', async () => {
    await conUnAcorde();
    document.elementFromPoint = () => screen.getByRole('region', { name: 'Estrofa' });

    fireEvent.pointerDown(propuestas()[1]!, { button: 0, clientX: 0, clientY: 0 });
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 40 }));
    });
    // El segundo movimiento ya no tiene que volver a pasar el umbral.
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 210, clientY: 40 }));
    });

    expect(fantasma()).toHaveClass('text-brass-bright');
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', {}));
    });
  });
});

describe('Las flechas hacia la izquierda', () => {
  /**
   * La derecha ya está probada; la izquierda va por la otra rama del mismo
   * `if`, y una resta mal puesta ahí manda la nota al pulso −1.
   */
  it('mueven la nota elegida hacia atras', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    const notas = within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));
    await userEvent.click(notas.getAllByRole('button')[0]!);
    // Las teclas se escuchan en la caja de la canción entera, no en el botón de
    // la lista que acaba de quedarse el foco.
    const parte = screen.getByRole('region', { name: 'Estrofa' });
    fireEvent.keyDown(parte, { key: 'ArrowRight' });
    fireEvent.keyDown(parte, { key: 'ArrowRight' });
    const desde = useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.start;

    fireEvent.keyDown(parte, { key: 'ArrowLeft' });

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.start).toBeLessThan(
      desde,
    );
  });

  it('y el bloque elegido hacia atras', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[0]!);
    const antes = useArrangementStore.getState().arrangement.parts[0]!.blocks.map((b) => b.degree);

    fireEvent.keyDown(tiraDe('Estrofa')[1]!, { key: 'ArrowLeft' });

    expect(
      useArrangementStore.getState().arrangement.parts[0]!.blocks.map((b) => b.degree),
    ).toEqual([antes[1], antes[0]]);
  });
});

describe('Traer lo grabado cuando no habia nada legible', () => {
  /**
   * El botón sale porque sonó algo, pero de ese algo no sale ni un acorde ni una
   * nota: entonces no hay parte a la que ir, y lo único que queda es decirlo.
   */
  it('no cambia de parte, solo lo cuenta', async () => {
    conTonalidad();
    const acciones = useSessionStore.getState().actions;
    acciones.setTempo(120, 4);
    acciones.startCapture(0);
    acciones.stopCapture(1000);
    // Una nota suelta en el tramo, pero de cien milisegundos: a 120 bpm eso es
    // un quinto de pulso, y el punteo no escribe nada por debajo de un cuarto.
    useSessionStore.setState({
      capturedNotes: [{ pitchClass: C, midi: 60, at: 900, clarity: 0.9 }],
    });
    render(<ArrangeCanvas />);

    await userEvent.click(screen.getByRole('button', { name: 'Traer rítmica' }));

    expect(screen.getByText(/No he podido leer/)).toBeInTheDocument();
  });
});

describe('Los dos campos de una parte', () => {
  async function conUnaParte() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(propuestas()[0]!);
  }

  function campoDe(parte: string, nombre: RegExp | string) {
    return within(screen.getByRole('region', { name: parte })).getByRole(
      typeof nombre === 'string' ? 'textbox' : 'spinbutton',
      typeof nombre === 'string' ? {} : { name: nombre },
    );
  }

  /**
   * `Intro` y `Escape` cierran el campo: es lo que hace cualquier cosa que se
   * edita en el sitio, y sin ellas el único modo de salir era pulsar fuera.
   */
  it('el nombre se cierra con Intro', async () => {
    await conUnaParte();
    await userEvent.click(screen.getByRole('button', { name: 'Estrofa' }));

    const campo = campoDe('Estrofa', 'nombre');
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Puente{Enter}');

    expect(screen.getByRole('button', { name: 'Puente' })).toBeInTheDocument();
  });

  it('y los compases con Escape', async () => {
    await conUnaParte();
    const compases = campoDe('Estrofa', /compases/i);

    await userEvent.type(compases, '{Escape}');

    expect(compases).not.toHaveFocus();
  });

  // Pulsar un bloque de la tira lo elige, igual que en la partitura.
  it('un bloque de la tira se elige pulsandolo', async () => {
    await conUnaParte();
    await userEvent.click(propuestas()[0]!);

    // El recién puesto queda elegido solo, así que se pulsa el otro.
    await userEvent.click(tiraDe('Estrofa')[0]!);

    expect(tiraDe('Estrofa')[0]!).toHaveAttribute('aria-pressed', 'true');
    expect(tiraDe('Estrofa')[1]!).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Escribir una nota pulsando el pentagrama', () => {
  /**
   * La otra manera de puntear: pulsar donde quieres la nota. La lista de «y de
   * nota» propone; el pentagrama es donde se escribe a mano.
   */
  it('la nota entra en la parte que se pulsa', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    const pentagrama = screen.getByLabelText(/^Partitura y tablatura de Estrofa/);

    fireEvent.click(pentagrama, { clientX: 200, clientY: 60 });

    expect(useArrangementStore.getState().arrangement.parts[0]!.notes).toHaveLength(1);
  });
});

/**
 * Sacar la canción de la aplicación.
 *
 * Hasta esto, lo único descargable era el audio de lo que tocabas: el montaje
 * vivía dentro y no salía, y se compone para llevárselo a un secuenciador.
 */
describe('descargar la cancion en MIDI', () => {
  it('descarga lo mismo que suena, con el nombre de la parte', async () => {
    conTonalidad();
    const id = useArrangementStore.getState().actions.addPart('Estribillo');
    useArrangementStore.getState().actions.addBlock(id, 'I', 4);
    const guardado: Array<{ bytes: Uint8Array; nombre: string; tipo: string }> = [];
    const enlace = { href: '', download: '', click: vi.fn() } as unknown as HTMLAnchorElement;
    vi.spyOn(document, 'createElement').mockImplementation(((etiqueta: string) =>
      etiqueta === 'a'
        ? enlace
        : document.createElementNS(
            'http://www.w3.org/1999/xhtml',
            etiqueta,
          )) as typeof document.createElement);
    vi.stubGlobal('URL', {
      createObjectURL: (blob: Blob) => {
        guardado.push({ bytes: new Uint8Array(), nombre: enlace.download, tipo: blob.type });
        return 'blob:midi';
      },
      revokeObjectURL: vi.fn(),
    });

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'MIDI' }));

    expect(guardado).toHaveLength(1);
    expect(guardado[0]!.tipo).toBe('audio/midi');
    expect(enlace.download).toBe('estribillo.mid');
    expect(enlace.click).toHaveBeenCalledOnce();

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /**
   * El nombre del fichero sale del de la parte, y **siempre hay uno**: una
   * parte creada sin nombre se llama «Parte 1». Por eso arriba no se comprueba.
   */
  it('una parte creada sin nombre trae el que le pone el almacen', async () => {
    conTonalidad();
    const id = useArrangementStore.getState().actions.addPart();
    useArrangementStore.getState().actions.addBlock(id, 'I', 4);
    const enlace = { href: '', download: '', click: vi.fn() } as unknown as HTMLAnchorElement;
    vi.spyOn(document, 'createElement').mockImplementation(((etiqueta: string) =>
      etiqueta === 'a'
        ? enlace
        : document.createElementNS(
            'http://www.w3.org/1999/xhtml',
            etiqueta,
          )) as typeof document.createElement);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:midi', revokeObjectURL: vi.fn() });

    render(<ArrangeCanvas />);
    await userEvent.click(screen.getByRole('button', { name: 'MIDI' }));

    expect(enlace.download).toBe('parte-1.mid');

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});

/**
 * Mover y estirar un acorde **sin arrastrar** (WCAG 2.5.7).
 *
 * Se podía arrastrando o con las flechas sobre el bloque enfocado. En un
 * teléfono no hay teclado, y quien no puede arrastrar se quedaba sin mover nada:
 * el panel de lo elegido hace ahora lo mismo que las flechas, y además se lleva
 * el acorde a otra parte.
 */
describe('lo elegido, sin arrastrar', () => {
  async function conTresAcordesYElPrimeroElegido() {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(propuestas()[0]!);
    await userEvent.click(propuestas()[1]!);
    await userEvent.click(propuestas()[2]!);
    await userEvent.click(tiraDe('Estrofa')[0]!);
    return within(screen.getByRole('region', { name: 'Lo elegido' }));
  }

  const bloques = () => useArrangementStore.getState().arrangement.parts[0]!.blocks;

  it('antes y despues lo mueven, y en el borde no se ofrece seguir', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const primero = bloques()[0]!.id;

    expect(panel.getByRole('button', { name: /antes$/ })).toBeDisabled();
    await userEvent.click(panel.getByRole('button', { name: /después$/ }));

    expect(bloques()[1]!.id).toBe(primero);
    await userEvent.click(panel.getByRole('button', { name: /antes$/ }));
    expect(bloques()[0]!.id).toBe(primero);
  });

  /**
   * Eran cuatro `Chip` silenciosos en rejilla, sin contorno y con cien píxeles
   * entre ellos: se leían como texto. Ahora son dos mandos con borde, mover y
   * lo que dura, y lo que dura se lee entre el menos y el más.
   */
  it('van en dos mandos con borde, mover y lo que dura', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const textos = (nombre: string) =>
      within(panel.getByRole('group', { name: nombre }))
        .getAllByRole('button')
        .map((b) => b.textContent);

    expect(textos('Mover')).toEqual(['Antes', 'Después']);
    expect(textos('Lo que dura')).toEqual(['−', '+']);
    expect(panel.getByRole('group', { name: 'Lo que dura' })).toHaveTextContent('4 pulsos');
    expect(panel.getByRole('group', { name: 'Mover' }).className).toContain('border');
  });

  // Con un pulso dice «pulso», no «pulsos».
  it('lo que dura se dice en singular con un pulso', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    act(() => useArrangementStore.getState().actions.resizeBlock(bloques()[0]!.id, 1));

    expect(panel.getByRole('group', { name: 'Lo que dura' })).toHaveTextContent('1 pulso');
  });

  /**
   * Las teclas solo con un puntero fino: en un teléfono no hay flechas ni `Supr`.
   * jsdom no evalúa la consulta, así que se mira que la variante esté puesta.
   */
  it('la ayuda del teclado solo sale con un puntero fino', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const ayuda = panel.getByText(/^Con el teclado:/);

    expect(ayuda).toHaveClass('hidden', 'pointer-fine:block');
  });

  /**
   * **Cambiar no es meter detrás.** Escribir con un acorde elegido lo mete
   * detrás, que es lo que deja encadenar; cambiarlo es otra cosa y tiene su
   * sitio en lo elegido. Se queda donde estaba, con lo que duraba, y vuelve con
   * un solo «Deshacer».
   */
  it('cambiar por otro lo sustituye en su sitio, y se deshace de una vez', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    act(() => useArrangementStore.getState().actions.resizeBlock(bloques()[0]!.id, 6));
    const antes = acordesDe('Estrofa');

    await userEvent.click(panel.getByText('Cambiar por…'));
    const campo = screen.getByRole('textbox', { name: `Cambiar ${antes[0]} por` });
    await userEvent.type(campo, 'Em7{Enter}');

    expect(acordesDe('Estrofa')).toEqual(['Em7', ...antes.slice(1)]);
    expect(bloques()[0]!.beats).toBe(6);
    expect(useArrangementStore.getState().selectedBlockId).toBe(bloques()[0]!.id);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(acordesDe('Estrofa')).toEqual(antes);
  });

  // En una parte llena también: se quita antes de poner, o no cabría el nuevo y
  // el viejo se perdería por el camino.
  it('en una parte llena tambien se puede cambiar', async () => {
    conTonalidad();
    const acciones = useArrangementStore.getState().actions;
    const parte = acciones.addPart('Estrofa');
    for (let i = 0; i < MAX_PART_BLOCKS; i++) {
      acciones.addBlock(parte, 'I', 1);
    }
    acciones.elegirBloque(bloques()[3]!.id);
    render(<ArrangeCanvas />);

    await userEvent.click(screen.getByText('Cambiar por…'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Cambiar C por' }), 'G{Enter}');

    expect(bloques()).toHaveLength(MAX_PART_BLOCKS);
    expect(bloques()[3]!.degree).toBe('V');
  });

  it('y al final de la parte, despues se apaga', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    await userEvent.click(panel.getByRole('button', { name: /después$/ }));
    await userEvent.click(panel.getByRole('button', { name: /después$/ }));

    expect(panel.getByRole('button', { name: /después$/ })).toBeDisabled();
  });

  it('mas y menos pulso lo estiran, entre sus topes', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const antes = bloques()[0]!.beats;

    await userEvent.click(panel.getByRole('button', { name: /Un pulso más/ }));
    expect(bloques()[0]!.beats).toBe(antes + 1);

    await userEvent.click(panel.getByRole('button', { name: /Un pulso menos/ }));
    expect(bloques()[0]!.beats).toBe(antes);
  });

  it('en un pulso no se puede acortar, y en el tope no se puede alargar', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const id = bloques()[0]!.id;

    act(() => useArrangementStore.getState().actions.resizeBlock(id, 1));
    expect(panel.getByRole('button', { name: /Un pulso menos/ })).toBeDisabled();

    act(() => useArrangementStore.getState().actions.resizeBlock(id, 16));
    expect(panel.getByRole('button', { name: /Un pulso más/ })).toBeDisabled();
  });

  // Con una sola parte no hay adónde llevarlo, y el selector no se ofrece.
  it('con una sola parte no ofrece llevarlo a otra', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();

    expect(panel.queryByRole('combobox', { name: 'Mover a la parte' })).not.toBeInTheDocument();
  });

  it('con otra parte, se lo lleva al final de ella', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();
    const id = bloques()[0]!.id;
    let otra = '';
    act(() => {
      otra = useArrangementStore.getState().actions.addPart('Estribillo');
    });

    await userEvent.selectOptions(
      panel.getByRole('combobox', { name: 'Mover a la parte' }),
      'Estribillo',
    );

    const destino = useArrangementStore
      .getState()
      .arrangement.parts.find((part) => part.id === otra)!;
    expect(destino.blocks.map((block) => block.id)).toEqual([id]);
    expect(bloques()).toHaveLength(2);
  });

  // Y dice las teclas, que existían y no las decía nadie.
  it('dice las teclas del bloque, y el bloque las anuncia', async () => {
    const panel = await conTresAcordesYElPrimeroElegido();

    expect(panel.getByText(/Con el teclado:/)).toBeInTheDocument();
    expect(tiraDe('Estrofa')[0]).toHaveAttribute(
      'aria-keyshortcuts',
      expect.stringContaining('Shift+ArrowRight'),
    );
  });

  // Con una nota elegida no hay que mover bloques: solo se ofrece quitarla.
  it('con una nota elegida, solo quitar', async () => {
    conTonalidad();
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'p',
            name: 'Estrofa',
            blocks: [],
            notes: [{ id: 'n1', start: 0, length: 1, offset: 0 }],
            bars: 1,
          },
        ],
      },
      past: [],
    });
    render(<ArrangeCanvas />);
    await enBloques();
    const nota = screen
      .getAllByRole('button')
      .find((b) => (b.getAttribute('aria-label') ?? '').includes('en el pulso 0'))!;
    await userEvent.click(nota);

    const panel = within(screen.getByRole('region', { name: 'Lo elegido' }));
    expect(panel.queryByRole('button', { name: /después$/ })).not.toBeInTheDocument();
  });
});

describe('los gestos que se quedan a medias', () => {
  function arrastrarHasta(x: number, y: number) {
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX: x, clientY: y, cancelable: true }),
      );
    });
  }

  async function conUnAcordeMedido() {
    conTonalidad();
    const vista = render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(propuestas()[0]!);
    const [bloque] = tiraDe('Estrofa');
    bloque!.getBoundingClientRect = () =>
      ({ left: 0, right: 100, top: 0, bottom: 50, width: 100, height: 50 }) as DOMRect;
    return { vista, bloque: bloque! };
  }

  const pulsos = () => useArrangementStore.getState().arrangement.parts[0]!.blocks[0]!.beats;

  /**
   * Un estirón es un paso de deshacer, no uno por movimiento: sin abrir el gesto,
   * volver atrás un estirón pedía pulsar «Deshacer» tantas veces como
   * movimientos del puntero.
   */
  it('estirar es un solo paso de deshacer', async () => {
    const { bloque } = await conUnAcordeMedido();
    const antes = pulsos();

    fireEvent.pointerDown(bloque, { button: 0, clientX: 98 });
    arrastrarHasta(150, 10);
    arrastrarHasta(250, 10);
    arrastrarHasta(350, 10);
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup'));
    });
    expect(pulsos()).not.toBe(antes);

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }));

    expect(pulsos()).toBe(antes);
  });

  // Desmontado a mitad del estirón, el ratón deja de estirar lo que ya no está.
  it('desmontarse a mitad de estirar deja de escuchar', async () => {
    const { vista, bloque } = await conUnAcordeMedido();
    fireEvent.pointerDown(bloque, { button: 0, clientX: 98 });
    arrastrarHasta(150, 10);
    const aMedias = pulsos();

    vista.unmount();
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 600, clientY: 10 }));

    expect(pulsos()).toBe(aMedias);
  });

  // Y a mitad de arrastrar una propuesta, soltar ya no escribe nada.
  it('desmontarse a mitad de arrastrar una propuesta no pone nada', async () => {
    const { vista } = await conUnAcordeMedido();
    document.elementFromPoint = () => screen.getByRole('region', { name: 'Estrofa' });
    fireEvent.pointerDown(propuestas()[1]!, { button: 0, clientX: 0, clientY: 0 });
    arrastrarHasta(400, 10);

    vista.unmount();
    window.dispatchEvent(new PointerEvent('pointerup'));

    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks).toHaveLength(1);
  });

  /**
   * El fantasma de la propuesta sigue al puntero sin repintar: se le escribe el
   * `transform`, y el estado solo cambia cuando cambia la parte de debajo.
   */
  it('el fantasma de la propuesta sigue al puntero por transform', async () => {
    await conUnAcordeMedido();
    document.elementFromPoint = () => screen.getByRole('region', { name: 'Estrofa' });
    fireEvent.pointerDown(propuestas()[1]!, { button: 0, clientX: 0, clientY: 0 });
    arrastrarHasta(400, 10);
    arrastrarHasta(410, 12);

    const fantasma = document.querySelector<HTMLElement>('.fixed.z-50');
    expect(fantasma?.style.transform).toBe('translate3d(410px, 12px, 0)');

    // Fuera de la canción cambia el destino, y el fantasma se apaga.
    document.elementFromPoint = () => document.body;
    arrastrarHasta(420, 14);
    expect(document.querySelector('.fixed.z-50 .opacity-70')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup'));
    });
  });
});

describe('la columna de al lado y la barra vacía', () => {
  // Un `aside` dentro de la región del arreglo es un complementario anidado, que
  // es lo que marcaba axe: es una región con nombre.
  it('lo que poner ahora es una region, no un complementario', () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByRole('region', { name: 'Qué poner ahora' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  // Con la canción en blanco, en un teléfono la lista va antes que el vacío:
  // pulsar un acorde de ahí es lo único que hay que hacer (adr/0150).
  it('con la cancion en blanco, lo que poner ahora va primero en estrecho', () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByRole('region', { name: 'Qué poner ahora' })).toHaveClass(
      'max-lg:order-first',
    );
  });

  // A 1024×600 la columna enseña cuatro acordes de seis: el borde por el que
  // sigue se funde (`hay-mas-abajo`, en `globals.css`).
  it('la columna de lo que poner ahora avisa de que se desplaza', () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    expect(screen.getByRole('region', { name: 'Qué poner ahora' })).toHaveClass(
      'hay-mas-abajo',
      'lg:overflow-y-auto',
    );
  });

  /**
   * **Con canción, «Qué poner ahora» se abre al pedirlo** (adr/0202). Iba
   * siempre abierta y se llevaba un tercio del ancho de la hoja. Sigue abierta
   * mientras hay algo elegido —es donde se mueve y se cambia— y se recoge con
   * «Cerrar»; el siguiente acorde se pide al final de la canción.
   */
  it('con canción se recoge con «Cerrar» y vuelve con «Siguiente acorde»', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    const panel = screen.getByRole('region', { name: 'Qué poner ahora' });
    // En blanco no hay nada que cerrar: es lo único que hay que hacer.
    expect(panel).not.toHaveAttribute('hidden');
    expect(within(panel).queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument();

    await userEvent.click(propuestas()[0]!);
    // Lo recién puesto queda elegido, y con algo elegido el panel sigue.
    expect(panel).not.toHaveAttribute('hidden');
    expect(screen.queryByRole('button', { name: 'Siguiente acorde' })).not.toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: 'Cerrar' }));
    expect(panel).toHaveAttribute('hidden');
    expect(screen.queryByRole('button', { name: /por revisar/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente acorde' }));
    expect(panel).not.toHaveAttribute('hidden');
  });

  // Los compases son un dato que se compara, y van en la mono.
  it('los compases van en la mono', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);

    await userEvent.click(propuestas()[0]!);
    const barra = screen.getByRole('button', { name: 'Escuchar la canción' }).parentElement!;
    // La cuenta, entera: la hoja de la barra también habla de un compás, el de
    // entrada de las capas (adr/0278).
    expect(within(barra).getByText(/^\d+ (compás|compases)$/)).toHaveClass('font-mono');
  });
});

/**
 * La barra del lienzo eran tres filas de cajas con el mismo borde, y se leían
 * como una sola lista de doce botones. La vista es un segmentado y entre los
 * grupos hay una raya.
 */
describe('la barra del lienzo, por grupos', () => {
  it('la vista se elige en un segmentado, dentro de «Hoja», y entre los grupos hay raya', async () => {
    conTonalidad();
    const { container } = render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(screen.getAllByRole('button', { name: /^(I|C)\b/ })[0]!);

    const vista = screen.getByRole('group', { name: 'Cómo llevar el punteo' });
    expect(within(vista).getByRole('button', { name: 'Bloques' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Y ese segmentado ya no va suelto en la barra: está en el menú «Hoja» (adr/0202).
    expect(vista.closest('[popover]')).toHaveAttribute(
      'aria-label',
      'La hoja: vista, banda y exportar',
    );
    // En el transporte quedan dos rayas: tras «Hoja» y antes de las figuras.
    expect(container.querySelectorAll('[data-separador]')).toHaveLength(2);
  });
});

/**
 * «Estrofa» al lado de «Una idea», sin nada en medio, se leía como una frase:
 * una estrofa cuyo papel es una idea. El selector lleva su rótulo a la vista, y
 * su nombre sigue diciendo de qué parte es.
 */
describe('el papel de una parte', () => {
  // «Papel» era la palabra del código; quien toca dice «sección».
  it('lleva el rotulo «Sección» a la vista', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await enBloques();
    await userEvent.click(screen.getAllByRole('button', { name: /^(I|C)\b/ })[0]!);

    const selector = screen.getByRole('combobox', { name: /^Sección de / });
    expect(selector.closest('label')!.parentElement!.textContent).toMatch(/^Sección/);
    expect(selector).not.toHaveClass('text-xs');
  });

  /**
   * En la hoja, un estribillo y una estrofa se dibujaban igual: lo decía solo el
   * selector. El nombre hace de marca de ensayo (adr/0275).
   */
  it('el nombre es su marca de ensayo: una idea sin caja, una parte en caja y el estribillo en latón', () => {
    conTonalidad();
    const parte = (id: string, name: string, role?: 'estrofa' | 'estribillo') => ({
      id,
      name,
      ...(role === undefined ? {} : { role }),
      blocks: [writtenBlock(`${id}-a`, 'I', 4)],
      notes: [],
      bars: 1,
    });
    useArrangementStore.setState({
      arrangement: {
        parts: [
          parte('uno', 'Parte 1'),
          parte('dos', 'Estrofa', 'estrofa'),
          parte('tres', 'La de la playa', 'estribillo'),
        ],
      },
    });
    render(<ArrangeCanvas />);

    const marca = (nombre: string) => screen.getByRole('button', { name: nombre });
    expect(marca('Parte 1')).toHaveClass('border-transparent');
    expect(marca('Estrofa')).toHaveClass('border-border-strong', 'text-text');
    // El papel va delante si el nombre no lo dice, y la región se sigue llamando
    // como la parte.
    expect(marca('Estribillo: La de la playa')).toHaveClass(
      'border-brass-dim',
      'text-brass-bright',
    );
    expect(screen.getByRole('region', { name: 'La de la playa' })).toBeInTheDocument();
  });
});

/**
 * Lo que la teoría propone cambiar (adr/0194): una tarjeta con su porqué, lo
 * propuesto en verde en la hoja, y las dos salidas, cambiarlo o dejarlo.
 */
describe('La teoría propone', () => {
  function conLoOido() {
    conTonalidad();
    useArrangementStore.setState({
      arrangement: {
        parts: [
          {
            id: 'estrofa',
            name: 'Estrofa',
            blocks: [
              writtenBlock('a', 'I', 4),
              {
                ...writtenBlock('b', 'bVII', 4),
                source: 'heard',
                confidence: 0.9,
                alternatives: ['V'],
              },
            ],
            notes: [{ id: 'n', offset: 6, start: 0, length: 1, clarity: 0.9 }],
            bars: 2,
          },
        ],
      },
      past: [],
      selectedBlockId: null,
      selectedNoteId: null,
    });
    render(<ArrangeCanvas />);
  }

  it('dice qué, dónde y por qué, y lo propuesto va en verde en la hoja', () => {
    conLoOido();
    const tarjeta = screen.getByRole('region', { name: 'Lo que propone la teoría' });

    expect(tarjeta).toHaveTextContent('El acorde Bb en Estrofa, compás 2, en verde: ¿G?');
    expect(tarjeta).toHaveTextContent('quedan 2');
    expect(
      screen.getByRole('button', { name: /^Bb, grado bVII.*la teoría propone cambiarlo$/ }),
    ).toHaveClass('text-tube-bright');
    expect(
      screen.getByRole('button', { name: /^F#.*la teoría propone cambiarlo$/ }),
    ).toBeInTheDocument();
  });

  it('cambiarlo pone el que propone, y pasa a la siguiente', async () => {
    conLoOido();

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a G' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks[1]!.degree).toBe('V');

    const tarjeta = screen.getByRole('region', { name: 'Lo que propone la teoría' });
    expect(tarjeta).toHaveTextContent('La nota F# en Estrofa, compás 1, en verde: ¿G?');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a G' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.offset).toBe(7);
    expect(
      screen.queryByRole('region', { name: 'Lo que propone la teoría' }),
    ).not.toBeInTheDocument();
  });

  it('dejarlo lo da por bueno y no se vuelve a proponer', async () => {
    conLoOido();

    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.blocks[1]!.degree).toBe('bVII');
    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    expect(useArrangementStore.getState().arrangement.parts[0]!.notes[0]!.clarity).toBeUndefined();
    expect(
      screen.queryByRole('region', { name: 'Lo que propone la teoría' }),
    ).not.toBeInTheDocument();
  });

  it('con algo elegido que tiene propuesta, habla de eso', async () => {
    conLoOido();

    await userEvent.click(
      screen.getByRole('button', { name: /^F#.*la teoría propone cambiarlo$/ }),
    );
    expect(screen.getByRole('region', { name: 'Lo que propone la teoría' })).toHaveTextContent(
      'La nota F#',
    );
  });

  it('en la vista «Tab» también va en verde', async () => {
    conLoOido();
    await userEvent.click(screen.getByRole('button', { name: 'Tab' }));

    expect(
      screen.getByRole('button', { name: /^Bb, grado bVII.*la teoría propone cambiarlo$/ }),
    ).toHaveClass('text-tube-bright');
    expect(document.querySelector('[data-tab-nota="n"] text')!.getAttribute('class')).toContain(
      'fill-tube-bright',
    );
  });

  // Los bloques no pintan lo propuesto: la tarjeta no manda a buscar un verde.
  it('en la vista de bloques no dice «en verde»', async () => {
    conLoOido();
    await userEvent.click(screen.getByRole('button', { name: 'Bloques' }));

    const tarjeta = screen.getByRole('region', { name: 'Lo que propone la teoría' });
    expect(tarjeta).toHaveTextContent('El acorde Bb en Estrofa, compás 2: ¿G?');
  });
});

/**
 * El tono de una parte (adr/0252, adr/0253): se sube desde su fila, y de ahí para
 * abajo la parte se lee en su tono. Lo delicado es la vuelta de Si a Do
 * sostenido, donde lo leído lleva una octava que lo guardado no lleva: cada gesto
 * se compara con el mismo gesto en una canción que ya está en ese tono.
 */
describe('el tono de una parte', () => {
  const B = pitchClassFromName('B');
  const DO_SOSTENIDO = pitchClassFromName('C#');

  it('se sube desde su fila, y sus acordes se leen en el tono nuevo', async () => {
    conTonalidad();
    render(<ArrangeCanvas />);
    await userEvent.click(propuestas()[0]!);
    expect(acordesDe('Estrofa')).toEqual(['C']);

    const tono = screen.getByRole('combobox', { name: 'Tono de Estrofa' });
    expect(
      within(tono)
        .getAllByRole('option')
        .map((opcion) => opcion.textContent),
    ).toEqual([
      'C mayor',
      'Db mayor (+½ tono)',
      'D mayor (+1 tono)',
      'F mayor (subdominante)',
      'G mayor (dominante)',
    ]);
    await userEvent.selectOptions(tono, '2');

    expect(useArrangementStore.getState().arrangement.parts[0]?.sube).toBe(2);
    expect(acordesDe('Estrofa')).toEqual(['D']);
    // Y lo que se propone después va en ese tono: tras el Re, su cuarto grado.
    expect(propuestas()[0]).toHaveTextContent(/^GIV/);

    await userEvent.selectOptions(tono, '0');
    expect(acordesDe('Estrofa')).toEqual(['C']);
  });

  /** Lo que queda guardado tras un gesto, en una canción con una sola parte. */
  async function trasElGesto(
    tonic: PitchClass,
    parte: Partial<Part>,
    gesto: () => Promise<void> | void,
  ) {
    useSessionStore.getState().actions.pinKey({ tonic, mode: 'major' });
    useArrangementStore.getState().actions.replace({
      parts: [
        {
          id: 'p',
          name: 'Estrofa',
          bars: 2,
          blocks: [writtenBlock('b', 'I', 8)],
          notes: [],
          ...parte,
        },
      ],
    });
    const { unmount } = render(<ArrangeCanvas />);
    await enBloques();
    await gesto();
    const notas = useArrangementStore.getState().arrangement.parts[0]!.notes;
    unmount();
    return notas.map((nota) => ({ start: nota.start, suena: midiOf(nota, tonic) }));
  }

  /** Lo mismo en Si con la parte un tono arriba que en Do sostenido sin subir. */
  async function igualQueEnSuTono(
    notas: (octava: number) => Part['notes'],
    gesto: () => Promise<void> | void,
  ) {
    const subida = await trasElGesto(B, { sube: 2, notes: notas(0) }, gesto);
    const enSuTono = await trasElGesto(DO_SOSTENIDO, { notes: notas(12) }, gesto);
    expect(subida.length).toBeGreaterThan(0);
    // Lo guardado en Si suena dos semitonos más arriba de lo que dice su altura.
    expect(subida.map((nota) => ({ ...nota, suena: nota.suena + 2 }))).toEqual(enSuTono);
  }

  it('la nota que se propone se escribe donde suena', async () => {
    await igualQueEnSuTono(
      () => [],
      async () => {
        const notas = within(screen.getByRole('region', { name: 'Qué nota puede seguir' }));
        await userEvent.click(notas.getAllByRole('button')[0]!);
      },
    );
  });

  it('la que se escribe en la rejilla, también', async () => {
    await igualQueEnSuTono(
      () => [],
      () => {
        fireEvent.click(screen.getAllByRole('button', { name: 'Escribir Db en Estrofa' })[0]!, {
          detail: 1,
          clientX: 10,
          clientY: 5,
        });
      },
    );
  });

  it('y la que se arrastra se queda en su altura', async () => {
    await igualQueEnSuTono(
      (octava) => [{ id: 'n', offset: octava, start: 0, length: 2 }],
      () => {
        const nota = screen.getByRole('button', { name: /^Db, 2 pulsos/ });
        nota.getBoundingClientRect = () => ({ left: 0, right: 80, top: 0, bottom: 18 }) as DOMRect;
        fireEvent.pointerDown(nota, { button: 0, clientX: 20, clientY: 5 });
        window.dispatchEvent(
          new PointerEvent('pointermove', { clientX: 120, clientY: 5, cancelable: true }),
        );
        window.dispatchEvent(new PointerEvent('pointerup', {}));
      },
    );
  });
});
