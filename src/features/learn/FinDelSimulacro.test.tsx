// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  findUnit,
  pasosDelSimulacro,
  puntuarSimulacro,
  simulacroDeAcceso,
  type LoContestado,
} from '@core/music';

import { FinDelSimulacro } from './FinDelSimulacro';

/**
 * El final del simulacro (adr/0167): la nota de cada parte, lo que falló con su
 * buena y a qué unidades volver. Sin escena ni XP, que es una práctica.
 */

const SIMULACRO = simulacroDeAcceso('fin', 2, 'major');
const parte = (destreza: string) =>
  SIMULACRO.partes.find((una) => una.destreza === destreza)!.pasos;

function pintar(lo: LoContestado, notacion: 'latina' | 'anglosajona' = 'latina') {
  return render(
    <FinDelSimulacro
      simulacro={SIMULACRO}
      nota={puntuarSimulacro(SIMULACRO, lo)}
      notacion={notacion}
      acciones={<button type="button">Otro simulacro</button>}
    />,
  );
}

describe('el final del simulacro', () => {
  it('dice la media, la tonalidad en la notación elegida y que no coloca', () => {
    pintar({ fallados: [], saltados: [] });

    const titulo = screen.getByRole('heading', { level: 2 });
    expect(titulo).toHaveTextContent('Un 10 de media');
    expect(titulo).toHaveFocus();
    expect(screen.getByText('Simulacro en Re mayor')).toBeInTheDocument();
    expect(screen.getByText(/Esto no te coloca ni cierra nada/)).toBeInTheDocument();
    expect(screen.getByText(/el 40 % de la prueba/)).toBeInTheDocument();
    expect(
      screen.getByText(
        'En la prueba, con estas notas la parte de Lenguaje Musical se aprobaría: la media llega a 5 y ninguna parte baja de 4.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Lo que falló/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Otro simulacro' })).toBeInTheDocument();
  });

  it('lo flojo se ve: la nota baja, qué falló con su buena y adónde volver', async () => {
    const teoria = parte('teoria');
    const entonacion = parte('entonacion');
    pintar({
      fallados: teoria.slice(0, 12).map((paso) => paso.id),
      // Media entonada: lo de después del I–IV–V–I, sin micro.
      saltados: entonacion.slice(3).map((paso) => paso.id),
    });

    // 8 bien y 12 mal: 4 − 3 es un 1, en rojo, que baja del 4 de la prueba.
    const deTeoria = screen.getByText('1');
    expect(deTeoria).toHaveClass('text-oxblood-bright');
    expect(screen.getByText('8 de 20 bien.')).toBeInTheDocument();
    expect(screen.getByText('3 de 3 bien; 3 sin hacer.')).toBeInTheDocument();
    // La entonación dice sus dos apartados, y sin las melodías es la de los acordes.
    expect(
      screen.getByText('Acordes tonales, el 40 %: 10 · Lectura entonada, el 60 %: sin hacer'),
    ).toBeInTheDocument();
    // La media pasa de 5, y aun así la prueba no se aprobaría: se dice cuál y por qué.
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Un 7,8 de media');
    expect(
      screen.getByText(
        'En la prueba, con estas notas la parte de Lenguaje Musical no se aprobaría, aunque la media llegue a 5: ninguna parte puede bajar de 4, y aquí baja Test de teoría (1).',
      ),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByText('Lo que falló: 12'));
    expect(screen.getAllByText(/^La buena: /)).toHaveLength(12);

    const unidad = findUnit(teoria[0]!.origen!.unitId)!.unit;
    expect(screen.getByRole('link', { name: unidad.title })).toHaveAttribute(
      'href',
      `/aprender/${unidad.id}`,
    );
  });

  it('sin nada contestado no hay nota, y se dice por qué', () => {
    pintar(
      { fallados: [], saltados: pasosDelSimulacro(SIMULACRO).map((paso) => paso.id) },
      'anglosajona',
    );

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Sin nota');
    expect(screen.getByText(/No has contestado nada/)).toBeInTheDocument();
    expect(screen.getByText('Simulacro en D mayor')).toBeInTheDocument();
    expect(screen.getAllByText('Sin hacer: la saltaste.')).toHaveLength(4);
    expect(
      screen.getByText(
        'En la prueba cuentan las cuatro partes, y algunas se quedaron sin hacer: Lectura rítmica, Lectura entonada, Test de teoría y Dictado. Sin ellas no se puede decir si se aprobaría.',
      ),
    ).toBeInTheDocument();
  });

  it('sin una parte, no se puede decir; con dos por debajo, se dicen las dos', () => {
    const { unmount } = pintar({
      fallados: [],
      saltados: parte('entonacion').map((paso) => paso.id),
    });
    expect(
      screen.getByText(
        'En la prueba cuentan las cuatro partes, y una se quedó sin hacer: Lectura entonada. Sin ella no se puede decir si se aprobaría.',
      ),
    ).toBeInTheDocument();
    unmount();

    pintar({
      fallados: [...parte('ritmo'), ...parte('teoria'), ...parte('audicion').slice(0, 4)].map(
        (paso) => paso.id,
      ),
      saltados: [],
    });
    expect(
      screen.getByText(
        'En la prueba, con estas notas la parte de Lenguaje Musical no se aprobaría: ninguna parte puede bajar de 4, y aquí bajan Lectura rítmica (0) y Test de teoría (0), y la media tampoco llega a 5.',
      ),
    ).toBeInTheDocument();
  });

  it('con todas en 4 o más, lo que no llega puede ser la media', () => {
    const entonacion = parte('entonacion');
    pintar({
      fallados: [
        ...parte('ritmo').slice(0, 4),
        ...parte('audicion').slice(0, 4),
        ...parte('teoria').slice(0, 8),
        entonacion[0]!,
        ...entonacion.filter((paso) => paso.ejercicio.tipo === 'cantar-melodia').slice(0, 2),
      ].map((paso) => paso.id),
      saltados: [],
    });
    // Un 4 no es rojo: lo que la prueba no admite es bajar de 4.
    expect(screen.getByText('4')).toHaveClass('text-tube-bright');
    expect(
      screen.getByText(
        'En la prueba, con estas notas la parte de Lenguaje Musical no se aprobaría: ninguna parte baja de 4, pero la media no llega a 5.',
      ),
    ).toBeInTheDocument();
  });
});
