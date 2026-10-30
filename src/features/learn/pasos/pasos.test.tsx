// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  earExercises,
  type DictadoRitmico,
  type Elegir as ElegirDef,
  type Emparejar,
  type MarcarMastil,
  type Ordenar,
  type VerdaderoOFalso,
} from '@core/music';

import {
  DictadoDelPaso,
  EmparejarDelPaso,
  OrdenarDelPaso,
  VerdaderoOFalsoDelPaso,
} from './Construir';
import { Elegir, EscucharYElegir } from './Elegir';
import { MarcarEnElMastil } from './MarcarEnElMastil';

/**
 * Las piezas de cada tipo de ejercicio: llevan lo contestado, avisan con la
 * respuesta escrita como la entiende el dominio y, comprobadas, se enseñan
 * corregidas. Ninguna decide si se acertó: eso es de `comprobar`.
 */
const comun = { notacion: 'anglosajona' as const, etiquetadaPor: 'titulo' };

const ELEGIR: ElegirDef = {
  tipo: 'elegir',
  enunciado: '¿Qué viene después de C?',
  opciones: [
    { text: 'D', correct: true },
    { text: 'E', correct: false },
  ],
  porque: 'D.',
};

describe('elegir', () => {
  it('avisa con el texto de la opción, aunque se vea en Do-Re-Mi', async () => {
    const onResponder = vi.fn();
    render(
      <Elegir
        ejercicio={ELEGIR}
        corregido={false}
        onResponder={onResponder}
        {...comun}
        notacion="latina"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Re/ }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'opcion', texto: 'D' });
    expect(screen.getByRole('button', { name: /Re/ })).toHaveAttribute('aria-pressed', 'true');
  });

  // Corregida, la buena lleva su marca aunque no se eligiera.
  it('corregida, la buena se marca y las opciones no se pueden cambiar', () => {
    render(<Elegir ejercicio={ELEGIR} corregido onResponder={vi.fn()} {...comun} />);
    expect(screen.getByRole('button', { name: /D/ })).toHaveClass('salto-pixel');
    expect(screen.getByRole('button', { name: /E/ })).toBeDisabled();
  });

  it('las frases van en una columna y lo corto en dos', () => {
    const { container, rerender } = render(
      <Elegir ejercicio={ELEGIR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    expect(container.querySelector('[role=group]')).toHaveClass('grid-cols-2');

    rerender(
      <Elegir
        ejercicio={{
          ...ELEGIR,
          opciones: [
            { text: 'La sube un semitono', correct: true },
            { text: 'La baja un semitono', correct: false },
          ],
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
      />,
    );
    expect(container.querySelector('[role=group]')).toHaveClass('grid-cols-1');
  });

  it('si trae pentagrama, se lee en él', () => {
    render(
      <Elegir
        ejercicio={{
          ...ELEGIR,
          tipo: 'leer-pentagrama',
          pentagrama: { clave: 'sol', notas: [{ paso: 0, alteracion: '' }] } as never,
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
      />,
    );
    expect(document.querySelector('.hueco svg')).toBeInTheDocument();
  });
});

describe('escuchar y elegir', () => {
  const oido = earExercises('degree', 0, 'major')[0]!;

  it('suena al pulsar, no solo, y avisa de lo elegido', async () => {
    const onOir = vi.fn();
    const onResponder = vi.fn();
    render(
      <EscucharYElegir
        ejercicio={{ tipo: 'escuchar-y-elegir', oido }}
        corregido={false}
        onResponder={onResponder}
        onOir={onOir}
        tonalidad={{ tonic: 0, mode: 'major' }}
        {...comun}
      />,
    );
    expect(onOir).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(onOir).toHaveBeenCalledWith(oido);
    expect(screen.getByRole('button', { name: 'Escuchar otra vez' })).toBeInTheDocument();

    const primera = oido.choices[0]!.text;
    await userEvent.click(within(screen.getByRole('group')).getAllByRole('button')[0]!);
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'opcion', texto: primera });
  });

  // La referencia que suena antes se escribe también en Do-Re-Mi (adr/0163).
  it('la referencia se dice en la notación elegida, y corregida marca la buena', () => {
    const conReferencia = earExercises('degree', 0, 'major').find((uno) => uno.reference > 0)!;
    render(
      <EscucharYElegir
        ejercicio={{ tipo: 'escuchar-y-elegir', oido: conReferencia }}
        corregido
        onResponder={vi.fn()}
        onOir={vi.fn()}
        tonalidad={{ tonic: 0, mode: 'major' }}
        {...comun}
        notacion="latina"
      />,
    );
    expect(screen.getByText(/Primero suena/)).toHaveTextContent('Do');
    expect(document.querySelector('.salto-pixel')).toBeInTheDocument();
  });
});

describe('verdadero o falso', () => {
  const VF: VerdaderoOFalso = {
    tipo: 'verdadero-o-falso',
    enunciado: '¿Qué viene después de C?',
    propuesta: 'E',
    verdadera: false,
    porque: 'D.',
  };

  it('juzga la propuesta, escrita en la notación elegida', async () => {
    const onResponder = vi.fn();
    render(
      <VerdaderoOFalsoDelPaso
        ejercicio={VF}
        corregido={false}
        onResponder={onResponder}
        onOir={vi.fn()}
        {...comun}
        notacion="latina"
      />,
    );

    expect(screen.getByText('Mi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escuchar' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Falso/ }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'verdadero-o-falso', dice: false });
  });

  it('si la pregunta era de oído, suena antes; corregida marca la buena', async () => {
    const oido = earExercises('degree', 0, 'major')[0]!;
    const onOir = vi.fn();
    render(
      <VerdaderoOFalsoDelPaso
        ejercicio={{ ...VF, oido }}
        corregido
        onResponder={vi.fn()}
        onOir={onOir}
        {...comun}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(onOir).toHaveBeenCalledWith(oido);
    expect(screen.getByRole('button', { name: /Falso/ })).toHaveClass('salto-pixel');
  });
});

describe('ordenar', () => {
  const ORDENAR: Ordenar = {
    tipo: 'ordenar',
    enunciado: 'Ordena',
    fichas: ['C', 'D', 'E'],
    porque: 'Sube.',
  };

  it('pone las fichas y avisa del orden; quitarlas todas es no contestar', async () => {
    const onResponder = vi.fn();
    render(
      <OrdenarDelPaso ejercicio={ORDENAR} corregido={false} onResponder={onResponder} {...comun} />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'D' }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'orden', fichas: ['D'] });

    await userEvent.click(screen.getByRole('button', { name: 'D' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
  });

  it('corregido, cada sitio dice si va bien', async () => {
    const { rerender } = render(
      <OrdenarDelPaso ejercicio={ORDENAR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    for (const nota of ['C', 'E', 'D']) {
      await userEvent.click(screen.getByRole('button', { name: nota }));
    }
    rerender(<OrdenarDelPaso ejercicio={ORDENAR} corregido onResponder={vi.fn()} {...comun} />);

    expect(document.querySelectorAll('[data-estado="bien"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-estado="mal"]')).toHaveLength(2);
  });
});

describe('emparejar', () => {
  const EMPAREJAR: Emparejar = {
    tipo: 'emparejar',
    enunciado: 'Une',
    parejas: [
      { izquierda: 'Blanca', derecha: 'Dos negras' },
      { izquierda: 'Negra', derecha: 'Una negra' },
    ],
    porque: 'Así.',
  };

  it('la derecha va en otro orden que la izquierda', () => {
    render(
      <EmparejarDelPaso ejercicio={EMPAREJAR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    const derecha = screen
      .getAllByRole('button')
      .slice(2)
      .map((boton) => boton.textContent);
    expect(derecha).toEqual(['Una negra', 'Dos negras']);
  });

  it('une, rehace y deshace parejas, y corregido dice cuáles van bien', async () => {
    const onResponder = vi.fn();
    const { rerender } = render(
      <EmparejarDelPaso
        ejercicio={EMPAREJAR}
        corregido={false}
        onResponder={onResponder}
        {...comun}
      />,
    );
    const pulsar = (nombre: string) =>
      userEvent.click(screen.getByRole('button', { name: new RegExp(`^${nombre}`) }));

    await pulsar('Blanca');
    await pulsar('Una negra');
    expect(onResponder).toHaveBeenLastCalledWith({
      tipo: 'parejas',
      parejas: { Blanca: 'Una negra' },
    });

    // Tocar una ya emparejada deshace su pareja.
    await pulsar('Una negra');
    expect(onResponder).toHaveBeenLastCalledWith(null);

    await pulsar('Blanca');
    await pulsar('Dos negras');
    rerender(
      <EmparejarDelPaso ejercicio={EMPAREJAR} corregido onResponder={onResponder} {...comun} />,
    );
    expect(document.querySelectorAll('[data-estado="bien"]').length).toBeGreaterThan(0);
  });

  it('con tres, la derecha va por orden alfabético', () => {
    render(
      <EmparejarDelPaso
        ejercicio={{
          ...EMPAREJAR,
          parejas: [...EMPAREJAR.parejas, { izquierda: 'Corchea', derecha: 'Media negra' }],
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
      />,
    );
    const derecha = screen
      .getAllByRole('button')
      .slice(3)
      .map((boton) => boton.textContent);
    expect(derecha).toEqual(['Dos negras', 'Media negra', 'Una negra']);
  });

  // Si por casualidad el orden alfabético fuera el de la lección, da una vuelta.
  it('si el alfabético coincide con el de la lección, lo cambia', () => {
    render(
      <EmparejarDelPaso
        ejercicio={{
          ...EMPAREJAR,
          parejas: [
            { izquierda: 'I', derecha: 'A' },
            { izquierda: 'V', derecha: 'B' },
          ],
        }}
        corregido={false}
        onResponder={vi.fn()}
        {...comun}
      />,
    );
    const derecha = screen
      .getAllByRole('button')
      .slice(2)
      .map((boton) => boton.textContent);
    expect(derecha).toEqual(['B', 'A']);
  });
});

describe('el dictado escrito', () => {
  const oido = earExercises('rhythm', 0, 'major')[0]!;
  const DICTADO: DictadoRitmico = {
    tipo: 'dictado-ritmico',
    enunciado: 'Escribe',
    oido,
    ritmo: ['blanca', 'blanca'],
    fichas: ['negra', 'blanca'],
    compuesto: false,
    porque: 'Dos blancas.',
  };

  it('suena al pedirlo, escribe con fichas y borra', async () => {
    const onResponder = vi.fn();
    const onOir = vi.fn();
    render(
      <DictadoDelPaso
        ejercicio={DICTADO}
        corregido={false}
        onResponder={onResponder}
        onOir={onOir}
        {...comun}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Oír otra vez/ }));
    expect(onOir).toHaveBeenCalledWith(oido);

    await userEvent.click(screen.getByRole('button', { name: 'blanca' }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'ritmo', celdas: ['blanca'] });
    await userEvent.click(screen.getByRole('button', { name: 'Borrar la última' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
  });

  it('corregido, cada figura dice si va bien', async () => {
    const { rerender } = render(
      <DictadoDelPaso
        ejercicio={DICTADO}
        corregido={false}
        onResponder={vi.fn()}
        onOir={vi.fn()}
        {...comun}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'blanca' }));
    await userEvent.click(screen.getByRole('button', { name: 'negra' }));
    rerender(
      <DictadoDelPaso
        ejercicio={DICTADO}
        corregido
        onResponder={vi.fn()}
        onOir={vi.fn()}
        {...comun}
      />,
    );

    expect(screen.getByRole('button', { name: 'blanca' })).toBeDisabled();
  });
});

describe('marcar en el mástil', () => {
  const MARCAR: MarcarMastil = {
    tipo: 'marcar-mastil',
    enunciado: 'Marca',
    notas: [0, 4],
    nombres: ['C', 'E'],
    porque: 'C y E.',
  };

  it('las casillas no dicen su nota: es la respuesta', () => {
    render(
      <MarcarEnElMastil ejercicio={MARCAR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    expect(screen.getByRole('button', { name: '2.ª cuerda, traste 1' })).toHaveTextContent('');
    expect(screen.getAllByRole('button')).toHaveLength(30);
  });

  it('marca y desmarca, y avisa con las notas, sin repetir', async () => {
    const onResponder = vi.fn();
    render(
      <MarcarEnElMastil
        ejercicio={MARCAR}
        corregido={false}
        onResponder={onResponder}
        {...comun}
      />,
    );

    // El Do de la segunda en el 1 y el de la quinta en el 3: una sola nota.
    await userEvent.click(screen.getByRole('button', { name: '2.ª cuerda, traste 1' }));
    await userEvent.click(screen.getByRole('button', { name: '5.ª cuerda, traste 3' }));
    expect(onResponder).toHaveBeenLastCalledWith({ tipo: 'mastil', notas: [0] });
    expect(screen.getByRole('button', { name: '2.ª cuerda, traste 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(screen.getByRole('button', { name: '2.ª cuerda, traste 1' }));
    await userEvent.click(screen.getByRole('button', { name: '5.ª cuerda, traste 3' }));
    expect(onResponder).toHaveBeenLastCalledWith(null);
  });

  // Una parada del tabulador, y las flechas, sin salirse de la rejilla.
  it('se recorre con las flechas', async () => {
    render(
      <MarcarEnElMastil ejercicio={MARCAR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    expect(document.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);

    await userEvent.tab();
    expect(screen.getByRole('button', { name: '1.ª cuerda, al aire' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    expect(screen.getByRole('button', { name: '2.ª cuerda, traste 1' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowLeft}{ArrowLeft}');
    expect(screen.getByRole('button', { name: '1.ª cuerda, al aire' })).toHaveFocus();
    await userEvent.keyboard('a');
    expect(screen.getByRole('button', { name: '1.ª cuerda, al aire' })).toHaveFocus();
  });

  it('corregido, lo marcado dice qué nota era', async () => {
    const { rerender } = render(
      <MarcarEnElMastil ejercicio={MARCAR} corregido={false} onResponder={vi.fn()} {...comun} />,
    );
    await userEvent.click(screen.getByRole('button', { name: '2.ª cuerda, traste 1' }));
    await userEvent.click(screen.getByRole('button', { name: '1.ª cuerda, traste 1' }));
    rerender(
      <MarcarEnElMastil
        ejercicio={MARCAR}
        corregido
        onResponder={vi.fn()}
        {...comun}
        notacion="latina"
      />,
    );

    expect(screen.getByRole('button', { name: '2.ª cuerda, traste 1: Do' })).toHaveAttribute(
      'data-estado',
      'bien',
    );
    expect(screen.getByRole('button', { name: '1.ª cuerda, traste 1: Fa' })).toHaveAttribute(
      'data-estado',
      'mal',
    );
  });
});
