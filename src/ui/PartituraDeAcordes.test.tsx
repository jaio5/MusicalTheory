// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { acordeDeCifrado, digitarAcordes, PATRONES, type Tablatura } from '@core/instrument';

import {
  anchoDelPulsoEscrito,
  colocarCabezas,
  columnasDeAlteraciones,
  PartituraDeAcordes,
} from './PartituraDeAcordes';

/**
 * La partitura de solo lectura de las ideas.
 *
 * Se defiende que escriba lo que dice el dato: una figura por acorde o por
 * golpe, silencios donde la mano no toca, la clave con el ocho cuando son las
 * notas de la guitarra, las segundas al otro lado de la plica y las alteraciones
 * sin pisarse.
 */

const tab = (...acordes: [string, number][]) =>
  digitarAcordes(acordes.map(([cifrado, pulsos]) => acordeDeCifrado(cifrado, pulsos)!));

const sinFormas = (tablatura: Tablatura): Tablatura => ({
  ...tablatura,
  acordes: tablatura.acordes.map((acorde) => ({ ...acorde, trastes: null })),
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('la partitura de los acordes', () => {
  it('se anuncia como imagen, con las notas dichas', () => {
    render(
      <PartituraDeAcordes numeracion="conservatorio" tablatura={tab(['C', 4])} patron={null} />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Partitura en clave de sol, una octava por encima de lo que suena, como se escribe la guitarra. Compás 1: C, redonda: C3 E3 G3 C4 E4.',
    );
  });

  it('en bloques, una figura por acorde con su cifrado; ligada si cruza la barra', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['C', 2], ['G', 4])}
        patron={null}
      />,
    );
    const figuras = container.querySelectorAll('[data-figura]');
    expect([...figuras].map((f) => f.getAttribute('data-figura'))).toEqual(['2', '2', '2']);
    expect(container.querySelectorAll('[data-ligadura]').length).toBeGreaterThan(0);
    // El cifrado, una vez por acorde.
    const cifrados = [...container.querySelectorAll('[data-figura] text.font-display')].map(
      (t) => t.textContent,
    );
    expect(cifrados).toEqual(['C', 'G']);
    // Y el último compás, a medias, se llena de silencio.
    expect(container.querySelector('[data-silencio="2"]')).not.toBeNull();
  });

  it('con el rasgueo: una figura por golpe, silencios entre medias y corchetes', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['Am', 4])}
        patron={PATRONES.skank}
      />,
    );
    expect(container.querySelectorAll('[data-figura]')).toHaveLength(2);
    expect(container.querySelector('[data-silencio="1"]')).not.toBeNull();
    expect(container.querySelector('[data-silencio="0.5"]')).not.toBeNull();
    expect(container.querySelector('[data-silencio="0.25"]')).not.toBeNull();
    // Una semicorchea lleva dos corchetes.
    for (const semicorchea of container.querySelectorAll('[data-figura="0.25"]')) {
      expect(semicorchea.querySelectorAll('path')).toHaveLength(2);
    }
  });

  it('las figuras con puntillo, y los silencios de redonda y de blanca', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['D', 1.5], ['A', 6.5])}
        patron={null}
      />,
    );
    // Negra con puntillo: cada cabeza con su punto (D xx0232, cuatro notas).
    expect(container.querySelectorAll('[data-figura="1.5"] circle')).toHaveLength(4);
    const vacio = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={{ ...tab(['C', 4]), compases: 2 }}
        patron={null}
      />,
    );
    expect(vacio.container.querySelector('[data-silencio="4"] rect')).not.toBeNull();
  });

  it('un hueco de tres pulsos son dos silencios, de negra y de blanca, y no uno con puntillo', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={{ ...tab(['C', 1]), compases: 1 }}
        patron={null}
      />,
    );
    // Del 1 al 4: el silencio se cuenta por pulsos, negra y blanca.
    expect(container.querySelector('[data-silencio="1"]')).not.toBeNull();
    expect(container.querySelector('[data-silencio="2"] rect')).not.toBeNull();
  });

  it('con las digitaciones, la clave lleva el ocho; en posición cerrada, no', () => {
    const { container, rerender } = render(
      <PartituraDeAcordes numeracion="conservatorio" tablatura={tab(['C', 4])} patron={null} />,
    );
    expect(container.querySelector('[data-octava]')).not.toBeNull();
    rerender(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={sinFormas(tab(['C', 4]))}
        patron={null}
      />,
    );
    expect(container.querySelector('[data-octava]')).toBeNull();
  });

  it('las notas graves de la guitarra llevan sus líneas adicionales', () => {
    const { container } = render(
      <PartituraDeAcordes numeracion="conservatorio" tablatura={tab(['E', 4])} patron={null} />,
    );
    // El Mi de la sexta, escrito E3: tres adicionales por debajo.
    expect(container.querySelectorAll('[data-adicional]')).toHaveLength(3);
  });

  it('las notas agudas también, y la plica hacia abajo', () => {
    const agudo = sinFormas(tab(['A', 4]));
    const muyArriba: Tablatura = {
      ...agudo,
      acordes: [{ ...agudo.acordes[0]!, trastes: [null, null, null, null, 10, 12] }],
    };
    const { container } = render(
      <PartituraDeAcordes numeracion="conservatorio" tablatura={muyArriba} patron={null} />,
    );
    expect(container.querySelectorAll('[data-adicional]').length).toBeGreaterThan(0);
  });

  it('la segunda arriba del pentagrama va a la izquierda de la plica, que baja, y alarga la adicional', () => {
    const base = tab(['Asus2', 4]);
    // La en la segunda cuerda al 10 y Si en la primera al 7: A5 y B5, escritos.
    const arriba: Tablatura = {
      ...base,
      acordes: [{ ...base.acordes[0]!, trastes: [null, null, null, null, 10, 7] }],
    };
    const { container } = render(
      <PartituraDeAcordes numeracion="conservatorio" tablatura={arriba} patron={null} />,
    );
    const adicional = container.querySelector('[data-adicional="10"]')!;
    const xs = [...container.querySelectorAll('[data-figura] ellipse')].map((e) =>
      Number(e.getAttribute('cx')),
    );
    expect(Number(adicional.getAttribute('x1'))).toBeLessThan(Math.min(...xs) - 4);
  });

  it('con puntillo y una segunda, el punto va detrás de la cabeza apartada', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={sinFormas(tab(['Csus2', 1.5], ['C', 2.5]))}
        patron={null}
      />,
    );
    const figura = container.querySelector('[data-figura="1.5"]')!;
    const cabezas = [...figura.querySelectorAll('ellipse')].map((e) =>
      Number(e.getAttribute('cx')),
    );
    const puntos = [...figura.querySelectorAll('circle')].map((c) => Number(c.getAttribute('cx')));
    expect(Math.min(...puntos)).toBeGreaterThan(Math.max(...cabezas));
  });

  it('las alteraciones y la segunda que va al otro lado de la plica', () => {
    // Csus2 en cerrada: C D G, con el Re pegado al Do.
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={sinFormas(tab(['Csus2', 2], ['F#', 2]))}
        patron={null}
      />,
    );
    const csus2 = container.querySelectorAll('[data-figura]')[0]!;
    const xs = [...csus2.querySelectorAll('ellipse')].map((e) => e.getAttribute('cx'));
    expect(new Set(xs).size).toBe(2);
    const fsost = container.querySelectorAll('[data-figura]')[1]!;
    expect([...fsost.querySelectorAll('text')].map((t) => t.textContent)).toContain('♯');
  });

  it('el doble sostenido se escribe con el aspa, y el becuadro cuando vuelve la natural', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={sinFormas(tab(['E7#9', 1], ['Db', 1], ['D', 1], ['Bbm', 1]))}
        patron={null}
      />,
    );
    const textos = [...container.querySelectorAll('[data-figura] text')].map((t) => t.textContent);
    expect(textos).toContain('×');
    expect(textos).toContain('♮');
    expect(textos).toContain('♭');
  });

  it('el swing se dice encima', () => {
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['E7', 4])}
        patron={PATRONES.shuffle}
      />,
    );
    expect(container.querySelector('[data-swing]')).toHaveTextContent('Con swing');
  });

  it('se parte en sistemas al medir la caja', () => {
    const avisos: ((entradas: unknown) => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(aviso: (entradas: unknown) => void) {
          avisos.push(aviso);
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['C', 4], ['G', 4], ['Am', 4], ['F', 4])}
        patron={null}
      />,
    );
    expect(container.querySelectorAll('[data-sistema]')).toHaveLength(2);
    act(() => avisos.forEach((aviso) => aviso([{ contentRect: { width: 1400 } }])));
    expect(container.querySelectorAll('[data-sistema]')).toHaveLength(1);
    act(() => avisos.forEach((aviso) => aviso([{ contentRect: { width: 200 } }])));
    expect(container.querySelectorAll('[data-sistema]')).toHaveLength(4);
  });

  // En Ideas va al lado de la tablatura, que pinta el cifrado a 16: aquí salía a 13
  // porque la hoja se encogía para meter más compases por sistema.
  it.each([630, 900, 1400])('a %i de ancho, el cifrado se ve a 16 px', (ancho) => {
    const avisos: ((entradas: unknown) => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(aviso: (entradas: unknown) => void) {
          avisos.push(aviso);
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <PartituraDeAcordes
        numeracion="conservatorio"
        tablatura={tab(['C', 4], ['G', 4], ['Am', 4], ['F', 4])}
        patron={PATRONES.rock}
      />,
    );
    act(() => avisos.forEach((aviso) => aviso([{ contentRect: { width: ancho } }])));
    const svg = container.querySelector('svg')!;
    const escala =
      Number(svg.getAttribute('width')) / Number(svg.getAttribute('viewBox')!.split(' ')[2]);
    const cuerpo = Number(container.querySelector('text.font-display')!.getAttribute('font-size'));
    expect(cuerpo * escala).toBeCloseTo(16, 5);
  });
});

