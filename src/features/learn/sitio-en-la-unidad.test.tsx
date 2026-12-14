// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { empezarLeccion, findUnit, leccionesDeLaUnidad, lessonNotes, seguir } from '@core/music';

import {
  apuntarSitio,
  leerSitio,
  olvidarSitio,
  retomar,
  sitioDe,
  useSitioGuardado,
} from './sitio-en-la-unidad';

const CLAVE = 'caos-ordenado:leccion:e1-notas';

/** La primera lección de la primera unidad: una tarjeta y una pregunta, alternadas. */
const APRENDE = leccionesDeLaUnidad(findUnit('e1-notas')!.unit, 0, 'major', lessonNotes)[0];

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Lo guardado viene de la pestaña, y la pestaña puede traer lo de otra versión
 * de la aplicación o algo escrito a mano: lo que no se entiende es empezar de cero.
 */
describe('leer por dónde iba', () => {
  it('nada guardado, o algo que no es un objeto, es nada', () => {
    expect(leerSitio(null)).toBeNull();
    expect(leerSitio('{roto')).toBeNull();
    expect(leerSitio('3')).toBeNull();
    expect(leerSitio('null')).toBeNull();
  });

  // El sitio de la unidad por momentos de antes no tenía lección: no se lee
  // como una, que saltaría a la tercera.
  it('sin una lección que exista, es nada', () => {
    expect(leerSitio(JSON.stringify({ momento: 2, pregunta: 4 }))).toBeNull();
    expect(leerSitio(JSON.stringify({ leccion: 3 }))).toBeNull();
  });

  it('se queda con los números que caben y descarta los demás', () => {
    expect(
      leerSitio(JSON.stringify({ leccion: 1, paso: 4, pendientes: [1, 2], fallada: 1 })),
    ).toEqual({ leccion: 1, paso: 4, pendientes: [1, 2], fallada: true });
    expect(
      leerSitio(JSON.stringify({ leccion: 0, paso: -1, pendientes: [1.5, 'a', 3], fallada: 'sí' })),
    ).toEqual({ leccion: 0, paso: 0, pendientes: [3], fallada: false });
    expect(leerSitio(JSON.stringify({ leccion: 2, pendientes: 'no' }))).toEqual({
      leccion: 2,
      paso: 0,
      pendientes: [],
      fallada: false,
    });
  });
});

describe('apuntarlo y olvidarlo', () => {
  it('se guarda con la fallada como número, y se olvida al terminar', () => {
    apuntarSitio('e1-notas', { leccion: 1, paso: 3, pendientes: [0], fallada: true });
    expect(JSON.parse(sessionStorage.getItem(CLAVE)!)).toEqual({
      leccion: 1,
      paso: 3,
      pendientes: [0],
      fallada: 1,
    });

    olvidarSitio('e1-notas');
    expect(sessionStorage.getItem(CLAVE)).toBeNull();
  });

  // Navegación privada estricta: sin almacenamiento se empieza por el principio,
  // y nada se rompe.
  it('sin almacenamiento no se rompe nada', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('no');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('no');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('no');
    });

    expect(() =>
      apuntarSitio('e1-notas', { leccion: 0, paso: 1, pendientes: [], fallada: false }),
    ).not.toThrow();
    expect(() => olvidarSitio('e1-notas')).not.toThrow();

    function Sitio() {
      return <p>{JSON.stringify(useSitioGuardado('e1-notas'))}</p>;
    }
    render(<Sitio />);
    expect(screen.getByText('null')).toBeTruthy();
  });

  it('en el servidor no hay nada guardado', () => {
    apuntarSitio('e1-notas', { leccion: 2, paso: 1, pendientes: [], fallada: false });
    function Sitio() {
      return <p>{JSON.stringify(useSitioGuardado('e1-notas'))}</p>;
    }
    expect(renderToString(<Sitio />)).toContain('null');
  });

  it('lo guardado se lee después de hidratar', () => {
    apuntarSitio('e1-notas', { leccion: 2, paso: 1, pendientes: [], fallada: false });
    function Sitio() {
      return <p>{useSitioGuardado('e1-notas')?.leccion}</p>;
    }
    render(<Sitio />);
    expect(screen.getByText('2')).toBeTruthy();
  });
});

/**
 * Se guardan posiciones en la lista de pasos, no textos: así, en otra tonalidad,
 * se retoma por el mismo paso (adr/0123).
 */
describe('retomar la lección', () => {
  it('lo de la primera vuelta es un número, y lo fallado, sus posiciones', () => {
    // Una tarjeta leída y la primera pregunta fallada: vuelve al final.
    let estado = seguir(empezarLeccion(APRENDE));
    estado = seguir(estado, false);

    const sitio = sitioDe(0, APRENDE.pasos, estado);
    expect(sitio).toEqual({ leccion: 0, paso: 2, pendientes: [1], fallada: true });

    const retomada = retomar(APRENDE.pasos, sitio);
    expect(retomada.cola.map((paso) => paso.id)).toEqual(estado.cola.map((paso) => paso.id));
    expect(retomada.hechos).toBe(estado.hechos);
    expect(retomada.fallados).toEqual([APRENDE.pasos[1]!.id]);
    expect(retomada.vueltas[APRENDE.pasos[1]!.id]).toBe(1);
  });

  it('lo fallado que ya se acertó no vuelve, pero la lección ya no sale sin fallos', () => {
    const retomada = retomar(APRENDE.pasos, { leccion: 0, paso: 4, pendientes: [], fallada: true });

    expect(retomada.cola).toHaveLength(APRENDE.pasos.length - 4);
    expect(retomada.fallados.length).toBeGreaterThan(0);
    // Lo pasado cuenta como a la primera: dos preguntas en los cuatro primeros.
    expect(retomada.aLaPrimera).toBe(2);
    expect(sitioDe(0, APRENDE.pasos, retomada).fallada).toBe(true);
  });

  // Otra tonalidad puede dar menos pasos que la del día que se guardó.
  it('lo que no cuadra con la lista de hoy se descarta', () => {
    const retomada = retomar(APRENDE.pasos, {
      leccion: 0,
      paso: 99,
      pendientes: [1, 50],
      fallada: false,
    });

    expect(retomada.cola.map((paso) => paso.id)).toEqual([APRENDE.pasos[1]!.id]);
    expect(retomada.aLaPrimera).toBe(
      APRENDE.pasos.filter((paso) => paso.clase === 'ejercicio').length - 1,
    );
  });
});
