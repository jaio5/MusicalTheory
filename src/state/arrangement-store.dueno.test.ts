// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_ARRANGEMENT, writtenBlock, type Arrangement } from '@core/music';

import {
  guardarElLienzo,
  guardarElLienzoDeQuienMira,
  useArrangementStore,
  type CanalEntrePestanas,
  type ElLienzoDeQuienMira,
} from './arrangement-store';
import { useCapas } from './capas';
import { CapasEnMemoria, lasCapasDeQuienMira } from './capas-guardadas';
import {
  claveDelLienzo,
  CLAVE_SIN_CUENTA,
  LienzosEnMemoria,
  MemoriaDelLienzo,
  type LosLienzos,
} from './session-storage';

/**
 * Un lienzo por quien mira, para que un navegador compartido no enseñe la canción
 * de otro.
 *
 * Antes era uno por navegador: quien salía de su cuenta dejaba su canción —y su
 * deshacer— a la vista del siguiente, y quien entraba sin cuenta después la
 * encontraba entera. Aquí se prueba qué pasa al cambiar quién mira; la mitad que
 * habla con IndexedDB está en `indexed-db-session-storage.test.ts`.
 *
 * Con relojes de verdad y sin espera: la huella del correo es asíncrona de
 * verdad (`crypto.subtle`), y un reloj de mentira no la hace avanzar.
 */

const ANA = 'ana@example.com';
const BEA = 'bea@example.com';

function cancion(id: string): Arrangement {
  return {
    parts: [
      {
        id,
        name: id,
        blocks: [writtenBlock(`${id}-a`, 'I', 4), writtenBlock(`${id}-b`, 'V', 4)],
        notes: [],
        bars: 4,
      },
    ],
  };
}

const estado = () => useArrangementStore.getState();
const acciones = () => estado().actions;

/** Lo que esté pendiente: las escrituras con espera cero y las promesas de detrás. */
const pasar = () => new Promise((listo) => setTimeout(listo, 20));

async function guardadoDe(lienzos: LosLienzos, correo: string | null) {
  return lienzos.de((await claveDelLienzo(correo))!).leer();
}

let lienzos: LienzosEnMemoria;
let quienMira: ElLienzoDeQuienMira | null = null;

function empezar(canal: CanalEntrePestanas | null = null, almacen: LosLienzos = lienzos) {
  quienMira = guardarElLienzoDeQuienMira(useArrangementStore, almacen, canal, 0);
  return quienMira;
}

beforeEach(() => {
  lienzos = new LienzosEnMemoria();
  useArrangementStore.setState({
    arrangement: EMPTY_ARRANGEMENT,
    past: [],
    selectedBlockId: null,
    llegoDeOtraPestana: false,
    quitadosAlCambiarDeModo: null,
  });
});

afterEach(() => {
  quienMira?.dejar();
  quienMira = null;
});

describe('antes de saber quién mira', () => {
  it('no lee ni guarda nada: leer sería enseñar el de sin cuenta a quien sí ha entrado', async () => {
    await lienzos.de(CLAVE_SIN_CUENTA).guardar(cancion('ajena'));
    const leer = vi.spyOn(lienzos, 'de');
    empezar();

    acciones().addPart('Mía');
    await pasar();

    expect(leer).not.toHaveBeenCalled();
    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['Mía']);
  });
});

describe('al salir de una cuenta', () => {
  it('lo pendiente se guarda en la cuenta, y el lienzo se vacía con su deshacer', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    const parte = acciones().addPart('De Ana');
    acciones().elegirBloque(parte);

    // Sin esperar a que se guarde: salir a los pocos milisegundos de escribir.
    await yo.cambiarDeDueno(null);

    expect(estado().arrangement).toEqual(EMPTY_ARRANGEMENT);
    expect(estado().past).toEqual([]);
    expect(estado().selectedBlockId).toBeNull();
    expect((await guardadoDe(lienzos, ANA))?.parts.map((p) => p.name)).toEqual(['De Ana']);
  });

  it('quien entra sin cuenta después ve lo suyo de sin cuenta, no lo de la cuenta', async () => {
    await lienzos.de(CLAVE_SIN_CUENTA).guardar(cancion('sin-cuenta'));
    await lienzos.de((await claveDelLienzo(ANA))!).guardar(cancion('de-ana'));
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    await pasar();
    expect(estado().arrangement).toEqual(cancion('de-ana'));

    await yo.cambiarDeDueno(null);
    await pasar();

    expect(estado().arrangement).toEqual(cancion('sin-cuenta'));
  });

  it('de una cuenta a otra, el de la segunda y nunca el de la primera', async () => {
    await lienzos.de((await claveDelLienzo(ANA))!).guardar(cancion('de-ana'));
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    await pasar();

    await yo.cambiarDeDueno(BEA);
    await pasar();

    expect(estado().arrangement).toEqual(EMPTY_ARRANGEMENT);
    acciones().addPart('De Bea');
    await pasar();
    expect((await guardadoDe(lienzos, BEA))?.parts.map((p) => p.name)).toEqual(['De Bea']);
    expect(await guardadoDe(lienzos, ANA)).toEqual(cancion('de-ana'));
  });
});