describe('el grabado del acorde', () => {
  it('la segunda va al otro lado de la plica, y la siguiente vuelve a su sitio', () => {
    expect(colocarCabezas([0, 1, 2], true)).toEqual([
      { paso: 0, fuera: false },
      { paso: 1, fuera: true },
      { paso: 2, fuera: false },
    ]);
    // Con la plica hacia abajo se cuenta desde arriba.
    expect(colocarCabezas([5, 6], false)).toEqual([
      { paso: 6, fuera: false },
      { paso: 5, fuera: true },
    ]);
  });

  it('las alteraciones a menos de una sexta se apartan a otra columna', () => {
    expect(columnasDeAlteraciones([0, 2, 9])).toEqual([1, 0, 0]);
    expect(columnasDeAlteraciones([0, 8])).toEqual([0, 0]);
  });

  it('el pulso crece con la figura más corta, y en negras no baja de 34', () => {
    const figura = (duracion: number) => ({
      inicio: 0,
      duracion,
      notas: [],
      cifrado: null,
      ligada: false,
      mano: null,
    });
    expect(anchoDelPulsoEscrito([])).toBe(34);
    expect(anchoDelPulsoEscrito([figura(1)])).toBe(34);
    // Cuatro semicorcheas por pulso, cada una con su cabeza y el hueco de su alteración.
    expect(anchoDelPulsoEscrito([figura(0.25)])).toBeGreaterThan(100);
  });
});
