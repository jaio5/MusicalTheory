// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_ARRANGEMENT, translateToMode, writtenBlock, type Arrangement } from '@core/music';

import {
  guardarElLienzo,
  pasosQueSeGuardan,
  RETRASO_DEL_GUARDADO,
  useArrangementStore,
  type CanalEntrePestanas,
  type PasoAtras,
} from './arrangement-store';
import { useSessionStore } from './session-store';
import { MemoriaDelLienzo, type AlmacenDelLienzo } from './session-storage';

/**
 * Que la canción sobreviva a recargar la página.
 *
 * Sin plan no hay canciones en la cuenta, y el lienzo vivía solo en memoria: un
 * F5 y se perdía entero. Medido en el navegador: C G Am F escritos, recargar, y
 * el lienzo vacío. Aquí se prueba el enchufe entre el almacén y lo guardado; la
 * mitad que habla con IndexedDB está en `indexed-db-session-storage.test.ts`.
 */

const acciones = () => useArrangementStore.getState().actions;

const AYER: Arrangement = {
  parts: [
    {
      id: 'estrofa',
      name: 'Estrofa',
      blocks: [writtenBlock('a', 'I', 4), writtenBlock('b', 'V', 4)],
      notes: [],
      bars: 4,
    },
  ],
};

/**
 * Lo que dejaba una copia `.caos.json` editada a mano: una nota a un billón de
 * pulsos, que pedía un billón de compases al pentagrama, y la misma parte dos
 * veces, que daba claves repetidas al lienzo.
 */
const ENVENENADO = {
  parts: [
    { ...AYER.parts[0]!, notes: [{ id: 'n', offset: 0, start: 1e12, length: 1 }] },
    AYER.parts[0]!,
  ],
} as Arrangement;

const REPARADO: Arrangement = {
  parts: [
    AYER.parts[0]!,
    {
      ...AYER.parts[0]!,
      id: 'estrofa~2',
      blocks: [writtenBlock('a~2', 'I', 4), writtenBlock('b~2', 'V', 4)],
    },
  ],
};

/** Un almacén en memoria que cuenta cuántas veces se escribe. */
function lienzoQueCuenta(guardado: Arrangement | null = null) {
  const memoria = new MemoriaDelLienzo();
  const listo = guardado === null ? Promise.resolve() : memoria.guardar(guardado);
  const guardar = vi.fn((arrangement: Arrangement, atras?: readonly Arrangement[]) =>
    memoria.guardar(arrangement, atras),
  );
  const lienzo: AlmacenDelLienzo = {
    guardar,
    leerElDeshacer: async () => {
      await listo;
      return memoria.leerElDeshacer();
    },
    leer: async () => {
      await listo;
      return memoria.leer();
    },
  };
  return { lienzo, guardar, memoria };
}

/** Deja correr las promesas pendientes: la lectura y las escrituras en fila. */
async function soltar(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

let dejar: (() => void) | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  useArrangementStore.setState({
    arrangement: EMPTY_ARRANGEMENT,
    past: [],
    selectedBlockId: null,
    llegoDeOtraPestana: false,
    noSeGuarda: false,
  });
  useSessionStore.setState({ pinnedKey: null, keyCandidates: [] });
});

afterEach(() => {
  dejar?.();
  dejar = null;
  acciones().endGesture();
  vi.useRealTimers();
});

