// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { keySignature, pitchClassFromName } from '@core/music';

import { FiguraRitmica, Pentagrama, PentagramaDeRitmo } from './Pentagrama';

/**
 * El pentagrama de las preguntas de leer.
 *
 * Lo que se defiende no es que sea bonito —eso se mira— sino que **dibuje lo que
 * dice el dato**: la clave que toca, las líneas adicionales que hacen falta y ni
 * una más, las alteraciones delante, y que quien no ve el dibujo tenga el sitio
 * de la nota sin que se le diga cuál es.
 */
describe('el pentagrama para leer', () => {
  it('se anuncia como imagen con el sitio de la nota y no con su nombre', () => {
    render(
      <Pentagrama pentagrama={{ clave: 'sol', notas: [{ letter: 'C', alter: 0, octave: 4 }] }} />,
    );

    const dibujo = screen.getByRole('img');
    expect(dibujo).toHaveAccessibleName(
      'Pentagrama en clave de sol. Una nota en la primera línea adicional por debajo.',
    );
    expect(dibujo.getAttribute('aria-label')).not.toMatch(/\bDo\b|\bC\b/);
  });

  it('pinta la clave que se pide', () => {
    const { container, rerender } = render(<Pentagrama pentagrama={{ clave: 'sol', notas: [] }} />);
    expect(container.querySelector('[data-clave="sol"]')).not.toBeNull();
    expect(container.querySelector('[data-clave="fa"]')).toBeNull();

    rerender(<Pentagrama pentagrama={{ clave: 'fa', notas: [] }} />);
    expect(container.querySelector('[data-clave="fa"]')).not.toBeNull();
    // La cabeza y los dos puntos.
    expect(container.querySelectorAll('[data-clave="fa"] circle')).toHaveLength(3);
  });

  it('cinco líneas, y las adicionales justas por arriba y por abajo', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [
            { letter: 'G', alter: 0, octave: 4 }, // dentro: ninguna
            { letter: 'B', alter: 0, octave: 3 }, // debajo de la primera adicional
            { letter: 'C', alter: 0, octave: 6 }, // en la segunda por encima
            { letter: 'D', alter: 0, octave: 4 }, // debajo de la primera línea: ninguna
          ],
        }}
      />,
    );

    const adicionales = (indice: number) =>
      [...container.querySelectorAll(`[data-nota="${indice}"] [data-adicional]`)].map((linea) =>
        Number(linea.getAttribute('data-adicional')),
      );
    expect(adicionales(0)).toEqual([]);
    expect(adicionales(1)).toEqual([-2]);
    expect(adicionales(2)).toEqual([10, 12]);
    expect(adicionales(3)).toEqual([]);
    // Las cinco del pentagrama son las que no son de ninguna nota.
    expect(container.querySelectorAll('svg > line')).toHaveLength(5);
  });

  it('la alteración va delante de la nota, con su signo', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [
            { letter: 'F', alter: 1, octave: 4 },
            { letter: 'B', alter: -1, octave: 4 },
            { letter: 'F', alter: 2, octave: 5 },
            { letter: 'B', alter: -2, octave: 4 },
            { letter: 'E', alter: 0, octave: 4 },
          ],
        }}
      />,
    );

    const signos = [0, 1, 2, 3, 4].map(
      (indice) => container.querySelector(`[data-nota="${indice}"] text`)?.textContent ?? '',
    );
    expect(signos).toEqual(['♯', '♭', '×', '♭♭', '']);
  });

  it('la armadura, en el orden en que se escribe y en su sitio de la clave', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'fa',
          notas: [],
          armadura: keySignature(pitchClassFromName('Eb'), 'major'),
        }}
      />,
    );

    const signos = [...container.querySelectorAll('[data-armadura]')];
    expect(signos.map((signo) => signo.getAttribute('data-armadura'))).toEqual(['B', 'E', 'A']);
    expect(signos.every((signo) => signo.textContent === '♭')).toBe(true);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Pentagrama en clave de fa, con tres bemoles en la armadura.',
    );
  });

  it('con sostenidos, sostenidos', () => {
    const { container } = render(
      <Pentagrama
        pentagrama={{
          clave: 'sol',
          notas: [],
          armadura: keySignature(pitchClassFromName('D'), 'major'),
        }}
      />,
    );

    expect(
      [...container.querySelectorAll('[data-armadura]')].map((signo) => signo.textContent),
    ).toEqual(['♯', '♯']);
  });

  // Un pentagrama que se salga del hueco de la pregunta obliga a desplazar la
  // pantalla de lado en un teléfono.
  it('no pasa del ancho de su caja', () => {
    render(<Pentagrama pentagrama={{ clave: 'sol', notas: [] }} />);

    expect(screen.getByRole('img')).toHaveClass('max-w-full');
  });
});

