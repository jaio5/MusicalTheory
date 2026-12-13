// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { Vacio } from './Vacio';

describe('lo que se ve cuando no hay nada', () => {
  it('con todo: icono, título, texto y acción', () => {
    render(
      <Vacio
        icono={<svg data-testid="dibujo" />}
        titulo="Falta la tonalidad"
        accion={<button>Elegir</button>}
      >
        Elígela y seguimos.
      </Vacio>,
    );

    expect(screen.getByText('Falta la tonalidad')).toBeInTheDocument();
    expect(screen.getByText('Elígela y seguimos.')).toBeInTheDocument();
    expect(screen.getByTestId('dibujo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir' })).toBeInTheDocument();
  });

  it('la acción ocupa todo el ancho: en una columna centrada encogía a su contenido', () => {
    // Los cuatro botones de EmpezarPorTonalidad se quedaban en 42 px y salían
    // montados. Que el envoltorio sea `w-full` es lo que les da donde repartirse.
    render(<Vacio titulo="Falta" accion={<button>Elegir</button>} />);

    const envoltorio = screen.getByRole('button', { name: 'Elegir' }).parentElement!;
    expect(envoltorio).toHaveClass('w-full', 'justify-center', 'mt-1');
  });

  it('discreto: sin margen en la acción, y sin icono ni texto si no se dan', () => {
    const { container } = render(
      <Vacio tono="discreto" titulo="Nada" accion={<a href="https://ejemplo.test/x">Ir</a>} />,
    );

    expect(screen.getByRole('link', { name: 'Ir' }).parentElement).not.toHaveClass('mt-1');
    expect(screen.getByRole('link', { name: 'Ir' }).parentElement).toHaveClass('w-full');
    expect(container.querySelector('[aria-hidden]')).toBeNull();
  });

  it('discreto con icono y texto: todo más pequeño', () => {
    const { container } = render(
      <Vacio tono="discreto" icono={<svg />} titulo="Nada">
        Aún no hay nada.
      </Vacio>,
    );

    // Más pequeño el dibujo y el título, **la explicación no**: es justo lo que
    // hay que leer, y va al cuerpo como cualquier párrafo (adr/0122).
    expect(container.querySelector('[aria-hidden]')).toHaveClass('size-11');
    expect(screen.getByText('Aún no hay nada.')).not.toHaveClass('text-sm');
    expect(screen.getByText('Nada')).toHaveClass('text-base');
  });

  it('sin acción no pinta envoltorio', () => {
    const { container } = render(<Vacio titulo="Nada" />);
    expect(container.firstElementChild!.querySelector('div')).toBeNull();
  });
});

/**
 * **Veinte palabras como mucho** en el texto de un vacío
 * ([adr/0142](../../docs/adr/0142-menos-chapa.md)).
 *
 * El vacío dice qué falta y dónde se pone; lo que cuenta cómo funciona la
 * pantalla entera no cabe aquí. «La canción está en blanco» llevaba cuarenta
 * palabras debajo —cómo se crea una parte, cómo se arrastra, cómo se estira, cómo
 * se escucha— en el sitio donde quien acaba de llegar busca **una** cosa que
 * hacer. Se cuenta lo que se escribe entre `<Vacio>` y `</Vacio>`; lo que va
 * entre llaves es dato y no se cuenta.
 */
describe('el texto de un vacío', () => {
  const TOPE = 20;

  // Sin excepciones: ningún vacío pasa del tope, y uno nuevo que pase falla aquí.

  /** Las palabras de lo que se escribe dentro de cada `<Vacio>`, fichero a fichero. */
  function palabrasDeLosVacios(): ReadonlyArray<{ ruta: string; palabras: number }> {
    const raiz = join(process.cwd(), 'src');
    const salida: Array<{ ruta: string; palabras: number }> = [];

    const contar = (ruta: string) => {
      const fuente = ts.createSourceFile(
        ruta,
        readFileSync(ruta, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const recorrer = (nodo: ts.Node) => {
        if (ts.isJsxElement(nodo) && nodo.openingElement.tagName.getText(fuente) === 'Vacio') {
          const texto = nodo.children
            .filter(ts.isJsxText)
            .map((hijo) => hijo.getText(fuente))
            .join(' ');
          salida.push({
            ruta: ruta.replace(raiz, 'src'),
            palabras: texto.split(/\s+/).filter((palabra) => /\p{L}/u.test(palabra)).length,
          });
        }
        ts.forEachChild(nodo, recorrer);
      };
      recorrer(fuente);
    };

    const recorrerDirectorio = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const ruta = join(dir, entrada.name);
        if (entrada.isDirectory()) {
          recorrerDirectorio(ruta);
        } else if (entrada.name.endsWith('.tsx') && !entrada.name.includes('.test.')) {
          contar(ruta);
        }
      }
    };
    recorrerDirectorio(raiz);
    return salida;
  }

  it(`no pasa de ${TOPE} palabras`, () => {
    const vacios = palabrasDeLosVacios();
    const largos = vacios.filter(({ palabras }) => palabras > TOPE);

    // El guardián ve los vacíos: si un cambio de nombre lo dejara ciego, esto
    // seguiría en verde para siempre.
    expect(vacios.length).toBeGreaterThan(5);
    expect(largos.map(({ ruta, palabras }) => `${ruta}: ${palabras}`)).toEqual([]);
  });
});