describe('al abrir', () => {
  it('lo que había la última vez vuelve al lienzo, sin deshacer detrás', async () => {
    const { lienzo } = lienzoQueCuenta(AYER);

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    expect(useArrangementStore.getState().arrangement).toEqual(AYER);
    // Recuperar lo de ayer no es un cambio que se deshaga: es como estaba.
    expect(useArrangementStore.getState().past).toEqual([]);
  });

  /**
   * El deshacer se guarda con el lienzo (adr/0243): quien recarga sin querer, o
   * vuelve mañana, puede seguir deshaciendo.
   */
  it('lo que se hizo antes de recargar se puede seguir deshaciendo', async () => {
    const { lienzo, memoria } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    const parte = acciones().addPart('Estrofa');
    acciones().addBlock(parte, 'I', 4);
    const conUno = useArrangementStore.getState().arrangement;
    acciones().addBlock(parte, 'V', 4);
    const conDos = useArrangementStore.getState().arrangement;
    await vi.advanceTimersByTimeAsync(RETRASO_DEL_GUARDADO);
    await soltar();
    dejar();

    // Se recarga: el almacén nace vacío y lee lo guardado.
    useArrangementStore.setState({ arrangement: EMPTY_ARRANGEMENT, past: [] });
    dejar = guardarElLienzo(useArrangementStore, memoria);
    await soltar();

    expect(useArrangementStore.getState().arrangement).toEqual(conDos);
    expect(useArrangementStore.getState().past).toHaveLength(3);
    acciones().undo();
    expect(useArrangementStore.getState().arrangement).toEqual(conUno);
  });

  it('deshacer también se guarda: al recargar no vuelve lo deshecho', async () => {
    const { lienzo, memoria } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    const parte = acciones().addPart('Estrofa');
    acciones().addBlock(parte, 'I', 4);
    const conUno = useArrangementStore.getState().arrangement;
    acciones().addBlock(parte, 'V', 4);
    acciones().undo();
    await vi.advanceTimersByTimeAsync(RETRASO_DEL_GUARDADO);
    await soltar();

    expect(await memoria.leer()).toEqual(conUno);
    expect(await memoria.leerElDeshacer()).toHaveLength(2);
  });

  it('un paso que entra en el deshacer sin mover la canción también se guarda', async () => {
    const { lienzo, memoria } = lienzoQueCuenta(AYER);
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    useArrangementStore.setState({ past: [EMPTY_ARRANGEMENT] });
    await vi.advanceTimersByTimeAsync(RETRASO_DEL_GUARDADO);
    await soltar();

    expect(await memoria.leerElDeshacer()).toEqual([EMPTY_ARRANGEMENT]);
  });

  /**
   * Deshacer una copia devuelve también la tonalidad y el tempo de antes, que
   * viven en otro almacén: ese paso y los de antes no se guardan.
   */
  it('del deshacer se guarda hasta el paso que abrió una copia, sin él', () => {
    const copia = {
      ...AYER,
      ajustesDeAntes: { pinnedKey: null, bpm: 90, beatsPerBar: 4 },
    } as PasoAtras;

    expect(pasosQueSeGuardan([EMPTY_ARRANGEMENT, AYER])).toEqual([EMPTY_ARRANGEMENT, AYER]);
    expect(pasosQueSeGuardan([EMPTY_ARRANGEMENT, copia, AYER])).toEqual([EMPTY_ARRANGEMENT]);
    expect(pasosQueSeGuardan([copia])).toEqual([]);
  });

  /**
   * La lectura es asíncrona. Si para cuando llega alguien ya ha escrito, lo suyo
   * manda: pisarlo con lo de la última vez sería borrar lo que acaba de hacer.
   */
  it('si alguien escribió mientras se leía, lo suyo se queda y se guarda', async () => {
    const { lienzo, memoria } = lienzoQueCuenta(AYER);

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    const parte = acciones().addPart('Ahora');
    acciones().addBlock(parte, 'IV', 4);
    await soltar();

    expect(useArrangementStore.getState().arrangement.parts[0]?.name).toBe('Ahora');

    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect((await memoria.leer())?.parts[0]?.name).toBe('Ahora');
  });

  // Una copia hostil abierta ayer se guardó tal cual: lo guardado no se cree.
  it('lo guardado envenenado se repara al leerlo', async () => {
    const { lienzo } = lienzoQueCuenta(ENVENENADO);

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    expect(useArrangementStore.getState().arrangement).toEqual(REPARADO);
  });

  it('sin nada guardado, el lienzo se queda vacío', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);

    expect(useArrangementStore.getState().arrangement).toBe(EMPTY_ARRANGEMENT);
    expect(guardar).not.toHaveBeenCalled();
  });

  // Un lienzo guardado vacío es lo mismo que nada: no hay por qué reemplazar.
  it('un lienzo guardado vacío no reemplaza nada', async () => {
    const { lienzo } = lienzoQueCuenta({ parts: [] });

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    expect(useArrangementStore.getState().arrangement).toBe(EMPTY_ARRANGEMENT);
  });

  /**
   * **Primero se lee y después se guarda.** Un cambio que llega antes de leer no
   * escribe: escribiría el lienzo a medias encima de lo guardado antes de
   * haberlo leído.
   */
  it('antes de leer no se escribe nada', async () => {
    let soltarLectura!: (valor: Arrangement | null) => void;
    const guardar = vi.fn(async () => {});
    const lienzo: AlmacenDelLienzo = {
      guardar,
      leerElDeshacer: async () => [],
      leer: () =>
        new Promise((resolver) => {
          soltarLectura = resolver;
        }),
    };

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    acciones().addPart();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO * 3);
    expect(guardar).not.toHaveBeenCalled();

    soltarLectura(null);
    await soltar();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
  });
});

