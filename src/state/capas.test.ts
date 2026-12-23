import { beforeEach, describe, expect, it } from 'vitest';

import { AJUSTE_MAX_MS, MAX_CAPAS } from '@core/music';

import { capasQueSuenan, nivelesDeLasCapas, useCapas, vaAlTempo, type CapaGrabada } from './capas';

/**
 * Las capas de la pestaña: cuántas caben, cómo se llaman y qué se le dice al
 * reproductor de cada una.
 */

const grabada = (bpm = 100): CapaGrabada => ({
  samples: new Float32Array(10),
  sampleRate: 48_000,
  segundos: 12,
  desfaseMs: 2400,
  bpm,
});

const acciones = () => useCapas.getState().acciones;
const capas = () => useCapas.getState().capas;

beforeEach(() => {
  acciones().vaciar();
});

describe('guardar una capa', () => {
  it('entra sonando, a todo volumen y sin mover', () => {
    expect(acciones().anadir(grabada())).toBe(true);

    expect(capas()).toHaveLength(1);
    expect(capas()[0]).toMatchObject({ nombre: 'Capa 1', volumen: 1, suena: true, ajusteMs: 0 });
  });

  it('caben las que caben, y la que no cabe se dice', () => {
    for (let i = 0; i < MAX_CAPAS; i += 1) {
      acciones().anadir(grabada());
    }

    expect(acciones().anadir(grabada())).toBe(false);
    expect(capas()).toHaveLength(MAX_CAPAS);
  });

  it('el nombre es el primer numero libre, y los ids no se repiten', () => {
    acciones().anadir(grabada());
    acciones().anadir(grabada());
    acciones().quitar(capas()[0]!.id);
    acciones().anadir(grabada());

    expect(capas().map((capa) => capa.nombre)).toEqual(['Capa 2', 'Capa 1']);
    expect(new Set(capas().map((capa) => capa.id)).size).toBe(2);
  });
});

describe('mezclarlas', () => {
  it('el volumen se queda entre cero y uno, y lo que no es un numero no lo mueve', () => {
    acciones().anadir(grabada());
    const { id } = capas()[0]!;

    acciones().ponerVolumen(id, 0.4);
    expect(capas()[0]!.volumen).toBe(0.4);
    acciones().ponerVolumen(id, 7);
    expect(capas()[0]!.volumen).toBe(1);
    acciones().ponerVolumen(id, -1);
    expect(capas()[0]!.volumen).toBe(0);
    acciones().ponerVolumen(id, Number.NaN);
    expect(capas()[0]!.volumen).toBe(0);
  });

  it('callar una no toca a las otras ni pierde su volumen', () => {
    acciones().anadir(grabada());
    acciones().anadir(grabada());
    const [una, otra] = capas();
    acciones().ponerVolumen(una!.id, 0.5);

    acciones().alternar(una!.id);

    expect(nivelesDeLasCapas(capas())).toEqual({ [una!.id]: 0, [otra!.id]: 1 });
    acciones().alternar(una!.id);
    expect(nivelesDeLasCapas(capas())[una!.id]).toBe(0.5);
  });

  it('moverla a mano tiene tope', () => {
    acciones().anadir(grabada());
    acciones().ajustar(capas()[0]!.id, 5000);

    expect(capas()[0]!.ajusteMs).toBe(AJUSTE_MAX_MS);
  });
});

describe('lo que se le dice al reproductor', () => {
  it('cada capa entra donde cae su compas uno, con lo movido a mano', () => {
    acciones().anadir(grabada());
    acciones().ajustar(capas()[0]!.id, 20);

    expect(capasQueSuenan(capas(), 100, 0)[0]).toMatchObject({ entraMs: -2380, nivel: 1 });
    // Con un compás de entrada delante, se corre con la canción.
    expect(capasQueSuenan(capas(), 100, 2400)[0]!.entraMs).toBe(20);
  });

  it('la callada se programa a cero, para poder encenderla a mitad', () => {
    acciones().anadir(grabada());
    acciones().alternar(capas()[0]!.id);

    expect(capasQueSuenan(capas(), 100, 0)).toMatchObject([{ nivel: 0 }]);
  });

  it('la grabada a otro tempo no suena', () => {
    acciones().anadir(grabada(90));

    expect(vaAlTempo(capas()[0]!, 100)).toBe(false);
    expect(capasQueSuenan(capas(), 100, 0)).toEqual([]);
    expect(capasQueSuenan(capas(), 90, 0)).toHaveLength(1);
  });
});

describe('las guardadas de quien mira', () => {
  it('se ponen en lugar de las que hubiera, sin pasar de las que caben', () => {
    acciones().anadir(grabada());
    const guardadas = Array.from({ length: MAX_CAPAS + 1 }, (_, i) => ({
      ...capas()[0]!,
      id: `guardada-${i}`,
    }));

    acciones().poner(guardadas);

    expect(capas()).toHaveLength(MAX_CAPAS);
    expect(capas()[0]!.id).toBe('guardada-0');
  });

  it('si no se pueden guardar, queda dicho hasta que se retire', () => {
    expect(useCapas.getState().noSeGuardan).toBe(false);
    acciones().avisarDeQueNoSeGuardan(true);
    expect(useCapas.getState().noSeGuardan).toBe(true);
    acciones().avisarDeQueNoSeGuardan(false);
  });
});