describe('al entrar en una cuenta', () => {
  it('si la cuenta ya tenía canción, se pone la suya y lo de sin cuenta se queda guardado', async () => {
    await lienzos.de((await claveDelLienzo(ANA))!).guardar(cancion('de-ana'));
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('Sin cuenta');
    await pasar();

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect(estado().arrangement).toEqual(cancion('de-ana'));
    expect(estado().past).toEqual([]);
    expect((await guardadoDe(lienzos, null))?.parts.map((p) => p.name)).toEqual(['Sin cuenta']);
  });

  it('la canción de la cuenta vuelve con su deshacer, y solo con el suyo', async () => {
    await lienzos.de((await claveDelLienzo(ANA))!).guardar(cancion('de-ana'), [cancion('antes')]);
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('Sin cuenta');
    await pasar();

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect(estado().past).toEqual([cancion('antes')]);
    // Y al salir no queda detrás: el siguiente no deshace hacia lo de Ana.
    await yo.cambiarDeDueno(null);
    await pasar();
    expect(estado().past.map((paso) => paso.parts.map((p) => p.id))).not.toContainEqual(['antes']);
  });

  it('si el deshacer de la cuenta no se deja leer, su canción entra igual, sin él', async () => {
    const claveDeAna = (await claveDelLienzo(ANA))!;
    await lienzos.de(claveDeAna).guardar(cancion('de-ana'), [cancion('antes')]);
    const de = lienzos.de.bind(lienzos);
    vi.spyOn(lienzos, 'de').mockImplementation((clave) =>
      clave === claveDeAna
        ? {
            guardar: (a, atras) => de(clave).guardar(a, atras),
            leer: () => de(clave).leer(),
            leerElDeshacer: () => Promise.reject(new Error('no')),
          }
        : de(clave),
    );
    const yo = empezar();
    await yo.cambiarDeDueno(null);

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect(estado().arrangement).toEqual(cancion('de-ana'));
    expect(estado().past).toEqual([]);
  });

  /**
   * Quien se registra a mitad de una canción lo hace para no perderla. Y se
   * borra de sin cuenta: si no, el siguiente que entrara sin cuenta la vería.
   */
  it('si no tenía, lo que se escribía se va con ella y deja de estar en sin cuenta', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('A medias');
    await pasar();

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['A medias']);
    expect((await guardadoDe(lienzos, ANA))?.parts.map((p) => p.name)).toEqual(['A medias']);
    expect(await guardadoDe(lienzos, null)).toBeNull();
  });

  it('con el lienzo vacío no hay nada que llevarse, y no se borra nada', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    const borrar = vi.spyOn(lienzos, 'borrar');

    await yo.cambiarDeDueno(ANA);

    expect(borrar).not.toHaveBeenCalled();
  });

  it('si leer la de la cuenta falla, se queda lo que había y se guarda en ella', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('A medias');
    await pasar();
    const claveDeAna = (await claveDelLienzo(ANA))!;
    const de = lienzos.de.bind(lienzos);
    vi.spyOn(lienzos, 'de').mockImplementation((clave) =>
      clave === claveDeAna
        ? {
            guardar: (a, atras) => de(clave).guardar(a, atras),
            leer: () => Promise.reject(new Error('no')),
            leerElDeshacer: () => Promise.reject(new Error('no')),
          }
        : de(clave),
    );

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['A medias']);
    expect((await de(claveDeAna).leer())?.parts.map((p) => p.name)).toEqual(['A medias']);
  });

  it('si borrar lo de sin cuenta falla, se entra igual', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('A medias');
    await pasar();
    vi.spyOn(lienzos, 'borrar').mockRejectedValue(new Error('cuota'));

    await yo.cambiarDeDueno(ANA);
    await pasar();

    expect((await guardadoDe(lienzos, ANA))?.parts.map((p) => p.name)).toEqual(['A medias']);
  });

  it('decir otra vez el mismo dueño no cambia nada', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    acciones().addPart('De Ana');

    await yo.cambiarDeDueno(ANA);

    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['De Ana']);
  });
});