describe('al escribir', () => {
  it('una ráfaga de cambios es una sola escritura, al cabo de un momento', async () => {
    const { lienzo, guardar, memoria } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    const parte = acciones().addPart();
    for (const grado of ['I', 'V', 'vi', 'IV'] as const) {
      acciones().addBlock(parte, grado, 4);
    }
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO - 1);
    expect(guardar).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
    expect((await memoria.leer())?.parts[0]?.blocks.map((b) => b.degree)).toEqual([
      'I',
      'V',
      'vi',
      'IV',
    ]);
  });

  /**
   * A mitad de un arrastre no se escribe: el montaje cambia en cada hueco por el
   * que pasa el bloque, y serían decenas de escrituras para quedarse con la
   * última. Se escribe al soltar.
   */
  it('a mitad de un arrastre no se guarda, y al soltar sí', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    const parte = acciones().addPart();
    const nota = acciones().addNote(parte, 0, 0, 1);
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    guardar.mockClear();

    acciones().beginGesture();
    for (let i = 1; i <= 6; i += 1) {
      acciones().moveNote(nota, i, i);
      vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    }
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO * 4);
    expect(guardar).not.toHaveBeenCalled();

    acciones().endGesture();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  /**
   * Con el gesto abierto no se programa nada: antes se volvía a esperar cada
   * 300 ms para comprobar si seguía abierto, y un arrastre largo era un
   * temporizador tras otro. Al soltar empieza la espera.
   */
  it('a mitad de un arrastre no hay ninguna espera en marcha', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    const parte = acciones().addPart();
    const nota = acciones().addNote(parte, 0, 0, 1);
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    guardar.mockClear();

    acciones().beginGesture();
    acciones().moveNote(nota, 1, 1);
    acciones().moveNote(nota, 2, 2);

    expect(vi.getTimerCount()).toBe(0);

    acciones().endGesture();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  // Una espera que empezó antes de coger nada y se cumple a mitad del gesto se
  // queda para el final, como lo que cambia dentro.
  it('la espera que se cumple a mitad de un arrastre se deja para el final', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    acciones().addPart();
    acciones().beginGesture();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO * 3);
    await soltar();
    expect(guardar).not.toHaveBeenCalled();

    acciones().endGesture();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  // Soltar sin haber cambiado nada no escribe: no había nada pendiente.
  it('un arrastre que no cambia nada no escribe al soltar', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    acciones().beginGesture();
    acciones().endGesture();
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();

    expect(guardar).not.toHaveBeenCalled();
  });

  // Quien se va a mitad de un arrastre no lo va a soltar: lo pendiente se
  // escribe igual.
  it('al irse a mitad de un arrastre se guarda lo que cambió dentro', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    acciones().beginGesture();
    acciones().addPart();
    window.dispatchEvent(new Event('pagehide'));
    await soltar();

    expect(guardar).toHaveBeenCalledTimes(1);
  });

  // Recargar justo después de escribir no puede perder el último acorde: al
  // irse de la página se escribe lo pendiente sin esperar.
  it('al irse de la página se guarda lo pendiente', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    acciones().addPart();
    window.dispatchEvent(new Event('pagehide'));
    await soltar();

    expect(guardar).toHaveBeenCalledTimes(1);
    // Y no vuelve a escribir al cumplirse la espera, que ya está hecho.
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it('irse sin nada pendiente no escribe', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    window.dispatchEvent(new Event('pagehide'));
    await soltar();

    expect(guardar).not.toHaveBeenCalled();
  });
});

describe('cuando el navegador no deja', () => {
  /**
   * Modo privado o cuota llena: se pierde el guardado y no la sesión. Ni leer ni
   * escribir pueden tumbar el lienzo que hay en memoria.
   */
  it('si no se puede leer ni escribir, se sigue componiendo', async () => {
    const guardar = vi.fn(() => Promise.reject(new Error('cuota')));
    const lienzo: AlmacenDelLienzo = {
      guardar,
      leer: () => Promise.reject(new Error('bloqueado')),
      leerElDeshacer: () => Promise.reject(new Error('bloqueado')),
    };

    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();
    acciones().addPart('Sigue');
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    acciones().addPart('Y sigue');
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();

    expect(guardar).toHaveBeenCalledTimes(2);
    expect(useArrangementStore.getState().arrangement.parts).toHaveLength(2);
  });
});

/**
 * Que no se pueda guardar se dice (adr/0198). Se callaba: el lienzo seguía en
 * memoria, todo parecía ir bien y al recargar no había nada.
 */