const suena = (negras: number) => ({ negras, suena: true });
const calla = (negras: number) => ({ negras, suena: false });

/**
 * El ritmo en una línea: el dictado y las fichas de figura.
 *
 * Como arriba, se defiende que **dibuje lo que dice el dato**: cabeza hueca o
 * llena, plica, corchete o barra, el silencio que toca, el tresillo con su tres,
 * las barras de compás y el hueco de lo que falta.
 */
describe('el ritmo en una línea', () => {
  it('cabeza llena o hueca, plica y corchete según la figura', () => {
    const { container } = render(
      <PentagramaDeRitmo
        celdas={[
          { golpes: [suena(4)], nombre: 'redonda' },
          { golpes: [suena(2)], nombre: 'blanca' },
          { golpes: [suena(1)], nombre: 'negra' },
          { golpes: [suena(0.5)], nombre: 'corchea' },
          { golpes: [suena(0.25)], nombre: 'semicorchea' },
        ]}
      />,
    );
    const golpe = (n: number) => container.querySelector(`[data-golpe="${n}"]`)!;
    expect(golpe(4).querySelector('ellipse')).toHaveAttribute('fill', 'none');
    expect(golpe(4).querySelector('line')).toBeNull();
    expect(golpe(2).querySelector('ellipse')).toHaveAttribute('fill', 'none');
    expect(golpe(2).querySelector('line')).not.toBeNull();
    expect(golpe(1).querySelector('ellipse')).toHaveAttribute('fill', 'currentColor');
    expect(golpe(1).querySelectorAll('[data-corchete]')).toHaveLength(0);
    expect(golpe(0.5).querySelectorAll('[data-corchete]')).toHaveLength(1);
    expect(golpe(0.25).querySelectorAll('[data-corchete]')).toHaveLength(2);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Ritmo: redonda, blanca, negra, corchea, semicorchea',
    );
  });

  it('lo partido dentro de una parte va con barra, y el tresillo lleva su tres', () => {
    const { container } = render(
      <PentagramaDeRitmo
        celdas={[
          { golpes: [suena(0.5), suena(0.5)], nombre: 'dos corcheas' },
          { golpes: [suena(1 / 3), suena(1 / 3), suena(1 / 3)], nombre: 'tresillo' },
          { golpes: [suena(0.25), suena(0.25), suena(0.5)], nombre: 'dos semicorcheas y corchea' },
          { golpes: [suena(0.5), suena(0.25), suena(0.25)], nombre: 'corchea y dos semicorcheas' },
          {
            golpes: [suena(0.25), suena(0.5), suena(0.25)],
            nombre: 'semicorchea, corchea, semicorchea',
          },
        ]}
      />,
    );
    const barras = container.querySelectorAll('[data-barra]');
    expect(barras).toHaveLength(5);
    expect(container.querySelectorAll('[data-corchete]')).toHaveLength(0);
    expect(barras[1]!.querySelector('text')).toHaveTextContent('3');
    expect(barras[0]!.querySelector('text')).toBeNull();
    // Dos semicorcheas juntas llevan una segunda barra entera; una suelta, un trozo.
    expect(barras[2]!.querySelectorAll('rect')).toHaveLength(2);
    expect(barras[3]!.querySelectorAll('rect')).toHaveLength(2);
    expect(barras[4]!.querySelectorAll('rect')).toHaveLength(3);
  });

  it('una corchea entre negras va con su corchete, y un silencio corta la barra', () => {
    const { container } = render(
      <PentagramaDeRitmo
        celdas={[
          { golpes: [suena(0.5), suena(1), suena(0.5)], nombre: 'síncopa' },
          { golpes: [calla(0.5), suena(0.5)], nombre: 'contratiempo' },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-barra]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-corchete]')).toHaveLength(3);
    expect(container.querySelector('[data-silencio="0.5"]')).not.toBeNull();
  });

  it('cada silencio con su forma, también con puntillo', () => {
    const { container } = render(
      <PentagramaDeRitmo
        celdas={[4, 2, 1, 0.5, 0.25, 1.5].map((n) => ({
          golpes: [calla(n)],
          nombre: `silencio ${n}`,
        }))}
      />,
    );
    const silencio = (n: number) => container.querySelector(`[data-silencio="${n}"]`)!;
    expect(silencio(4).querySelectorAll('rect')).toHaveLength(1);
    expect(silencio(2).querySelectorAll('rect')).toHaveLength(1);
    expect(silencio(1).querySelectorAll('path')).toHaveLength(1);
    expect(silencio(0.5).querySelectorAll('circle')).toHaveLength(1);
    expect(silencio(0.25).querySelectorAll('circle')).toHaveLength(2);
    // El de negra con puntillo: el zigzag y su punto.
    expect(silencio(1.5).querySelectorAll('path')).toHaveLength(1);
    expect(silencio(1.5).querySelectorAll('circle')).toHaveLength(1);
  });

  it('la negra con puntillo lleva su punto', () => {
    const { container } = render(
      <PentagramaDeRitmo celdas={[{ golpes: [suena(1.5), suena(0.5)], nombre: 'puntillo' }]} />,
    );
    expect(container.querySelector('[data-golpe="1.5"] circle')).not.toBeNull();
  });

  it('con compás: barras entre compases, doble barra al final y el hueco de lo que falta', () => {
    const { container, rerender } = render(
      <PentagramaDeRitmo
        pulsos={2}
        compases={2}
        celdas={[
          { golpes: [suena(2)], nombre: 'blanca' },
          { golpes: [suena(1)], nombre: 'negra' },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-barra-de-compas]')).toHaveLength(1);
    expect(container.querySelector('[data-doble-barra]')).not.toBeNull();
    expect(container.querySelector('[data-hueco]')).toHaveAttribute('data-hueco', '1');
    expect(screen.getByRole('img')).toHaveAccessibleName('Ritmo: blanca, negra. Faltan 1 negras.');

    rerender(
      <PentagramaDeRitmo
        pulsos={2}
        celdas={[{ golpes: [suena(2)], nombre: 'blanca' }]}
        etiqueta="Lo que has escrito"
      />,
    );
    expect(container.querySelector('[data-hueco]')).toBeNull();
    // El último compás no lleva barra sencilla: lleva la doble.
    expect(container.querySelectorAll('[data-barra-de-compas]')).toHaveLength(0);
    expect(screen.getByRole('img')).toHaveAccessibleName('Lo que has escrito');
  });

  it('lo corregido lleva marca con forma: círculo bien, rombo mal, y su color', () => {
    const { container } = render(
      <PentagramaDeRitmo
        celdas={[
          { golpes: [suena(1)], nombre: 'negra', marca: 'bien' },
          { golpes: [suena(1)], nombre: 'negra', marca: 'mal' },
          { golpes: [suena(1)], nombre: 'negra' },
        ]}
      />,
    );
    const celda = (i: number) => container.querySelector(`[data-celda="${i}"]`)!;
    expect(celda(0)).toHaveClass('text-tube-bright');
    expect(celda(0).querySelector('circle[data-marca="bien"]')).not.toBeNull();
    expect(celda(1)).toHaveClass('text-oxblood-bright');
    expect(celda(1).querySelector('rect[data-marca="mal"]')).not.toBeNull();
    expect(celda(2)).not.toHaveAttribute('class');
  });

  it('una figura para una ficha va callada: la ficha ya se llama como ella', () => {
    const { container } = render(<FiguraRitmica golpes={[suena(1.5)]} className="h-12" />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveClass('h-12');
    // Junta: el puntillo cabe sin estirar la figura por lo que dura.
    expect(Number(svg.getAttribute('width'))).toBeLessThan(40);
  });
});