/**
 * Fuera de https no hay `crypto.subtle` y una cuenta no tiene dónde guardar sin
 * escribir su correo en claro. Entonces vive lo que vive la pestaña, pero salir
 * sigue vaciando el lienzo.
 */
describe('sin crypto.subtle', () => {
  const original = globalThis.crypto;
  afterEach(() => {
    Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });
  });

  it('lo de una cuenta no se guarda, y salir vacía el lienzo igual', async () => {
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('Sin cuenta');
    await pasar();

    await yo.cambiarDeDueno(ANA);
    acciones().addPart('De Ana');
    await pasar();
    await yo.cambiarDeDueno(null);
    await pasar();

    // Lo de sin cuenta no se borró: no se ha llevado a ningún sitio.
    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['Sin cuenta']);
  });

  it('si la huella falla, el cambio se pierde y los siguientes siguen funcionando', async () => {
    Object.defineProperty(globalThis, 'crypto', {
      value: { subtle: { digest: () => Promise.reject(new Error('no')) } },
      configurable: true,
    });
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });

    await yo.cambiarDeDueno(BEA);
    acciones().addPart('De Bea');
    await pasar();

    expect((await guardadoDe(lienzos, BEA))?.parts.map((p) => p.name)).toEqual(['De Bea']);
  });
});

describe('al borrar la cuenta', () => {
  it('lo pendiente no se escribe, y el lienzo se vacía', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    acciones().addPart('De Ana');

    await yo.olvidar(ANA);
    await pasar();

    expect(estado().arrangement).toEqual(EMPTY_ARRANGEMENT);
    expect(await guardadoDe(lienzos, ANA)).toBeNull();
    // Y ya no guarda nada de nadie hasta que se vuelva a saber quién mira.
    acciones().addPart('Después');
    await pasar();
    expect(await guardadoDe(lienzos, ANA)).toBeNull();
  });

  it('olvidar otra cuenta no toca la de quien mira', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    acciones().addPart('De Ana');

    await yo.olvidar(BEA);

    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['De Ana']);
  });

  it('sin saber quién mira, olvidar no hace nada', async () => {
    const yo = empezar();
    acciones().addPart('Algo');

    await yo.olvidar(ANA);

    expect(estado().arrangement.parts.map((p) => p.name)).toEqual(['Algo']);
  });
});

describe('con otra pestaña de otro dueño', () => {
  function canalDePrueba() {
    const oyentes = new Set<(evento: MessageEvent) => void>();
    const canal = {
      postMessage: vi.fn(),
      addEventListener: (_: string, oyente: (evento: MessageEvent) => void) => oyentes.add(oyente),
      removeEventListener: (_: string, oyente: (evento: MessageEvent) => void) =>
        oyentes.delete(oyente),
    } as unknown as CanalEntrePestanas;
    const llega = (data: unknown) => {
      for (const oyente of oyentes) {
        oyente(new MessageEvent('message', { data }));
      }
    };
    return { canal, llega };
  }

  it('lo que cuenta una pestaña con cuenta no entra en la que no la tiene', async () => {
    const { canal, llega } = canalDePrueba();
    const yo = empezar(canal);
    await yo.cambiarDeDueno(null);
    await pasar();

    llega({ arrangement: cancion('de-ana'), clave: await claveDelLienzo(ANA) });
    expect(estado().arrangement).toEqual(EMPTY_ARRANGEMENT);

    llega({ arrangement: cancion('sin-cuenta'), clave: CLAVE_SIN_CUENTA });
    expect(estado().arrangement).toEqual(cancion('sin-cuenta'));
  });
});

describe('el guardado de un dueño', () => {
  /**
   * La lectura es asíncrona. Si llega después de cambiar de dueño, lo leído es
   * del de antes, y meterlo enseñaría su canción al siguiente.
   */
  it('lo que se lee después de dejarlo no entra', async () => {
    let soltarLaLectura: (a: Arrangement) => void = () => {};
    const lenta = new MemoriaDelLienzo();
    const dejar = guardarElLienzo(
      useArrangementStore,
      {
        guardar: (a) => lenta.guardar(a),
        leer: () => new Promise<Arrangement>((listo) => (soltarLaLectura = listo)),
        leerElDeshacer: async () => [],
      },
      null,
      0,
    );

    dejar();
    soltarLaLectura(cancion('de-antes'));
    await pasar();

    expect(estado().arrangement).toEqual(EMPTY_ARRANGEMENT);
  });

  it('terminar sin escribir lo pendiente no lo escribe, y escribiéndolo sí', async () => {
    const lienzo = new MemoriaDelLienzo();
    let dejar = guardarElLienzo(useArrangementStore, lienzo, null, 1_000);
    await pasar();
    acciones().addPart('Pendiente');

    await dejar.terminar(false);
    expect(await lienzo.leer()).toBeNull();

    dejar = guardarElLienzo(useArrangementStore, lienzo, null, 1_000);
    await pasar();
    acciones().addPart('Otra');
    await dejar.terminar(true);
    expect((await lienzo.leer())?.parts.map((p) => p.name)).toEqual(['Pendiente', 'Otra']);
  });
});