describe('si el navegador no deja guardar', () => {
  /** Un lienzo que falla al guardar mientras `falla` diga que sí. */
  function lienzoQueFalla() {
    const estado = { falla: true };
    const memoria = new MemoriaDelLienzo();
    const lienzo: AlmacenDelLienzo = {
      guardar: (arrangement) =>
        estado.falla ? Promise.reject(new Error('cuota')) : memoria.guardar(arrangement),
      leer: () => memoria.leer(),
      leerElDeshacer: () => memoria.leerElDeshacer(),
    };
    return { lienzo, estado };
  }

  /** Un cambio en el lienzo y la espera hasta que se escribe. */
  async function cambiarYGuardar(nombre: string): Promise<void> {
    acciones().addPart(nombre);
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
  }

  it('se dice al primer fallo, y no vuelve a cada intento si ya se ha cerrado', async () => {
    const { lienzo } = lienzoQueFalla();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    await cambiarYGuardar('Estrofa');
    expect(useArrangementStore.getState().noSeGuarda).toBe(true);

    acciones().olvidarQueNoSeGuarda();
    await cambiarYGuardar('Estribillo');
    expect(useArrangementStore.getState().noSeGuarda).toBe(false);
  });

  it('al volver a guardar deja de decirse, y otro fallo después vuelve a avisar', async () => {
    const { lienzo, estado } = lienzoQueFalla();
    dejar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    await cambiarYGuardar('Estrofa');
    expect(useArrangementStore.getState().noSeGuarda).toBe(true);

    estado.falla = false;
    await cambiarYGuardar('Estribillo');
    expect(useArrangementStore.getState().noSeGuarda).toBe(false);

    estado.falla = true;
    await cambiarYGuardar('Puente');
    expect(useArrangementStore.getState().noSeGuarda).toBe(true);
  });

  it('si lo que falla es contarlo a otra pestaña, lo de aquí está guardado y no se avisa', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    const canal = {
      postMessage: () => {
        throw new Error('canal cerrado');
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as CanalEntrePestanas;
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    await cambiarYGuardar('Estrofa');

    expect(guardar).toHaveBeenCalledTimes(1);
    expect(useArrangementStore.getState().noSeGuarda).toBe(false);
  });
});

/**
 * Lo guardado aquí es «lo que se puede tirar» si no se pide lo contrario, y sin
 * cuenta la canción solo vive aquí (adr/0198).
 */
describe('pedir que el navegador no la borre', () => {
  it('se pide al guardar la primera canción con algo dentro, y una sola vez', async () => {
    const { lienzo } = lienzoQueCuenta();
    const pedir = vi.fn(() => Promise.resolve());
    dejar = guardarElLienzo(
      useArrangementStore,
      lienzo,
      null,
      RETRASO_DEL_GUARDADO,
      'actual',
      pedir,
    );
    await soltar();

    // Una parte vacía todavía no es una canción: en Firefox sería un permiso por nada.
    acciones().addPart('Estrofa');
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(pedir).not.toHaveBeenCalled();

    useArrangementStore.setState({ arrangement: AYER });
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(pedir).toHaveBeenCalledTimes(1);

    acciones().addPart('Estribillo');
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('si no se ha podido guardar, no se pide', async () => {
    const pedir = vi.fn(() => Promise.resolve());
    const lienzo: AlmacenDelLienzo = {
      guardar: () => Promise.reject(new Error('cuota')),
      leer: () => Promise.resolve(null),
      leerElDeshacer: () => Promise.resolve([]),
    };
    dejar = guardarElLienzo(
      useArrangementStore,
      lienzo,
      null,
      RETRASO_DEL_GUARDADO,
      'actual',
      pedir,
    );
    await soltar();

    useArrangementStore.setState({ arrangement: AYER });
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();

    expect(pedir).not.toHaveBeenCalled();
  });
});

describe('al dejar de guardar', () => {
  it('ni lo pendiente ni lo de después se escribe', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    const quitar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    acciones().addPart();
    quitar();
    acciones().addPart();
    window.dispatchEvent(new Event('pagehide'));
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO * 2);
    await soltar();

    expect(guardar).not.toHaveBeenCalled();
  });

  it('sin nada pendiente, quitarlo no hace nada más', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    const quitar = guardarElLienzo(useArrangementStore, lienzo);
    await soltar();

    quitar();

    expect(guardar).not.toHaveBeenCalled();
  });
});

/**
 * Dos pestañas, una canción.
 *
 * El lienzo guardado es uno: con dos pestañas abiertas, cada una escribía el suyo
 * encima del de la otra sin que ninguna lo supiera. Ahora lo escrito se cuenta
 * por un canal, y lo que llega entra con su deshacer y un aviso.
 */
