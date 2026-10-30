// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CLAVE_TEMA,
  elegirTema,
  GUION_TEMA,
  suscribirseAlTema,
  temaDelSistema,
  temaElegido,
  temaEnServidor,
  temaGuardado,
} from './theme';

/**
 * Un sistema de mentira: jsdom no trae `matchMedia`. Dice si el sistema está en
 * claro y deja cambiarlo con la página abierta, avisando a quien escuche.
 */
function sistemaEn(claro: boolean) {
  const oyentes = new Set<() => void>();
  const consulta = {
    matches: claro,
    addEventListener: (_: string, oyente: () => void) => oyentes.add(oyente),
    removeEventListener: (_: string, oyente: () => void) => oyentes.delete(oyente),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => consulta),
  );
  return {
    oyentes,
    cambiarA(nuevo: boolean) {
      consulta.matches = nuevo;
      for (const oyente of oyentes) {
        oyente();
      }
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Sin haber elegido nada', () => {
  it('manda el sistema: en claro, claro', () => {
    sistemaEn(true);
    expect(temaGuardado()).toBeNull();
    expect(temaElegido()).toBe('claro');
  });

  it('y en oscuro, oscuro', () => {
    sistemaEn(false);
    expect(temaElegido()).toBe('oscuro');
  });

  // Un navegador sin `matchMedia` no puede decir qué quiere: sale el de partida.
  it('sin forma de preguntar al sistema, el oscuro de partida', () => {
    expect(temaDelSistema()).toBe('oscuro');
    expect(temaElegido()).toBe('oscuro');
  });

  it('un valor raro guardado a mano no cuenta como elección', () => {
    sistemaEn(true);
    localStorage.setItem(CLAVE_TEMA, 'fucsia');
    expect(temaGuardado()).toBeNull();
    expect(temaElegido()).toBe('claro');
  });

  // Lo que pasa al pintar en el servidor: no hay ni almacén que leer.
  it('sin localStorage no hay nada elegido', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(temaGuardado()).toBeNull();
  });

  it('y elegir sin documento solo lo recuerda', () => {
    vi.stubGlobal('document', undefined);
    expect(() => elegirTema('claro')).not.toThrow();
    vi.unstubAllGlobals();
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('claro');
  });

  it('en el servidor se pinta el de partida', () => {
    expect(temaEnServidor()).toBe('oscuro');
  });
});

describe('Elegido a mano', () => {
  it('el claro se escribe en el documento y se recuerda', () => {
    sistemaEn(false);
    elegirTema('claro');

    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('claro');
    expect(temaElegido()).toBe('claro');
  });

  /**
   * El oscuro **se guarda**, no se borra: sin nada guardado manda el sistema, y
   * quien pidió oscuro con el sistema en claro tiene que seguir en oscuro.
   */
  it('el oscuro también se guarda, y gana al sistema en claro', () => {
    sistemaEn(true);
    elegirTema('oscuro');

    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('oscuro');
    expect(temaElegido()).toBe('oscuro');
  });
});

/**
 * El guion que corre antes de pintar. Si deja de poner el atributo, vuelve el
 * destello: el HTML se pinta oscuro y React lo cambia a claro un instante
 * después, que es un cuarto de segundo de pantalla negra para quien está en claro.
 */
describe('El guion antidestello', () => {
  // Es lo que hace el navegador con el `<script>` del `<head>`.
  const correr = () => new Function(GUION_TEMA)();

  it('aplica el tema guardado sin esperar a React, aunque el sistema diga otro', () => {
    sistemaEn(false);
    localStorage.setItem(CLAVE_TEMA, 'claro');
    correr();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });

  it('sin nada guardado pone el del sistema', () => {
    sistemaEn(true);
    correr();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });

  it('y sigue al sistema si cambia con la página abierta', () => {
    const sistema = sistemaEn(false);
    correr();
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');

    sistema.cambiarA(true);
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });

  it('pero no si ya se había elegido', () => {
    const sistema = sistemaEn(false);
    correr();
    elegirTema('oscuro');

    sistema.cambiarA(true);
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
  });

  it('sin matchMedia pone el oscuro de partida y no revienta', () => {
    expect(correr).not.toThrow();
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
  });

  it('con una consulta que no sabe escuchar, pone el tema y ya', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(correr).not.toThrow();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });

  it('sin poder leer lo guardado, el del sistema', () => {
    sistemaEn(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    correr();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });
});

describe('quien se entera de un cambio', () => {
  it('el conmutador y el guion no se conocen: se avisa por suscripcion', () => {
    const avisos: number[] = [];
    const dejar = suscribirseAlTema(() => avisos.push(1));

    elegirTema('claro');
    elegirTema('oscuro');

    expect(avisos).toHaveLength(2);
    dejar();
  });

  it('tambien cuando cambia el sistema, y deja de escucharlo al darse de baja', () => {
    const sistema = sistemaEn(false);
    const avisos: number[] = [];
    const dejar = suscribirseAlTema(() => avisos.push(1));

    sistema.cambiarA(true);
    expect(avisos).toHaveLength(1);

    dejar();
    expect(sistema.oyentes.size).toBe(0);
  });

  it('quien se da de baja deja de recibir avisos', () => {
    const avisos: number[] = [];
    const dejar = suscribirseAlTema(() => avisos.push(1));

    dejar();
    elegirTema('claro');

    expect(avisos).toHaveLength(0);
  });

  it('darse de baja dos veces no afecta a los demas', () => {
    const otros: number[] = [];
    const dejar = suscribirseAlTema(() => undefined);
    suscribirseAlTema(() => otros.push(1));

    dejar();
    dejar();
    elegirTema('claro');

    expect(otros).toHaveLength(1);
  });
});

describe('cuando el navegador no deja guardar', () => {
  it('se cambia igual, solo que no se recuerda', () => {
    // Pasa en navegación privada y con las cookies de terceros bloqueadas. Que
    // reviente por no poder recordar una preferencia sería dejar sin tema a
    // quien solo quería mirar la rueda.
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => elegirTema('claro')).not.toThrow();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
  });

  it('y leer lo que no se puede leer cae en el sistema', () => {
    sistemaEn(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(temaElegido()).toBe('claro');
  });
});