/**
 * Las capas grabadas son sonido de quien las grabó (adr/0278): se van cada vez
 * que el lienzo deja de ser el suyo.
 */
describe('las capas grabadas, al cambiar quién mira', () => {
  const grabar = () =>
    useCapas.getState().acciones.anadir({
      samples: new Float32Array(4),
      sampleRate: 48_000,
      segundos: 1,
      desfaseMs: 0,
      bpm: 100,
    });
  const cuantas = () => useCapas.getState().capas.length;

  afterEach(() => {
    useCapas.getState().acciones.vaciar();
  });

  it('al salir de una cuenta no se quedan para el siguiente', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    grabar();

    await yo.cambiarDeDueno(null);

    expect(cuantas()).toBe(0);
  });

  it('al entrar en una cuenta que ya tenía canción, las de sin cuenta se van con la suya', async () => {
    await lienzos.de((await claveDelLienzo(ANA))!).guardar(cancion('de-ana'));
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    grabar();

    await yo.cambiarDeDueno(ANA);

    expect(cuantas()).toBe(0);
  });

  it('si lo que se escribía se va con la cuenta, sus capas también', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(null);
    acciones().addPart('A medias');
    grabar();

    await yo.cambiarDeDueno(ANA);

    expect(cuantas()).toBe(1);
  });

  it('al borrar la cuenta se van', async () => {
    const yo = empezar();
    await yo.cambiarDeDueno(ANA);
    grabar();

    await yo.olvidar(ANA);

    expect(cuantas()).toBe(0);
  });
});

/**
 * Guardadas en el navegador (adr/0279), las capas esperan a su dueño bajo su
 * clave, como la canción.
 */
describe('las capas guardadas, al cambiar quién mira', () => {
  const grabar = () =>
    useCapas.getState().acciones.anadir({
      samples: new Float32Array([0.5]),
      sampleRate: 48_000,
      segundos: 1,
      desfaseMs: 0,
      bpm: 100,
    });
  const cuantas = () => useCapas.getState().capas.length;
  let guardadas: CapasEnMemoria;

  function empezarConCapas() {
    guardadas = new CapasEnMemoria();
    quienMira = guardarElLienzoDeQuienMira(
      useArrangementStore,
      lienzos,
      null,
      0,
      lasCapasDeQuienMira(useCapas, guardadas),
    );
    return quienMira;
  }

  afterEach(() => {
    useCapas.getState().acciones.vaciar();
  });

  it('las de una cuenta se quedan guardadas al salir y vuelven al entrar', async () => {
    const yo = empezarConCapas();
    await yo.cambiarDeDueno(ANA);
    grabar();

    await yo.cambiarDeDueno(null);
    expect(cuantas()).toBe(0);
    expect(await guardadas.leer((await claveDelLienzo(ANA))!)).toHaveLength(1);

    await yo.cambiarDeDueno(ANA);
    expect(cuantas()).toBe(1);
  });

  it('las de sin cuenta se van con la canción a la cuenta, y dejan de estar en sin cuenta', async () => {
    const yo = empezarConCapas();
    await yo.cambiarDeDueno(null);
    acciones().addPart('A medias');
    grabar();
    await pasar();

    await yo.cambiarDeDueno(ANA);

    expect(cuantas()).toBe(1);
    expect(await guardadas.leer((await claveDelLienzo(ANA))!)).toHaveLength(1);
    expect(await guardadas.leer(CLAVE_SIN_CUENTA)).toEqual([]);
  });

  it('al borrar la cuenta se borran también las guardadas', async () => {
    const yo = empezarConCapas();
    await yo.cambiarDeDueno(ANA);
    grabar();
    await pasar();

    await yo.olvidar(ANA);

    expect(cuantas()).toBe(0);
    expect(await guardadas.leer((await claveDelLienzo(ANA))!)).toEqual([]);
  });

  it('dejar de guardar el lienzo deja de guardar las capas', async () => {
    const yo = empezarConCapas();
    await yo.cambiarDeDueno(null);

    yo.dejar();
    await pasar();
    grabar();
    await pasar();

    expect(await guardadas.leer(CLAVE_SIN_CUENTA)).toEqual([]);
  });
});