describe('con otra pestaña abierta', () => {
  /** Un canal de mentira: apunta lo que se manda y deja simular lo que llega. */
  function canalDePrueba() {
    const oyentes = new Set<(evento: MessageEvent) => void>();
    const postMessage = vi.fn();
    const canal = {
      postMessage,
      addEventListener: (_tipo: string, oyente: (evento: MessageEvent) => void) => {
        oyentes.add(oyente);
      },
      removeEventListener: (_tipo: string, oyente: (evento: MessageEvent) => void) => {
        oyentes.delete(oyente);
      },
    } as unknown as CanalEntrePestanas;
    const llega = (data: unknown) => {
      for (const oyente of oyentes) {
        oyente(new MessageEvent('message', { data }));
      }
    };
    return { canal, postMessage, llega, oyentes };
  }

  it('lo que se guarda aquí se cuenta a las demás', async () => {
    const { lienzo } = lienzoQueCuenta();
    const { canal, postMessage } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    acciones().addPart('Estrofa');
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO);
    await soltar();

    // Con la clave de quien lo guardó: la pestaña de otro dueño lo ignora.
    expect(postMessage).toHaveBeenCalledWith({
      arrangement: useArrangementStore.getState().arrangement,
      clave: 'actual',
    });
  });

  it('lo que llega entra con deshacer y aviso, y no se guarda ni se cuenta otra vez', async () => {
    const { lienzo, guardar } = lienzoQueCuenta();
    const { canal, postMessage, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega({ arrangement: AYER });
    vi.advanceTimersByTime(RETRASO_DEL_GUARDADO * 2);
    await soltar();

    const estado = useArrangementStore.getState();
    expect(estado.arrangement).toEqual(AYER);
    expect(estado.llegoDeOtraPestana).toBe(true);
    expect(estado.past).toEqual([EMPTY_ARRANGEMENT]);
    // Repetirlo haría que dos pestañas se lo devolvieran para siempre.
    expect(guardar).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();

    acciones().olvidarOtraPestana();
    expect(useArrangementStore.getState().llegoDeOtraPestana).toBe(false);
  });

  it('lo envenenado que llega de otra pestaña entra reparado', async () => {
    const { lienzo } = lienzoQueCuenta();
    const { canal, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega({ arrangement: ENVENENADO });

    expect(useArrangementStore.getState().arrangement).toEqual(REPARADO);
  });

  it('lo mismo que ya hay no cambia nada', async () => {
    useArrangementStore.setState({ arrangement: AYER });
    const { lienzo } = lienzoQueCuenta();
    const { canal, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega({ arrangement: JSON.parse(JSON.stringify(AYER)) });

    expect(useArrangementStore.getState().llegoDeOtraPestana).toBe(false);
    expect(useArrangementStore.getState().past).toEqual([]);
  });

  it('lo que no es un montaje, o llega a mitad de un arrastre, no entra', async () => {
    const { lienzo } = lienzoQueCuenta();
    const { canal, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega(null);
    llega({ arrangement: 'basura' });
    acciones().beginGesture();
    llega({ arrangement: AYER });

    expect(useArrangementStore.getState().arrangement).toEqual(EMPTY_ARRANGEMENT);
  });

  it('entra en el modo de la tonalidad de esta pestaña', async () => {
    useSessionStore.setState({ pinnedKey: { tonic: 9, mode: 'minor' } });
    const { lienzo } = lienzoQueCuenta();
    const { canal, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega({ arrangement: AYER });

    expect(useArrangementStore.getState().arrangement).toEqual(translateToMode(AYER, 'minor'));
  });

  it('el bloque elegido que no está en lo que llega deja de estar elegido', async () => {
    useArrangementStore.setState({ selectedBlockId: 'otro' });
    const { lienzo } = lienzoQueCuenta();
    const { canal, llega } = canalDePrueba();
    dejar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    llega({ arrangement: AYER });
    expect(useArrangementStore.getState().selectedBlockId).toBeNull();

    useArrangementStore.setState({ selectedBlockId: 'a', arrangement: EMPTY_ARRANGEMENT });
    llega({ arrangement: AYER });
    expect(useArrangementStore.getState().selectedBlockId).toBe('a');
  });

  it('al dejar de guardar se deja de escuchar', async () => {
    const { lienzo } = lienzoQueCuenta();
    const { canal, oyentes } = canalDePrueba();
    const quitar = guardarElLienzo(useArrangementStore, lienzo, canal);
    await soltar();

    quitar();

    expect(oyentes.size).toBe(0);
  });
});
